import assert from "node:assert/strict";

const rawBase = process.env.PAGES_URL;
assert.ok(rawBase, "PAGES_URL must be supplied by the GitHub Pages deployment output");

const base = new URL(rawBase);
assert.equal(base.hostname, "rockey-jason.github.io", "Unexpected GitHub Pages hostname");
if (!base.pathname.endsWith("/")) base.pathname += "/";
assert.ok(base.pathname.startsWith("/doldol-site/"), "Unexpected GitHub Pages project path");

const gameUrl = new URL("doronium-factory/", base);
const manifestUrl = new URL("manifest.json", gameUrl);
const runtimeUrl = new URL("factory.js", gameUrl);

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

async function fetchVerified(url, label, requiredMarkers = []) {
  let lastFailure = "No response";
  for (let attempt = 1; attempt <= 12; attempt += 1) {
    try {
      const response = await fetch(url, {
        redirect: "follow",
        cache: "no-store",
        signal: AbortSignal.timeout(15000),
        headers: { "user-agent": "DoroniumFactory-Pages-Smoke/1.0" }
      });
      const body = await response.text();
      const missing = requiredMarkers.filter(marker => !body.includes(marker));
      if (response.ok && missing.length === 0) {
        console.log(`PASS ${label}: HTTP ${response.status} (${response.url})`);
        return { response, body };
      }
      lastFailure = `HTTP ${response.status}; missing markers: ${missing.join(", ") || "none"}`;
    } catch (error) {
      lastFailure = error instanceof Error ? error.message : String(error);
    }

    console.warn(`Retry ${attempt}/12 for ${label}: ${lastFailure}`);
    if (attempt < 12) await wait(5000);
  }
  throw new Error(`Published route verification failed for ${label}: ${lastFailure}`);
}

const home = await fetchVerified(base, "site homepage", ["<title", "돌이사이트"]);
assert.match(home.body, /<title[^>]*>[^<]*돌이사이트/i);

const game = await fetchVerified(gameUrl, "Doronium Factory route", [
  'id="game-root"',
  'id="main-menu"',
  'id="world-canvas"',
  'src="./factory.js'
]);
assert.match(game.body, /<title[^>]*>[^<]*도로늄 공장/i);

const manifestResult = await fetchVerified(manifestUrl, "game PWA manifest", ['"scope": "./"', '"orientation": "landscape"']);
const manifest = JSON.parse(manifestResult.body);
assert.equal(manifest.scope, "./");
assert.equal(manifest.orientation, "landscape");

await fetchVerified(runtimeUrl, "game runtime module");

console.log("PASS production Pages smoke test: homepage, factory HTML, PWA manifest and runtime module are reachable.");
