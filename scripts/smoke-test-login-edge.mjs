import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const loginHtml = await readFile(new URL("../login.html", import.meta.url), "utf8");
const projectUrl = "https://scttowfhygcpdirrekqm.supabase.co";
const functionUrl = `${projectUrl}/functions/v1/super-worker`;
const apiKey = loginHtml.match(/"(eyJ[^"]+)"/)?.[1];

assert.ok(apiKey, "Could not find the public Supabase anon key in login.html.");

const origin = "https://rockey-jason.github.io";
const requestedHeaders = [
  "authorization",
  "apikey",
  "content-type",
  "x-client-info",
  "traceparent",
  "tracestate",
  "baggage",
];

const preflight = await fetch(functionUrl, {
  method: "OPTIONS",
  headers: {
    Origin: origin,
    "Access-Control-Request-Method": "POST",
    "Access-Control-Request-Headers": requestedHeaders.join(", "),
  },
  signal: AbortSignal.timeout(20_000),
});

assert.equal(preflight.status, 200, "Login Edge Function preflight must return HTTP 200.");
assert.equal(
  preflight.headers.get("access-control-allow-origin"),
  "*",
  "Login Edge Function preflight must allow the published site origin.",
);
const allowedHeaders = (preflight.headers.get("access-control-allow-headers") || "").toLowerCase();
for (const header of requestedHeaders) {
  assert.ok(allowedHeaders.includes(header), `CORS does not allow request header: ${header}`);
}
assert.ok(
  (preflight.headers.get("access-control-allow-methods") || "").toUpperCase().includes("POST"),
  "CORS must allow POST requests.",
);

const response = await fetch(functionUrl, {
  method: "POST",
  headers: {
    Origin: origin,
    apikey: apiKey,
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
    "X-Client-Info": "supabase-js/2.117.2; runtime=web",
  },
  body: JSON.stringify({ loginId: "__DORI_PROBE_2027__" }),
  signal: AbortSignal.timeout(20_000),
});

assert.equal(response.status, 401, "A validly authenticated unknown login ID should reach account lookup and return the generic credential error.");
assert.equal(
  response.headers.get("access-control-allow-origin"),
  "*",
  "JSON error responses must also include CORS headers.",
);
const payload = await response.json();
assert.equal(payload.success, false);
assert.match(payload.message, /아이디 또는 비밀번호/);
assert.ok(typeof payload.message === "string" && payload.message.length > 0);

// A syntactically valid but unknown email must reach the email-lookup branch.
const emailResponse = await fetch(functionUrl, {
  method: "POST",
  headers: {
    Origin: origin,
    apikey: apiKey,
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
    "X-Client-Info": "supabase-js/2.117.2; runtime=web",
  },
  body: JSON.stringify({ loginId: "__DORI_PROBE_2027__@example.invalid" }),
  signal: AbortSignal.timeout(20_000),
});
assert.equal(emailResponse.status, 401, "Unknown email lookup must reach account lookup and return the generic credential error.");
const emailPayload = await emailResponse.json();
assert.equal(emailPayload.success, false);
assert.match(emailPayload.message, /아이디 또는 비밀번호/);

console.log("Live login Edge Function CORS, ID lookup and email lookup smoke tests passed.");
