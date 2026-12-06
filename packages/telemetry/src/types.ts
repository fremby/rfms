// ACEA rFMS 4.0 documents, as the standard's JSON schema names them.
//
// Field names and units are the standard's. Everything is optional except what
// the standard marks required, because manufacturers fill different subsets.
// Members this library does not model are kept as decoded under their own key.

export interface VehicleResponse {
  vehicleResponse?: { vehicles?: Vehicle[] };
  moreDataAvailable?: boolean;
  /** Relative link, preserves the request's query parameters. */
  moreDataAvailableLink?: string;
}

export interface VehicleStatusResponse {
  vehicleStatusResponse?: { vehicleStatuses?: VehicleStatus[] };
  moreDataAvailable?: boolean;
  moreDataAvailableLink?: string;
  /** Server time in UTC, meant as the next request's starttime. */
  requestServerDateTime?: string;
}

export interface VehiclePositionResponse {
  vehiclePositionResponse?: { vehiclePositions?: VehiclePosition[] };
  moreDataAvailable?: boolean;
  moreDataAvailableLink?: string;
  requestServerDateTime?: string;
}

export interface Vehicle {
  vin: string;
  customerVehicleName?: string;
  registrationNumber?: string;
  /** rFMS standard values: VOLVO TRUCKS, SCANIA, DAIMLER, IVECO, DAF, MAN, RENAULT TRUCKS, VDL, VOLVO BUSES, IVECO BUS, IRISBUS. */
  brand?: string;
  productionDate?: { day?: number; month?: number; year?: number };
  /** TRUCK, BUS, VAN. */
  type?: string;
  model?: string;
  /** Hex ids per SPN 5837. */
  possibleFuelType?: string[];
  emissionLevel?: string;
  tellTaleCode?: string;
  chassisType?: string;
  noOfAxles?: number;
  /** Millilitres. */
  totalFuelTankVolume?: number;
  /** Kilograms. */
  totalFuelTankCapacityGaseous?: number;
  /** Watt hours. */
  totalBatteryPackCapacity?: number;
  tachographType?: string;
  gearboxType?: string;
  bodyType?: string;
  doorConfiguration?: number[];
  hasRampOrLift?: boolean;
  authorizedPaths?: string[];
  [other: string]: unknown;
}

export interface Trigger {
  triggerType: string;
  /** RFMS for standard triggers, else the OEM name. */
  context: string;
  triggerInfo?: string[];
  [other: string]: unknown;
}

export interface GNSSPosition {
  latitude: number;
  longitude: number;
  /** Degrees 0-359, as a string in the standard. */
  heading?: string;
  /** Metres above sea level. */
  altitude?: number;
  /** km/h. */
  speed?: number;
  positionDateTime: string;
}

export interface SnapshotData {
  gnssPosition?: GNSSPosition;
  ignition?: string;
  /** km/h. */
  wheelBasedSpeed?: number;
  tachographSpeed?: number;
  /** rev/min. */
  engineSpeed?: number;
  electricMotorSpeed?: number;
  fuelType?: string;
  /** Percent. */
  fuelLevel1?: number;
  fuelLevel2?: number;
  /** AdBlue level, percent. */
  catalystFuelLevel?: number;
  /** Celsius. */
  ambientAirTemperature?: number;
  parkingBrakeSwitch?: boolean;
  /** Percent. */
  hybridBatteryPackRemainingCharge?: number;
  batteryPackChargingStatus?: string;
  batteryPackChargingConnectionStatus?: string;
  batteryPackChargingDevice?: string;
  /** Watts. */
  batteryPackChargingPower?: number;
  estimatedTimeBatteryPackChargingCompleted?: string;
  estimatedDistanceToEmpty?: { total?: number; fuel?: number; gas?: number; batteryPack?: number };
  [other: string]: unknown;
}

export interface UptimeData {
  /** Metres. */
  serviceDistance?: number;
  /** Celsius. */
  engineCoolantTemperature?: number;
  hvessOutletCoolantTemperature?: number;
  hvessTemperature?: number;
  /** Pascal. */
  serviceBrakeAirPressureCircuit1?: number;
  serviceBrakeAirPressureCircuit2?: number;
  /** Seconds. */
  durationAtLeastOneDoorOpen?: number;
  [other: string]: unknown;
}

export interface VehicleStatus {
  vin: string;
  triggerType: Trigger;
  /** When the vehicle created the record. */
  createdDateTime: string;
  /** When the server received it. */
  receivedDateTime: string;
  /** Metres. */
  hrTotalVehicleDistance?: number;
  /** Hours. */
  totalEngineHours?: number;
  totalElectricMotorHours?: number;
  /** Kilograms. */
  grossCombinationVehicleWeight?: number;
  /** Millilitres. */
  engineTotalFuelUsed?: number;
  /** Kilograms. */
  totalFuelUsedGaseous?: number;
  /** Watt hours. */
  totalElectricEnergyUsed?: number;
  /** Counters and histograms since the previous record; kept as decoded. */
  accumulatedData?: Record<string, unknown>;
  snapshotData?: SnapshotData;
  uptimeData?: UptimeData;
  [other: string]: unknown;
}

export interface VehiclePosition {
  vin: string;
  triggerType: Trigger;
  createdDateTime: string;
  receivedDateTime: string;
  gnssPosition?: GNSSPosition;
  /** km/h. */
  wheelBasedSpeed?: number;
  tachographSpeed?: number;
  [other: string]: unknown;
}

// The normalized side, the same shape the `aemp` package produces.

export interface EquipmentRef {
  vin?: string;
  make?: string;
  model?: string;
  plate?: string;
  name?: string;
}

export interface Reading {
  equipment: EquipmentRef;
  /** Catalogue name where one exists, else the rFMS field name. */
  type: string;
  /** RFC 3339 time, the record's createdDateTime. */
  time: string;
  value: number;
  unit: string;
  /** The rFMS field the reading came from. */
  source: string;
}

export interface Position {
  equipment: EquipmentRef;
  time: string;
  latitude: number;
  longitude: number;
  altitude?: number;
  heading?: number;
  /** km/h, GNSS speed. */
  speed?: number;
}

export type MeasurementNature = "instantaneous" | "cumulative" | "delta" | "periodic_reset" | "aggregated";

export interface MeasurementUnit {
  name: string;
  symbol: string;
  category?: string;
}

export interface TelemetryTypeDefinition {
  id: string;
  name: string;
  nature: MeasurementNature;
  unit: MeasurementUnit;
  aggregationInterval?: string;
}
