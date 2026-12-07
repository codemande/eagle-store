// Hosting checks: the health check that Render and uptime pingers call.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { startApp, visitor } from "./helpers/server.js";

let app;
before(async () => { app = await startApp(); });
after(async () => { await app.close(); });

test("health check answers 200 and is never rate limited", async () => {
  const headers = visitor();
  for (let i = 0; i < 320; i += 1) {
    const res = await app.request("GET", "/api/v1/healthcheck", undefined, { headers });
    assert.equal(res.status, 200, `request ${i + 1}`);
  }
  // Other API routes still have the overall limit (300 per 15 minutes).
  let last;
  for (let i = 0; i < 301; i += 1) {
    last = await app.request("GET", "/api/v1/auth/demo-login", undefined, { headers });
  }
  assert.equal(last.status, 429);
});

test("health check with ?db=1 also reads the database", async () => {
  const { dropTable, createTable } = await import("./helpers/supabase-mock.js");
  const ok = await app.request("GET", "/api/v1/healthcheck?db=1", undefined, { headers: visitor() });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.data.database, "ok");

  dropTable("products");
  const down = await app.request("GET", "/api/v1/healthcheck?db=1", undefined, { headers: visitor() });
  createTable("products");
  assert.equal(down.status, 503);
  assert.equal(down.headers.get("cache-control"), "no-store");
});
