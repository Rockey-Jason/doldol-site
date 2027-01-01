import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const loginHtml = await readFile(new URL("login.html", root), "utf8");
const edgeFunction = await readFile(
  new URL("supabase/functions/super-worker/index.ts", root),
  "utf8",
);

const lookupStart = loginHtml.indexOf('fetch(\n              SUPABASE_URL + "/functions/v1/super-worker"');
assert.notEqual(lookupStart, -1, "Login page must call the super-worker endpoint directly.");
assert.ok(loginHtml.includes("LEGACY_SUPABASE_ANON_KEY"), "Lookup request must use the project public JWT key.");
assert.match(loginHtml, /"apikey": LEGACY_SUPABASE_ANON_KEY/);
assert.match(loginHtml, /"Authorization": "Bearer " \+ LEGACY_SUPABASE_ANON_KEY/);
assert.match(loginHtml, /body: JSON\.stringify\(\{ loginId \}\)/);
assert.match(loginHtml, /cache: "no-store"/);
assert.match(loginHtml, /AbortController/);
assert.match(loginHtml, /signInWithPassword/, "Supabase Auth must verify the password directly.");
assert.doesNotMatch(loginHtml, /loginLookupClient/, "The stale secondary SDK client must not be used.");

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
