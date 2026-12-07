// Starts the real Express app on a free port, plus a fake Brevo API that
// records every email instead of sending it.
import http from "node:http";

export const startFakeBrevo = async () => {
  const emails = [];
  let failNext = 0;
  const server = http.createServer((req, res) => {
    let raw = "";
    req.on("data", (chunk) => (raw += chunk));
    req.on("end", () => {
      if (failNext > 0) {
        failNext -= 1;
        res.writeHead(500, { "content-type": "application/json" });
        return res.end(JSON.stringify({ code: "internal", message: "boom" }));
      }
      emails.push({ headers: req.headers, body: JSON.parse(raw || "{}") });
      res.writeHead(201, { "content-type": "application/json" });
      res.end(JSON.stringify({ messageId: `<test-${emails.length}@brevo>` }));
    });
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const url = `http://127.0.0.1:${server.address().port}/v3/smtp/email`;
  return {
    url,
    emails,
    failNext: (n = 1) => { failNext = n; },
    close: () => new Promise((r) => server.close(r)),
  };
};

// Turns Brevo on (pointing at the fake) or off.
export const brevoOn = (fake) => {
  process.env.BREVO_API_KEY = "xkeysib-test-key";
  process.env.MAIL_FROM_EMAIL = "store@eagle-store.test";
  process.env.BREVO_API_URL = fake.url;
};
export const brevoOff = () => {
  delete process.env.BREVO_API_KEY;
  delete process.env.BREVO_API_URL;
};

export const startApp = async () => {
  const { default: app } = await import("../../src/app.js");
  const server = await new Promise((r) => {
    const s = app.listen(0, "127.0.0.1", () => r(s));
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  const request = async (method, path, body, { headers = {} } = {}) => {
    const res = await fetch(base + path, {
      method,
      headers: { "content-type": "application/json", ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const json = await res.json().catch(() => null);
    return { status: res.status, body: json, headers: res.headers };
  };
  return { base, request, close: () => new Promise((r) => server.close(r)) };
};

// Waits until check() is truthy (for work the server does after replying).
export const waitFor = async (check, { timeout = 2000, step = 10 } = {}) => {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    const value = await check();
    if (value) return value;
    await new Promise((r) => setTimeout(r, step));
  }
  throw new Error("waitFor: timed out");
};

// Lets background work (that should NOT happen) get its chance to run.
export const settle = (ms = 100) => new Promise((r) => setTimeout(r, ms));

// A different fake visitor IP for each call, so rate limits don't leak
// between tests: request(..., { headers: visitor() }).
let visitorCount = 0;
export const visitor = () => {
  visitorCount += 1;
  return { "x-forwarded-for": `10.0.${Math.floor(visitorCount / 250)}.${(visitorCount % 250) + 1}` };
};
