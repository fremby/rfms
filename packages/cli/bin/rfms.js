#!/usr/bin/env node
import { positionFrom, readingsFromStatus, vehicleRefs } from "rfms-telemetry";
import { basicAuth, bearerAuth, fetchVehiclePositions, fetchVehicles, fetchVehicleStatuses } from "rfms-fetch";

const usage = `rfms - read ACEA rFMS 4.0 feeds as readings

  rfms vehicles  <apiBase> [auth]                                 one JSON line per vehicle
  rfms statuses  <apiBase> [auth] [--from T] [--to T] [--vin V] [--latest] [--positions]
                                                                  readings as NDJSON
  rfms positions <apiBase> [auth] [--from T] [--to T] [--vin V] [--latest]
                                                                  positions as NDJSON
  rfms check     <apiBase> [auth]                                 what the feed contains, as JSON

apiBase is the URL up to the resource, e.g. https://host/rfms (or /rfms4 where the vendor puts the version in the path).
auth:  --basic user:password | --bearer TOKEN | --header "Name: value" (repeatable)
       RFMS_TOKEN in the environment is used as the bearer token when no auth flag is given.
`;

const args = process.argv.slice(2);
const command = args.shift();

try {
  if (command === "vehicles") await vehicles(parse(args));
  else if (command === "statuses") await statuses(parse(args));
  else if (command === "positions") await positions(parse(args));
  else if (command === "check") await check(parse(args));
  else {
    process.stderr.write(usage);
    process.exit(command === undefined || command === "--help" || command === "-h" ? 0 : 2);
  }
} catch (err) {
  process.stderr.write(`rfms: ${err instanceof Error ? err.message : String(err)}\n`);
  process.exit(1);
}

function parse(argv) {
  const opts = { positional: [], headers: {}, flags: new Set(), query: {} };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--basic") Object.assign(opts.headers, basicAuth(...splitOnce(argv[++i], ":")));
    else if (a === "--bearer" || a === "--token") Object.assign(opts.headers, bearerAuth(argv[++i]));
    else if (a === "--header") {
      const [name, value] = splitOnce(argv[++i], ":");
      opts.headers[name.trim()] = value.trim();
    } else if (a === "--from") opts.query.starttime = argv[++i];
    else if (a === "--to") opts.query.stoptime = argv[++i];
    else if (a === "--vin") opts.query.vin = argv[++i];
    else if (a === "--latest") opts.query.latestOnly = true;
    else if (a.startsWith("--")) opts.flags.add(a.slice(2));
    else opts.positional.push(a);
  }
  if (!opts.headers.Authorization && process.env.RFMS_TOKEN) {
    Object.assign(opts.headers, bearerAuth(process.env.RFMS_TOKEN));
  }
  return opts;
}

function splitOnce(s, sep) {
  if (s === undefined) throw new Error("missing value after flag");
  const i = s.indexOf(sep);
  if (i < 0) throw new Error(`expected "a${sep}b", got "${s}"`);
  return [s.slice(0, i), s.slice(i + 1)];
}

function base(opts) {
  const [apiBase] = opts.positional;
  if (!apiBase) throw new Error(usage);
  return apiBase;
}

async function loadRefs(apiBase, opts) {
  const list = [];
  for await (const v of fetchVehicles(apiBase, { headers: opts.headers })) list.push(v);
  return vehicleRefs(list);
}

async function vehicles(opts) {
  for await (const v of fetchVehicles(base(opts), { headers: opts.headers })) process.stdout.write(JSON.stringify(v) + "\n");
}

async function statuses(opts) {
  const apiBase = base(opts);
  const refs = await loadRefs(apiBase, opts);
  for await (const s of fetchVehicleStatuses(apiBase, opts.query, { headers: opts.headers })) {
    for (const r of readingsFromStatus(s, refs)) process.stdout.write(JSON.stringify(r) + "\n");
    if (opts.flags.has("positions")) {
      const p = positionFrom(s, refs);
      if (p) process.stdout.write(JSON.stringify({ kind: "position", ...p }) + "\n");
    }
  }
}

async function positions(opts) {
  const apiBase = base(opts);
  const refs = await loadRefs(apiBase, opts);
  for await (const rec of fetchVehiclePositions(apiBase, opts.query, { headers: opts.headers })) {
    const p = positionFrom(rec, refs);
    if (p) process.stdout.write(JSON.stringify(p) + "\n");
  }
}

async function check(opts) {
  const apiBase = base(opts);
  const summary = { apiBase, vehicles: 0, brands: {}, types: {}, latestStatuses: 0, fields: {}, oldest: undefined, newest: undefined };
  for await (const v of fetchVehicles(apiBase, { headers: opts.headers })) {
    summary.vehicles++;
    summary.brands[v.brand ?? "(no brand)"] = (summary.brands[v.brand ?? "(no brand)"] ?? 0) + 1;
    summary.types[v.type ?? "(no type)"] = (summary.types[v.type ?? "(no type)"] ?? 0) + 1;
  }
  for await (const s of fetchVehicleStatuses(apiBase, { latestOnly: true }, { headers: opts.headers })) {
    summary.latestStatuses++;
    for (const r of readingsFromStatus(s)) {
      summary.fields[r.source] = (summary.fields[r.source] ?? 0) + 1;
      if (summary.oldest === undefined || r.time < summary.oldest) summary.oldest = r.time;
      if (summary.newest === undefined || r.time > summary.newest) summary.newest = r.time;
    }
    for (const block of ["accumulatedData", "snapshotData", "uptimeData"]) {
      if (s[block]) summary.fields[block] = (summary.fields[block] ?? 0) + 1;
    }
  }
  process.stdout.write(JSON.stringify(summary, null, 2) + "\n");
}
