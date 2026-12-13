(() => {
  "use strict";
  const TOKEN_PARAM = "admin_verify_token";

  function announce(message, type = "info") {
    const doc = window.document;
    if (!doc?.body) return;
    let node = doc.getElementById("dori-admin-auth-notice");
    if (!node) {
      node = doc.createElement("div");
      node.id = "dori-admin-auth-notice";
      node.setAttribute("role", "status");
      node.setAttribute("aria-live", "polite");
      Object.assign(node.style, {
        position:"fixed",left:"50%",bottom:"22px",transform:"translateX(-50%)",
        zIndex:"2147483000",width:"min(560px,calc(100vw - 28px))",padding:"13px 17px",
        borderRadius:"13px",border:"1px solid #55708e",background:"#10233b",color:"#f4f7fb",
        boxShadow:"0 16px 44px #0008",font:"13px/1.6 system-ui,sans-serif",textAlign:"center",display:"none"
      });
      doc.body.appendChild(node);
    }
    node.style.borderColor = type === "error" ? "#d97983" : type === "success" ? "#73cba7" : "#83bce0";
    node.textContent = String(message || "");
    node.style.display = "block";
    if (node._doriTimer) window.clearTimeout(node._doriTimer);
    node._doriTimer = window.setTimeout(() => { node.style.display = "none"; }, 6500);
  }

  async function inspect(client) {
    if (!client?.auth?.getSession || !client?.rpc) {
      throw new Error("관리자 권한 확인 클라이언트를 초기화하지 못했습니다.");
    }
    const { data, error: sessionError } = await client.auth.getSession();
    if (sessionError) throw sessionError;
    const session = data?.session || null;
    if (!session?.user?.id) return { status:"signed_out", session:null };

    // The database is the only authority: it checks auth.uid(), is_admin and user_level >= 10.
    // No email verification token, verification-session row, or client-side profile flag is used.
    const { data: allowed, error: authorizationError } = await client.rpc("admin_is_authorized");
    if (authorizationError) throw authorizationError;
    return allowed === true
      ? { status:"authorized", session }
      : { status:"not_admin", session };
  }

  async function completeEmailVerification(client) {
    // Backward compatibility for links issued before the second-factor flow was removed.
    // A legacy admin_verify_token is no longer exchanged or required for protected access.
    const callbackUrl = new URL(window.location.href);
    if (!callbackUrl.searchParams.has(TOKEN_PARAM)) return { ok:true, skipped:true };

    callbackUrl.searchParams.delete(TOKEN_PARAM);
    window.history.replaceState(window.history.state || null, "", callbackUrl.pathname + callbackUrl.search + callbackUrl.hash);

    // Allow Supabase to finish any normal sign-in hash exchange before removing it.
    if (client?.auth?.getSession) {
      const { error } = await client.auth.getSession();
      if (error) throw error;
    }

    const clean = new URL(window.location.href);
    clean.hash = "";
    window.history.replaceState(window.history.state || null, "", clean.pathname + clean.search);
    const message = "관리자 이메일 2차 인증은 종료되었습니다. 로그인 계정의 관리자 권한을 바로 확인합니다.";
    announce(message, "info");
    return { ok:true, skipped:true, legacyLink:true, message };
  }

  async function requestEmailVerification() {
    const message = "관리자 이메일 2차 인증은 비활성화되어 있습니다. 로그인 후 권한 다시 확인을 눌러 주세요.";
    announce(message, "info");
    return { ok:true, disabled:true, message };
  }

  window.DoriAdminAuth = Object.freeze({
    inspect,
    requestEmailVerification,
    completeEmailVerification,
    announce
  });
})();
