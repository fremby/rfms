# rfms

Readers for ACEA rFMS feeds, the remote Fleet Management System standard that
European truck and bus makers publish vehicle data through. Version 4.0.
TypeScript, ESM, Node 20+, no runtime dependencies.

| Package | Does |
|---|---|
| [`rfms-telemetry`](packages/telemetry) | Types for the three documents, and readings and positions from status records. No network code. |
| [`rfms-fetch`](packages/fetch) | Fetch `vehicles`, `vehiclestatuses` and `vehiclepositions`, following `moreDataAvailableLink`. |
| [`rfms-cli`](packages/cli) | `rfms check`, `rfms vehicles`, `rfms statuses`, `rfms positions`. |

```sh
pnpm add rfms-telemetry rfms-fetch
npx rfms-cli check https://host.example/rfms --basic user:password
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

Every maker runs its own host, path prefix and authentication. These packages
take the base URL and the headers you give them and do the rest. They do not
correct, smooth or fill the data. The `aemp-*` packages read ISO 15143-3
construction equipment feeds into the same `Reading` shape.

## Development

```sh
pnpm install
pnpm check      # build every package, then run every test
```

Publish in order `telemetry`, `fetch`, `cli`.

## Licence

Apache 2.0. Maintained by [Fremby](https://fremby.no).
