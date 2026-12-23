import { createClient } from "@supabase/supabase-js";
import nodemailer from "nodemailer";

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

const requiredEnv = ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "GMAIL_USER", "GMAIL_APP_PASSWORD"];
for (const name of requiredEnv) {
  if (!process.env[name]) throw new Error("필수 환경변수가 없습니다: " + name);
}

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.GMAIL_USER,
    pass: process.env.GMAIL_APP_PASSWORD
  }
});

const configuredSiteBase = String(process.env.DORI_SITE_BASE_URL || "https://rockey-jason.github.io/doldol-site/").trim();
const normalizedSiteBase = configuredSiteBase.endsWith("/") ? configuredSiteBase : configuredSiteBase + "/";
const NEWS_PAGE_URL = new URL("rockeynews.html", normalizedSiteBase).href;

const delayMap = {
  1: 7, 2: 6, 3: 5, 4: 4, 5: 3,
  6: 2, 7: 1, 8: 1, 9: 1, 10: 1
};

const DEFAULT_TIMEZONE = "Asia/Seoul";

function safeTimezone(timezone) {
  const candidate = typeof timezone === "string" && timezone.trim()
    ? timezone.trim()
    : DEFAULT_TIMEZONE;

  try {
    new Intl.DateTimeFormat("en-US", { timeZone: candidate }).format(new Date());
    return candidate;
  } catch {
    // A bad saved timezone must not permanently suppress a member's emails.
    return DEFAULT_TIMEZONE;
  }
}

function localDayNumber(date, timezone) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: safeTimezone(timezone),
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(date);

  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return Math.floor(Date.UTC(Number(values.year), Number(values.month) - 1, Number(values.day)) / 86400000);
}

function isLocalSendTimeReached(timezone, now = new Date()) {
  const hour = Number(new Intl.DateTimeFormat("en-US", {
    timeZone: safeTimezone(timezone),
    hour: "2-digit",
    hourCycle: "h23"
  }).format(now));

  // Use a fixed local-clock schedule. Never send after midnight just because
  // the local calendar date changed; missed attempts can retry from 20:00 onward.
  return hour >= 20;
}

function shouldSend(lastDate, level, timezone, now = new Date()) {
  if (!lastDate) return true;

  const last = new Date(lastDate);
  if (Number.isNaN(last.getTime())) {
    console.warn("⚠️ last_news_sent 값이 올바르지 않아 발송 대상으로 처리합니다:", lastDate);
    return true;
  }

  // Local calendar-day comparison avoids accumulating cron/job-start delays.
  const localDaysPassed = localDayNumber(now, timezone) - localDayNumber(last, timezone);
  return localDaysPassed >= (delayMap[level] ?? 7);
}

async function withRetry(operation, label, maxAttempts = 3) {
  let lastError;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      const code = String(error?.code || "").toUpperCase();
      const responseCode = Number(error?.responseCode || 0);
      const permanent = ["EAUTH", "EENVELOPE", "EINVALID", "EINVALIDMSG", "EINVALIDHELO"].includes(code)
        || (responseCode >= 500 && responseCode < 600);

      if (permanent || attempt === maxAttempts) {
        console.error("❌ " + label + " 실패 (" + attempt + "/" + maxAttempts + ")", error);
        throw error;
      }

      const waitMs = 1000 * attempt;
      console.warn("⚠️ " + label + " 실패 (" + attempt + "/" + maxAttempts + "). " + waitMs + "ms 후 재시도합니다.");
      await new Promise((resolve) => setTimeout(resolve, waitMs));
    }
  }

  throw lastError;
}

function escapeHtml(value) {
  if (value === null || value === undefined) return "";

  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

async function sendEmail(to, level, newsNumber) {
  const safeNewsNumber = Number(newsNumber);

  const newsUrl =
    `${NEWS_PAGE_URL}?news_number=${encodeURIComponent(safeNewsNumber)}`;

  await withRetry(() => transporter.sendMail({
    from: `"돌이사이트" <${process.env.GMAIL_USER}>`,
    to,
    subject: `📢 제 ${safeNewsNumber}회 돌이신문이 발행되었습니다!`,
    html: `
<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin:0;padding:0;background:#05051a;font-family:Arial,'Malgun Gothic',sans-serif;">
<div style="max-width:620px;margin:0 auto;padding:30px 20px;">
<div style="background:linear-gradient(145deg,#11113a,#07071d);border:1px solid rgba(255,255,255,0.12);border-radius:20px;padding:35px 28px;color:white;box-shadow:0 20px 50px rgba(0,0,0,0.45);">
<h1 style="margin:0 0 15px;text-align:center;font-size:28px;color:#ffffff;">📢 돌이신문 발행 알림</h1>
<p style="text-align:center;color:#c8c8df;font-size:15px;line-height:1.7;">새로운 돌이신문을 읽을 수 있습니다!</p>
<div style="margin:28px 0;padding:22px;border-radius:14px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.08);">
<div style="color:#8e8eaa;font-size:13px;margin-bottom:8px;">이번에 읽을 수 있는 신문</div>
<div style="font-size:27px;font-weight:bold;color:#ffffff;margin-bottom:8px;">📰 돌이신문 ${escapeHtml(safeNewsNumber)}호</div>
<div style="color:#aaaac2;font-size:13px;">돌이사이트에서 바로 읽어보세요.</div>
</div>
<div style="text-align:center;margin-top:30px;">
<a href="${newsUrl}" style="display:inline-block;padding:15px 30px;background:linear-gradient(135deg,#4CAF50,#2E8B57);color:white;text-decoration:none;border-radius:12px;font-size:16px;font-weight:bold;box-shadow:0 8px 20px rgba(76,175,80,0.25);">
📰 ${escapeHtml(safeNewsNumber)}호 신문 보러가기 →
</a>
</div>
<div style="margin-top:30px;padding-top:20px;border-top:1px solid rgba(255,255,255,0.08);text-align:center;color:#777793;font-size:12px;">
돌이사이트 회원 Lv.${escapeHtml(level)}<br>
새로운 돌이신문을 놓치지 마세요! 🐶
</div>
</div>
<div style="text-align:center;padding:20px;color:#66667f;font-size:11px;">© 돌이사이트</div>
</div>
</body>
</html>
`
  }), `이메일 발송: ${to}`);
}

async function run() {
  console.log("🚀 돌이신문 이메일 시스템 시작");
  console.log("🔐 Gmail SMTP 연결 확인 중...");
  await withRetry(() => transporter.verify(), "Gmail SMTP 연결 확인");
  console.log("✅ Gmail SMTP 인증/연결 성공");

  const { data: users, error } = await supabase
    .from("users")
    .select(`
      user_id,
      email,
      user_level,
      read_dori_news,
      last_news_sent,
      timezone
    `);

  if (error || !users) {
    throw new Error("사용자 조회 실패: " + (error?.message || "users 데이터가 없습니다."));
  }

  console.log(`👥 ${users.length}명의 사용자를 확인했습니다.`);

  const { data: latestNews, error: latestNewsError } = await supabase
    .from("rockey_news")
    .select("news_number")
    .order("news_number", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (latestNewsError) {
    throw new Error("최신 신문 조회 실패: " + latestNewsError.message);
  }

  const latestPublishedNewsNumber = Number(latestNews?.news_number || 0);
  if (!Number.isSafeInteger(latestPublishedNewsNumber) || latestPublishedNewsNumber < 1) {
    console.log("📰 발행된 돌이신문이 없어 이메일을 발송하지 않습니다.");
    return;
  }

  console.log(`📰 현재 발행된 최신 돌이신문: ${latestPublishedNewsNumber}호`);

  const testEmail = process.env.TEST_EMAIL?.trim();

  if (testEmail) {
    console.log(`🧪 테스트 발송: ${testEmail} → ${latestPublishedNewsNumber}호`);

    await sendEmail(testEmail, 10, latestPublishedNewsNumber);
    console.log("✅ 테스트 이메일 발송 완료");
    return;
  }

  let failedCount = 0;

  for (const user of users) {
    if (!user.email) {
      console.log("⚠️ 이메일이 없는 사용자:", user.user_id);
      continue;
    }

    const level = Number(user.user_level) || 1;

    if (!isLocalSendTimeReached(user.timezone)) {
      console.log(
        "⏭️ 이메일 발송 허용 시간이 아님:",
        user.email,
        user.timezone || "Asia/Seoul"
      );
      continue;
    }

    if (!shouldSend(user.last_news_sent, level, user.timezone)) {
      console.log("⏭️ 아직 발송 시기가 아님:", user.email);
      continue;
    }

    // NULL means the member has not yet been granted/read any issue.
    // Treat it as 0 so the first published issue is eligible for delivery,
    // rather than incorrectly classifying the member as "no issue to send".
    const newsNumber = user.read_dori_news === null || user.read_dori_news === undefined
      ? 0
      : Number(user.read_dori_news);
    if (!Number.isSafeInteger(newsNumber) || newsNumber < 0) {
      console.warn("⚠️ 읽을 수 있는 신문 번호가 올바르지 않아 건너뜁니다:", user.user_id, user.read_dori_news);
      continue;
    }

    // 실제 발행된 다음 호가 있을 때만 접근 권한을 한 단계 올리고 알림을 보냅니다.
    const nextReadableNews = newsNumber + 1;
    if (nextReadableNews > latestPublishedNewsNumber) {
      console.log(
        `⏭️ 새로 발송할 신문이 없습니다: ${user.email} (최신 발행호: ${latestPublishedNewsNumber}호)`
      );
      continue;
    }

    try {
      await sendEmail(user.email, level, nextReadableNews);

      const { error: updateError } = await supabase
        .from("users")
        .update({
          last_news_sent: new Date().toISOString(),
          read_dori_news: nextReadableNews
        })
        .eq("user_id", user.user_id);

      if (updateError) {
        console.error(
          "❌ 발송 기록 및 읽을 수 있는 신문 번호 저장 실패:",
          user.email,
          updateError
        );
        failedCount++;
        continue;
      }

      console.log(
        `✅ ${user.email} → ${nextReadableNews}호 발송 / 읽을 수 있는 신문: ${newsNumber} → ${nextReadableNews}`
      );
    } catch (emailError) {
      console.error("❌ 이메일 발송 실패:", user.email, emailError);
      failedCount++;
    }
  }

  if (failedCount > 0) {
    throw new Error("이메일 처리 중 " + failedCount + "건의 실패가 발생했습니다.");
  }

  console.log("🏁 돌이신문 이메일 시스템 종료");
}

run().catch((error) => {
  console.error("🔥 치명적인 오류:", error);
  process.exitCode = 1;
});
