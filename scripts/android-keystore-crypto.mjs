import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
  scryptSync
} from "node:crypto";
import { readFileSync, writeFileSync, chmodSync } from "node:fs";

const MAGIC = Buffer.from("DOLDSIG1", "ascii");
const SALT_LENGTH = 16;
const IV_LENGTH = 12;
const TAG_LENGTH = 16;
const KEY_LENGTH = 32;
const KDF_OPTIONS = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

function deriveKey(password, salt) {
  if (typeof password !== "string" || password.length < 32) {
    throw new Error("DOLDOL_KEYSTORE_PASSWORD must contain at least 32 characters.");
  }
  return scryptSync(password, salt, KEY_LENGTH, KDF_OPTIONS);
}

export function encryptKeystoreBuffer(plain, password) {
  if (!Buffer.isBuffer(plain) || plain.length === 0) {
    throw new Error("Keystore input must be a non-empty Buffer.");
  }
  const salt = randomBytes(SALT_LENGTH);
  const iv = randomBytes(IV_LENGTH);
  const key = deriveKey(password, salt);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plain), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([MAGIC, salt, iv, tag, encrypted]);
}

export function decryptKeystoreBuffer(payload, password) {
  if (!Buffer.isBuffer(payload) || payload.length <= MAGIC.length + SALT_LENGTH + IV_LENGTH + TAG_LENGTH) {
    throw new Error("Encrypted keystore file is missing or truncated.");
  }
  if (!payload.subarray(0, MAGIC.length).equals(MAGIC)) {
    throw new Error("Encrypted keystore file has an unknown format.");
  }

  let offset = MAGIC.length;
  const salt = payload.subarray(offset, offset += SALT_LENGTH);
  const iv = payload.subarray(offset, offset += IV_LENGTH);
  const tag = payload.subarray(offset, offset += TAG_LENGTH);
  const encrypted = payload.subarray(offset);
  const key = deriveKey(password, salt);
  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]);
}

function main(argv) {
  const [mode, inputPath, outputPath] = argv;
  if (!["encrypt", "decrypt"].includes(mode) || !inputPath || !outputPath) {
    throw new Error("Usage: node scripts/android-keystore-crypto.mjs <encrypt|decrypt> <input> <output>");
  }
  const password = process.env.DOLDOL_KEYSTORE_PASSWORD;
  const input = readFileSync(inputPath);
  const output = mode === "encrypt"
    ? encryptKeystoreBuffer(input, password)
    : decryptKeystoreBuffer(input, password);
  writeFileSync(outputPath, output, { mode: 0o600 });
  try { chmodSync(outputPath, 0o600); } catch {}
  console.log(`Android signing keystore ${mode} completed.`);
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
