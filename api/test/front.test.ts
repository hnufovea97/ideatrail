import { describe, expect, it } from "vitest";
import { HSTS, front } from "../src/http/front";

const api = async () => new Response("api", { headers: { "x-from": "api" } });
const assets = { fetch: async () => new Response("page", { headers: { "x-from": "assets" } }) };
const prod = { APP_ORIGIN: "https://ideatrail-api.ideatrail.workers.dev", ASSETS: assets };

describe("front door (http → https, assets vs API)", () => {
  it("sends a plain-http visit to the same path on https when the app lives on https", async () => {
    const res = await front(new Request("http://ideatrail-api.ideatrail.workers.dev/verify/?a=1"), prod, api);
    expect(res.status).toBe(308);
    expect(res.headers.get("location")).toBe("https://ideatrail-api.ideatrail.workers.dev/verify/?a=1");
  });

  it("also redirects when only the edge says the visit was http", async () => {
    const req = new Request("https://ideatrail-api.ideatrail.workers.dev/", { headers: { "x-forwarded-proto": "http" } });
    expect((await front(req, prod, api)).status).toBe(308);
  });

  it("never redirects local http (dev and e2e run on http://localhost)", async () => {
    const res = await front(new Request("http://localhost:8787/v1/x"), { APP_ORIGIN: "http://localhost:4321" }, api);
    expect(res.headers.get("x-from")).toBe("api");
  });

  it("gives /v1/ to the API and everything else to the static pages, with HSTS on https", async () => {
    const a = await front(new Request("https://ideatrail-api.ideatrail.workers.dev/v1/records"), prod, api);
    const p = await front(new Request("https://ideatrail-api.ideatrail.workers.dev/demo/"), prod, api);
    expect(a.headers.get("x-from")).toBe("api");
    expect(p.headers.get("x-from")).toBe("assets");
    expect(a.headers.get("strict-transport-security")).toBe(HSTS);
    expect(p.headers.get("strict-transport-security")).toBe(HSTS);
  });

  it("without a static-pages binding (tests, local API) everything goes to the API", async () => {
    const res = await front(new Request("https://x.test/"), { APP_ORIGIN: "https://x.test" }, api);
    expect(res.headers.get("x-from")).toBe("api");
  });
});
