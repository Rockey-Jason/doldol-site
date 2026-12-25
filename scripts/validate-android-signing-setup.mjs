import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { encryptKeystoreBuffer, decryptKeystoreBuffer } from "./android-keystore-crypto.mjs";

const workflow = readFileSync(
  new URL("../.github/workflows/setup-doldol-android-signing.yml", import.meta.url),
  "utf8"
);
const build = readFileSync(
  new URL("../.github/workflows/build-doldol-android.yml", import.meta.url),
  "utf8"
);
const crypto = readFileSync(
  new URL("./android-keystore-crypto.mjs", import.meta.url),
  "utf8"
);

assert.match(workflow, /workflow_dispatch:/);
assert.match(workflow, /actions: write/);
assert.ok(workflow.includes("gh workflow run build-doldol-android.yml --ref main"));
assert.match(workflow, /github\.ref == 'refs\/heads\/main'/);
assert.match(workflow, /secrets\.DOLDOL_KEYSTORE_PASSWORD/);
assert.match(workflow, /keytool -genkeypair/);
assert.match(workflow, /doldol-upload-keystore\.jks\.enc/);
assert.match(workflow, /node scripts\/android-keystore-crypto\.mjs encrypt/);
assert.match(workflow, /An encrypted signing key already exists/);
assert.match(workflow, /git push origin HEAD:main/);
assert.match(workflow, /Clean temporary signing material/);
assert.doesNotMatch(workflow, /DOLDOL_SETUP_TOKEN|DOLDOL_KEYSTORE_BASE64|upload-artifact/);
assert.match(crypto, /aes-256-gcm/);
assert.match(crypto, /scryptSync/);
assert.match(crypto, /setAuthTag/);
assert.match(build, /android-keystore-crypto\.mjs decrypt/);
assert.match(build, /secrets\.DOLDOL_KEYSTORE_PASSWORD/);
assert.doesNotMatch(build, /secrets\.DOLDOL_KEYSTORE_BASE64|secrets\.DOLDOL_KEY_ALIAS|secrets\.DOLDOL_KEY_PASSWORD/);

const sample = Buffer.from("Doldol signing key round-trip test");
const password = "local-test-only-password-0123456789-ABCD";
const encrypted = encryptKeystoreBuffer(sample, password);
assert.ok(!encrypted.includes(sample));
assert.deepEqual(decryptKeystoreBuffer(encrypted, password), sample);
assert.throws(() => decryptKeystoreBuffer(encrypted, password + "-wrong"));
assert.throws(() => encryptKeystoreBuffer(sample, "short"));
assert.throws(() => decryptKeystoreBuffer(Buffer.from("invalid"), password));

console.log("Android signing setup workflow and authenticated encryption validation passed.");
