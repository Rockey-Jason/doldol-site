(() => {
  "use strict";
  const TOKEN_PARAM = "admin_verify_token";
  let callbackPromise = null;
  let requestPromise = null;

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
    if (!client?.auth?.getSession || !client?.rpc) throw new Error("관리자 인증 클라이언트를 초기화하지 못했습니다.");
    const { data, error: sessionError } = await client.auth.getSession();
    if (sessionError) throw sessionError;
    const session = data?.session || null;
    if (!session?.user?.id) return { status:"signed_out", session:null };

    // Only this server-side RPC may authorize entry to a protected screen.
    const { data: allowed, error: authorizationError } = await client.rpc("admin_is_authorized");
    if (authorizationError) throw authorizationError;
    if (allowed === true) return { status:"authorized", session };

    // RLS permits a signed-in user to read their own row. This is classification
    // only; it never unlocks a protected screen.
    const { data: profile, error: profileError } = await client
      .from("users").select("is_admin,user_level")
      .eq("user_id", String(session.user.id)).maybeSingle();
    if (profileError) throw profileError;
    if (profile?.is_admin === true && Number(profile.user_level ?? 0) >= 10) {
      return { status:"verification_required", session };
    }
    return { status:"not_admin", session };
  }

  async function requestEmailVerification(client) {
    if (requestPromise) return requestPromise;
    requestPromise = (async () => {
      const access = await inspect(client);
      if (access.status === "authorized") {
        return { ok:true, alreadyVerified:true, message:"관리자 인증이 이미 유효합니다." };
      }
      if (access.status !== "verification_required") {
        throw new Error(access.status === "signed_out"
          ? "먼저 돌이사이트에 로그인해 주세요."
          : "관리자 계정과 레벨 10 권한이 확인되지 않았습니다.");
      }
      const { data, error } = await client.functions.invoke("admin-request-verification", { body:{} });
      if (error) throw new Error(data?.message || error.message || "관리자 인증 이메일을 요청하지 못했습니다.");
      if (data?.ok !== true) throw new Error(data?.message || "관리자 인증 이메일을 요청하지 못했습니다.");
      const message = data.message || "관리자 인증 이메일을 발송했습니다. 메일의 인증 링크를 열어 주세요.";
      announce(message, "success");
      return { ok:true, message };
    })();
    try { return await requestPromise; }
    finally { requestPromise = null; }
  }

  function clearCallbackUrl(url) {
    const clean = new URL(url.href);
    clean.searchParams.delete(TOKEN_PARAM);
    // Preserve the auth fragment until Supabase has exchanged it for a session.
    window.history.replaceState(window.history.state || null, "", clean.pathname + clean.search + clean.hash);
  }

  async function completeEmailVerification(client) {
    if (callbackPromise) return callbackPromise;
    const callbackUrl = new URL(window.location.href);
    const token = String(callbackUrl.searchParams.get(TOKEN_PARAM) || "").trim();
    if (!token) return { ok:true, skipped:true };
    // Remove the one-time token and bearer-token fragment from browser history.
    clearCallbackUrl(callbackUrl);
    if (token.length > 200) throw new Error("관리자 인증 링크 형식이 올바르지 않습니다.");

    callbackPromise = (async () => {
      const { data, error: sessionError } = await client.auth.getSession();
      if (sessionError) throw sessionError;
      const session = data?.session;
      if (!session?.user?.id) throw new Error("인증 링크로 돌아왔지만 로그인 세션을 찾지 못했습니다. 이메일 링크를 다시 열어 주세요.");

      // Supabase has now consumed the magic-link fragment; remove the remaining
      // bearer-token fragment only after getSession() has completed.
      const clean = new URL(window.location.href);
      clean.hash = "";
      window.history.replaceState(window.history.state || null, "", clean.pathname + clean.search);

      const { data: result, error } = await client.functions.invoke("admin-verify-email", { body:{ token } });
      if (error) throw new Error(result?.message || error.message || "관리자 이메일 인증을 완료하지 못했습니다.");
      if (result?.ok !== true || result?.verified !== true) throw new Error(result?.message || "관리자 이메일 인증을 완료하지 못했습니다.");

      const { data: allowed, error: authorizationError } = await client.rpc("admin_is_authorized");
      if (authorizationError) throw authorizationError;
      if (allowed !== true) throw new Error("이메일 인증은 처리됐지만 관리자 권한 확인이 아직 반영되지 않았습니다. 다시 확인해 주세요.");

      const message = "관리자 이메일 인증이 완료되었습니다. 관리자 화면을 다시 확인해 주세요.";
      announce(message, "success");
      window.dispatchEvent(new CustomEvent("dori-admin-verification-complete"));
      return { ok:true, verified:true, message };
    })();
    try { return await callbackPromise; }
    catch (error) { announce(error?.message || "관리자 이메일 인증을 완료하지 못했습니다.", "error"); throw error; }
    finally { callbackPromise = null; }
  }

  window.DoriAdminAuth = Object.freeze({ inspect, requestEmailVerification, completeEmailVerification, announce });
})();
