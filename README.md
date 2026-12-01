# rfms

A reader for ACEA rFMS feeds, the remote Fleet Management System standard that
European truck and bus makers publish vehicle data through. Version 4.0.
TypeScript, ESM, Node 20+, no runtime dependencies.

```sh
pnpm add rfms
```

## The standard

rFMS defines three HTTP resources: `vehicles` (the fleet: VIN, brand, model,
registration, fuel types, tank and battery capacities), `vehiclestatuses` (dated
records with lifetime counters such as `hrTotalVehicleDistance`,
`totalEngineHours`, `engineTotalFuelUsed`, plus `snapshotData`, `uptimeData` and
`accumulatedData` blocks) and `vehiclepositions` (GNSS positions). Records are
filtered with `starttime`, `stoptime`, `datetype`, `vin` and `latestOnly`, and a
response that was cut short sets `moreDataAvailable` with a relative
`moreDataAvailableLink` to the rest. The version is negotiated through the
`Accept` header. Units are the standard's base units: metres, hours,
millilitres, kilograms, watt hours.

Every maker runs its own host, path prefix and authentication. This package
takes the base URL and the headers you give it and does the rest.

## What the package does

- Fetches the three resources and follows `moreDataAvailableLink` to the end.
- Types the documents with the standard's field names.
- Turns the numeric fields of a status record into `Reading`s with a stable type
  name, a time, a value and a unit, converting base units to kilometres, litres
  and kilowatt hours. Where the equipment telemetry catalogue has a name for the
  field (`distance`, `fuelUsed`, `cumulativeOperatingHours`, `fuelRemainingPercent`,
  ...) that name is used, so trucks and construction machines read alike; other
  fields keep their rFMS name (`totalElectricMotorHours`, `engineSpeed`).
- Extracts GNSS positions with heading and speed.
- Reports what a feed contains.

It does not correct, smooth or fill anything. The `accumulatedData` histograms
are kept as decoded, not flattened into readings.

## Library

```ts
import { fetchVehicles, fetchVehicleStatuses, readingsFromStatus, positionFrom, vehicleRefs, basicAuth } from "rfms";

const apiBase = "https://host.example/rfms";
const headers = basicAuth(user, password);

const vehicles = [];
for await (const v of fetchVehicles(apiBase, { headers })) vehicles.push(v);
const refs = vehicleRefs(vehicles); // vin -> { make, model, plate, name }

for await (const s of fetchVehicleStatuses(apiBase, { starttime: "2026-12-01T00:00:00Z" }, { headers })) {
  for (const r of readingsFromStatus(s, refs)) {
    // { equipment: { vin, make, model, plate, name }, type: "distance", time, value: 182341, unit: "km", source: "hrTotalVehicleDistance" }
  }
  positionFrom(s, refs); // { equipment, time, latitude, longitude, altitude?, heading?, speed? } | undefined
}
```

`fetchVehiclePositions` reads the positions resource with the same query
options. `bearerAuth(token)` is the other common scheme; any other header goes in
`headers` as is. Vendor-specific token exchanges are outside this package: obtain
the token your way and pass it.

## Command line

```sh
npx rfms check     https://host.example/rfms --basic user:password
npx rfms vehicles  https://host.example/rfms --basic user:password
npx rfms statuses  https://host.example/rfms --bearer TOKEN --from 2026-12-01T00:00:00Z --positions
npx rfms positions https://host.example/rfms --bearer TOKEN --latest
```

`--header "Name: value"` adds any other header. `RFMS_TOKEN` in the environment
is used as the bearer token when no auth flag is given.

## Scope

rFMS 4.0 only, read through its JSON documents. Fields are mapped from the
standard's schema; nothing vendor-specific is in the package. The `aemp` package
reads ISO 15143-3 construction equipment feeds into the same `Reading` shape.

## Licence

Apache 2.0. Maintained by [Fremby](https://fremby.no). Issues and pull requests
at [github.com/fremby/rfms](https://github.com/fremby/rfms).
