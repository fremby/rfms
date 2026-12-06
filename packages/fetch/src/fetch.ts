import type {
  Vehicle,
  VehiclePosition,
  VehiclePositionResponse,
  VehicleResponse,
  VehicleStatus,
  VehicleStatusResponse,
} from "rfms-telemetry";

export interface FetchOptions {
  /** Extra request headers, e.g. Authorization. */
  headers?: Record<string, string>;
  fetch?: typeof fetch;
  /** Upper bound on pages followed. Default 1000. */
  maxPages?: number;
}

/** Query parameters of the statuses and positions resources, as the standard names them. */
export interface RangeQuery {
  /** Which timestamp `starttime` and `stoptime` filter on. Default `created`. */
  datetype?: "created" | "received";
  /** RFC 3339. */
  starttime?: string;
  stoptime?: string;
  vin?: string;
  /** One record per vehicle, the latest. Not combinable with a time range. */
  latestOnly?: boolean;
  /** Statuses only: which blocks to include, e.g. ACCUMULATED, SNAPSHOT, UPTIME. */
  contentFilter?: string[];
  triggerFilter?: string[];
}

const version = "4.0";

/** All vehicles the credentials can see, across pages. */
export async function* fetchVehicles(apiBase: string, options: FetchOptions = {}): AsyncGenerator<Vehicle> {
  for await (const page of pages<VehicleResponse>(apiBase, "vehicles", {}, options)) {
    yield* page.vehicleResponse?.vehicles ?? [];
  }
}

/** Status records in the query's range, across pages. */
export async function* fetchVehicleStatuses(apiBase: string, query: RangeQuery = {}, options: FetchOptions = {}): AsyncGenerator<VehicleStatus> {
  for await (const page of pages<VehicleStatusResponse>(apiBase, "vehiclestatuses", query, options)) {
    yield* page.vehicleStatusResponse?.vehicleStatuses ?? [];
  }
}

/** Position records in the query's range, across pages. */
export async function* fetchVehiclePositions(apiBase: string, query: RangeQuery = {}, options: FetchOptions = {}): AsyncGenerator<VehiclePosition> {
  for await (const page of pages<VehiclePositionResponse>(apiBase, "vehiclepositions", query, options)) {
    yield* page.vehiclePositionResponse?.vehiclePositions ?? [];
  }
}

interface Paged {
  moreDataAvailable?: boolean;
  moreDataAvailableLink?: string;
}

/**
 * Fetch a resource and follow `moreDataAvailableLink` while `moreDataAvailable`
 * is true. The link is relative to the host and keeps the original query, as
 * the standard requires; it is resolved against `apiBase`.
 */
async function* pages<T extends Paged>(apiBase: string, resource: string, query: RangeQuery, options: FetchOptions): AsyncGenerator<T> {
  const doFetch = options.fetch ?? fetch;
  const maxPages = options.maxPages ?? 1000;
  let url: string | undefined = resourceUrl(apiBase, resource, query);
  const seen = new Set<string>();
  while (url !== undefined && seen.size < maxPages) {
    if (seen.has(url)) return;
    seen.add(url);
    const response = await doFetch(url, {
      headers: { Accept: `application/json; rfms=${resource}.v${version}`, ...options.headers },
    });
    if (!response.ok) {
      throw new Error(`${response.status} ${response.statusText} from ${url}`);
    }
    const page = (await response.json()) as T;
    yield page;
    url = page.moreDataAvailable && page.moreDataAvailableLink ? new URL(page.moreDataAvailableLink, url).toString() : undefined;
  }
}

export function resourceUrl(apiBase: string, resource: string, query: RangeQuery): string {
  const url = new URL(`${apiBase.replace(/\/$/, "")}/${resource}`);
  if (query.datetype) url.searchParams.set("datetype", query.datetype);
  if (query.starttime) url.searchParams.set("starttime", query.starttime);
  if (query.stoptime) url.searchParams.set("stoptime", query.stoptime);
  if (query.vin) url.searchParams.set("vin", query.vin);
  if (query.latestOnly) url.searchParams.set("latestOnly", "true");
  for (const c of query.contentFilter ?? []) url.searchParams.append("contentFilter", c);
  for (const t of query.triggerFilter ?? []) url.searchParams.append("triggerFilter", t);
  return url.toString();
}

export function basicAuth(user: string, password: string): Record<string, string> {
  return { Authorization: "Basic " + Buffer.from(`${user}:${password}`).toString("base64") };
}

export function bearerAuth(token: string): Record<string, string> {
  return { Authorization: `Bearer ${token}` };
}
