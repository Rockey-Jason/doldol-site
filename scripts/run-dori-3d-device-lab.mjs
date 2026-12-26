import { chromium, firefox, webkit } from "playwright";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { extname, resolve, sep } from "node:path";

const ROOT = resolve(process.cwd());
const OUTPUT = resolve(ROOT, "artifacts/device-lab");
const PORT = 4179;
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".glb": "model/gltf-binary",
  ".png": "image/png",
  ".svg": "image/svg+xml"
};

const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url || "/", "http://127.0.0.1:" + PORT);
    const decoded = decodeURIComponent(url.pathname);
    const relative = decoded === "/" ? "/index.html" : decoded;
    const filename = resolve(ROOT, "." + relative);
    if (filename !== ROOT && !filename.startsWith(ROOT + sep)) {
      response.writeHead(403).end("Forbidden");
      return;
    }
    const data = await readFile(filename);
    response.writeHead(200, {
      "Content-Type": MIME[extname(filename).toLowerCase()] || "application/octet-stream",
      "Cache-Control": "no-store",
      "Access-Control-Allow-Origin": "*",
      "Content-Length": data.byteLength
    });
    response.end(data);
  } catch (error) {
    response.writeHead(error.code === "ENOENT" ? 404 : 500).end(error.code || "Internal Server Error");
  }
});

await mkdir(OUTPUT, { recursive: true });
await new Promise((resolveListen, reject) => {
  server.once("error", reject);
  server.listen(PORT, "127.0.0.1", resolveListen);
});

const matrix = [
  { name: "desktop-1440", viewport: { width: 1440, height: 900 }, dpr: 1 },
  { name: "mobile-393", viewport: { width: 393, height: 852 }, dpr: 2 }
];
const browsers = [
  { name: "chromium", type: chromium },
  { name: "firefox", type: firefox },
  { name: "webkit", type: webkit }
];
const results = [];
let failureCount = 0;

try {
  for (const browserConfig of browsers) {
    let browser;
    try {
      browser = await browserConfig.type.launch({
        headless: true,
        ...(browserConfig.name === "chromium" ? {
          args: [
            "--enable-webgl",
            "--ignore-gpu-blocklist",
            "--use-gl=angle",
            "--use-angle=swiftshader",
            "--disable-dev-shm-usage"
          ]
        } : {})
      });
    } catch (error) {
      const failure = { browser: browserConfig.name, launchError: String(error) };
      results.push(failure);
      console.error("[DEVICE LAB FAIL]", JSON.stringify(failure));
      failureCount++;
      continue;
    }

    for (const item of matrix) {
      let context;
      let page;
      try {
        context = await browser.newContext({
          viewport: item.viewport,
          deviceScaleFactor: item.dpr,
          ...(browserConfig.name !== "firefox" && item.name.startsWith("mobile") ? {
            isMobile: true,
            hasTouch: true
          } : {})
        });
        page = await context.newPage();
        const pageErrors = [];
        page.on("pageerror", error => pageErrors.push(String(error)));
        const url = "http://127.0.0.1:" + PORT + "/dori-3d-device-check.html?ci=1";
        const response = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });
        assert.equal(response?.status(), 200, "diagnostic page must load successfully");
        await page.waitForFunction(
          () => window.__DORI_DEVICE_LAB_DONE === true,
          null,
          { timeout: 65000 }
        );
        const report = await page.evaluate(() => window.DoriDeviceLab.getReport());
        assert.equal(report.assets.doriGlbHttpOk, true, "the generated Dori GLB must be served from assets/models");
        assert.equal(report.layout.horizontalOverflow, false, "diagnostic layout must not overflow horizontally");
        assert.ok(report.layout.stageWidth > 0 && report.layout.stageHeight > 0, "preview stage must have a measurable size");
        assert.ok(report.benchmark && report.benchmark.durationMs >= 1000, "benchmark must complete");
        assert.ok(report.benchmark.averageFps > 1, "requestAnimationFrame benchmark must produce frames");
        if (report.webgl.supported) {
          assert.equal(report.assets.doriGlbLoaded, true,
            browserConfig.name + " WebGL must load the Blender GLB model when a context is available");
        }
        if (pageErrors.length) {
          throw new Error("Unhandled browser page errors: " + pageErrors.join(" | "));
        }

        const entry = {
          browser: browserConfig.name,
          viewport: item.name,
          viewportSize: item.viewport,
          report,
          pageErrors
        };
        results.push(entry);
        const screenshot = path.join(OUTPUT, browserConfig.name + "-" + item.name + ".png");
        await page.screenshot({ path: screenshot, fullPage: true });
        console.log("[DEVICE LAB PASS]", JSON.stringify({
          browser: entry.browser,
          viewport: entry.viewport,
          webgl: report.webgl.supported,
          glbHttp: report.assets.doriGlbHttpOk,
          glbRendered: report.assets.doriGlbLoaded,
          fps: Number(report.benchmark.averageFps.toFixed(1)),
          overflow: report.layout.horizontalOverflow
        }));
      } catch (error) {
        const failure = {
          browser: browserConfig.name,
          viewport: item.name,
          error: String(error),
          pageErrors: page ? await page.evaluate(() => window.DoriDeviceLab?.getReport?.().runtimeErrors || []).catch(() => []) : []
        };
        results.push(failure);
        console.error("[DEVICE LAB FAIL]", JSON.stringify(failure));
        failureCount++;
      } finally {
        await context?.close().catch(() => {});
      }
    }
    await browser.close().catch(() => {});
  }
} finally {
  await new Promise(resolveClose => server.close(resolveClose));
}

const summary = {
  schema: "dori-3d-cross-browser-ci-v1",
  createdAt: new Date().toISOString(),
  environment: "GitHub Actions headless browser simulation; not physical device testing",
  browserCount: browsers.length,
  viewportCount: matrix.length,
  testCount: results.length,
  passed: results.length - failureCount,
  failed: failureCount,
  results
};
await writeFile(path.join(OUTPUT, "summary.json"), JSON.stringify(summary, null, 2));
console.log("DORI_3D_DEVICE_LAB_SUMMARY", JSON.stringify({
  passed: summary.passed,
  failed: summary.failed,
  report: "artifacts/device-lab/summary.json"
}));
if (failureCount) process.exitCode = 1;
