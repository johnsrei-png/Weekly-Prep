// Shared check for every function that calls the Anthropic API, so strangers
// can't use the AI features (and run up the API bill).
//
//   1. Requests from a browser must come from this site, not another website.
//   2. The person must be signed in (Authorization: Bearer <their Supabase token>)
//      and a member of the household in the "x-household" header, and that
//      household must be under its daily limit of AI requests (AI_DAILY_LIMIT,
//      default 150). The database checks membership as that person.
//      Older app versions send only an old-style household code; that still works
//      until the kitchen is brought over to accounts (then the code is gone).
//
// Returns null when the request may go ahead, or a Response to send back.
// If Supabase isn't configured, or supabase-security.sql hasn't been run yet,
// step 2 is skipped so the app keeps working.

const DEFAULT_LIMIT = 150;

export async function guard(req) {
  // 1. Same site only (a browser always sends Origin on these POST requests).
  const origin = req.headers.get("origin");
  if (origin) {
    let originHost = "";
    try { originHost = new URL(origin).host; } catch {}
    const siteHost = new URL(req.url).host;
    const isLocal = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(originHost);
    if (originHost !== siteHost && !isLocal) return deny(403, "Requests from other websites aren't allowed.");
  }

  // 2. Real household, under today's limit.
  const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;
  if (!url || !key) return null;

  const code = (req.headers.get("x-household") || "").trim();
  if (!code) return deny(401, "Missing household. Reload the app and try again.");
  const limit = parseInt(process.env.AI_DAILY_LIMIT, 10) || DEFAULT_LIMIT;
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(code);

  // Signed-in member (accounts).
  if (token && token !== key) {
    if (!isUuid) return deny(400, "Unknown household. Reload the app and try again.");
    let resp;
    try {
      resp = await fetch(`${url.replace(/\/$/, "")}/rest/v1/rpc/wf_use_ai_member`, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: key, Authorization: `Bearer ${token}` },
        body: JSON.stringify({ p_household: code, p_limit: limit }),
      });
    } catch {
      return deny(503, "Couldn't check your account right now. Try again in a moment.");
    }
    if (resp.status === 401) return deny(401, "Your sign-in has expired. Reload the app and sign in again.");
    if (!resp.ok) return deny(503, "Couldn't check your account right now. Try again in a moment.");
    return verdict(await resp.json().catch(() => ""), limit);
  }

  // Old-style household code (kitchens not yet brought over to accounts).
  if (isUuid) return deny(401, "Please sign in again.");
  let resp;
  try {
    resp = await fetch(`${url.replace(/\/$/, "")}/rest/v1/rpc/wf_use_ai`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: key, Authorization: `Bearer ${key}` },
      body: JSON.stringify({ p_code: code, p_limit: limit }),
    });
  } catch {
    return deny(503, "Couldn't check your household right now. Try again in a moment.");
  }
  if (resp.status === 404) return null;   // security SQL not installed yet
  if (!resp.ok) return deny(503, "Couldn't check your household right now. Try again in a moment.");

  return verdict(await resp.json().catch(() => ""), limit);
}

function verdict(result, limit) {
  if (result === "ok") return null;
  if (result === "limit") return deny(429, `Your household has reached today's limit of ${limit} AI requests. It resets tomorrow.`);
  return deny(403, "You're not a member of this household. Reload the app and try again.");
}

function deny(status, error) {
  return new Response(JSON.stringify({ error }), { status, headers: { "Content-Type": "application/json" } });
}
