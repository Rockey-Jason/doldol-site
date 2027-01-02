import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const loginHtml = await readFile(new URL("login.html", root), "utf8");
const signupHtml = await readFile(new URL("signin.html", root), "utf8");
const edgeFunction = await readFile(
  new URL("supabase/functions/super-worker/index.ts", root),
  "utf8",
);
const authMigration = await readFile(
  new URL("supabase/migrations/20270101020000_harden_dori_login_id_uniqueness.sql", root),
  "utf8",
);

const lookupStart = loginHtml.indexOf('SUPABASE_URL + "/functions/v1/super-worker"');
assert.notEqual(lookupStart, -1, "Username login must call the super-worker endpoint.");
assert.ok(loginHtml.includes("async function lookupEmailForLogin(loginId)"), "Username lookup must use the bounded network retry helper.");
assert.ok(loginHtml.includes('"apikey": SUPABASE_PUBLISHABLE_KEY'), "Function requests must use the active publishable API key.");
assert.match(loginHtml, /const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_[^"]+"/, "Login must use the active publishable API key format.");
assert.match(loginHtml, /attempt < maxAttempts/, "Username lookup must have a bounded retry count.");
assert.ok(loginHtml.includes('const email = loginId.includes("@")'), "Email login must bypass the username lookup endpoint.");
assert.match(loginHtml, /LoginLookupTimeoutError/, "Lookup timeout must be distinguishable from credential errors.");
assert.match(loginHtml, /아이디 조회 서버에 연결하지 못했습니다/, "Lookup network errors must explain the failed stage.");
assert.match(loginHtml, /인증 서버에 연결하지 못했습니다/, "Auth network errors must explain the failed stage.");
assert.ok(loginHtml.includes("LEGACY_SUPABASE_ANON_KEY"), "Lookup request must use the project public JWT key.");
assert.match(loginHtml, /"apikey": LEGACY_SUPABASE_ANON_KEY/);
assert.match(loginHtml, /"Authorization": "Bearer " \+ LEGACY_SUPABASE_ANON_KEY/);
assert.match(loginHtml, /body: JSON\.stringify\(\{ loginId \}\)/);
assert.match(loginHtml, /cache: "no-store"/);
assert.match(loginHtml, /AbortController/);
assert.match(loginHtml, /signInWithPassword/, "Supabase Auth must verify the password directly.");
assert.match(loginHtml, /\.trim\(\)\s*\.toLowerCase\(\)/, "Login IDs must be normalized before lookup.");
assert.match(signupHtml, /getElementById\("id"\)\.value\.trim\(\)\.toLowerCase\(\)/, "Signup IDs must be normalized before creation.");
assert.match(edgeFunction, /loginId[\s\S]{0,180}\.trim\(\)\.toLowerCase\(\)/, "Server lookup must normalize IDs too.");
assert.match(authMigration, /users_login_id_casefold_key/, "Database must enforce case-insensitive ID uniqueness.");
assert.match(authMigration, /create or replace function public\.ensure_dori_site_user_profile/, "Signup profile trigger must be hardened.");
assert.doesNotMatch(authMigration, /exception when unique_violation/i, "Duplicate IDs must not silently create profiles with NULL login IDs.");
assert.match(signupHtml, /getElementById\("email"\)\.value\.trim\(\)\.toLowerCase\(\)/, "Signup email must be normalized.");
assert.match(signupHtml, /try \{\s*const \{ error: authError \} = await supabase\.auth\.signUp/, "Signup request must be protected by try/catch.");
assert.match(signupHtml, /finally \{\s*signupButton\.disabled = false;/, "Signup button must always be restored.");
assert.doesNotMatch(signupHtml, /console\.log\(email\)/, "Signup must not log personal email addresses.");
assert.doesNotMatch(loginHtml, /loginLookupClient/, "The stale secondary SDK client must not be used.");

assert.match(
  edgeFunction,
  /import\s+\{\s*corsHeaders\s*\}\s+from\s+"npm:@supabase\/supabase-js@2\.117\.2\/cors"/,
  "Edge Function must use the SDK-maintained CORS allow-list.",
);
assert.match(edgeFunction, /req\.method\s*===\s*"OPTIONS"/, "Edge Function must answer browser preflight.");
assert.match(edgeFunction, /\.\.\.corsHeaders/, "Every JSON response must include CORS headers.");
assert.match(edgeFunction, /\.eq\("login_id",\s*loginId\)/, "Account lookup must use login_id.");
assert.match(edgeFunction, /const isEmailLogin = loginId\.includes\("@"/, "Login lookup must recognize email sign-in.");
assert.match(edgeFunction, /\.eq\("email",\s*loginId\)/, "Legacy accounts without login IDs must be able to look up by email.");
assert.match(loginHtml, /maxlength="254"/, "Login input must support full email addresses.");
assert.match(loginHtml, /아이디 또는 가입 이메일을 입력하세요/, "Login UI must explain email fallback.");
assert.match(edgeFunction, /select\("email"\)/, "Account lookup must return only the email needed for Auth.");
assert.doesNotMatch(edgeFunction, /SUPABASE_SERVICE_ROLE_KEY[^\n]*console\.(?:log|error)/);

console.log("Login Edge Function CORS and credential-flow checks passed.");
