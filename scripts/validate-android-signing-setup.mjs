import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const workflow = readFileSync(
  new URL("../.github/workflows/setup-doldol-android-signing.yml", import.meta.url),
  "utf8"
);
const build = readFileSync(
  new URL("../.github/workflows/build-doldol-android.yml", import.meta.url),
  "utf8"
);

assert.match(workflow, /workflow_dispatch:/);
assert.match(workflow, /github\.ref == 'refs\/heads\/main'/);
assert.match(workflow, /secrets\.DOLDOL_SETUP_TOKEN/);
assert.match(workflow, /secrets\.DOLDOL_KEYSTORE_PASSWORD/);
assert.match(workflow, /keytool -genkeypair/);
assert.match(workflow, /-storetype JKS/);
assert.match(workflow, /crypto_box_seal/);
assert.match(workflow, /actions\/secrets\/public-key/);
assert.match(workflow, /DOLDOL_KEYSTORE_BASE64/);
assert.match(workflow, /DOLDOL_KEY_ALIAS/);
assert.match(workflow, /DOLDOL_KEY_PASSWORD/);
assert.match(workflow, /Refusing to replace it/);
assert.match(workflow, /DELETE/);
assert.match(workflow, /Clean temporary signing material/);
assert.doesNotMatch(workflow, /upload-artifact/);
assert.match(build, /secrets\.DOLDOL_KEYSTORE_BASE64/);
assert.match(build, /secrets\.DOLDOL_KEYSTORE_PASSWORD/);
assert.match(build, /secrets\.DOLDOL_KEY_ALIAS/);
assert.match(build, /secrets\.DOLDOL_KEY_PASSWORD/);

console.log("Android signing setup workflow validation passed.");
