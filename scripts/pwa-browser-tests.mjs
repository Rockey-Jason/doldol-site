import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, firefox, webkit } from "playwright";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUTPUT = process.env.PWA_ARTIFACT_DIR || path.join(ROOT, "artifacts", "pwa-browser");
fs.mkdirSync(OUTPUT, { recursive: true });

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/manifest+json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".glb": "model/gltf-binary",
  ".gz": "application/gzip",
  ".b64": "text/plain; charset=utf-8",
  ".txt": "text/plain; charset=utf-8"
};

function createStaticServer() {
  const server = http.createServer((request, response) => {
    if (!["GET", "HEAD"].includes(request.method || "GET")) {
      response.writeHead(405).end("Method not allowed");
      return;
    }

    let pathname;
    try {
      pathname = decodeURIComponent(new URL(request.url || "/", "http://localhost").pathname);
    } catch {
      response.writeHead(400).end("Bad request");
      return;
    }

    if (pathname === "/") pathname = "/index.html";
    const target = path.resolve(ROOT, "." + pathname);
    if (target !== ROOT && !target.startsWith(ROOT + path.sep)) {
      response.writeHead(403).end("Forbidden");
      return;
    }

    let filePath = target;
    try {
      if (fs.statSync(filePath).isDirectory()) filePath = path.join(filePath, "index.html");
      const stat = fs.statSync(filePath);
      if (!stat.isFile()) throw new Error("Not a file");
      response.writeHead(200, {
        "Content-Type": MIME[path.extname(filePath).toLowerCase()] || "application/octet-stream",
        "Content-Length": stat.size,
        "Cache-Control": "no-store",
        "Service-Worker-Allowed": "/"
      });
      if (request.method === "HEAD") response.end();
      else fs.createReadStream(filePath).pipe(response);
    } catch {
      response.writeHead(404).end("Not found");
    }
  });

  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      resolve({
        server,
        url: "http://127.0.0.1:" + address.port + "/"
      });
    });
  });
}

async function assertPwaShell(page, label) {
  const base = new URL(BASE_URL);
  const manifestUrl = new URL("manifest.json", BASE_URL).href;
  const installerUrl = new URL("js/pwa-install.js?v=20261231-browser-native-install-3", BASE_URL).href;
  const workerUrl = new URL("sw.js", BASE_URL).href;
  const scopeUrl = BASE_URL.endsWith("/") ? BASE_URL : BASE_URL + "/";
  const harness = "<!doctype html><html lang=\"ko\"><head>" +
    "<meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">" +
    "<meta name=\"theme-color\" content=\"#000033\">" +
    "<link rel=\"manifest\" href=\"" + manifestUrl + "\">" +
    "<title>돌이사이트 PWA 설치 검증</title>" +
    "<style>body{margin:0;padding:24px;background:#071326;color:#eef3ff;font:16px sans-serif}" +
    ".인증영역{display:flex;gap:8px;align-items:center;flex-wrap:wrap}button{font:inherit}</style>" +
    "</head><body><main><h1>돌이사이트 PWA 설치 검증</h1>" +
    "<div class=\"인증영역\"><button type=\"button\">로그인</button></div></main>" +
    "<script src=\"" + installerUrl + "\" defer></script>" +
    "<script>window.addEventListener('load',function(){navigator.serviceWorker.register(" +
    JSON.stringify(workerUrl) + ",{scope:" + JSON.stringify(scopeUrl) +
    "}).catch(function(error){window.__doriWorkerError=String(error);});});</script>" +
    "</body></html>";

  const basePath = base.pathname;
  await page.route("**/*", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (request.isNavigationRequest() && url.origin === base.origin && url.pathname === basePath) {
      await route.fulfill({ status: 200, contentType: "text/html; charset=utf-8", body: harness });
      return;
    }
    await route.continue();
  });

  const response = await page.goto(BASE_URL, { waitUntil: "domcontentloaded", timeout: 30000 });
  assert.ok(response && response.ok(), label + ": PWA install test page did not load successfully");

  await page.locator("#doriPwaInstallButton").waitFor({ state: "visible", timeout: 15000 });
  const manifest = await page.evaluate(async () => {
    const link = document.querySelector('link[rel="manifest"]');
    if (!link) throw new Error("Manifest link is missing");
    const response = await fetch(link.href, { cache: "no-store" });
    if (!response.ok) throw new Error("Manifest fetch failed: " + response.status);
    return response.json();
  });

  assert.equal(manifest.name, "돌이사이트", label + ": PWA name mismatch");
  assert.equal(manifest.display, "standalone", label + ": PWA must launch standalone");
  assert.ok(manifest.start_url && manifest.scope, label + ": PWA start_url/scope missing");
  assert.ok(Array.isArray(manifest.icons) && manifest.icons.length > 0,
    label + ": PWA launcher icons are missing");

  for (const required of [
    { size: "192x192", width: 192, height: 192 },
    { size: "512x512", width: 512, height: 512 }
  ]) {
    const icon = manifest.icons.find(item =>
      item.type === "image/png" &&
      String(item.sizes || "").split(/\s+/).includes(required.size) &&
      String(item.purpose || "any").split(/\s+/).includes("any")
    );
    assert.ok(icon, label + ": required " + required.size + " install icon is missing");
    const dimensions = await page.evaluate(async (src) => {
      const image = new Image();
      image.src = new URL(src, document.baseURI).href;
      await image.decode();
      return [image.naturalWidth, image.naturalHeight];
    }, icon.src);
    assert.deepEqual(dimensions, [required.width, required.height],
      label + ": required PWA icon dimensions do not match " + required.size);
  }

  await page.waitForFunction(() => !!navigator.serviceWorker?.controller, { timeout: 60000 }).catch(async () => {
    await page.evaluate(async () => {
      const registrations = await navigator.serviceWorker.getRegistrations();
      if (!registrations.length) throw new Error("No PWA service worker registration found");
    });
  });
  const workerScript = await page.evaluate(async () => {
    const registrations = await navigator.serviceWorker.getRegistrations();
    const registration = registrations.find(item => item.active || item.installing || item.waiting);
    return registration?.active?.scriptURL ||
      registration?.installing?.scriptURL ||
      registration?.waiting?.scriptURL ||
      null;
  });
  assert.ok(workerScript && workerScript.endsWith("/sw.js"),
    label + ": PWA service worker was not registered");

  const bounds = await page.locator("#doriPwaInstallButton").boundingBox();
  assert.ok(bounds && bounds.width > 0 && bounds.height > 0,
    label + ": PWA install control has no visible layout box");
  const viewport = page.viewportSize();
  assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= viewport.width + 1,
    label + ": PWA install control overflows the viewport");

  await page.screenshot({ path: path.join(OUTPUT, label + "-pwa-home.png"), fullPage: false });
  return manifest;
}

async function testChromiumInstallPrompt() {
  const browser = await chromium.launch({ headless: true });
  try {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 850 },
      serviceWorkers: "allow"
    });
    const page = await context.newPage();
    await assertPwaShell(page, "chromium-desktop");
    assert.equal(await page.locator("#doriAndroidWidgetLink").count(), 0,
      "Desktop Chromium must not show the Android-only widget app action");

    // Chromium exposes beforeinstallprompt only when the browser considers the
    // PWA installable. Simulate the event to exercise the production handler
    // and acceptance path deterministically in CI.
    await page.evaluate(() => {
      const event = new Event("beforeinstallprompt", { cancelable: true });
      Object.defineProperty(event, "prompt", {
        value: async () => { window.__doriPwaPromptCalled = true; }
      });
      Object.defineProperty(event, "userChoice", {
        value: Promise.resolve({ outcome: "accepted", platform: "web" })
      });
      window.dispatchEvent(event);
    });

    const button = page.locator("#doriPwaInstallButton");
    assert.equal(await button.textContent(), "돌이사이트 앱 설치",
      "Chromium: native install prompt event was not accepted by the page handler");
    await button.click();
    await page.waitForFunction(() =>
      window.__doriPwaPromptCalled === true &&
      document.querySelector("#doriPwaInstallButton")?.hidden === true &&
      document.querySelector("#doriPwaInstallButton")?.dataset.installState === "accepted" &&
      document.querySelector("#doriPwaInstallGuide")?.getAttribute("aria-hidden") === "true"
    );
    await context.close();
    console.log("PASS Chromium desktop: manifest, service worker, responsive install control and native-prompt acceptance handler.");
  } finally {
    await browser.close();
  }
}

async function testFirefoxFallback() {
  const browser = await firefox.launch({ headless: true });
  try {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      serviceWorkers: "allow"
    });
    const page = await context.newPage();
    await assertPwaShell(page, "firefox-mobile-viewport");

    await page.locator("#doriPwaInstallButton").click();
    const guide = page.locator("#doriPwaInstallGuide");
    await guide.waitFor({ state: "visible" });
    const guidance = await page.locator("#doriPwaGuideText").textContent();
    assert.match(guidance, /Chrome 또는 Edge/,
      "Firefox: unsupported native prompt must provide a supported browser fallback");
    await page.screenshot({ path: path.join(OUTPUT, "firefox-install-guidance.png") });
    await context.close();
    console.log("PASS Firefox mobile viewport: PWA shell and manual supported-browser guidance.");
  } finally {
    await browser.close();
  }
}

async function testSafariIosGuidance() {
  const browser = await webkit.launch({ headless: true });
  try {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
      serviceWorkers: "allow"
    });
    await context.addInitScript(() => {
      Object.defineProperty(navigator, "platform", { configurable: true, get: () => "iPhone" });
      Object.defineProperty(navigator, "maxTouchPoints", { configurable: true, get: () => 5 });
    });
    const page = await context.newPage();
    await assertPwaShell(page, "webkit-ios-viewport");

    await page.locator("#doriPwaInstallButton").click();
    await page.locator("#doriPwaInstallGuide").waitFor({ state: "visible" });
    const guidance = await page.locator("#doriPwaGuideText").textContent();
    assert.match(guidance, /Safari.*공유 버튼.*홈 화면에 추가/,
      "Safari iOS: install guidance must direct the user to Share > Add to Home Screen");
    await page.screenshot({ path: path.join(OUTPUT, "safari-ios-install-guidance.png") });
    await context.close();
    console.log("PASS Safari/WebKit iPhone profile: PWA shell and iOS Add to Home Screen guidance.");
  } finally {
    await browser.close();
  }
}

async function testGlobalProfileLayout() {
  const browser = await chromium.launch({ headless: true });
  try {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: false,
      hasTouch: true,
      serviceWorkers: "allow"
    });

    // Serve a small page fixture at the real route paths. Loading the full profile studio
    // also boots its support/community integrations and makes this isolated layout test
    // depend on unrelated network and backend availability.
    const profileStyleUrl = new URL("css/dori-global-profile.css?v=20261231-global-profile-1", BASE_URL).href;
    const profileFrameStyleUrl = new URL("css/dori-profile-frame.css?v=20261114-frame-geometry-1", BASE_URL).href;
    const profileScriptUrl = new URL("js/dori-global-profile.js?v=20261231-global-profile-auth-nav-2", BASE_URL).href;
    const profileFixture = `<!doctype html>
      <html lang="ko"><head>
        <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
        <link rel="stylesheet" href="${profileStyleUrl}" data-dori-global-profile-style>
        <link rel="stylesheet" href="${profileFrameStyleUrl}" data-dori-profile-frame-style>
      </head><body>
        <main style="min-width:320px;min-height:900px;padding:24px">Global profile layout test fixture</main>
        <script>
          window.doriSupabase = {
            auth: {
              getSession: async () => ({ data: { session: null }, error: null }),
              onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } })
            }
          };
        </script>
        <script src="${profileScriptUrl}"></script>
      </body></html>`;
    await context.route(url => new RegExp("(?:^|/)(?:dori-profile[.]html|gamepage[.]html|dori-world/vip-lounge[.]html|dori-throw[.]html|doronium-factory/?|dori-life[.]html)$", "i").test(new URL(url).pathname),
      route => route.fulfill({ status: 200, contentType: "text/html; charset=utf-8", body: profileFixture }));

    const page = await context.newPage();
    await page.goto(new URL("dori-profile.html", BASE_URL).href, { waitUntil: "domcontentloaded", timeout: 15000 });
    const trigger = page.locator("#dori-global-profile-root .dori-global-profile-trigger");
    await trigger.waitFor({ state: "visible", timeout: 10000 });

    // Force both axes to scroll in the test fixture; fixed profile coordinates must not move.
    await page.evaluate(() => {
      const extent = document.createElement("div");
      extent.setAttribute("aria-hidden", "true");
      extent.style.cssText = "width:1600px;height:1600px;visibility:hidden;pointer-events:none;";
      document.body.appendChild(extent);
      const scrollingElement = document.scrollingElement || document.documentElement;
      document.documentElement.style.setProperty("scroll-behavior", "auto", "important");
      document.body.style.setProperty("scroll-behavior", "auto", "important");
      scrollingElement.scrollLeft = 180;
      scrollingElement.scrollTop = 260;
    });
    await page.waitForTimeout(120);
    const scroll = await page.evaluate(() => {
      const root = document.documentElement;
      const body = document.body;
      return {
        x: Math.max(window.scrollX, root.scrollLeft, body.scrollLeft),
        y: Math.max(window.scrollY, root.scrollTop, body.scrollTop),
        width: root.scrollWidth,
        height: root.scrollHeight
      };
    });
    assert.ok(scroll.x > 0 && scroll.y > 0,
      "Profile fixture must exercise horizontal and vertical scrolling: " + JSON.stringify(scroll));
    const mobilePosition = await trigger.boundingBox();
    assert.ok(mobilePosition && mobilePosition.width === 52 && mobilePosition.height === 52,
      "Mobile profile trigger must use the compact 52px size.");
    assert.ok(Math.abs(mobilePosition.x + mobilePosition.width - 378) < 2 && Math.abs(mobilePosition.y - 12) < 2,
      "Mobile profile trigger must remain anchored to the safe-area viewport corner after scrolling.");

    await trigger.click();
    const mobileMenu = page.locator("#dori-global-profile-root .dori-global-profile-menu");
    await mobileMenu.waitFor({ state: "visible" });
    const mobileMenuBounds = await mobileMenu.boundingBox();
    assert.ok(mobileMenuBounds && mobileMenuBounds.width <= 301 && mobileMenuBounds.width <= 390 - 32,
      "Mobile profile popup must be reduced and remain inside the viewport.");
    assert.ok(mobileMenuBounds.x >= 0 && mobileMenuBounds.x + mobileMenuBounds.width <= 390,
      "Mobile profile popup must not overflow horizontally.");

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(new URL("dori-profile.html", BASE_URL).href, { waitUntil: "domcontentloaded", timeout: 15000 });
    await trigger.waitFor({ state: "visible", timeout: 10000 });
    const desktopAvatar = await trigger.boundingBox();
    assert.ok(desktopAvatar && desktopAvatar.width === 58 && desktopAvatar.height === 58,
      "Desktop profile trigger must retain its full 58px size.");
    await trigger.click();
    const desktopMenu = page.locator("#dori-global-profile-root .dori-global-profile-menu");
    await desktopMenu.waitFor({ state: "visible" });
    const desktopMenuBounds = await desktopMenu.boundingBox();
    assert.ok(desktopMenuBounds && desktopMenuBounds.width >= 330,
      "Desktop profile popup must retain its larger layout.");

    for (const route of ["gamepage.html", "dori-world/vip-lounge.html", "dori-throw.html", "doronium-factory/"]) {
      await page.goto(new URL(route, BASE_URL).href, { waitUntil: "domcontentloaded", timeout: 15000 });
      await page.waitForTimeout(120);
      assert.equal(await page.locator("#dori-global-profile-root").count(), 0,
        "The global profile must stay hidden in game and lounge route: " + route);
    }

    await page.goto(new URL("dori-life.html", BASE_URL).href, { waitUntil: "domcontentloaded", timeout: 15000 });
    await page.locator("#dori-global-profile-root .dori-global-profile-trigger").waitFor({ state: "visible", timeout: 10000 });

    // Verify account navigation only after layout and excluded-route assertions.
    // The destination may contain slow third-party resources, so wait for the
    // navigation commit rather than the full load event.
    await page.goto(new URL("dori-profile.html", BASE_URL).href, { waitUntil: "domcontentloaded", timeout: 15000 });
    const navigationTrigger = page.locator("#dori-global-profile-root .dori-global-profile-trigger");
    await navigationTrigger.waitFor({ state: "visible", timeout: 10000 });
    await navigationTrigger.click();
    const navigationMenu = page.locator("#dori-global-profile-root .dori-global-profile-menu");
    await navigationMenu.waitFor({ state: "visible" });
    const mobileLoginLink = navigationMenu.locator(".dori-global-profile-auth a").first();
    const expectedLoginUrl = new URL("login.html", BASE_URL).href;
    assert.equal(await mobileLoginLink.getAttribute("href"), expectedLoginUrl,
      "Logged-out profile must link to the correct site login route.");
    assert.equal(await mobileLoginLink.getAttribute("data-no-transition"), "true",
      "Profile login must bypass the global page-transition handler.");
    await Promise.all([
      page.waitForURL(url => url.href === expectedLoginUrl, {
        timeout: 10000,
        waitUntil: "commit"
      }),
      mobileLoginLink.click()
    ]);
    assert.equal(page.url(), expectedLoginUrl,
      "Clicking the profile login link must navigate to login.html.");

    console.log("PASS global profile: fixed layout, correct auth route, desktop/mobile sizing and excluded game routes.");
    await context.close();
  } finally {
    await browser.close();
  }
}

async function testAndroidWidgetRoute() {
  const browser = await chromium.launch({ headless: true });
  try {
    const context = await browser.newContext({
      viewport: { width: 393, height: 852 },
      isMobile: true,
      hasTouch: true,
      userAgent: "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
      serviceWorkers: "allow"
    });
    const page = await context.newPage();
    await assertPwaShell(page, "android-chromium-mobile");

    const widgetButton = page.locator("#doriAndroidWidgetLink");
    await widgetButton.waitFor({ state: "visible" });
    assert.equal(await widgetButton.textContent(), "Android 위젯 앱 안내");
    assert.equal(await widgetButton.getAttribute("href"), "./android-install.html",
      "Android widget app information must open the dedicated verification guide, not an install intent.");
    const config = await page.evaluate(async () =>
      fetch("android-store-config.json", { cache: "no-store" }).then(response => response.json())
    );
    assert.equal(config.applicationId, "com.rockey.doldolsite");
    assert.equal(config.googlePlayEnabled, false,
      "The app must not link to a store listing before it is actually published");
    assert.equal(config.googlePlayUrl,
      "https://play.google.com/store/apps/details?id=com.rockey.doldolsite");
    await page.screenshot({ path: path.join(OUTPUT, "android-widget-install-entry.png") });
    await context.close();
    console.log("PASS Android Chrome mobile profile: separate native widget-app entry and safe unpublished-store gate.");
  } finally {
    await browser.close();
  }
}

async function testWebWidgetDashboard() {
  const browser = await chromium.launch({ headless: true });
  try {
    const context = await browser.newContext({
      viewport: { width: 393, height: 852 },
      isMobile: true,
      hasTouch: true,
      serviceWorkers: "allow"
    });
    const page = await context.newPage();
    const failures = [];
    page.on("pageerror", error => failures.push(String(error)));
    const response = await page.goto(new URL("web-widgets.html", BASE_URL).href, {
      waitUntil: "domcontentloaded",
      timeout: 30000
    });
    assert.ok(response && response.ok(), "Web widget dashboard must return HTTP 200");
    await page.getByRole("heading", { name: "돌이사이트 웹 위젯" }).waitFor({ state: "visible" });

    const calendarFrame = page.frameLocator('iframe[title="로키 캘린더 웹 위젯"]');
    await calendarFrame.locator("#emptyState strong").waitFor({ state: "visible", timeout: 20000 });
    assert.equal(
      await calendarFrame.locator("#emptyState strong").textContent(),
      "로그인이 필요해요.",
      "Calendar iframe must keep its own login state and show an in-frame sign-in card."
    );
    const calendarLogin = calendarFrame.locator("#emptyState a");
    assert.equal(await calendarLogin.getAttribute("target"), "_top");
    assert.equal(await calendarLogin.getAttribute("href"), "./login.html");

    const newsFrame = page.frameLocator('iframe[title="돌이신문 웹 위젯"]');
    await newsFrame.locator("#신문목록 .empty-state strong").waitFor({ state: "visible", timeout: 20000 });
    assert.equal(
      await newsFrame.locator("#신문목록 .empty-state strong").textContent(),
      "로그인이 필요해요.",
      "Newspaper iframe must not trap a full login page inside the widget."
    );
    const newsLogin = newsFrame.locator("#신문목록 .empty-state a");
    assert.equal(await newsLogin.getAttribute("target"), "_top");
    assert.equal(await newsLogin.getAttribute("href"), "./login.html");

    const dashboardBounds = await page.locator(".widgets").boundingBox();
    assert.ok(dashboardBounds && dashboardBounds.width > 0 && dashboardBounds.x >= 0,
      "Web widget dashboard must have a visible responsive layout.");
    const frameCount = await page.locator(".widgets iframe").count();
    assert.equal(frameCount, 2, "Dashboard must display both calendar and newspaper frames.");
    await page.screenshot({
      path: path.join(OUTPUT, "web-widget-dashboard-mobile.png"),
      fullPage: true
    });
    assert.deepEqual(failures, [], "Web widget pages must not throw uncaught browser errors.");
    await context.close();
    console.log("PASS web widgets: mobile dashboard, two same-origin service frames, and top-level login handoff.");
  } finally {
    await browser.close();
  }
}

let localServer;
const configuredUrl = process.env.DORI_PWA_BASE_URL;
let BASE_URL;
if (configuredUrl) {
  BASE_URL = new URL(configuredUrl).toString();
  if (!BASE_URL.startsWith("https://")) {
    throw new Error("DORI_PWA_BASE_URL must be HTTPS for a deployed PWA smoke test.");
  }
} else {
  localServer = await createStaticServer();
  BASE_URL = localServer.url;
}

try {
  console.log("PWA browser QA target: " + BASE_URL);
  await testWebWidgetDashboard();
  await testChromiumInstallPrompt();
  await testFirefoxFallback();
  await testSafariIosGuidance();
  if (!configuredUrl) await testAndroidWidgetRoute();
  await testGlobalProfileLayout();
  console.log("PWA BROWSER QA PASSED");
} finally {
  if (localServer) await new Promise(resolve => localServer.server.close(resolve));
}
