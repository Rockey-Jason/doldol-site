/* DORI SITE SHARED INTERACTION ENGINE — UX refresh */
(() => {
  "use strict";
  const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const sharedScript = document.currentScript;
  const SITE_ROOT = sharedScript && sharedScript.src
    ? new URL("../", sharedScript.src).href
    : new URL("./", window.location.href).href;
  const HOME_URL = SITE_ROOT;
  const siteAssetUrl = (path) => new URL(path, SITE_ROOT).href;
  // Load the shared foundation on pages that use the transition engine but do not link the full theme.
  if (!document.querySelector('link[href*="doldol-theme.css"],link[href*="dori-foundation.css"]')) {
    const foundation = document.createElement("link");
    foundation.rel = "stylesheet";
    foundation.href = siteAssetUrl("css/dori-foundation.css?v=20261116-premium-ui-2");
    foundation.dataset.doriFoundation = "true";
    (document.head || document.documentElement).appendChild(foundation);
  }
  const body = document.body;
  if (!body) return;
  if (!reduceMotion && !document.querySelector(".dori-world")) {
    const world = document.createElement("div");
    world.className = "dori-world";
    world.setAttribute("aria-hidden", "true");
    world.innerHTML = '<i class="a"></i><i class="b"></i><i class="c"></i>';
    body.prepend(world);
  }
  if (!document.querySelector(".dori-sheen")) {
    const sheen = document.createElement("div");
    sheen.className = "dori-sheen"; sheen.setAttribute("aria-hidden", "true"); body.append(sheen);
  }
  let transition = document.querySelector(".dori-page-transition");
  if (!transition) {
    transition = document.createElement("div"); transition.className = "dori-page-transition";
    transition.setAttribute("aria-hidden", "true"); body.append(transition);
  }
  let loader = document.querySelector(".dori-loader");
  if (!loader) {
    loader = document.createElement("div"); loader.className = "dori-loader"; loader.setAttribute("aria-hidden", "true");
    loader.innerHTML = '<div class="dori-loader-core"><div class="dori-loader-mark">D</div><div class="dori-loader-name">돌이사이트</div><div class="dori-loader-sub">DOLDOL SYSTEM</div><div class="dori-loader-bar"><i></i></div></div>';
    body.append(loader);
  }
  /* Ordinary brand/back links keep their original label, size and position. */
  const homeUrl = new URL(HOME_URL);
  const homePath = homeUrl.pathname.endsWith("/") ? homeUrl.pathname.slice(0, -1) : homeUrl.pathname;
  const trimPath = (path) => path.length > 1 && path.endsWith("/") ? path.slice(0, -1) : path;
  const isSiteHomePage = () => {
    const current = new URL(window.location.href);
    const currentPath = trimPath(current.pathname);
    return current.origin === homeUrl.origin &&
      (currentPath === homePath || currentPath === homePath + "/index.html");
  };
  const isMainSiteDestination = (rawHref) => {
    if (!rawHref) return false;
    try {
      const target = new URL(rawHref, window.location.href);
      const targetPath = trimPath(target.pathname);
      return target.origin === homeUrl.origin &&
        (targetPath === homePath || targetPath === homePath + "/index.html");
    } catch (_) { return false; }
  };
  const renderMainButton = (element, kind) => {
    if (!element || element.dataset.doriMainHomeNormalized === "true") return;
    ["logo","brand","site-brand","site-logo","home-button","back-button","header-btn","뒤로가기","사이트제목","사이트브랜드"].forEach((name) => element.classList.remove(name));
    element.classList.add("dori-main-site-button");
    element.dataset.doriMainHome = "true";
    element.dataset.doriMainHomeNormalized = "true";
    element.setAttribute("aria-label", "돌이사이트 메인으로 이동");
    element.setAttribute("title", "돌이사이트 메인으로 이동");
    if (kind === "link") {
      element.href = HOME_URL;
      element.removeAttribute("target");
    }
    if (kind === "button") element.type = "button";
    element.innerHTML =
      '<span class="dori-main-home-mark" aria-hidden="true">D</span>' +
      '<span class="dori-main-home-label">돌이사이트 메인</span>' +
      '<span class="dori-main-home-arrow" aria-hidden="true">↗</span>';
  };
  const cleanupEmptyWrapper = (parent) => {
    if (!parent || parent === body || parent.children.length || parent.textContent.trim()) return;
    if (parent.matches(".brand,.logo,.site-brand,.site-logo,.사이트브랜드,.header-brand,.brand-area")) parent.remove();
  };
  const navigationContainer = (seed) => {
    const header = seed && seed.closest ? seed.closest("header") : document.querySelector("header");
    if (header) return header.querySelector(".wrap,.header-inner,.topbar-inner,.header-container,.container,.inner") || header;
    return document.querySelector(".상단바,.상단영역,.상단,.topbar,.top") || body;
  };
  const hideLegacyBackControl = (element) => {
    if (!element || element.dataset.doriMainHomeNormalized === "true") return;
    element.classList.add("dori-obsolete-home-control");
    element.setAttribute("aria-hidden", "true");
    element.setAttribute("tabindex", "-1");
  };
  const removeDuplicateHomeLink = (link) => {
    if (!link || link.dataset.doriMainHomeNormalized === "true") return;
    const parent = link.parentElement;
    link.remove();
    cleanupEmptyWrapper(parent);
  };
  const normalizeMainSiteButtons = (root = document) => {
    // Some pages own a carefully layered brand link inside a custom hero. Keep that
    // original anchor in place; otherwise the shared routine can relocate it and
    // then delete it as a duplicate, leaving an inert-looking replacement behind.
    if (document.querySelector("[data-dori-skip-main-home-normalization]")) return;
    if (isSiteHomePage()) {
      const logo = document.getElementById("사이트로고");
      const logoLink = logo && logo.closest("a[href]");
      if (logoLink) {
        logoLink.id = "사이트로고";
        renderMainButton(logoLink, "link");
      }
      document.querySelectorAll("a[href]").forEach((link) => {
        if (link.id !== "사이트로고" && isMainSiteDestination(link.getAttribute("href"))) removeDuplicateHomeLink(link);
      });
      return;
    }

    const allHomeLinks = Array.from(document.querySelectorAll("a[href]"))
      .filter((link) => isMainSiteDestination(link.getAttribute("href")));
    let primary = allHomeLinks.find((link) => link.dataset.doriMainHomeNormalized === "true") || allHomeLinks[0] || null;

    // If the page has no homepage link, reuse the existing header back button to
    // preserve event listeners already attached by the page's original scripts.
    if (!primary) {
      primary = Array.from(document.querySelectorAll("button"))
        .find((button) => button.id === "뒤로가기" || button.classList.contains("뒤로가기") ||
          button.classList.contains("back-button") || button.dataset.doriMainHomeNormalized === "true") || null;
    }

    if (!primary) {
      primary = document.createElement("a");
      primary.href = HOME_URL;
      primary.dataset.doriMainHomeCreated = "true";
      const container = navigationContainer(null);
      container.insertBefore(primary, container.firstChild);
      renderMainButton(primary, "link");
    } else {
      const kind = primary.tagName === "A" ? "link" : "button";
      const container = navigationContainer(primary);
      const oldParent = primary.parentElement;
      if (container && primary.parentElement !== container) container.insertBefore(primary, container.firstChild);
      else if (container && primary !== container.firstElementChild) container.insertBefore(primary, container.firstChild);
      if (oldParent && oldParent !== container) cleanupEmptyWrapper(oldParent);
      renderMainButton(primary, kind);
    }

    Array.from(document.querySelectorAll("a[href]")).forEach((link) => {
      if (link !== primary && isMainSiteDestination(link.getAttribute("href"))) removeDuplicateHomeLink(link);
    });

    // Keep hidden nodes where legacy code binds handlers, but remove them from the UI.
    Array.from(document.querySelectorAll("button#뒤로가기,button.뒤로가기,a.back-button,button.back-button"))
      .forEach((element) => { if (element !== primary) hideLegacyBackControl(element); });

    Array.from(document.querySelectorAll("button")).forEach((button) => {
      if (button === primary || button.dataset.doriMainHomeNormalized === "true") return;
      const label = (button.innerText || button.textContent || "").replace(/\s+/g, " ").trim();
      const legacyLabel = /^(?:←\s*)?(?:돌이\s*사이트|돌이사이트|메인으로|홈으로|뒤로가기)(?:\s*↗)?$/i.test(label);
      if (legacyLabel && (button.closest("header,.topbar,.top,.상단바,.상단영역,.상단") || button.id === "뒤로가기")) {
        hideLegacyBackControl(button);
      }
    });

    // Remove a duplicate, non-clickable generic site wordmark from the header.
    // Real product names such as "돌이 AI" and "돌돌증권" are intentionally kept.
    Array.from(document.querySelectorAll("header .brand,header .site-brand,header .site-title,.상단바 .brand,.top .brand"))
      .forEach((brand) => {
        if (brand === primary || brand.querySelector("a,button")) return;
        const label = (brand.innerText || brand.textContent || "").replace(/\s+/g, " ").trim();
        if (/^(?:돌이\s*사이트|돌이사이트)$/i.test(label)) brand.remove();
      });
  };
  normalizeMainSiteButtons();
  if ("MutationObserver" in window) {
    const homeLinkObserver = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => mutation.addedNodes.forEach((node) => {
        if (node instanceof Element) normalizeMainSiteButtons(node);
      }));
    });
    homeLinkObserver.observe(body, { childList: true, subtree: true });
  }
  document.documentElement.classList.add("dori-system"); body.classList.add("dori-page");
  const pageRoot = document.querySelector("[data-dori-page-root]") || document.querySelector("main") || document.getElementById("사이트") || document.querySelector(".page");
  if (pageRoot && !reduceMotion && !pageRoot.hasAttribute("data-no-page-intro")) pageRoot.classList.add("dori-enter");
  /* Reveal is opt-in; don't overwrite animations built into individual pages. */
  if (!reduceMotion && "IntersectionObserver" in window) {
    const items = document.querySelectorAll("[data-dori-reveal]");
    if (items.length) {
      const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) { entry.target.classList.add("dori-visible"); observer.unobserve(entry.target); }
        });
      }, { threshold: .08 });
      items.forEach((item) => { item.classList.add("dori-reveal"); observer.observe(item); });
    }
  }
  /* Fast pages never show a blocking loader; slow pages get a brief fallback. */
  let loaderShown = false;
  const loaderTimer = window.setTimeout(() => { loaderShown = true; loader.classList.add("show"); }, 320);
  function finishLoading() { window.clearTimeout(loaderTimer); loader.classList.add("done"); }
  if (document.readyState === "complete") finishLoading();
  else window.addEventListener("load", finishLoading, { once: true });
  /* Short transition only for normal same-tab internal navigation. */
  document.addEventListener("click", (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target && event.target.closest ? event.target.closest("a[href]") : null;
    if (!link || link.hasAttribute("download") || link.target === "_blank" || link.target === "_parent" ||
        link.target === "_top" || link.hasAttribute("data-no-transition") || link.closest("[data-no-transition]")) return;
    const raw = link.getAttribute("href");
    if (!raw || raw[0] === "#" || /^javascript:/i.test(raw) || /^mailto:/i.test(raw) || /^tel:/i.test(raw)) return;
    let destination;
    try { destination = new URL(raw, window.location.href); } catch (_) { return; }
    if (destination.origin !== window.location.origin) return;
    if (destination.pathname === window.location.pathname && destination.search === window.location.search) return;
    event.preventDefault(); transition.classList.add("leaving");
    const sheen = document.querySelector(".dori-sheen"); if (sheen) sheen.classList.add("show");
    window.setTimeout(() => window.location.assign(destination.href), reduceMotion ? 0 : 170);
  });
  window.addEventListener("pageshow", () => {
    transition.classList.remove("leaving");
    const sheen = document.querySelector(".dori-sheen"); if (sheen) sheen.classList.remove("show");
    loader.classList.remove("show", "done");
  });
  /* Preserve Doldol Securities tabs without blanket card transforms. */
  if (document.querySelector(".tabs .tab[data-tab]")) {
    const activateTab = (tabName) => {
      document.querySelectorAll(".tabs .tab[data-tab]").forEach((tab) => tab.classList.toggle("active", tab.dataset.tab === tabName));
      document.querySelectorAll(".section[id^='section-']").forEach((section) => section.classList.toggle("active", section.id === "section-" + tabName));
    };
    document.querySelectorAll(".tabs .tab[data-tab]").forEach((tab) => {
      if (tab.dataset.doldolTabBound === "true") return;
      tab.dataset.doldolTabBound = "true";
      tab.addEventListener("click", (event) => { event.preventDefault(); activateTab(tab.dataset.tab); });
    });
  }
  if (!document.querySelector('script[data-dori-daily-attendance]')) {
    const attendanceScript = document.createElement("script");
    attendanceScript.src = siteAssetUrl("js/daily-attendance.js?v=20261023-shared-client-2");
    attendanceScript.dataset.doriDailyAttendance = "true"; attendanceScript.async = true;
    (document.head || document.documentElement).appendChild(attendanceScript);
  }

  /* Keep the shared fixed profile available on all ordinary Dori Site pages.
     The component itself excludes game scenes and the VIP lounge. */
  if (!document.querySelector('script[data-dori-global-profile]')) {
    const profileScript = document.createElement("script");
    profileScript.src = siteAssetUrl("js/dori-global-profile.js?v=20261231-global-profile-auth-nav-2");
    profileScript.dataset.doriGlobalProfile = "true";
    profileScript.async = true;
    (document.head || document.documentElement).appendChild(profileScript);
  }

  /* Keep the authenticated notification center available across site pages. */
  if (document.body?.dataset.disableNotificationCenter !== "true" && !document.querySelector('script[data-dori-notification-center]')) {
    const notificationScript = document.createElement("script");
    notificationScript.src = siteAssetUrl("js/dori-notification-center.js?v=20261023-notifications-4");
    notificationScript.dataset.doriNotificationCenter = "true";
    notificationScript.async = true;
    (document.head || document.documentElement).appendChild(notificationScript);
  }

  /* Account-wide Random Box background: read the authenticated user's equipped_background. */
  (() => {
    const PROJECT_URL = "https://scttowfhygcpdirrekqm.supabase.co";
    const ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNjdHRvd2ZoeWdjcGRpcnJla3FtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAxOTg0MjYsImV4cCI6MjA5NTc3NDQyNn0.XwdQhJ4Ku_C61yXz0k65AztMF9Rfe7Qzn3Av7iWRBqY";
    if (!document.getElementById("dori-site-background-style")) {
      const style = document.createElement("style");
      style.id = "dori-site-background-style";
      style.textContent = "/* ===== Random Box: account-wide site backgrounds ===== */\nbody.dori-site-background-active{\n  background:transparent!important;\n  isolation:isolate;\n}\n.dori-site-background-layer{\n  position:fixed;inset:0;z-index:-1;pointer-events:none;overflow:hidden;\n  background:\n    radial-gradient(ellipse at 50% 0%,rgba(93,119,255,.15),transparent 58%),\n    linear-gradient(145deg,#070d35,#030514 76%);\n  background-size:cover;\n  transform:translateZ(0);\n}\n.dori-site-background-layer::before,\n.dori-site-background-layer::after{\n  content:\"\";position:absolute;inset:-12%;pointer-events:none;\n}\n.dori-site-background-layer::before{\n  opacity:.48;\n  background:\n    radial-gradient(circle at 18% 28%,rgba(105,178,255,.18),transparent 25%),\n    radial-gradient(circle at 78% 72%,rgba(138,108,255,.16),transparent 30%),\n    radial-gradient(circle at 52% 48%,rgba(255,255,255,.035),transparent 52%);\n}\n.dori-site-background-layer::after{\n  opacity:.2;\n  background-image:radial-gradient(rgba(255,255,255,.6) .7px,transparent .9px);\n  background-size:46px 46px;\n  mask-image:linear-gradient(to bottom,transparent,#000 18%,#000 82%,transparent);\n}\n.dori-site-background-layer[data-background=\"BACKGROUND_RARE\"]{\n  background:\n    radial-gradient(ellipse at 16% 20%,rgba(45,133,255,.3),transparent 38%),\n    radial-gradient(ellipse at 86% 76%,rgba(41,93,201,.24),transparent 42%),\n    linear-gradient(145deg,#071b43 0%,#07112f 48%,#030817 100%);\n}\n.dori-site-background-layer[data-background=\"BACKGROUND_SUPER_RARE\"]{\n  background:\n    radial-gradient(ellipse at 15% 12%,rgba(52,180,255,.34),transparent 38%),\n    radial-gradient(ellipse at 84% 24%,rgba(143,95,255,.28),transparent 42%),\n    radial-gradient(ellipse at 48% 100%,rgba(35,107,232,.28),transparent 48%),\n    linear-gradient(135deg,#08163b,#10113b 55%,#050a20);\n}\n.dori-site-background-layer[data-background=\"BACKGROUND_SUPER_RARE\"]::before{\n  opacity:.62;filter:blur(5px);\n  background:conic-gradient(from 35deg at 50% 48%,transparent 0 18%,rgba(67,186,255,.12) 25%,transparent 36% 54%,rgba(163,107,255,.12) 64%,transparent 78%);\n  animation:doriBackgroundAurora 24s ease-in-out infinite alternate;\n}\n.dori-site-background-layer[data-background=\"BACKGROUND_MYTHIC\"]{\n  background:\n    radial-gradient(ellipse at 48% 45%,rgba(115,75,220,.24),transparent 45%),\n    radial-gradient(ellipse at 15% 10%,rgba(63,108,255,.28),transparent 38%),\n    radial-gradient(ellipse at 85% 85%,rgba(201,76,255,.2),transparent 40%),\n    linear-gradient(145deg,#0b0b32,#08091e 58%,#170b32);\n}\n.dori-site-background-layer[data-background=\"BACKGROUND_MYTHIC\"]::before{\n  opacity:.72;background:\n    radial-gradient(circle at 20% 25%,#fff 0 1px,transparent 1.8px),\n    radial-gradient(circle at 68% 18%,rgba(180,202,255,.95) 0 1px,transparent 2px),\n    radial-gradient(circle at 82% 68%,rgba(255,190,255,.9) 0 1px,transparent 2px),\n    radial-gradient(circle at 38% 78%,rgba(156,187,255,.9) 0 1px,transparent 2px),\n    radial-gradient(ellipse at 50% 50%,rgba(156,94,255,.16),transparent 60%);\n  background-size:173px 157px,211px 193px,239px 223px,181px 207px,100% 100%;\n  animation:doriBackgroundStars 36s linear infinite;\n}\n.dori-site-background-layer[data-background=\"BACKGROUND_LEGENDARY\"]{\n  background:\n    radial-gradient(ellipse at 50% -10%,rgba(255,218,130,.34),transparent 43%),\n    radial-gradient(ellipse at 8% 72%,rgba(170,108,255,.24),transparent 38%),\n    radial-gradient(ellipse at 94% 70%,rgba(255,173,95,.2),transparent 36%),\n    linear-gradient(145deg,#21183b 0%,#11102c 48%,#080a1d 100%);\n}\n.dori-site-background-layer[data-background=\"BACKGROUND_LEGENDARY\"]::before{\n  opacity:.62;\n  background:repeating-radial-gradient(ellipse at 50% 50%,transparent 0 70px,rgba(255,221,158,.07) 72px 73px,transparent 76px 145px);\n  animation:doriBackgroundOrbit 70s linear infinite;\n}\n.dori-site-background-layer[data-background=\"BACKGROUND_DORI\"]{\n  background:\n    radial-gradient(ellipse at 50% 0%,rgba(255,230,170,.44),transparent 45%),\n    radial-gradient(ellipse at 12% 72%,rgba(255,171,106,.24),transparent 38%),\n    radial-gradient(ellipse at 90% 78%,rgba(255,218,142,.23),transparent 40%),\n    linear-gradient(145deg,#493052 0%,#292447 45%,#11162e 100%);\n}\n.dori-site-background-layer[data-background=\"BACKGROUND_DORI\"]::before{\n  opacity:.42;\n  background:\n    radial-gradient(ellipse at 50% 55%,rgba(255,240,199,.22),transparent 52%),\n    radial-gradient(circle at 22% 30%,rgba(255,226,169,.8) 0 2px,transparent 3px),\n    radial-gradient(circle at 76% 66%,rgba(255,205,139,.65) 0 2px,transparent 3px);\n  background-size:100% 100%,127px 119px,171px 163px;\n  animation:doriBackgroundAurora 28s ease-in-out infinite alternate;\n}\n.dori-site-background-layer[data-background=\"BACKGROUND_DORONIUM\"]{\n  background:\n    radial-gradient(ellipse at 50% 42%,rgba(66,226,255,.28),transparent 42%),\n    radial-gradient(ellipse at 12% 12%,rgba(60,144,255,.28),transparent 40%),\n    radial-gradient(ellipse at 88% 86%,rgba(77,105,255,.28),transparent 42%),\n    linear-gradient(135deg,#041b38 0%,#071b36 42%,#080d2d 100%);\n}\n.dori-site-background-layer[data-background=\"BACKGROUND_DORONIUM\"]::before{\n  opacity:.72;filter:blur(1px);\n  background:\n    conic-gradient(from 20deg at 50% 50%,transparent 0 12%,rgba(78,236,255,.13) 18%,transparent 26% 43%,rgba(88,130,255,.16) 52%,transparent 64% 80%,rgba(90,235,255,.1) 88%,transparent),\n    repeating-linear-gradient(125deg,transparent 0 44px,rgba(125,242,255,.035) 45px 46px,transparent 47px 92px);\n  animation:doriBackgroundAurora 32s ease-in-out infinite alternate;\n}\n.dori-site-background-layer[data-background=\"BACKGROUND_DORONIUM\"]::after{\n  opacity:.38;background-image:linear-gradient(30deg,transparent 48%,rgba(111,245,255,.14) 49%,transparent 50%),linear-gradient(150deg,transparent 48%,rgba(111,245,255,.1) 49%,transparent 50%);\n  background-size:84px 84px;mask-image:radial-gradient(ellipse at center,#000,transparent 78%);\n}\n@keyframes doriBackgroundAurora{from{transform:translate3d(-1.5%,0,0) rotate(-3deg) scale(1)}to{transform:translate3d(1.5%,1%,0) rotate(3deg) scale(1.08)}}\n@keyframes doriBackgroundStars{from{transform:translate3d(0,0,0)}to{transform:translate3d(-42px,28px,0)}}\n@keyframes doriBackgroundOrbit{from{transform:rotate(0)}to{transform:rotate(360deg)}}\n@media(prefers-reduced-motion:reduce){.dori-site-background-layer::before,.dori-site-background-layer::after{animation:none!important}}\n@media(max-width:600px){.dori-site-background-layer::before{opacity:.38}.dori-site-background-layer::after{background-size:36px 36px}}";
      (document.head || document.documentElement).appendChild(style);
    }

    /* Full-site background theme system — coordinated surfaces, typography, controls and lighting. */
    if (!document.getElementById("dori-site-background-ui-style")) {
      const uiStyle = document.createElement("style");
      uiStyle.id = "dori-site-background-ui-style";
      uiStyle.textContent = `
        body.dori-site-background-active {
          --dori-theme-accent: #83baff;
          --dori-theme-accent-rgb: 75,155,255;
          --dori-theme-accent-soft: rgba(75,155,255,.16);
          --dori-theme-accent-glow: rgba(75,155,255,.25);
          --dori-theme-surface: rgba(8,23,52,.78);
          --dori-theme-surface-raised: rgba(12,31,66,.88);
          --dori-theme-surface-soft: rgba(13,31,64,.58);
          --dori-theme-border: rgba(112,174,255,.32);
          --dori-theme-border-strong: rgba(130,190,255,.52);
          --dori-theme-shadow: rgba(0,0,0,.28);
          --dori-theme-text: #f1f6ff;
          --dori-theme-muted: #b5c5dc;
          --dori-theme-highlight: rgba(255,255,255,.09);
          --dori-theme-control: rgba(7,19,45,.82);
          --dori-theme-gradient: linear-gradient(135deg,rgba(75,155,255,.2),rgba(15,31,66,.82) 58%,rgba(6,15,37,.92));
          color-scheme: dark;
        }
        body[data-dori-site-background="BACKGROUND_RARE"] {
          --dori-theme-accent:#80baff;--dori-theme-accent-rgb:75,155,255;--dori-theme-accent-soft:rgba(75,155,255,.17);--dori-theme-accent-glow:rgba(55,140,255,.3);
          --dori-theme-surface:rgba(7,25,58,.8);--dori-theme-surface-raised:rgba(10,34,75,.9);--dori-theme-surface-soft:rgba(10,31,68,.62);--dori-theme-border:rgba(103,169,255,.34);--dori-theme-border-strong:rgba(130,190,255,.56);--dori-theme-shadow:rgba(0,8,28,.34);--dori-theme-text:#edf5ff;--dori-theme-muted:#afc5e5;--dori-theme-highlight:rgba(130,185,255,.1);--dori-theme-control:rgba(5,19,47,.86);--dori-theme-gradient:linear-gradient(135deg,rgba(40,117,224,.24),rgba(8,27,62,.86) 58%,rgba(4,14,36,.94));
        }
        body[data-dori-site-background="BACKGROUND_SUPER_RARE"] {
          --dori-theme-accent:#83e1ff;--dori-theme-accent-rgb:82,190,255;--dori-theme-accent-soft:rgba(82,190,255,.18);--dori-theme-accent-glow:rgba(54,197,255,.32);
          --dori-theme-surface:rgba(8,25,62,.78);--dori-theme-surface-raised:rgba(12,37,79,.9);--dori-theme-surface-soft:rgba(10,34,76,.6);--dori-theme-border:rgba(104,202,255,.36);--dori-theme-border-strong:rgba(126,221,255,.58);--dori-theme-shadow:rgba(0,7,30,.35);--dori-theme-text:#edfbff;--dori-theme-muted:#b0d5e8;--dori-theme-highlight:rgba(122,220,255,.11);--dori-theme-control:rgba(5,21,51,.86);--dori-theme-gradient:linear-gradient(130deg,rgba(27,155,221,.22),rgba(17,29,78,.84) 55%,rgba(5,15,42,.95));
        }
        body[data-dori-site-background="BACKGROUND_MYTHIC"] {
          --dori-theme-accent:#c4a0ff;--dori-theme-accent-rgb:174,126,255;--dori-theme-accent-soft:rgba(174,126,255,.18);--dori-theme-accent-glow:rgba(159,93,255,.32);
          --dori-theme-surface:rgba(29,17,62,.8);--dori-theme-surface-raised:rgba(42,24,82,.9);--dori-theme-surface-soft:rgba(34,19,70,.62);--dori-theme-border:rgba(187,148,255,.34);--dori-theme-border-strong:rgba(205,174,255,.58);--dori-theme-shadow:rgba(12,2,34,.38);--dori-theme-text:#f7f0ff;--dori-theme-muted:#c8b8e2;--dori-theme-highlight:rgba(207,177,255,.1);--dori-theme-control:rgba(21,12,49,.88);--dori-theme-gradient:linear-gradient(135deg,rgba(143,83,230,.24),rgba(37,21,75,.86) 58%,rgba(17,10,42,.95));
        }
        body[data-dori-site-background="BACKGROUND_LEGENDARY"] {
          --dori-theme-accent:#f0ce8d;--dori-theme-accent-rgb:238,190,112;--dori-theme-accent-soft:rgba(238,190,112,.18);--dori-theme-accent-glow:rgba(240,190,105,.3);
          --dori-theme-surface:rgba(39,29,54,.82);--dori-theme-surface-raised:rgba(54,39,69,.91);--dori-theme-surface-soft:rgba(43,31,59,.64);--dori-theme-border:rgba(239,202,139,.35);--dori-theme-border-strong:rgba(255,219,157,.6);--dori-theme-shadow:rgba(17,9,27,.38);--dori-theme-text:#fff8e9;--dori-theme-muted:#d6c5a8;--dori-theme-highlight:rgba(255,222,166,.1);--dori-theme-control:rgba(28,20,44,.88);--dori-theme-gradient:linear-gradient(135deg,rgba(178,125,56,.24),rgba(47,34,64,.86) 58%,rgba(22,17,39,.95));
        }
        body[data-dori-site-background="BACKGROUND_DORI"] {
          --dori-theme-accent:#ffd0a6;--dori-theme-accent-rgb:255,190,139;--dori-theme-accent-soft:rgba(255,190,139,.18);--dori-theme-accent-glow:rgba(255,177,125,.3);
          --dori-theme-surface:rgba(52,33,57,.8);--dori-theme-surface-raised:rgba(69,43,68,.9);--dori-theme-surface-soft:rgba(58,36,61,.62);--dori-theme-border:rgba(255,204,159,.35);--dori-theme-border-strong:rgba(255,220,183,.58);--dori-theme-shadow:rgba(26,13,28,.35);--dori-theme-text:#fff5ed;--dori-theme-muted:#e0c4b4;--dori-theme-highlight:rgba(255,224,195,.1);--dori-theme-control:rgba(39,25,49,.88);--dori-theme-gradient:linear-gradient(135deg,rgba(205,126,98,.23),rgba(67,42,71,.86) 58%,rgba(31,25,50,.95));
        }
        body[data-dori-site-background="BACKGROUND_DORONIUM"] {
          --dori-theme-accent:#78edff;--dori-theme-accent-rgb:75,220,245;--dori-theme-accent-soft:rgba(75,220,245,.18);--dori-theme-accent-glow:rgba(54,220,255,.34);
          --dori-theme-surface:rgba(5,31,56,.82);--dori-theme-surface-raised:rgba(7,45,73,.92);--dori-theme-surface-soft:rgba(5,39,66,.64);--dori-theme-border:rgba(91,226,255,.36);--dori-theme-border-strong:rgba(112,239,255,.6);--dori-theme-shadow:rgba(0,12,29,.4);--dori-theme-text:#eaffff;--dori-theme-muted:#add5df;--dori-theme-highlight:rgba(113,238,255,.11);--dori-theme-control:rgba(3,24,48,.9);--dori-theme-gradient:linear-gradient(135deg,rgba(25,166,192,.23),rgba(7,39,70,.88) 58%,rgba(4,17,42,.96));
        }

        /* Keep a continuous atmospheric wash behind the actual background artwork. */
        body.dori-site-background-active:after {
          content:"";position:fixed;inset:0;z-index:-1;pointer-events:none;
          background:radial-gradient(ellipse at 50% -12%,var(--dori-theme-accent-glow),transparent 54%),
                     linear-gradient(180deg,rgba(var(--dori-theme-accent-rgb),.035),transparent 48%,rgba(0,0,0,.08));
          opacity:.95;
        }
        body.dori-site-background-active :is(header,.header,.site-header,.topbar,.navbar,.nav-bar,.sidebar,.mobile-nav,.bottom-nav,.site-nav,.main-nav) {
          background:var(--dori-theme-surface)!important;border-color:var(--dori-theme-border)!important;
          box-shadow:0 12px 34px var(--dori-theme-shadow),inset 0 1px 0 var(--dori-theme-highlight)!important;
          -webkit-backdrop-filter:blur(22px) saturate(145%);backdrop-filter:blur(22px) saturate(145%);
        }
        body.dori-site-background-active :is(.card,.glass-card,.panel,.content-card,.settings-card,.feature-card,.menu-card,.menu-item-card,.stat-card,.info-card,.section-card,.widget-card,.modal-card,.modal-content,.dialog,.dropdown-menu,.popover,.toast,.notice-card,.list-card,.quick-card,.room-card,.tool-card,.shop-card,.collection-card,.member-card,.profile-card,.calendar-card,.news-card,.article-card,.dashboard-card,.service-card,.dori-public-feature-card,.dori-public-showcase,.dori-feedback-home-link,.rockey-calendar-home) {
          color:var(--dori-theme-text)!important;background:linear-gradient(145deg,var(--dori-theme-surface-raised),var(--dori-theme-surface))!important;
          border-color:var(--dori-theme-border)!important;
          box-shadow:0 16px 42px var(--dori-theme-shadow),inset 0 1px 0 var(--dori-theme-highlight)!important;
          -webkit-backdrop-filter:blur(20px) saturate(138%);backdrop-filter:blur(20px) saturate(138%);
        }
        body.dori-site-background-active :is(.card,.glass-card,.panel,.content-card,.settings-card,.feature-card,.menu-card,.stat-card,.info-card,.section-card,.widget-card,.modal-card,.room-card,.tool-card,.shop-card,.collection-card,.member-card,.profile-card,.calendar-card,.news-card,.article-card,.dashboard-card,.service-card) :is(p,small,.muted,.description,.subtitle,.hint,.meta,.secondary-text) {
          color:var(--dori-theme-muted)!important;
        }
        body.dori-site-background-active :is(h1,h2,h3,h4,.section-title,.card-title,.panel-title,.page-title,.hero-title,.heading-title) {
          text-shadow:0 2px 22px var(--dori-theme-accent-glow);
        }
        body.dori-site-background-active :is(.eyebrow,.section-eyebrow,.section-kicker,.dori-public-eyebrow,.dori-public-feature-index,.site-background-current,.site-preferences-device,.stat-value,.quick-icon,.brand-mark,.accent,.highlight,.gold-text) {
          color:var(--dori-theme-accent)!important;
        }
        body.dori-site-background-active :is(button,.btn,.button,.primary-btn,.secondary-btn,.quiet-btn,.tab,.nav-link,.room-tab,.top-link,.theme-trigger,.site-pref-toggle,[role="tab"],[role="button"]) {
          border-color:var(--dori-theme-border)!important;
          transition:background .48s cubic-bezier(.2,.75,.25,1),border-color .48s cubic-bezier(.2,.75,.25,1),color .48s cubic-bezier(.2,.75,.25,1),box-shadow .48s cubic-bezier(.2,.75,.25,1),transform .24s ease;
        }
        body.dori-site-background-active :is(.primary-btn,.btn-primary,.button-primary,.primary-button,.cta-button,.메인버튼,[data-dori-accent]) {
          color:#fff!important;background:linear-gradient(115deg,rgba(var(--dori-theme-accent-rgb),.72),var(--dori-theme-accent),rgba(var(--dori-theme-accent-rgb),.78))!important;
          border-color:var(--dori-theme-accent)!important;box-shadow:0 8px 26px var(--dori-theme-accent-glow),inset 0 1px 0 rgba(255,255,255,.24)!important;
        }
        body.dori-site-background-active :is(.secondary-btn,.quiet-btn,.tab,.room-tab,.top-link,.theme-trigger,.site-pref-toggle,[role="tab"]) {
          color:var(--dori-theme-text)!important;background:var(--dori-theme-surface-soft)!important;
        }
        body.dori-site-background-active :is(.tab.active,.room-tab.active,[role="tab"][aria-selected="true"],button[aria-pressed="true"],.active>.nav-link) {
          color:var(--dori-theme-accent)!important;background:linear-gradient(135deg,var(--dori-theme-accent-soft),var(--dori-theme-surface-raised))!important;
          border-color:var(--dori-theme-border-strong)!important;box-shadow:inset 0 0 0 1px var(--dori-theme-highlight),0 5px 20px var(--dori-theme-accent-glow)!important;
        }
        body.dori-site-background-active :is(input,select,textarea,.site-pref-font-preview,.site-pref-font-number,.search-input,.form-control) {
          color:var(--dori-theme-text)!important;background:var(--dori-theme-control)!important;border-color:var(--dori-theme-border)!important;
          box-shadow:inset 0 1px 3px rgba(0,0,0,.16)!important;
        }
        body.dori-site-background-active :is(input,select,textarea)::placeholder {color:var(--dori-theme-muted)!important;opacity:.78}
        body.dori-site-background-active :is(a:hover,button:hover) {border-color:var(--dori-theme-border-strong)!important}
        body.dori-site-background-active :is(hr,.divider,.separator) {border-color:var(--dori-theme-border)!important;opacity:.85}
        body.dori-site-background-active :is(.progress,.progress-track,.meter,.bar-track) {background:var(--dori-theme-surface-raised)!important;border-color:var(--dori-theme-border)!important}
        body.dori-site-background-active :is(.progress-fill,.progress-bar,.meter-fill) {background:linear-gradient(90deg,rgba(var(--dori-theme-accent-rgb),.7),var(--dori-theme-accent))!important;box-shadow:0 0 16px var(--dori-theme-accent-glow)}
        body.dori-site-background-active :is(table,thead,tbody,tr,th,td) {border-color:var(--dori-theme-border)}
        body.dori-site-background-active :is(th) {color:var(--dori-theme-accent)!important;background:var(--dori-theme-surface-raised)!important}
        body.dori-site-background-active :is(tr:hover,tbody tr:nth-child(even)) {background:var(--dori-theme-highlight)!important}
        body.dori-site-background-active :is(.site-preferences-item,.site-background-settings,.site-preferences-footer,.site-preferences-heading) {
          border-color:var(--dori-theme-border)!important;
        }
        body.dori-site-background-active :is(.site-preferences-item,.site-background-settings) {
          background:linear-gradient(145deg,var(--dori-theme-surface-raised),var(--dori-theme-surface-soft))!important;
          box-shadow:0 10px 28px var(--dori-theme-shadow),inset 0 1px 0 var(--dori-theme-highlight)!important;
        }
        body.dori-site-background-active :is(.site-preferences-copy strong,.site-background-heading h3,.site-pref-font-current label) {color:var(--dori-theme-text)!important}
        body.dori-site-background-active :is(.site-preferences-copy span,.site-background-heading p,.site-background-hint,.site-pref-font-limits) {color:var(--dori-theme-muted)!important}
        body.dori-site-background-active :is(.site-background-card,.site-background-default) {
          color:var(--dori-theme-text)!important;background:var(--dori-theme-surface)!important;border-color:var(--dori-theme-border)!important;
        }
        body.dori-site-background-active :is(.site-background-card[aria-pressed="true"],.site-background-default:hover) {
          border-color:var(--dori-theme-accent)!important;box-shadow:0 0 0 1px var(--dori-theme-accent),0 10px 28px var(--dori-theme-accent-glow)!important;
        }
        body.dori-site-background-active :is(.site-background-preview,.quick-icon,.avatar) {border-color:var(--dori-theme-border-strong)!important;box-shadow:0 0 20px var(--dori-theme-accent-glow)}
        body.dori-site-background-active :is(.hero,.welcome-panel,.page-hero,.page-banner,.dashboard-hero,.intro-panel) {
          border-color:var(--dori-theme-border)!important;
          background:var(--dori-theme-gradient)!important;
          box-shadow:0 20px 56px var(--dori-theme-shadow),inset 0 1px 0 var(--dori-theme-highlight)!important;
        }
        body.dori-site-background-active :is(.hero:before,.welcome-panel:before,.welcome-panel:after) {opacity:.38}
        body.dori-site-background-active :is(.empty-state,.loading-state,.skeleton,.placeholder-panel) {background:var(--dori-theme-surface-soft)!important;border-color:var(--dori-theme-border)!important}
        @media (prefers-reduced-motion:no-preference) {
          body.dori-site-background-active :is(.card,.glass-card,.panel,.content-card,.settings-card,.feature-card,.menu-card,.stat-card,.info-card,.section-card,.widget-card,.modal-card,.room-card,.tool-card,.shop-card,.collection-card,.member-card,.profile-card,.calendar-card,.news-card,.article-card,.dashboard-card,.service-card) {
            transition:background .55s cubic-bezier(.2,.75,.25,1),border-color .55s cubic-bezier(.2,.75,.25,1),box-shadow .55s cubic-bezier(.2,.75,.25,1),color .55s cubic-bezier(.2,.75,.25,1);
          }
        }
        @media (prefers-reduced-motion:reduce) {
          body.dori-site-background-active,body.dori-site-background-active * {transition-duration:.01ms!important;animation-duration:.01ms!important}
        }
      `;
      (document.head || document.documentElement).appendChild(uiStyle);
    }

    const ALLOWED = new Set(["BACKGROUND_RARE","BACKGROUND_SUPER_RARE","BACKGROUND_MYTHIC","BACKGROUND_LEGENDARY","BACKGROUND_DORI","BACKGROUND_DORONIUM"]);
    const apply = (rawCode) => {
      const code = String(rawCode || "").toUpperCase();
      const valid = ALLOWED.has(code) ? code : "";
      let layer = document.querySelector(".dori-site-background-layer");
      if (!valid) {
        if (layer) layer.remove();
        document.body?.classList.remove("dori-site-background-active");
        delete document.body?.dataset.doriSiteBackground;
        return;
      }
      if (!layer) {
        layer = document.createElement("div");
        layer.className = "dori-site-background-layer";
        layer.setAttribute("aria-hidden","true");
        document.body?.prepend(layer);
      }
      layer.dataset.background = valid;
      document.body?.classList.add("dori-site-background-active");
      document.body.dataset.doriSiteBackground = valid;
    };
    window.applyDoriSiteBackground = apply;
    const clientReady = async () => {
      const shared = () => window.doriSupabase || window.supabaseClient || window.sb || null;
      for (let i=0;i<120;i++) {
        const client=shared();
        if(client) return client;
        await new Promise(resolve=>window.setTimeout(resolve,25));
      }
      if (window.__doriSiteBackgroundClient) return window.__doriSiteBackgroundClient;
      let createClient = window.supabase && window.supabase.createClient;
      if (!createClient) {
        const module = await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm");
        createClient = module.createClient;
      }
      const client = createClient(PROJECT_URL,ANON_KEY);
      if (!window.doriSupabase) window.doriSupabase = client;
      window.__doriSiteBackgroundClient = window.doriSupabase || client;
      return window.__doriSiteBackgroundClient;
    };
    let loadSequence = 0;
    let subscribedClient = null;
    const attachAuthListener = client => {
      if (!client?.auth?.onAuthStateChange || subscribedClient === client) return;
      subscribedClient = client;
      client.auth.onAuthStateChange(event => {
        if (event === "SIGNED_OUT") apply("");
        else if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED" || event === "USER_UPDATED") load();
      });
    };
    const load = async () => {
      const sequence = ++loadSequence;
      try {
        const client = await clientReady();
        attachAuthListener(client);
        const {data:{session},error:sessionError} = await client.auth.getSession();
        if(sessionError) throw sessionError;
        if(!session) { apply(""); return; }
        const {data,error} = await client.from("dori_site_customization")
          .select("equipped_background").eq("user_id",session.user.id).maybeSingle();
        if(error) throw error;
        if(sequence!==loadSequence) return;
        apply(data?.equipped_background || "");
      } catch(error) {
        console.warn("돌이사이트 배경을 불러오지 못했습니다:",error);
      }
    };
    const start = () => {
      if(!document.body) return;
      load();
      window.addEventListener("storage",event=>{
        if(event.key && event.key.includes("auth-token")) load();
      });
    };
    if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",start,{once:true});
    else start();
  })();

})();
