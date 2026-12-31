import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const loginHtml = await readFile(new URL("login.html", root), "utf8");
const edgeFunction = await readFile(
  new URL("supabase/functions/super-worker/index.ts", root),
  "utf8",
);

const invokeStart = loginHtml.indexOf('loginLookupClient.functions.invoke(\n              "super-worker"');
assert.notEqual(invokeStart, -1, "Login page must invoke the super-worker function.");
assert.ok(loginHtml.includes("const loginLookupClient = createClient("), "Account lookup must use a dedicated Edge Function client.");
assert.ok(loginHtml.includes("LEGACY_SUPABASE_ANON_KEY"), "Dedicated lookup client must use the legacy JWT anon key.");
assert.ok(loginHtml.includes("persistSession: false"), "Dedicated lookup client must not persist its own auth session.");
assert.ok(loginHtml.includes("loginLookupClient.functions.invoke"), "The super-worker call must not use the shared publishable-key client.");
const invokeEnd = loginHtml.indexOf("\n            );", invokeStart);
assert.notEqual(invokeEnd, -1, "Login function invocation must be closed.");
const invocation = loginHtml.slice(invokeStart, invokeEnd);
assert.match(invocation, /body:\s*\{\s*loginId\s*\}/);
assert.doesNotMatch(invocation, /password/, "Password must not be sent to the account lookup function.");
assert.match(loginHtml, /signInWithPassword/, "Supabase Auth must verify the password directly.");

assert.match(
  edgeFunction,
  /import\s+\{\s*corsHeaders\s*\}\s+from\s+"npm:@supabase\/supabase-js@2\.117\.2\/cors"/,
  "Edge Function must use the SDK-maintained CORS allow-list.",
);
assert.match(edgeFunction, /req\.method\s*===\s*"OPTIONS"/, "Edge Function must answer browser preflight.");
assert.match(edgeFunction, /\.\.\.corsHeaders/, "Every JSON response must include CORS headers.");
assert.match(edgeFunction, /\.eq\("login_id",\s*loginId\)/, "Account lookup must use login_id.");
assert.match(edgeFunction, /select\("email"\)/, "Account lookup must return only the email needed for Auth.");
assert.doesNotMatch(edgeFunction, /SUPABASE_SERVICE_ROLE_KEY[^\n]*console\.(?:log|error)/);

console.log("Login Edge Function CORS and credential-flow checks passed.");
