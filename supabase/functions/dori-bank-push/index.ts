import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const VAPID_PUBLIC_KEY = "BPU3bUhYuN_Qih2Hd-8KRoi-aQV6Pjy1Y9-570zUS-5cbIG15jZbMPAgttpAnjqv-4Apa25j74axPTq9T--hIkc";
const SITE_ORIGIN = "https://rockey-jason.github.io";
const SITE_BASE = "/doldol-site/";
const VAPID_SUBJECT = "https://rockey-jason.github.io/doldol-site/";
const CORS_HEADERS = {
  "Access-Control-Allow-Origin": SITE_ORIGIN,
  "Access-Control-Allow-Headers": "content-type, x-dori-bank-push-token",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json; charset=utf-8",
};

type NotificationRow = {
  id: string;
  user_id: string;
  category: string;
  title: string;
  body: string;
  target_url: string;
  metadata: Record<string, unknown> | null;
};

type PushSubscriptionRow = {
  endpoint: string;
  p256dh: string;
  auth_key: string;
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: CORS_HEADERS });
}

function getServiceKey(): string {
  const legacy = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (legacy) return legacy;

  const mapText = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (mapText) {
    try {
      const map = JSON.parse(mapText);
      if (typeof map.default === "string") return map.default;
      const first = Object.values(map).find((value) => typeof value === "string");
      if (typeof first === "string") return first;
    } catch {
      // The required-key check below returns a generic error.
    }
  }
  throw new Error("Supabase server key is unavailable.");
}

function resolveTargetUrl(rawTarget: unknown): string {
  const fallback = new URL(SITE_BASE, SITE_ORIGIN).toString();
  if (typeof rawTarget !== "string") return fallback;

  const value = rawTarget.trim();
  if (!value || value.startsWith("//") || /^[a-z][a-z0-9+.-]*:/i.test(value)) return fallback;

  try {
    const target = new URL(value, `${SITE_ORIGIN}${SITE_BASE}`);
    if (target.origin !== SITE_ORIGIN || !target.pathname.startsWith(SITE_BASE)) return fallback;
    return target.toString();
  } catch {
    return fallback;
  }
}


type SocialPushDecision = { eligible: boolean; reason: string };

function isUuid(value: unknown): value is string {
  return typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

// Push is reserved for verified interactions between two distinct users.
// Personal progress notifications remain in the in-site notification center only.
async function checkSocialInteraction(
  admin: ReturnType<typeof createClient>,
  notification: NotificationRow,
): Promise<SocialPushDecision> {
  const metadata = notification.metadata && typeof notification.metadata === "object"
    ? notification.metadata
    : {};

  if (notification.category === "bank") {
    const transactionRef = metadata.transaction_ref;
    const transferRef = metadata.transfer_ref;
    if (
      !["송금 도착", "송금 완료"].includes(notification.title) ||
      !isUuid(transactionRef) ||
      !isUuid(transferRef)
    ) {
      return { eligible: false, reason: "not_a_user_transfer" };
    }

    const { data, error } = await admin
      .from("dori_bank_transactions")
      .select("transaction_ref,transfer_ref,tx_type,account_number,counterparty_account")
      .eq("transaction_ref", transactionRef)
      .eq("transfer_ref", transferRef)
      .maybeSingle();
    if (error) throw error;
    if (
      !data ||
      !["transfer_in", "transfer_out"].includes(data.tx_type) ||
      typeof data.account_number !== "string" ||
      typeof data.counterparty_account !== "string" ||
      !data.counterparty_account.trim()
    ) {
      return { eligible: false, reason: "transfer_not_verified" };
    }

    const accountNumbers = [...new Set([data.account_number, data.counterparty_account])];
    const { data: accountOwners, error: ownersError } = await admin
      .from("dori_bank_accounts")
      .select("account_number,auth_user_id")
      .in("account_number", accountNumbers)
      .eq("status", "active");
    if (ownersError) throw ownersError;

    const ownerIds = new Set(
      (accountOwners || [])
        .map((account) => account.auth_user_id)
        .filter((userId) => isUuid(userId)),
    );
    if (!ownerIds.has(notification.user_id) || ownerIds.size < 2) {
      return { eligible: false, reason: "transfer_is_not_between_distinct_users" };
    }
    return { eligible: true, reason: "user_transfer" };
  }

  if (notification.category === "system") {
    const kind = metadata.kind;

    if (kind === "calendar_invite" && isUuid(metadata.invite_id)) {
      const { data, error } = await admin
        .from("rockey_calendar_invites")
        .select("id,invitee_id,invited_by")
        .eq("id", metadata.invite_id)
        .eq("invitee_id", notification.user_id)
        .maybeSingle();
      if (error) throw error;
      if (data && isUuid(data.invited_by) && data.invited_by !== notification.user_id) {
        return { eligible: true, reason: "calendar_invitation" };
      }
      return { eligible: false, reason: "calendar_invitation_not_verified" };
    }

    if (kind === "calendar_day_comment_mention" && isUuid(metadata.comment_id)) {
      const { data: mention, error: mentionError } = await admin
        .from("rockey_calendar_day_comment_mentions")
        .select("comment_id,mentioned_user_id")
        .eq("comment_id", metadata.comment_id)
        .eq("mentioned_user_id", notification.user_id)
        .maybeSingle();
      if (mentionError) throw mentionError;
      if (!mention) return { eligible: false, reason: "calendar_mention_not_verified" };

      const { data: comment, error: commentError } = await admin
        .from("rockey_calendar_day_comments")
        .select("author_id")
        .eq("id", metadata.comment_id)
        .maybeSingle();
      if (commentError) throw commentError;
      if (comment && isUuid(comment.author_id) && comment.author_id !== notification.user_id) {
        return { eligible: true, reason: "calendar_comment_mention" };
      }
      return { eligible: false, reason: "self_mention_or_missing_author" };
    }
    if (kind === "calendar_event_proposal" && isUuid(metadata.proposal_id)) {
      const status = typeof metadata.status === "string" ? metadata.status : "";
      const { data: proposal, error: proposalError } = await admin
        .from("rockey_calendar_event_proposals")
        .select("id,proposer_id,target_user_id,status")
        .eq("id", metadata.proposal_id)
        .maybeSingle();
      if (proposalError) throw proposalError;

      if (
        !proposal ||
        !isUuid(proposal.proposer_id) ||
        !isUuid(proposal.target_user_id) ||
        proposal.proposer_id === proposal.target_user_id ||
        proposal.status !== status
      ) {
        return { eligible: false, reason: "calendar_event_proposal_not_verified" };
      }

      if (status === "pending" && proposal.target_user_id === notification.user_id) {
        return { eligible: true, reason: "calendar_event_proposal_received" };
      }
      if (
        (status === "accepted" || status === "declined") &&
        proposal.proposer_id === notification.user_id
      ) {
        return { eligible: true, reason: "calendar_event_proposal_response" };
      }

      const actorId = metadata.actor_id;
      if (
        status === "cancelled" &&
        isUuid(actorId) &&
        actorId !== notification.user_id &&
        (
          (proposal.proposer_id === actorId && proposal.target_user_id === notification.user_id) ||
          (proposal.target_user_id === actorId && proposal.proposer_id === notification.user_id)
        )
      ) {
        return { eligible: true, reason: "calendar_event_proposal_cancelled_by_other_user" };
      }

      return { eligible: false, reason: "calendar_event_proposal_wrong_recipient" };
    }

    if (
      kind === "calendar_owner_changed" &&
      isUuid(metadata.room_id) &&
      isUuid(metadata.previous_owner) &&
      metadata.previous_owner !== notification.user_id
    ) {
      const { data: room, error: roomError } = await admin
        .from("rockey_calendar_rooms")
        .select("id,owner_id")
        .eq("id", metadata.room_id)
        .maybeSingle();
      if (roomError) throw roomError;
      if (!room || room.owner_id !== notification.user_id) {
        return { eligible: false, reason: "calendar_owner_change_not_verified" };
      }

      const { data: membership, error: memberError } = await admin
        .from("rockey_calendar_members")
        .select("room_id,user_id,role")
        .eq("room_id", metadata.room_id)
        .eq("user_id", notification.user_id)
        .eq("role", "owner")
        .maybeSingle();
      if (memberError) throw memberError;
      if (membership) {
        return { eligible: true, reason: "calendar_owner_transfer" };
      }
      return { eligible: false, reason: "calendar_owner_membership_not_verified" };
    }

  }

  if (notification.category === "stock") {
    const executionId = Number(metadata.execution_id);
    if (!Number.isSafeInteger(executionId) || executionId <= 0) {
      return { eligible: false, reason: "stock_execution_not_identified" };
    }

    const { data, error } = await admin
      .from("dori_stock_executions")
      .select("buyer_user_id,seller_user_id")
      .eq("id", executionId)
      .maybeSingle();
    if (error) throw error;

    const buyerId = data?.buyer_user_id;
    const sellerId = data?.seller_user_id;
    if (
      isUuid(buyerId) &&
      isUuid(sellerId) &&
      buyerId !== sellerId &&
      (notification.user_id === buyerId || notification.user_id === sellerId)
    ) {
      return { eligible: true, reason: "person_to_person_stock_trade" };
    }
    return { eligible: false, reason: "stock_trade_has_no_verified_counterparty" };
  }

  return { eligible: false, reason: "personal_or_unsupported_notification" };
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: CORS_HEADERS });
  if (request.method !== "POST") return json({ ok: false, error: "POST required" }, 405);

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    if (!supabaseUrl) throw new Error("Supabase URL is unavailable.");

    const admin = createClient(supabaseUrl, getServiceKey(), {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    // Only the database trigger knows this Vault-backed token. Never trust notification
    // content or a recipient supplied by the HTTP caller.
    const suppliedToken = request.headers.get("x-dori-bank-push-token") || "";
    if (suppliedToken.length < 32) return json({ ok: false, error: "Unauthorized" }, 401);

    const { data: config, error: configError } = await admin.rpc("dori_bank_get_push_config");
    if (configError || !config?.trigger_token || !config?.vapid_private_key) {
      console.error("Could not load secure push configuration:", configError?.message);
      return json({ ok: false, error: "Push configuration unavailable" }, 500);
    }
    if (suppliedToken !== config.trigger_token) {
      return json({ ok: false, error: "Unauthorized" }, 401);
    }

    let incoming: { notification_id?: unknown };
    try {
      incoming = await request.json();
    } catch {
      return json({ ok: false, error: "Invalid JSON" }, 400);
    }

    const notificationId = typeof incoming.notification_id === "string" ? incoming.notification_id : "";
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(notificationId)) {
      return json({ ok: false, error: "Invalid notification reference" }, 400);
    }

    // Resolve the exact committed notification by ID. Recipient, category, copy and
    // destination are read from the trusted database, not from the caller.
    let notification: NotificationRow | null = null;
    let lastReadError: string | null = null;
    for (let attempt = 0; attempt < 4 && !notification; attempt++) {
      const result = await admin
        .from("dori_notifications")
        .select("id,user_id,category,title,body,target_url,metadata")
        .eq("id", notificationId)
        .maybeSingle();

      if (result.error) lastReadError = result.error.message;
      if (result.data) notification = result.data as NotificationRow;
      if (!notification && attempt < 3) {
        await new Promise((resolve) => setTimeout(resolve, 200 * (attempt + 1)));
      }
    }

    if (lastReadError && !notification) {
      console.error("Notification lookup failed:", lastReadError);
      return json({ ok: false, error: "Unable to verify notification" }, 500);
    }
    if (!notification) return json({ ok: false, error: "Notification not found" }, 404);

    const socialDecision = await checkSocialInteraction(admin, notification);
    if (!socialDecision.eligible) {
      return json({ ok: true, sent: 0, reason: socialDecision.reason });
    }


    const { data: subscriptions, error: subscriptionError } = await admin
      .from("dori_bank_push_subscriptions")
      .select("endpoint,p256dh,auth_key")
      .eq("auth_user_id", notification.user_id);

    if (subscriptionError) throw subscriptionError;
    if (!subscriptions?.length) {
      return json({ ok: true, sent: 0, reason: "recipient_has_no_push_subscription" });
    }

    // Include the account's unread count so an installed PWA can update its
    // app-icon badge even when the app is in the background.
    const { count: unreadCount, error: unreadCountError } = await admin
      .from("dori_notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", notification.user_id)
      .is("read_at", null);
    if (unreadCountError) {
      console.warn("Could not load unread notification count:", unreadCountError.message);
    }

    webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, config.vapid_private_key);

    const safeTitle = String(notification.title || "돌이사이트 알림").slice(0, 140);
    const safeBody = String(notification.body || "돌이사이트에 새로운 소식이 도착했어요.").slice(0, 220);
    const targetUrl = resolveTargetUrl(notification.target_url);
    const notificationPayload = JSON.stringify({
      title: safeTitle,
      body: safeBody,
      icon: `${SITE_ORIGIN}${SITE_BASE}rockeysite-icon-3.png`,
      badge: `${SITE_ORIGIN}${SITE_BASE}rockeysite-icon-3.png`,
      tag: `dori-${notification.category}-${notification.id}`,
      renotify: false,
      data: {
        url: targetUrl,
        notificationId: notification.id,
        category: notification.category,
        unreadCount: typeof unreadCount === "number" ? unreadCount : null,
      },
    });

    let sent = 0;
    let failed = 0;
    let expired = 0;

    await Promise.all((subscriptions as PushSubscriptionRow[]).map(async (subscription) => {
      const pushSubscription = {
        endpoint: subscription.endpoint,
        keys: { p256dh: subscription.p256dh, auth: subscription.auth_key },
      };

      try {
        await webpush.sendNotification(pushSubscription, notificationPayload, { TTL: 60 * 60 * 24 });
        sent += 1;
      } catch (error) {
        failed += 1;
        const statusCode = Number((error as { statusCode?: number })?.statusCode || 0);
        if (statusCode === 404 || statusCode === 410) {
          expired += 1;
          const { error: deleteError } = await admin
            .from("dori_bank_push_subscriptions")
            .delete()
            .eq("endpoint", subscription.endpoint);
          if (deleteError) console.warn("Could not remove expired push endpoint:", deleteError.message);
        }
        console.warn("Dori Site push delivery failed:", statusCode || "unknown",
          String((error as Error)?.message || error).slice(0, 180));
      }
    }));

    return json({ ok: true, sent, failed, expired });
  } catch (error) {
    console.error("Dori Site push delivery error:", (error as Error)?.message || error);
    return json({ ok: false, error: "Push delivery failed" }, 500);
  }
});
