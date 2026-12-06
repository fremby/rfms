# rfms-telemetry

Types and readings for ACEA rFMS 4.0 documents, the remote Fleet Management
System standard European truck and bus makers publish vehicle data through. No
network code; give it the JSON a vendor returned and get typed readings and
positions out.

```sh
pnpm add rfms-telemetry
```

## The standard

rFMS defines three resources: `vehicles` (VIN, brand, model, registration, fuel
types, tank and battery capacities), `vehiclestatuses` (dated records with
lifetime counters such as `hrTotalVehicleDistance`, `totalEngineHours` and
`engineTotalFuelUsed`, plus `snapshotData`, `uptimeData` and `accumulatedData`
blocks) and `vehiclepositions` (GNSS positions). Units are the standard's base
units: metres, hours, millilitres, kilograms, watt hours.

## Usage

```ts
import { readingsFromStatus, positionFrom, vehicleRefs } from "rfms-telemetry";
import type { VehicleStatusResponse, VehicleResponse } from "rfms-telemetry";

const refs = vehicleRefs((vehiclesJson as VehicleResponse).vehicleResponse!.vehicles!); // vin -> { make, model, plate, name }

for (const s of (statusesJson as VehicleStatusResponse).vehicleStatusResponse!.vehicleStatuses!) {
  for (const r of readingsFromStatus(s, refs)) {
    // { equipment: { vin, make, model, plate, name }, type: "distance", time, value: 182341, unit: "km", source: "hrTotalVehicleDistance" }
  }
  positionFrom(s, refs); // { equipment, time, latitude, longitude, altitude?, heading?, speed? } | undefined
}
```

Fetching and paging live in [`rfms-fetch`](https://www.npmjs.com/package/rfms-fetch);
the command line in [`rfms-cli`](https://www.npmjs.com/package/rfms-cli).

### Types and units

Numeric fields of a status record become readings with a stable type name.
Where the equipment telemetry catalogue has a name for the field (`distance`,
`fuelUsed`, `cumulativeOperatingHours`, `fuelRemainingPercent`, ...) that name is
used, so trucks and construction machines read alike; other fields keep their
rFMS name (`totalElectricMotorHours`, `engineSpeed`). Base units are divided to
kilometres, litres and kilowatt hours. The `accumulatedData` histograms are kept
as decoded, not flattened into readings. Nothing is corrected, smoothed or
filled.

## Licence

Apache 2.0. Maintained by [Fremby](https://fremby.no). Issues and pull requests
at [github.com/fremby/rfms](https://github.com/fremby/rfms).
