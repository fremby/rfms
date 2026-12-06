# rfms-cli

Command line for ACEA rFMS 4.0 truck and bus telematics feeds.

```sh
npx rfms-cli check     https://host.example/rfms --basic user:password
npx rfms-cli vehicles  https://host.example/rfms --basic user:password
npx rfms-cli statuses  https://host.example/rfms --bearer TOKEN --from 2026-12-01T00:00:00Z --positions
npx rfms-cli positions https://host.example/rfms --bearer TOKEN --latest
```

Installed globally (`pnpm add -g rfms-cli`) the command is `rfms`.

The first argument is the URL up to the resource; some vendors put the version
in the path, e.g. `/rfms4`. `check` lists vehicles by brand and type, the fields
the latest status records fill, and the time range. `--header "Name: value"` adds
any other header. `RFMS_TOKEN` in the environment is used as the bearer token
when no auth flag is given.

Built on [`rfms-telemetry`](https://www.npmjs.com/package/rfms-telemetry) and
[`rfms-fetch`](https://www.npmjs.com/package/rfms-fetch).

## Licence

Apache 2.0. Maintained by [Fremby](https://fremby.no). Issues and pull requests
at [github.com/fremby/rfms](https://github.com/fremby/rfms).
