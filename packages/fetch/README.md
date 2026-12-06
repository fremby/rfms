# rfms-fetch

Fetch the three ACEA rFMS 4.0 resources, `vehicles`, `vehiclestatuses` and
`vehiclepositions`, following `moreDataAvailableLink` to the end. Builds on
[`rfms-telemetry`](https://www.npmjs.com/package/rfms-telemetry).

```sh
pnpm add rfms-fetch
```

## Usage

```ts
import { fetchVehicles, fetchVehicleStatuses, basicAuth } from "rfms-fetch";
import { readingsFromStatus, positionFrom, vehicleRefs } from "rfms-telemetry";

const apiBase = "https://host.example/rfms"; // up to the resource; some vendors put the version in the path, e.g. /rfms4
const headers = basicAuth(user, password);

const vehicles = [];
for await (const v of fetchVehicles(apiBase, { headers })) vehicles.push(v);
const refs = vehicleRefs(vehicles);

for await (const s of fetchVehicleStatuses(apiBase, { starttime: "2026-12-01T00:00:00Z" }, { headers })) {
  for (const r of readingsFromStatus(s, refs)) {
    // { equipment: { vin, make, model, plate, name }, type: "distance", time, value, unit: "km", source: "hrTotalVehicleDistance" }
  }
  positionFrom(s, refs);
}
```

Query options are the standard's: `datetype`, `starttime`, `stoptime`, `vin`,
`latestOnly`, `contentFilter`, `triggerFilter`. A response cut short sets
`moreDataAvailable` with a relative `moreDataAvailableLink`; it is resolved
against the host and followed. The version is negotiated through the `Accept`
header (`application/json; rfms=vehiclestatuses.v4.0`).

Every maker runs its own host, path prefix and authentication. `bearerAuth(token)`
is the other common scheme; any other header goes in `headers` as is.
Vendor-specific token exchanges are outside this package.

## Licence

Apache 2.0. Maintained by [Fremby](https://fremby.no). Issues and pull requests
at [github.com/fremby/rfms](https://github.com/fremby/rfms).
