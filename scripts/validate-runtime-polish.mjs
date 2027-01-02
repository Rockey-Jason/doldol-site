import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const root = process.cwd();
const frameSource = fs.readFileSync("js/dori-profile-frame.js", "utf8");
const frameCss = fs.readFileSync("css/dori-profile-frame.css", "utf8");
const home = fs.readFileSync("index.html", "utf8");
const settings = fs.readFileSync("settings.html", "utf8");
const doriLife = fs.readFileSync("dori-life.html", "utf8");
const rockeyGame = fs.readFileSync("rockey-client/src/core/Game.ts", "utf8");
const factory = fs.readFileSync("doronium-factory/factory.js", "utf8");
const factoryCss = fs.readFileSync("doronium-factory/factory.css", "utf8");
const factoryIndex = fs.readFileSync("doronium-factory/index.html", "utf8");
const factoryWorld = fs.readFileSync("doronium-factory/world3d.js", "utf8");
const factoryModels = fs.readFileSync("doronium-factory/industrial-machine-models.js", "utf8");
const gamepage = fs.readFileSync("gamepage.html", "utf8");
const factoryTitleScene = fs.readFileSync("doronium-factory/title-scene.js", "utf8");
const homeCss = fs.readFileSync("css/home.css", "utf8");
const serviceWorker = fs.readFileSync("sw.js", "utf8");

// Homepage delivery: the main visual layer must be cacheable and card images deferred.
const homeStylesheetVersion = home.match(/href="css\/home\.css\?v=([^"]+)"/)?.[1];
assert.ok(homeStylesheetVersion, "The homepage must load its extracted, versioned stylesheet.");
assert.ok(homeCss.length > 90000, "The extracted homepage stylesheet must retain the complete main visual layer.");
const inlineStyleSizes = [...home.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style\s*>/gi)].map(match => match[1].length);
assert.ok(inlineStyleSizes.every(size => size < 20000),
  "The homepage must not reintroduce the large blocking inline stylesheet.");
const homeImages = [...home.matchAll(/<img\b[^>]*>/gi)].map(match => match[0]);
const cardImages = homeImages.filter(tag => !/\bid="돌이사진"/.test(tag));
assert.ok(cardImages.length >= 6 && cardImages.every(tag => /\bloading="lazy"/.test(tag) && /\bdecoding="async"/.test(tag)),
  "Homepage content images must use lazy loading and asynchronous decoding.");
assert.ok(homeImages.some(tag => /\bid="돌이사진"/.test(tag) && /\bloading="eager"/.test(tag)),
  "The account avatar must remain eager-loaded.");
const cacheName = serviceWorker.match(/const CACHE_NAME = "([^"]+)";/)?.[1];
assert.ok(cacheName && /^doldol-site-pwa-v[0-9]+-[a-z0-9-]+$/.test(cacheName), "The app shell must declare a versioned descriptive cache.");
assert.ok(serviceWorker.includes('scopedUrl("css/home.css?v=' + homeStylesheetVersion + '")'),
  "The service worker must cache the exact homepage stylesheet version.");

// Doronium Factory has one public entry point: its game profile inside the game directory.
assert.ok(!home.includes('href="./doronium-factory/"') &&
  !home.includes('class="메뉴카드 도로늄공장카드"'),
  "The main portal must not keep a standalone Doronium Factory shortcut.");
assert.ok(gamepage.includes('id="도로늄게임프로필"') &&
  gamepage.includes('href="./doronium-factory/"') &&
  gamepage.includes('도로늄 공장'),
  "The game directory must expose the Doronium Factory profile and a real entry link.");
const factoryRuntimeVersion = factoryIndex.match(/factory[.]js[?]v=([^"]+)/)?.[1];
assert.ok(factoryIndex.includes('id="main-menu-backdrop"') &&
  factoryIndex.includes('href="./factory.css?v=44"') &&
  factoryRuntimeVersion,
  "The title-menu canvas host and its versioned runtime assets must be present.");
assert.ok(factory.includes('import("./title-scene.js?v=1")') &&
  factoryTitleScene.includes("new THREE.WebGLRenderer") &&
  factoryTitleScene.includes("world.rotation.y += delta * 0.036") &&
  factoryTitleScene.includes("dispose()"),
  "The menu must create, slowly rotate and dispose its dedicated 3D factory showcase.");
assert.ok(serviceWorker.includes('scopedUrl("doronium-factory/title-scene.js?v=1")') &&
  serviceWorker.includes('scopedUrl("doronium-factory/cover.svg")'),
  "The service worker must cache the 3D factory title scene and its visual fallback.");
assert.ok(serviceWorker.includes(`scopedUrl("doronium-factory/factory.js?v=${factoryRuntimeVersion}")`) &&
  serviceWorker.includes('scopedUrl("doronium-factory/factory.css?v=44")') &&
  serviceWorker.includes('scopedUrl("doronium-factory/industrial-visual-upgrade.css?v=5")') &&
  serviceWorker.includes('scopedUrl("doronium-factory/mobile-ux.css?v=3")') &&
  serviceWorker.includes('scopedUrl("doronium-factory/world3d.js?v=51")') &&
  serviceWorker.includes('scopedUrl("doronium-factory/walk-camera-motion.js?v=1")'),
  "The PWA shell must cache the exact current factory runtime and responsive styles.");

// Execute the real shared frame module with small DOM-compatible test doubles.
const executableFrameSource = frameSource.replace(/\bexport\s+(?=function\s)/g, "");
const context = vm.createContext({});
vm.runInContext(
  executableFrameSource +
    "\nglobalThis.frameApi = { applyDoriProfileFrame, getDoriProfileFrameAsset, getDoriVipProfileTier };",
  context,
  { filename: "js/dori-profile-frame.js" }
);
const api = context.frameApi;

function makeClassList() {
  const values = new Set();
  return {
    toggle(name, force) {
      const enabled = Boolean(force);
      if (enabled) values.add(name);
      else values.delete(name);
      return enabled;
    },
    contains(name) { return values.has(name); }
  };
}

function makeElement({ wrapper = false, parentElement = null } = {}) {
  const variables = Object.create(null);
  return {
    dataset: {},
    classList: makeClassList(),
    parentElement,
    matches(selector) { return wrapper && selector === ".profile-image-wrapper"; },
    style: { setProperty(name, value) { variables[name] = value; }, values: variables }
  };
}

const settingsWrapper = makeElement({ wrapper: true });
const custom = api.applyDoriProfileFrame(settingsWrapper, {
  item_code: "FRAME_DORONIUM",
  item_name: "도로늄 프레임"
}, 10);
assert.equal(custom.kind, "custom");
assert.equal(custom.asset, "assets/dori-items/FRAME_DORONIUM.svg");
assert.equal(settingsWrapper.classList.contains("has-profile-frame"), true);
assert.equal(settingsWrapper.classList.contains("profile-frame-equipped"), true);
assert.equal(settingsWrapper.classList.contains("profile-vip-frame"), false);
assert.equal(settingsWrapper.dataset.profileFrameCode, "FRAME_DORONIUM");
assert.equal(settingsWrapper.dataset.profileFrameName, "도로늄 프레임");
assert.equal(settingsWrapper.style.values["--profile-frame-art"], 'url("assets/dori-items/FRAME_DORONIUM.svg")');

const vip = api.applyDoriProfileFrame(settingsWrapper, null, 5);
assert.equal(vip.kind, "vip");
assert.equal(vip.tier, "elite");
assert.equal(settingsWrapper.classList.contains("has-profile-frame"), true);
assert.equal(settingsWrapper.classList.contains("profile-frame-equipped"), false);
assert.equal(settingsWrapper.classList.contains("profile-vip-frame"), true);
assert.equal("profileFrameCode" in settingsWrapper.dataset, false);
assert.equal("profileFrameName" in settingsWrapper.dataset, false);
assert.equal(settingsWrapper.dataset.vipTier, "elite");
assert.equal(settingsWrapper.style.values["--profile-frame-art"], "none");

const plain = api.applyDoriProfileFrame(settingsWrapper, null, 1);
assert.equal(plain.kind, "default");
assert.equal(settingsWrapper.classList.contains("has-profile-frame"), false);
assert.equal(settingsWrapper.classList.contains("profile-frame-equipped"), false);
assert.equal(settingsWrapper.classList.contains("profile-vip-frame"), false);
assert.equal("vipTier" in settingsWrapper.dataset, false);

const fixedHost = makeElement({ wrapper: true });
const fixedOverlay = makeElement({ parentElement: fixedHost });
const fixed = api.applyDoriProfileFrame(fixedOverlay, "FRAME_MEGA_GALAXY", 1);
assert.equal(fixed.kind, "custom");
assert.equal(fixedHost.classList.contains("profile-frame-equipped"), true);
assert.equal(fixedOverlay.dataset.frame, "FRAME_MEGA_GALAXY");

const basic = api.applyDoriProfileFrame(fixedOverlay, null, 2);
assert.equal(basic.kind, "vip");
assert.equal(basic.tier, "basic");
assert.equal(fixedHost.classList.contains("profile-frame-equipped"), false);
assert.equal(fixedHost.classList.contains("profile-vip-frame"), true);
assert.equal(fixedOverlay.dataset.vipTier, "basic");

assert.equal(api.getDoriVipProfileTier(8), "royal");
assert.equal(api.getDoriVipProfileTier(5), "elite");
assert.equal(api.getDoriVipProfileTier(2), "basic");
assert.equal(api.getDoriVipProfileTier(1), null);
assert.equal(api.applyDoriProfileFrame(null, null, 1).kind, "default");

// Both pages must use the same single geometry source.
assert.ok(home.includes("css/dori-profile-frame.css?v=20261114-frame-geometry-1"),
  "The main page must load the shared profile frame stylesheet.");
assert.ok(!home.includes("#돌이프로필프레임[data-frame]{"),
  "The main page must not keep a duplicate custom-frame renderer.");
assert.ok(!home.includes("#돌이프로필고정틀.profile-frame-equipped > #돌이사진{"),
  "The main page must not keep a duplicate equipped-frame border rule.");
assert.ok(!settings.includes(".profile-image-wrapper.has-profile-frame::before {"),
  "Settings must not keep a second profile artwork renderer.");
assert.ok(!settings.includes(".profile-image-wrapper.has-profile-frame #돌이사진 {"),
  "Settings must not keep a duplicate equipped-photo border rule.");
assert.ok(settings.includes("css/dori-profile-frame.css?v=20261114-frame-geometry-1"),
  "Settings must load the same shared profile frame stylesheet.");
assert.ok(frameCss.includes("inset:-12.5%"), "The shared art overlay must use the calibrated frame size.");
assert.ok(frameCss.includes("#돌이프로필프레임[data-vip-tier]"), "The fixed profile must draw its VIP ring.");
assert.ok(frameCss.includes(".profile-image-wrapper.has-profile-frame[data-vip-tier]::before"),
  "The Settings profile must draw the same VIP ring.");
assert.ok(frameCss.includes(".profile-image-wrapper.has-profile-frame::after{content:none!important;animation:none!important}"),
  "Equipped artwork must not be doubled by the generic avatar halo.");
assert.ok(frameCss.includes("@media(prefers-reduced-motion:reduce)"),
  "VIP frame motion must respect reduced-motion preferences.");

// Dori Life: a hidden page must cancel its pending frame and resume only when visible.
assert.ok(doriLife.includes("if(rigFrame||!ready||failed||document.hidden)return;"),
  "Dori Life must not enqueue animation frames while hidden.");
assert.ok(doriLife.includes("if(rigFrame)cancelAnimationFrame(rigFrame);"),
  "Dori Life must cancel a pending frame when hidden.");
assert.ok(doriLife.includes("document.addEventListener('visibilitychange',onRigVisibilityChange);"),
  "Dori Life must resume the rig on visibility changes.");
assert.ok(!doriLife.includes("if(document.hidden){requestAnimationFrame(loop);return;}"),
  "Dori Life must not keep a hidden-tab animation loop alive.");

// ROCKEY: stop the render loop when hidden; restart cleanly when shown again.
const visibilityStart = rockeyGame.indexOf("const onVisibilityChange = () => {");
const visibilityEnd = rockeyGame.indexOf("const onWindowBlur", visibilityStart);
assert.ok(visibilityStart >= 0 && visibilityEnd > visibilityStart,
  "Could not isolate ROCKEY's visibility handler.");
const visibilityHandler = rockeyGame.slice(visibilityStart, visibilityEnd);
assert.ok(visibilityHandler.includes("if (raf) cancelAnimationFrame(raf);"),
  "ROCKEY must cancel a pending render frame when hidden.");
assert.ok(visibilityHandler.includes("if (!raf && !disposed) raf = requestAnimationFrame(frame);"),
  "ROCKEY must restart its render loop when the page becomes visible.");
const frameStart = rockeyGame.indexOf("function frame(now: number) {");
const frameEnd = rockeyGame.indexOf("raf = requestAnimationFrame(frame);", frameStart);
assert.ok(frameStart >= 0 && frameEnd > frameStart, "Could not isolate ROCKEY's frame loop.");
const frameHandler = rockeyGame.slice(frameStart, frameEnd);
assert.ok(frameHandler.includes("raf = 0;") && frameHandler.includes("if (document.hidden) {") &&
  frameHandler.includes("previous = now;\n      return;"),
  "ROCKEY's hidden frame callback must return without scheduling another frame.");

// Doronium Factory: pause the world render/simulation frame loop while hidden.
assert.ok(factory.includes("function scheduleWorldFrame(){\n if(worldFrameHandle||document.hidden)return;"),
  "The factory must gate its render loop behind visibility.");
assert.ok(factory.includes("if(worldFrameHandle)cancelAnimationFrame(worldFrameHandle);"),
  "The factory must cancel its pending frame when hidden.");
assert.ok(factory.includes('document.addEventListener("visibilitychange",onFactoryVisibilityChange);'),
  "The factory must resume from a single visibility lifecycle handler.");
const factoryFrameStart = factory.indexOf("function animationFrame(time){");
const factoryFrameEnd = factory.indexOf("function boot(){", factoryFrameStart);
assert.ok(factoryFrameStart >= 0 && factoryFrameEnd > factoryFrameStart,
  "Could not isolate the factory animation loop.");
const factoryFrame = factory.slice(factoryFrameStart, factoryFrameEnd);
assert.ok(factoryFrame.includes("worldFrameHandle=0;") && factoryFrame.includes("if(document.hidden)return;") &&
  factoryFrame.includes("scheduleWorldFrame();"),
  "The factory frame callback must stop while hidden and use the single scheduler.");

// Bring the factory typography onto the shared Dori font instead of downloading two extra font families.
assert.ok(factoryCss.includes('font-family:"HancomMalrangmalrang",sans-serif'),
  "The factory must use the shared Dori font family.");
assert.ok(factoryCss.includes('#game-root,#game-root *{font-family:"HancomMalrangmalrang",sans-serif!important;font-weight:400!important}'),
  "All factory text must use the shared regular-weight font only.");
assert.ok(factoryCss.includes('font-weight:400;font-display:swap'),
  "The factory must load the regular Hancom font asset.");
assert.ok(!factoryIndex.includes("fonts.googleapis.com/css2?family=Inter"),
  "The factory must not download its separate Inter/Noto font families.");
assert.ok(factoryIndex.includes('href="./factory.css?v=44"'),
  "The updated factory stylesheet must use a fresh cache version.");
assert.ok(factoryCss.includes("height:100dvh!important") && factoryCss.includes("transform:none!important"),
  "Mobile factory layout must use the native device viewport without rotating the app shell.");
assert.ok(!factoryCss.includes("transform:rotate(90deg)!important"),
  "Mobile portrait layout must not rotate the viewport-sized app shell.");
assert.ok(factory.includes('machine-presentation.js?v=3') &&
  factory.includes("resolveMachinePresentation"),
  "The machine inspector must use the shared, presentation-only machine status policy.");
assert.ok(factory.includes("function updateSelectedMachineTelemetry()") &&
  factory.includes("lastMachineTelemetryUpdate>=500") &&
  factory.includes("if(!gameSessionStarted||document.hidden)return;") &&
  factory.includes("data-machine-progress-fill"),
  "The selected machine telemetry must refresh at a bounded cadence without rebuilding the full inspector.");
assert.ok(factory.includes('world3d.js?v=51') &&
  factoryWorld.includes('machine-status-beacon') &&
  factoryWorld.includes('getMachineSignalIntensity'),
  "The machine renderer must load the shared status animation and physical beacon.");
assert.ok(factoryWorld.includes("attachProfessionalMachineModel") &&
  factoryWorld.includes('industrial-machine-models.js?v=1') &&
  factoryModels.includes("catalog_quality_checker") &&
  factoryModels.includes("catalog_doronium_fusion"),
  "The renderer must attach dedicated, animated 3D models to existing specialist machine IDs.");
assert.ok(factory.includes("function readActiveSaveSlotPreference"),
  "The selected factory save slot must survive a browser reload.");
assert.ok(factoryIndex.includes(`src="./factory.js?v=${factoryRuntimeVersion}"`),
  "The updated factory controller must use the current cache version.");
assert.ok(factory.includes('factoryMusic.start(resolveFactoryMusicTier(S.research));') &&
  !factory.includes('factoryMusic.setEnabled') &&
  !factory.includes('factoryMusic.stop();') &&
  !factory.includes('id="setting-music"') &&
  !factoryIndex.includes('id="music-toggle"'),
  "The factory soundtrack must start automatically without a user-facing on/off control.");
assert.ok(factory.includes('function requestMobileLandscapeMode()') &&
  factory.includes('screen.orientation?.lock?.("landscape")') &&
  factory.includes('requestMobileLandscapeMode();'),
  "A mobile game session must request native landscape orientation on entry.");
assert.ok(factoryIndex.includes('id="mobile-landscape-gate"') &&
  factory.includes('syncMobileLandscapeGate'),
  "Unsupported mobile browsers must receive a portrait-to-landscape fallback gate.");
assert.ok(factory.includes('window.addEventListener("pageshow"') &&
  factory.includes('window.addEventListener("focus"') &&
  factory.includes('tryRelockMobileLandscape'),
  "Returning to the app must retry the mobile landscape lock.");
assert.doesNotMatch(factory, /screen\.orientation\?\.unlock\?\.\(\)/,
  "Returning to the title menu must not unlock mobile landscape orientation.");

assert.ok(factory.includes("function renderDeliveryContracts") && factory.includes("deliveryInsurancePremium"),
  "The delivery board must expose selectable routes and insurance settlement.");
assert.ok(factoryIndex.includes('id="delivery-contract-list"'),
  "The factory inventory must expose the delivery contract board.");
assert.ok(factoryIndex.includes('id="main-menu"') && factoryIndex.includes('id="story-scene-art"'),
  "The factory must expose the title menu and illustrated story scene.");
assert.ok(factoryCss.includes('storyboard.svg'),
  "The story panels must load from the bundled 2D illustration sprite.");
assert.ok(factory.includes("WORLD_GENERATION_VERSION") && factory.includes("mineGeologyForLevel"),
  "The factory must use the versioned mine-geology generator.");
assert.ok(factoryIndex.includes('rel="preconnect" href="https://cdn.jsdelivr.net"'),
  "The factory must warm the shared font CDN connection.");
assert.ok(factory.includes("function applyMotionPreference()"), "The saved motion preference must be wired to the game UI.");
assert.ok(factory.includes('classList.toggle("reduce-motion",!!S.settings?.reducedMotion)'), "The in-game reduce-motion preference must affect UI animation.");
assert.ok(factory.includes('$("setting-motion").onclick=()=>{S.settings.reducedMotion=!S.settings.reducedMotion;applyMotionPreference();'), "Changing reduce motion must apply immediately.");


/* Shared UI quality: stable focus, restrained card motion and no duplicate foundation injection. */
const foundationCss = fs.readFileSync("css/dori-foundation.css", "utf8");
const hotelCss = fs.readFileSync("dori-world/vip-hotel.css", "utf8");
assert.ok(!foundationCss.includes("doriFocusHalo"),
  "Keyboard focus must not pulse continuously.");
assert.ok(foundationCss.includes("animation:none!important;"),
  "Focused controls must keep a steady focus indicator.");
assert.ok(foundationCss.includes("@media(hover:hover) and (prefers-reduced-motion:no-preference)"),
  "Shared surface lift must be limited to hover-capable users who allow motion.");
assert.ok(foundationCss.includes("transform:none!important;"),
  "Shared interactive controls must suppress hover/press movement in reduced-motion mode.");
assert.ok(hotelCss.includes(".hotel-room-card:hover:not(:disabled)") &&
  hotelCss.includes(".hotel-experience-option:hover") &&
  hotelCss.includes("transform:none!important;"),
  "Royal Hotel hover controls must not jump when reduced motion is enabled.");
assert.ok(serviceWorker.includes('const hasFoundation = html.includes("dori-foundation.css") || html.includes("doldol-theme.css");'),
  "Pages that import the foundation through the shared theme must not receive it twice from the service worker.");
assert.match(serviceWorker, /doldol-site-pwa-v\d+-[a-z0-9-]+/,
  "The service-worker cache must use a versioned, descriptive deployment key.");

for (const page of [
  "doldolcoinmart.html",
  "readingrockeynews.html",
  "rockeynews.html",
  "knowledgeofrockey.html",
  "Randombox.html"
]) {
  const html = fs.readFileSync(page, "utf8");
  assert.ok(!/fonts\.(?:googleapis|gstatic)\.com/i.test(html),
    page + " must not download unused Google Fonts alongside the shared Hancom type system.");
}


/* Readable content remains copyable without stealing the touch page-turn gesture. */
const newspaperReaderSource = fs.readFileSync("readingrockeynews.html", "utf8");
const rockeyInformationSource = fs.readFileSync("knowledgeofrockey.html", "utf8");
assert.ok(newspaperReaderSource.includes("@media (hover:hover) and (pointer:fine)") &&
  newspaperReaderSource.includes("#내용 *") &&
  newspaperReaderSource.includes("user-select:text!important;"),
  "The desktop newspaper article must allow text selection and copying.");
assert.ok(newspaperReaderSource.includes('if (event.pointerType === "mouse" && 대상?.closest("#내용")) return;'),
  "Mouse text-selection drags must not be interpreted as page-turn gestures.");
assert.ok(newspaperReaderSource.includes("if (window.getSelection?.()?.toString()) return;"),
  "Selecting text must not trigger the reader's click-to-turn behavior.");
assert.ok(rockeyInformationSource.includes("#정보창 *") &&
  rockeyInformationSource.includes("user-select:text!important;"),
  "Dynamic information content must remain selectable and copyable.");

console.log("Factory hidden-tab lifecycle + shared typography checks passed.");

