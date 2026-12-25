import crypto from "node:crypto";
import fs from "node:fs";

const file = "doronium-factory/factory.js";
const source = fs.readFileSync(file, "utf8");
const digest = crypto.createHash("sha256").update(source, "utf8").digest("hex");
const violations = [...source.matchAll(/service_role/gi)].map(match => match.index);

console.log(
  "Client source security scan:",
  JSON.stringify({
    file,
    bytes: Buffer.byteLength(source, "utf8"),
    sha256: digest,
    forbiddenReferenceCount: violations.length
  })
);

if (violations.length > 0) {
  console.error("Server-only service-role references are not permitted in browser code.");
  process.exitCode = 1;
} else {
  console.log("Client source security scan passed.");
}
