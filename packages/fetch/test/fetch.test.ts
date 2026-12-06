import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { basicAuth, fetchVehicleStatuses, fetchVehicles, resourceUrl } from "../src/fetch.js";

const fixture = (name: string) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8");

function fakeFetch(routes: Record<string, string>, calls: { url: string; headers: Record<string, string> }[] = []) {
  return async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, headers: Object.fromEntries(Object.entries((init?.headers ?? {}) as Record<string, string>)) });
    const body = routes[url];
    if (body === undefined) return new Response("not found", { status: 404, statusText: "Not Found" });
    return new Response(body, { status: 200 });
  };
}

describe("resourceUrl", () => {
  it("writes the standard's query parameters", () => {
    expect(
      resourceUrl("https://host.example/rfms/", "vehiclestatuses", {
        datetype: "received",
        starttime: "2026-12-01T00:00:00Z",
        vin: "V1",
        contentFilter: ["SNAPSHOT", "UPTIME"],
      }),
    ).toBe("https://host.example/rfms/vehiclestatuses?datetype=received&starttime=2026-12-01T00%3A00%3A00Z&vin=V1&contentFilter=SNAPSHOT&contentFilter=UPTIME");
  });
});

describe("fetchVehicleStatuses", () => {
  it("follows moreDataAvailableLink relative to the host and sends the versioned Accept header", async () => {
    const calls: { url: string; headers: Record<string, string> }[] = [];
    const doFetch = fakeFetch(
      {
        "https://host.example/rfms/vehiclestatuses?latestOnly=true": fixture("statuses-page1.json"),
        "https://host.example/rfms/vehiclestatuses?latestOnly=true&lastVin=YS2EXAMPLE0000001": fixture("statuses-page2.json"),
      },
      calls,
    );
    const vins = [];
    for await (const s of fetchVehicleStatuses("https://host.example/rfms", { latestOnly: true }, { fetch: doFetch, headers: basicAuth("u", "p") })) {
      vins.push(s.vin);
    }
    expect(vins).toEqual(["YS2EXAMPLE0000001", "YS2EXAMPLE0000002"]);
    expect(calls).toHaveLength(2);
    expect(calls[0]!.headers.Accept).toBe("application/json; rfms=vehiclestatuses.v4.0");
    expect(calls[0]!.headers.Authorization).toBe("Basic dTpw");
  });

  it("stops when moreDataAvailable is false even if a link is present", async () => {
    const page = JSON.parse(fixture("statuses-page2.json"));
    page.moreDataAvailableLink = "/rfms/vehiclestatuses?lastVin=X";
    const doFetch = fakeFetch({ "https://host.example/rfms/vehiclestatuses": JSON.stringify(page) });
    const seen = [];
    for await (const s of fetchVehicleStatuses("https://host.example/rfms", {}, { fetch: doFetch })) seen.push(s.vin);
    expect(seen).toEqual(["YS2EXAMPLE0000002"]);
  });

  it("throws on a non-2xx page", async () => {
    const it = fetchVehicles("https://host.example/missing", { fetch: fakeFetch({}) });
    await expect(it.next()).rejects.toThrow("404 Not Found");
  });
});

describe("fetchVehicles", () => {
  it("yields every vehicle", async () => {
    const doFetch = fakeFetch({ "https://host.example/rfms4/vehicles": fixture("vehicles.json") });
    const vins = [];
    for await (const v of fetchVehicles("https://host.example/rfms4", { fetch: doFetch })) vins.push(v.vin);
    expect(vins).toEqual(["YS2EXAMPLE0000001", "YS2EXAMPLE0000002"]);
  });
});
