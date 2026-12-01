import { catalogueByName } from "./catalogue.js";
import type { EquipmentRef, Position, Reading, Vehicle, VehiclePosition, VehicleStatus } from "./types.js";

interface FieldMapping {
  /** Catalogue name, or the rFMS field name when the catalogue has no entry. */
  type: string;
  /** Unit symbol of the output. */
  unit: string;
  /** Divide the rFMS value by this to get the output unit. Division keeps 51234700 mL at exactly 51234.7 L. */
  divisor: number;
}

/** Top-level VehicleStatus fields. Units from the rFMS 4.0 schema: metres, hours, millilitres, kilograms, watt hours. */
export const statusMappings: Readonly<Record<string, FieldMapping>> = {
  hrTotalVehicleDistance: { type: "distance", unit: "km", divisor: 1000 },
  totalEngineHours: { type: "cumulativeOperatingHours", unit: "h", divisor: 1 },
  totalElectricMotorHours: { type: "totalElectricMotorHours", unit: "h", divisor: 1 },
  engineTotalFuelUsed: { type: "fuelUsed", unit: "L", divisor: 1000 },
  totalFuelUsedGaseous: { type: "cumulativeFuelUsedGaseous", unit: "kg", divisor: 1 },
  totalElectricEnergyUsed: { type: "cumulativeEnergyUsed", unit: "kWh", divisor: 1000 },
  grossCombinationVehicleWeight: { type: "grossCombinationVehicleWeight", unit: "kg", divisor: 1 },
};

/** snapshotData fields that are plain numbers. */
export const snapshotMappings: Readonly<Record<string, FieldMapping>> = {
  fuelLevel1: { type: "fuelRemainingPercent", unit: "%", divisor: 1 },
  fuelLevel2: { type: "fuelLevel2", unit: "%", divisor: 1 },
  catalystFuelLevel: { type: "DEFRemainingPercent", unit: "%", divisor: 1 },
  hybridBatteryPackRemainingCharge: { type: "batteryLevelPercent", unit: "%", divisor: 1 },
  wheelBasedSpeed: { type: "wheelBasedSpeed", unit: "km/h", divisor: 1 },
  tachographSpeed: { type: "tachographSpeed", unit: "km/h", divisor: 1 },
  engineSpeed: { type: "engineSpeed", unit: "rpm", divisor: 1 },
  electricMotorSpeed: { type: "electricMotorSpeed", unit: "rpm", divisor: 1 },
  ambientAirTemperature: { type: "ambientAirTemperature", unit: "°C", divisor: 1 },
  batteryPackChargingPower: { type: "batteryPackChargingPower", unit: "W", divisor: 1 },
};

/** uptimeData fields that are plain numbers. */
export const uptimeMappings: Readonly<Record<string, FieldMapping>> = {
  serviceDistance: { type: "serviceDistance", unit: "km", divisor: 1000 },
  engineCoolantTemperature: { type: "engineCoolantTemperature", unit: "°C", divisor: 1 },
  hvessTemperature: { type: "hvessTemperature", unit: "°C", divisor: 1 },
};

/** Build a vin -> reference map from the vehicles resource, to name readings. */
export function vehicleRefs(vehicles: Vehicle[]): Map<string, EquipmentRef> {
  const out = new Map<string, EquipmentRef>();
  for (const v of vehicles) out.set(v.vin, vehicleRef(v));
  return out;
}

export function vehicleRef(v: Vehicle): EquipmentRef {
  const ref: EquipmentRef = { vin: v.vin };
  if (v.brand) ref.make = v.brand;
  if (v.model) ref.model = v.model;
  if (v.registrationNumber) ref.plate = v.registrationNumber;
  if (v.customerVehicleName) ref.name = v.customerVehicleName;
  return ref;
}

/**
 * Every numeric measurement in a status record as readings. `refs` from
 * `vehicleRefs` adds make, model and plate; without it only the VIN is set.
 */
export function readingsFromStatus(status: VehicleStatus, refs?: Map<string, EquipmentRef>): Reading[] {
  const equipment = refs?.get(status.vin) ?? { vin: status.vin };
  const time = isoTime(status.createdDateTime);
  if (time === undefined) return [];
  const out: Reading[] = [];
  emit(out, equipment, time, status as Record<string, unknown>, statusMappings);
  if (status.snapshotData) emit(out, equipment, time, status.snapshotData as Record<string, unknown>, snapshotMappings);
  if (status.uptimeData) emit(out, equipment, time, status.uptimeData as Record<string, unknown>, uptimeMappings);
  return out;
}

export function readingsFromStatuses(statuses: VehicleStatus[], refs?: Map<string, EquipmentRef>): Reading[] {
  return statuses.flatMap((s) => readingsFromStatus(s, refs));
}

/** The GNSS position of a status or position record. */
export function positionFrom(record: VehicleStatus | VehiclePosition, refs?: Map<string, EquipmentRef>): Position | undefined {
  const status = record as VehicleStatus;
  const gnss = status.snapshotData?.gnssPosition ?? (record as VehiclePosition).gnssPosition;
  if (!gnss || typeof gnss.latitude !== "number" || typeof gnss.longitude !== "number") return undefined;
  const time = isoTime(gnss.positionDateTime) ?? isoTime(record.createdDateTime);
  if (time === undefined) return undefined;
  const position: Position = { equipment: refs?.get(record.vin) ?? { vin: record.vin }, time, latitude: gnss.latitude, longitude: gnss.longitude };
  if (typeof gnss.altitude === "number") position.altitude = gnss.altitude;
  if (typeof gnss.speed === "number") position.speed = gnss.speed;
  const heading = Number(gnss.heading);
  if (gnss.heading !== undefined && !Number.isNaN(heading)) position.heading = heading;
  return position;
}

export function positionsFrom(records: (VehicleStatus | VehiclePosition)[], refs?: Map<string, EquipmentRef>): Position[] {
  return records.map((r) => positionFrom(r, refs)).filter((p): p is Position => p !== undefined);
}

function emit(out: Reading[], equipment: EquipmentRef, time: string, node: Record<string, unknown>, mappings: Readonly<Record<string, FieldMapping>>): void {
  for (const [field, m] of Object.entries(mappings)) {
    const raw = node[field];
    if (typeof raw !== "number" || Number.isNaN(raw)) continue;
    // The catalogue unit wins when the type is in it; the two agree by construction.
    const unit = catalogueByName.get(m.type)?.unit.symbol ?? m.unit;
    out.push({ equipment, type: m.type, time, value: raw / m.divisor, unit, source: field });
  }
}

function isoTime(raw: string | undefined): string | undefined {
  if (typeof raw !== "string" || raw === "") return undefined;
  const t = new Date(raw);
  return Number.isNaN(t.getTime()) ? undefined : t.toISOString();
}
