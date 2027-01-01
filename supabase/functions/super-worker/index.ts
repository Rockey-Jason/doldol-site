import { createClient } from "npm:@supabase/supabase-js@2.117.2";
import { corsHeaders } from "npm:@supabase/supabase-js@2.117.2/cors";

const jsonResponse = (body: Record<string, unknown>, status = 200) =>
  Response.json(body, {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });

Deno.serve(async (req: Request) => {
  // Use the current Supabase SDK CORS allow-list so browser preflight remains
  // compatible with the headers sent by modern supabase-js clients.
  if (req.method === "OPTIONS") {
    return new Response("ok", { status: 200, headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse(
      { success: false, message: "지원하지 않는 요청입니다." },
      405,
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonResponse(
      { success: false, message: "요청 형식이 올바르지 않습니다." },
      400,
    );
  }

  const loginId =
    body && typeof body === "object" && "loginId" in body
      ? String((body as { loginId?: unknown }).loginId ?? "").trim().toLowerCase()
      : "";
  const isEmailLogin = loginId.includes("@");
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(loginId);

  if (!loginId || (isEmailLogin ? loginId.length > 254 || !validEmail : loginId.length > 30)) {
    return jsonResponse(
      { success: false, message: "아이디 또는 이메일 주소를 확인해 주세요." },
      400,
    );
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  if (!supabaseUrl || !serviceRoleKey) {
    console.error("[super-worker] Required server configuration is missing.");
    return jsonResponse(
      { success: false, message: "로그인 서버 설정을 확인할 수 없습니다." },
      500,
    );
  }

  try {
    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
        detectSessionInUrl: false,
      },
    });

    // Email sign-in also supports legacy profiles that were created before
    // a unique login_id could be assigned. Password validation still occurs
    // only in Supabase Auth on the client.
    const lookupResult = isEmailLogin
      ? await admin.from("users").select("email").eq("email", loginId).maybeSingle()
      : await admin.from("users").select("email").eq("login_id", loginId).maybeSingle();
    const { data: userInfo, error } = lookupResult;

    if (error) {
      console.error("[super-worker] Account lookup failed:", error.message);
      return jsonResponse(
        { success: false, message: "로그인 서버에서 계정 정보를 확인하지 못했습니다." },
        503,
      );
    }

    if (!userInfo?.email) {
      return jsonResponse(
        { success: false, message: "아이디 또는 비밀번호를 확인해 주세요." },
        401,
      );
    }

    // The password is never sent to this lookup function. Supabase Auth
    // verifies it directly through signInWithPassword in the browser.
    return jsonResponse({ success: true, email: userInfo.email });
  } catch (error) {
    console.error(
      "[super-worker] Unexpected account lookup failure:",
      error instanceof Error ? error.message : String(error),
    );
    return jsonResponse(
      { success: false, message: "로그인 서버에서 계정 정보를 확인하지 못했습니다." },
      500,
    );
  }
});
