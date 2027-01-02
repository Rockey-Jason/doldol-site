const CACHE_NAME = "doldol-site-pwa-v137-home-browser-web-widgets-20270102";
const SITE_SCOPE = new URL(self.registration.scope);
const scopedUrl = (path) => new URL(path, SITE_SCOPE).href;
const APP_SHELL = [
  scopedUrl("./"),
  scopedUrl("index.html"),
  scopedUrl("web-widgets.html"),
  scopedUrl("rockey-calendar.html"),
  scopedUrl("readingrockeynews.html"),
  scopedUrl("rockey-calendar.html?embed=web-widget"),
  scopedUrl("rockeynews.html?embed=web-widget"),
  scopedUrl("gamepage.html"),
  scopedUrl("doronium-factory/index.html"),
  scopedUrl("doronium-factory/cover.svg"),
  scopedUrl("doronium-factory/manifest.json"),
  scopedUrl("doronium-factory/title-scene.js?v=1"),
  scopedUrl("doronium-factory/industrial-layout.js?v=5"),
  scopedUrl("doronium-factory/factory.js?v=147"),
  scopedUrl("doronium-factory/factory.css?v=44"),
  scopedUrl("doronium-factory/industrial-visual-upgrade.css?v=5"),
  scopedUrl("doronium-factory/mobile-ux.css?v=3"),
  scopedUrl("doronium-factory/world3d.js?v=51"),
  scopedUrl("doronium-factory/walk-camera-motion.js?v=1"),
  scopedUrl("doronium-factory/physics-runtime.js?v=1"),
  scopedUrl("doronium-factory/physical-sales-runtime.js?v=1"),
  scopedUrl("doronium-factory/rapier-cargo-runtime.js?v=1"),
  scopedUrl("doronium-factory/ownership-runtime.js?v=3"),
  scopedUrl("doronium-factory/warehouse-runtime.js?v=1"),
  scopedUrl("doronium-factory/pallet-runtime.js?v=1"),
  scopedUrl("doronium-factory/maintenance-runtime.js?v=1"),
  scopedUrl("doronium-factory/blueprint-runtime.js?v=1"),
  scopedUrl("doronium-factory/assets/industrial-equipment-mini.glb.gz.b64?v=1"),
  scopedUrl("doronium-factory/meat-tree-runtime.js?v=1"),
  scopedUrl("doronium-factory/meat-tree-production.css?v=1"),
  scopedUrl("dori-membership.html"),
  scopedUrl("dori-codex.html"),
  scopedUrl("dori-profile.html"),
  scopedUrl("dori-community.html"),
  scopedUrl("dori-support.html"),
  scopedUrl("css/dori-member-services.css?v=20261215-1"),
  scopedUrl("js/dori-member-services.js?v=20261215-1"),
  scopedUrl("rockey-study.html"),
  scopedUrl("rockey-study-formula.html"),
  scopedUrl("js/rockey-study-formula.js?v=20261122-1"),
  scopedUrl("js/rockey-study-math-input.js?v=20261122-2"),
  scopedUrl("js/rockey-study-learning-tools.js?v=20261123-2"),
  scopedUrl("js/rockey-study-formula-game.js?v=20261123-3"),
  scopedUrl("rockey-study-periodic.html"),
  scopedUrl("rockeynews.html"),
  scopedUrl("js/supabase.min.js?v=2.117.2"),
  scopedUrl("js/rockey-shared-calendar.js?v=20270102-origin-scoped-android-bridge-1"),
  scopedUrl("js/dori-korean-holidays.js?v=20261206-official-2026-2027"),
  scopedUrl("js/rockey-calendar-invites.js?v=20261123-2"),
  scopedUrl("js/rockey-calendar-mention-alerts.js?v=20261123-3"),
  scopedUrl("dori-life.html"),
  scopedUrl("assets/dori-life/dori-official.webp?v=20261113-official-cutout"),
  scopedUrl("assets/dori-mascot.webp"),
  scopedUrl("rockey-time-attack.html"),
  scopedUrl("rockey-study-planner.html"),
  scopedUrl("rockey-study-focus.html"),
  scopedUrl("rockey-study-exam-room.html"),
  scopedUrl("rockey-study-rewards.html"),
  scopedUrl("rockeysite-icon-3.png?v=20261214-original-art"),
  scopedUrl("pwa-icons/rockeysite-icon-192.png?v=20261227-pwa-installability-1"),
  scopedUrl("pwa-icons/rockeysite-icon-512.png?v=20261227-pwa-installability-1"),
  scopedUrl("manifest.json"),
  scopedUrl("offline.html"),
  scopedUrl("android-install.html"),
  scopedUrl("js/android-device-diagnostics.js?v=20270102-secure-store-gate-1"),
  scopedUrl("js/pwa-install.js?v=20261231-browser-native-install-3"),
  scopedUrl("js/dori-notification-center.js?v=20261128-global-push-2"),
  scopedUrl("js/dori-global-profile.js?v=20261231-global-profile-auth-nav-2"),
  scopedUrl("css/dori-global-profile.css?v=20261231-global-profile-1"),
  scopedUrl("css/dori-profile-frame.css?v=20261114-frame-geometry-1"),
  scopedUrl("css/dori-foundation.css?v=20261231-button-layout-1"),
  scopedUrl("css/home.css?v=20261128-home-css-2"),
  scopedUrl("css/public-landing.css?v=20261213-public-landing-1"),
  scopedUrl("admin-programming-academy.html"),
  scopedUrl("css/admin-programming-academy.css?v=20261213-academy-3-journey"),
  scopedUrl("js/admin-programming-academy-library.js?v=20261213-academy-library-3"),
  scopedUrl("js/admin-programming-academy.js?v=20261213-academy-5-learning-journey"),
  scopedUrl("js/dori-admin-auth.js?v=20261213-admin-auth-2-no-2fa")
];

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    // A missing optional shell asset must not prevent the whole app from installing.
    await Promise.allSettled(APP_SHELL.map(async (url) => {
      const response = await fetch(url, { cache: "reload" });
      if (response.ok && response.type !== "opaque") {
        await cache.put(url, response);
      }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter((key) => key.startsWith("doldol-site-pwa-") && key !== CACHE_NAME)
      .map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

// Inject the account sync bootstrap into every site page controlled by this worker.
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const scope = new URL(self.registration.scope);
  const target = new URL(request.url);
  if (target.origin !== scope.origin || !target.pathname.startsWith(scope.pathname)) return;

  // Reuse pre-cached app-shell resources when offline; do not cache API responses.
  if (request.mode !== "navigate") {
    event.respondWith((async () => {
      const cached = await caches.match(request);
      if (cached) return cached;

      try {
        const response = await fetch(request);
        // Keep successfully downloaded same-origin images available for the
        // next offline launch. API responses and cross-origin opaque responses
        // are deliberately excluded.
        if (request.destination === "image" && response.ok && response.type === "basic") {
          try {
            const cache = await caches.open(CACHE_NAME);
            await cache.put(request, response.clone());
          } catch (_) {
            // Rendering the online response must not fail because cache storage
            // is unavailable or the device is temporarily low on storage.
          }
        }
        return response;
      } catch (error) {
        // A versioned image URL may still have a valid older app-shell entry.
        if (request.destination === "image") {
          const cachedImage = await caches.match(request, { ignoreSearch: true });
          if (cachedImage) return cachedImage;
        }
        throw error;
      }
    })());
    return;
  }

  event.respondWith((async () => {
    try {
      const response = await fetch(request);
      const contentType = response.headers.get("content-type") || "";
      if (!response.ok || !contentType.includes("text/html")) return response;

      let html = await response.clone().text();
      // Doronium Factory uses its own save pipeline and game HUD. Keep the
      // shared profile, theme and navigation on this route, but never overlay
      // the site's global sync status or bell notification centre on gameplay.
      const factoryPath = new URL(scopedUrl("doronium-factory/")).pathname;
      const isDoroniumFactoryPage = target.pathname.startsWith(factoryPath);
      const hasCloudSync = isDoroniumFactoryPage || html.includes("dori-cloud-sync.js");
      const hasFoundation = html.includes("dori-foundation.css") || html.includes("doldol-theme.css");
      const hasNotificationCenter = isDoroniumFactoryPage || html.includes("dori-notification-center.js");
      const hasGlobalProfile = html.includes("dori-global-profile.js");
      if (hasCloudSync && hasFoundation && hasNotificationCenter && hasGlobalProfile) return response;

      const base = scope.pathname.endsWith("/") ? scope.pathname : scope.pathname + "/";
      const foundationLink = hasFoundation ? "" : '<link rel="stylesheet" href="' + base + 'css/dori-foundation.css?v=20261116-premium-ui-2">';
      const syncBootstrap = hasCloudSync ? "" : '<script src="' + base + 'js/supabase.min.js?v=2.117.2"><\/script>' +
        '<script src="' + base + 'js/dori-cloud-sync.js?v=20261231-no-status-toast-1"><\/script>';
      const notificationBootstrap = hasNotificationCenter ? "" : '<script src="' + base + 'js/dori-notification-center.js?v=20261128-global-push-2"><\/script>';
      const profileStyles = hasGlobalProfile ? "" : '<link rel="stylesheet" href="' + base + 'css/dori-global-profile.css?v=20261231-global-profile-1">' +
        '<link rel="stylesheet" href="' + base + 'css/dori-profile-frame.css?v=20261114-frame-geometry-1">';
      const profileBootstrap = hasGlobalProfile ? "" : '<script src="' + base + 'js/dori-global-profile.js?v=20261231-global-profile-auth-nav-2" data-dori-global-profile="true"><\/script>';
      const bootstrap = foundationLink + syncBootstrap + notificationBootstrap + profileStyles + profileBootstrap;
      if (html.includes("</head>")) html = html.replace("</head>", bootstrap + "</head>");
      else html = bootstrap + html;

      const headers = new Headers(response.headers);
      headers.delete("content-length");
      headers.delete("content-encoding");
      headers.set("cache-control", "no-store");
      return new Response(html, { status: response.status, statusText: response.statusText, headers });
    } catch (error) {
      // Keep the installed app launchable when the network is unavailable.
      const cachedPage = await caches.match(request);
      if (cachedPage) return cachedPage;
      const offlinePage = await caches.match(scopedUrl("offline.html"));
      if (offlinePage) return offlinePage;
      const cachedHome = await caches.match(scopedUrl("index.html"));
      if (cachedHome) return cachedHome;
      return new Response(
        '<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>오프라인 | 돌이사이트</title><body style="margin:0;background:#000033;color:#eef3ff;font-family:sans-serif;display:grid;min-height:100vh;place-items:center;text-align:center"><main><h1>현재 오프라인 상태예요</h1><p>인터넷 연결을 확인한 뒤 다시 시도해 주세요.</p></main></body></html>',
        { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } }
      );
    }
  })());
});


self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch (_) {
    payload = { body: event.data ? event.data.text() : "" };
  }
  const data = payload && payload.data && typeof payload.data === "object" ? payload.data : {};
  const options = {
    body: typeof payload.body === "string" ? payload.body : "돌이사이트에 새로운 소식이 도착했어요.",
    icon: (() => { const raw = typeof payload.icon === "string" ? payload.icon : "rockeysite-icon-3.png"; const url = new URL(raw, SITE_SCOPE); if (SITE_SCOPE.pathname === "/" && url.origin === SITE_SCOPE.origin && url.pathname.startsWith("/doldol-site/")) url.pathname = url.pathname.slice("/doldol-site".length); return url.href; })(),
    badge: (() => { const raw = typeof payload.badge === "string" ? payload.badge : "rockeysite-icon-3.png"; const url = new URL(raw, SITE_SCOPE); if (SITE_SCOPE.pathname === "/" && url.origin === SITE_SCOPE.origin && url.pathname.startsWith("/doldol-site/")) url.pathname = url.pathname.slice("/doldol-site".length); return url.href; })(),
    tag: typeof payload.tag === "string" ? payload.tag : "doldol-site-notification",
    renotify: payload.renotify === true,
    data,
    vibrate: [120, 50, 120]
  };
  const tasks = [self.registration.showNotification(
    typeof payload.title === "string" ? payload.title : "돌이사이트 알림",
    options
  )];

  // Keep the installed PWA's icon badge aligned while the app is in the
  // background. Browsers without the Badging API simply skip this step.
  const unreadCount = data.unreadCount;
  if (Number.isInteger(unreadCount) && unreadCount >= 0) {
    try {
      if (unreadCount > 0 && typeof self.navigator.setAppBadge === "function") {
        tasks.push(self.navigator.setAppBadge(unreadCount));
      } else if (unreadCount === 0 && typeof self.navigator.clearAppBadge === "function") {
        tasks.push(self.navigator.clearAppBadge());
      }
    } catch (_) {}
  }
  event.waitUntil(Promise.allSettled(tasks));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const scope = new URL(self.registration.scope);
    let target;
    try {
      target = new URL(event.notification?.data?.url || `${scope.origin}${scope.pathname}`, self.location.origin);
    } catch (_) {
      target = new URL(`${scope.origin}${scope.pathname}`);
    }
    if (target.origin !== self.location.origin || !target.pathname.startsWith(scope.pathname)) {
      target = new URL(`${scope.origin}${scope.pathname}`);
    }

    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of windows) {
      if (!("focus" in client)) continue;
      try {
        if (client.url !== target.href && typeof client.navigate === "function") {
          await client.navigate(target.href);
        }
        await client.focus();
        return;
      } catch (_) {
        // Try the next existing tab, then open a new one.
      }
    }
    await self.clients.openWindow(target.href);
  })());
});
