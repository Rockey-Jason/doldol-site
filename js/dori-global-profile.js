/* DORI GLOBAL PROFILE — shared account entry for non-game Dori Site pages. */
(() => {
  "use strict";
  if (window.__DORI_GLOBAL_PROFILE__) return;

  const script = document.currentScript || document.querySelector('script[data-dori-global-profile]');
  const SITE_ROOT = script && script.src
    ? new URL("../", script.src)
    : new URL("./", window.location.href);
  const asset = (path) => new URL(path, SITE_ROOT).href;

  // Profile links must bypass the page-transition interceptor and navigate
  // directly. This keeps authentication reachable from both legacy and
  // standalone profile menus, including the installed PWA.
  function configureAccountLink(anchor, path) {
    const destination = asset(path);
    anchor.href = destination;
    anchor.dataset.noTransition = "true";
    anchor.dataset.doriAccountDestination = path;
    anchor.addEventListener("click", (event) => {
      if (event.defaultPrevented || event.button !== 0 ||
          event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      window.location.assign(destination);
    });
    return anchor;
  }
  const DEFAULT_AVATAR = "https://i.postimg.cc/qB2wnCCq/1000004618-(2).png";
  const SUPABASE_URL = "https://scttowfhygcpdirrekqm.supabase.co";
  const SUPABASE_KEY = "sb_publishable_-ZvJjR5oRhWxGge0l-l86g_Nv0ttZLF";
  const EXCLUDED_PATHS = [
    /\/dori-arena(?:\/|$)/i,
    /\/doronium-factory(?:\/|$)/i,
    /\/dog-sailer(?:\/|$)/i,
    /\/rockey-client(?:\/|$)/i,
    /\/dori-world\/vip-lounge\.html$/i,
    /\/(?:gamepage|dori-full-throttle|dori-throw|rockey-clicker|rockey-time-attack|rockey-study-formula)\.html$/i
  ];
  const path = window.location.pathname;
  if (EXCLUDED_PATHS.some((pattern) => pattern.test(path))) return;
  if (document.body && document.body.dataset.doriHideGlobalProfile === "true") return;
  window.__DORI_GLOBAL_PROFILE__ = true;

  const loadStyles = () => {
    if (!document.querySelector('link[data-dori-global-profile-style]')) {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = asset("css/dori-global-profile.css?v=20261231-global-profile-1");
      link.dataset.doriGlobalProfileStyle = "true";
      (document.head || document.documentElement).appendChild(link);
    }
    if (!document.querySelector('link[data-dori-profile-frame-style]')) {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = asset("css/dori-profile-frame.css?v=20261114-frame-geometry-1");
      link.dataset.doriProfileFrameStyle = "true";
      (document.head || document.documentElement).appendChild(link);
    }
  };

  const text = (node, value) => { if (node) node.textContent = String(value == null ? "" : value); };
  const safeImageUrl = (value) => {
    if (!value) return DEFAULT_AVATAR;
    try {
      const url = new URL(String(value), SITE_ROOT);
      return url.protocol === "http:" || url.protocol === "https:" ? url.href : DEFAULT_AVATAR;
    } catch (_) { return DEFAULT_AVATAR; }
  };
  const delay = (ms) => new Promise((resolve) => window.setTimeout(resolve, ms));

  async function loadSupabaseLibrary() {
    if (window.supabase && typeof window.supabase.createClient === "function") return true;
    const existing = document.querySelector('script[data-dori-global-supabase]');
    if (existing) {
      for (let i = 0; i < 120; i++) {
        if (window.supabase && typeof window.supabase.createClient === "function") return true;
        await delay(50);
      }
      return false;
    }
    const tag = document.createElement("script");
    tag.src = asset("js/supabase.min.js?v=2.117.2");
    tag.async = true;
    tag.dataset.doriGlobalSupabase = "true";
    (document.head || document.documentElement).appendChild(tag);
    for (let i = 0; i < 120; i++) {
      if (window.supabase && typeof window.supabase.createClient === "function") return true;
      await delay(50);
    }
    return false;
  }

  async function getSharedClient() {
    for (let i = 0; i < 100; i++) {
      const shared = window.doriSupabase || window.supabaseClient || window.sb;
      if (shared && shared.auth) return shared;
      await delay(50);
    }
    if (!await loadSupabaseLibrary()) return null;
    const latest = window.doriSupabase || window.supabaseClient || window.sb;
    if (latest && latest.auth) return latest;
    const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });
    if (!window.doriSupabase) window.doriSupabase = client;
    return window.doriSupabase || client;
  }

  function createAuthActions() {
    const box = document.createElement("div");
    box.className = "dori-global-profile-auth";
    const login = document.createElement("a");
    configureAccountLink(login, "login.html");
    login.textContent = "로그인";
    const signup = document.createElement("a");
    configureAccountLink(signup, "signin.html");
    signup.textContent = "회원가입";
    box.append(login, signup);
    return box;
  }

  function createLink(icon, title, href) {
    const link = document.createElement("a");
    link.className = "dori-global-profile-link";
    link.href = asset(href);
    const symbol = document.createElement("span");
    symbol.textContent = icon;
    const label = document.createElement("span");
    label.textContent = title;
    link.append(symbol, label);
    return link;
  }

  function createSignOutButton(client, menu) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "dori-global-profile-signout";
    const icon = document.createElement("span");
    icon.textContent = "↗";
    const label = document.createElement("span");
    label.textContent = "로그아웃";
    button.append(icon, label);
    button.addEventListener("click", async () => {
      button.disabled = true;
      try {
        await client.auth.signOut();
        menu.classList.remove("is-open");
        window.location.reload();
      } catch (error) {
        console.warn("[Dori Global Profile] 로그아웃 실패:", error);
        button.disabled = false;
      }
    });
    return button;
  }

  function buildStandaloneProfile() {
    const root = document.createElement("div");
    root.id = "dori-global-profile-root";
    root.innerHTML =
      '<button type="button" class="dori-global-profile-trigger" aria-label="내 프로필 열기" aria-expanded="false" aria-controls="dori-global-profile-menu">' +
        '<span class="dori-global-profile-avatar profile-image-wrapper">' +
          '<img class="dori-global-profile-image" alt="내 프로필" src="' + DEFAULT_AVATAR + '" decoding="async">' +
        '</span>' +
        '<span class="dori-global-profile-decoration" aria-hidden="true"></span>' +
      '</button>' +
      '<section class="dori-global-profile-menu" id="dori-global-profile-menu" aria-label="내 프로필 메뉴" hidden>' +
        '<header class="dori-global-profile-heading">' +
          '<div class="dori-global-profile-heading-copy"><strong class="dori-global-profile-name">돌이 회원</strong><small class="dori-global-profile-title">나의 돌이사이트 계정</small></div>' +
          '<span class="dori-global-profile-level">Lv.1</span>' +
        '</header>' +
        '<div class="dori-global-profile-stats">' +
          '<div class="dori-global-profile-stat"><span>보유 돌돌코인</span><strong data-profile-coins>0</strong></div>' +
          '<div class="dori-global-profile-stat"><span>현재 EXP</span><strong data-profile-exp>0 EXP</strong></div>' +
        '</div>' +
        '<nav class="dori-global-profile-actions" aria-label="계정 메뉴"></nav>' +
        '<div class="dori-global-profile-auth" hidden></div>' +
        '<div class="dori-global-profile-note">계정 데이터는 돌이사이트의 기존 계정과 연결됩니다.</div>' +
      '</section>';
    document.body.appendChild(root);

    const trigger = root.querySelector(".dori-global-profile-trigger");
    const menu = root.querySelector(".dori-global-profile-menu");
    const actions = root.querySelector(".dori-global-profile-actions");
    const authActions = root.querySelector(".dori-global-profile-auth");
    const nameNode = root.querySelector(".dori-global-profile-name");
    const titleNode = root.querySelector(".dori-global-profile-title");
    const levelNode = root.querySelector(".dori-global-profile-level");
    const image = root.querySelector(".dori-global-profile-image");
    const avatarWrap = root.querySelector(".dori-global-profile-avatar");
    const decoration = root.querySelector(".dori-global-profile-decoration");

    [
      ["◉", "프로필 스튜디오", "dori-profile.html"],
      ["🏆", "돌이 도감 · 업적과 칭호", "dori-codex.html"],
      ["⚙️", "계정 및 사이트 설정", "settings.html"],
      ["✦", "돌이 패스", "dori-pass.html"],
      ["🎯", "일일 미션", "daily-missions.html"],
      ["▦", "출석 체크", "index.html?open=attendance"],
      ["⌂", "커뮤니티", "dori-community.html"],
      ["⌁", "고객센터", "dori-support.html"]
    ].forEach(([icon, label, href]) => actions.appendChild(createLink(icon, label, href)));

    const toggleMenu = (open) => {
      const next = typeof open === "boolean" ? open : !menu.classList.contains("is-open");
      menu.classList.toggle("is-open", next);
      menu.hidden = !next;
      trigger.setAttribute("aria-expanded", String(next));
    };
    trigger.addEventListener("click", () => toggleMenu());
    document.addEventListener("pointerdown", (event) => {
      if (!root.contains(event.target)) toggleMenu(false);
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && menu.classList.contains("is-open")) {
        toggleMenu(false);
        trigger.focus({ preventScroll: true });
      }
    });
    authActions.replaceChildren(createAuthActions());
    return {
      root, trigger, menu, actions, authActions, nameNode, titleNode, levelNode,
      image, avatarWrap, decoration, toggleMenu,
      setSignedOut() {
        actions.hidden = true;
        authActions.hidden = false;
        text(nameNode, "돌이 회원");
        text(titleNode, "로그인 후 나의 계정을 확인해요");
        text(levelNode, "GUEST");
        image.src = DEFAULT_AVATAR;
        decoration.replaceChildren();
        avatarWrap.removeAttribute("data-vip-tier");
      },
      setSignedIn(user, row, customization) {
        actions.hidden = false;
        authActions.hidden = true;
        const name = row && (row.name || row.login_id) || (user && user.email ? user.email.split("@")[0] : "돌이 회원");
        const level = Math.max(1, Number(row && row.user_level) || 1);
        const exp = Math.max(0, Number(row && row.exp) || 0);
        const coin = Math.max(0, Number(row && row.doldolcoin) || 0);
        const title = row && row.equipped_title ? String(row.equipped_title) : "칭호 없음";
        text(nameNode, name);
        text(titleNode, title);
        text(levelNode, "Lv." + level);
        text(root.querySelector("[data-profile-coins]"), coin.toLocaleString("ko-KR"));
        text(root.querySelector("[data-profile-exp]"), exp.toLocaleString("ko-KR") + " EXP");
        image.src = safeImageUrl(row && row.profile_image);
        ["skin", "effect"].forEach((key) => {
          const value = String(customization && customization["equipped_" + key] && typeof customization["equipped_" + key] === "object"
            ? customization["equipped_" + key].item_code || ""
            : customization && customization["equipped_" + key] || "").toUpperCase();
          if (value) image.dataset[key] = value;
          else delete image.dataset[key];
        });
        const tier = level >= 8 ? "royal" : level >= 5 ? "elite" : level >= 2 ? "basic" : null;
        document.body.classList.remove("vip-profile-basic", "vip-profile-elite", "vip-profile-royal");
        if (tier) document.body.classList.add("vip-profile-" + tier);
        const importFrame = () => import(asset("js/dori-profile-frame.js?v=20261114-frame-geometry-1"))
          .then((module) => module.applyDoriProfileFrame(avatarWrap, customization && customization.equipped_frame, level))
          .catch((error) => console.warn("[Dori Global Profile] 프로필 프레임 적용 실패:", error));
        void importFrame();
        if (customization && customization.equipped_frame) {
          avatarWrap.title = customization.equipped_frame.item_name || "장착한 프로필 프레임";
        } else {
          avatarWrap.removeAttribute("title");
        }
      },
      setDecorations(values) {
        decoration.replaceChildren();
        const pairs = [
          ["equipped_hat", "🎩", "모자"],
          ["equipped_glasses", "👓", "안경"],
          ["equipped_clothes", "👕", "옷"],
          ["equipped_cape", "🦸", "망토"]
        ];
        const codeOf = (value) => String(value && typeof value === "object" ? value.item_code || "" : value || "");
        pairs.forEach(([field, emoji, label]) => {
          if (!codeOf(values && values[field])) return;
          const chip = document.createElement("span");
          chip.textContent = emoji;
          chip.title = label;
          decoration.appendChild(chip);
        });
      }
    };
  }

  function prepareLegacyProfile() {
    const avatar = document.getElementById("돌이프로필고정틀");
    const image = document.getElementById("돌이사진");
    const menu = document.getElementById("메뉴");
    if (!avatar || !image || !menu) return null;
    document.body.classList.add("dori-global-profile-enabled");
    let authActions = menu.querySelector(".dori-global-profile-auth-actions");
    if (!authActions) {
      authActions = document.createElement("div");
      authActions.className = "dori-global-profile-auth-actions";
      const login = document.createElement("a");
      configureAccountLink(login, "login.html");
      login.textContent = "로그인";
      const signup = document.createElement("a");
      configureAccountLink(signup, "signin.html");
      signup.textContent = "회원가입";
      authActions.append(login, signup);
      menu.prepend(authActions);
    }
    return {
      avatar, image, menu, authActions,
      setSignedOut() {
        document.body.classList.add("dori-global-profile-logged-out");
        document.body.classList.remove("dori-global-profile-logged-in");
        menu.classList.remove("menu-show", "menu-hide");
        image.src = DEFAULT_AVATAR;
      },
      setSignedIn() {
        document.body.classList.remove("dori-global-profile-logged-out");
        document.body.classList.add("dori-global-profile-logged-in");
      }
    };
  }

  async function fetchUserRow(client, userId) {
    try {
      const result = await client.from("users").select("*").eq("user_id", userId).maybeSingle();
      if (result.error) throw result.error;
      return result.data || null;
    } catch (error) {
      console.warn("[Dori Global Profile] 계정 정보 조회 실패:", error);
      return null;
    }
  }

  async function fetchCustomization(client, userId) {
    try {
      const result = await client.from("dori_site_customization")
        .select("equipped_hat,equipped_glasses,equipped_clothes,equipped_cape,equipped_skin,equipped_effect,equipped_frame")
        .eq("user_id", userId).maybeSingle();
      if (result.error) throw result.error;
      return result.data || null;
    } catch (error) {
      console.warn("[Dori Global Profile] 프로필 꾸미기 조회 실패:", error);
      return null;
    }
  }

  async function start() {
    loadStyles();
    if (!document.body) return;
    const legacy = prepareLegacyProfile();
    const standalone = legacy ? null : buildStandaloneProfile();
    const surface = legacy || standalone;

    if (standalone) standalone.setSignedOut();
    if (legacy) legacy.setSignedOut();

    const client = await getSharedClient();
    if (!client) return;
    const applySession = async (session) => {
      const user = session && session.user ? session.user : null;
      if (!user) {
        if (legacy) legacy.setSignedOut();
        if (standalone) standalone.setSignedOut();
        return;
      }
      if (legacy) {
        legacy.setSignedIn();
        return;
      }
      const row = await fetchUserRow(client, user.id);
      const customization = await fetchCustomization(client, user.id);
      standalone.setSignedIn(user, row || {}, customization || {});
      if (customization) standalone.setDecorations(customization);
    };
    try {
      const result = await client.auth.getSession();
      if (result.error) throw result.error;
      await applySession(result.data && result.data.session || null);
    } catch (error) {
      console.warn("[Dori Global Profile] 세션 확인 실패:", error);
      if (legacy) legacy.setSignedOut();
      if (standalone) standalone.setSignedOut();
    }
    try {
      client.auth.onAuthStateChange((_event, session) => {
        window.setTimeout(() => { void applySession(session || null); }, 0);
      });
    } catch (error) {
      console.warn("[Dori Global Profile] 인증 상태 구독 실패:", error);
    }
  }

  const run = () => { void start(); };
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", run, { once: true });
  } else {
    run();
  }
})();