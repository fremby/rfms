import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { catalogueByName } from "../src/catalogue.js";
import { positionFrom, readingsFromStatuses, snapshotMappings, statusMappings, uptimeMappings, vehicleRefs } from "../src/readings.js";
import type { VehicleResponse, VehicleStatusResponse } from "../src/types.js";

const fixture = <T>(name: string): T => JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8")) as T;

const vehicles = fixture<VehicleResponse>("vehicles.json").vehicleResponse!.vehicles!;
const page1 = fixture<VehicleStatusResponse>("statuses-page1.json").vehicleStatusResponse!.vehicleStatuses!;
const page2 = fixture<VehicleStatusResponse>("statuses-page2.json").vehicleStatusResponse!.vehicleStatuses!;
const refs = vehicleRefs(vehicles);
const all = readingsFromStatuses([...page1, ...page2], refs);
const byType = (vin: string, type: string) => all.find((r) => r.equipment.vin === vin && r.type === type);

describe("readingsFromStatuses", () => {
  it("converts the standard's base units to catalogue units and names the vehicle", () => {
    expect(byType("YS2EXAMPLE0000001", "distance")).toMatchObject({
      equipment: { vin: "YS2EXAMPLE0000001", make: "EXAMPLE TRUCKS", model: "R 500", plate: "EX 10001", name: "Truck 1" },
      value: 182341,
      unit: "km",
      time: "2026-12-01T05:58:12.000Z",
      source: "hrTotalVehicleDistance",
    });
    expect(byType("YS2EXAMPLE0000001", "fuelUsed")).toMatchObject({ value: 51234.7, unit: "L" });
    expect(byType("YS2EXAMPLE0000001", "cumulativeOperatingHours")).toMatchObject({ value: 4321.5, unit: "h" });
    expect(byType("YS2EXAMPLE0000002", "cumulativeEnergyUsed")).toMatchObject({ value: 98765, unit: "kWh" });
  });

  it("reads snapshot and uptime blocks", () => {
    expect(byType("YS2EXAMPLE0000001", "fuelRemainingPercent")).toMatchObject({ value: 63, unit: "%", source: "fuelLevel1" });
    expect(byType("YS2EXAMPLE0000001", "DEFRemainingPercent")).toMatchObject({ value: 41, unit: "%" });
    expect(byType("YS2EXAMPLE0000001", "ambientAirTemperature")).toMatchObject({ value: -2.5, unit: "°C" });
    expect(byType("YS2EXAMPLE0000001", "serviceDistance")).toMatchObject({ value: 15230, unit: "km" });
    expect(byType("YS2EXAMPLE0000002", "batteryLevelPercent")).toMatchObject({ value: 78, unit: "%" });
  });

  it("keeps the rFMS name for fields the catalogue does not have", () => {
    expect(byType("YS2EXAMPLE0000002", "totalElectricMotorHours")).toMatchObject({ value: 1200.25, unit: "h" });
    expect(byType("YS2EXAMPLE0000001", "grossCombinationVehicleWeight")).toMatchObject({ value: 28500, unit: "kg" });
  });

  it("does not turn accumulatedData histograms into readings", () => {
    expect(all.some((r) => r.source.startsWith("durationWheelbased") || r.source === "vehicleSpeedClass")).toBe(false);
  });

  it("uses only the VIN when no vehicle list is given", () => {
    const [r] = readingsFromStatuses(page1);
    expect(r!.equipment).toEqual({ vin: "YS2EXAMPLE0000001" });
  });

  it("agrees with the catalogue unit for every mapped catalogue type", () => {
    for (const m of [...Object.values(statusMappings), ...Object.values(snapshotMappings), ...Object.values(uptimeMappings)]) {
      const def = catalogueByName.get(m.type);
      if (def) expect(def.unit.symbol, m.type).toBe(m.unit);
    }
  });
});

describe("positionFrom", () => {
  it("takes the GNSS block with its own time, heading and speed", () => {
    expect(positionFrom(page1[0]!, refs)).toEqual({
      equipment: { vin: "YS2EXAMPLE0000001", make: "EXAMPLE TRUCKS", model: "R 500", plate: "EX 10001", name: "Truck 1" },
      time: "2026-12-01T05:58:10.000Z",
      latitude: 59.9139,
      longitude: 10.7522,
      altitude: 12,
      heading: 271,
      speed: 0,
    });
  });

  it("returns undefined without a GNSS block", () => {
    expect(positionFrom(page2[0]!)).toBeUndefined();
  });
});
