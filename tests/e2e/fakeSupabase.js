import { expect } from "@playwright/test";
// A small in-memory stand-in for Supabase (auth + households), used by the
// account tests. It intercepts the app's requests to https://fake.supabase.co.

export const SB_APP = "http://localhost:4174/";

// Pass `db` (from an earlier call) to share one database between two pages, like two phones.
export async function fakeSupabase(page, { households = {}, members = {}, legacy = {}, accounts = { "reid@example.com": "password123" }, db: shared } = {}) {
  const db = shared || { households, members, legacy, log: [], accounts: { ...accounts } };
  let n = 0;
  const newId = () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`;
  const newInvite = () => `INV${n}-CODE`.slice(0, 9);
  const me = { id: "aaaaaaaa-1111-4111-8111-111111111111", email: "" };
  const json = (route, body, status = 200) => route.fulfill({ status, json: body, headers: { "content-type": "application/json" } });
  const mine = () => Object.keys(db.households).filter((id) => (db.members[id] || []).some((m) => m.user_id === me.id));

  await page.route("https://fake.supabase.co/**", async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const body = req.postDataJSON?.() ?? {};
    const path = url.pathname;
    db.log.push(`${req.method()} ${path.replace("/rest/v1", "").replace("/auth/v1", "auth")}`);

    // ---- auth ----
    const session = (email, token = "user-token-123") => ({
      access_token: token, token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: "refresh-123",
      user: { id: me.id, aud: "authenticated", role: "authenticated", email, app_metadata: {}, user_metadata: {}, identities: [{ id: "x" }], created_at: new Date().toISOString() },
    });
    if (path === "/auth/v1/token" && url.searchParams.get("grant_type") === "password") {
      if (db.accounts[body.email] !== body.password) return json(route, { error: "invalid_grant", error_description: "Invalid login credentials", error_code: "invalid_credentials", msg: "Invalid login credentials" }, 400);
      me.email = body.email;
      return json(route, session(body.email));
    }
    if (path === "/auth/v1/signup") {
      if (db.accounts[body.email]) return json(route, { code: 422, error_code: "user_already_exists", msg: "User already registered" }, 422);
      db.accounts[body.email] = body.password; me.email = body.email; db.created = body.email;
      return json(route, session(body.email));
    }
    if (path === "/auth/v1/recover") { db.resetFor = body.email; return json(route, {}); }
    if (path === "/auth/v1/user" && req.method() === "PUT") { db.newPassword = body.password; if (me.email) db.accounts[me.email] = body.password; return json(route, session(me.email).user); }
    if (path === "/auth/v1/user") { if (!me.email) me.email = "reid@example.com"; return json(route, session(me.email).user); }
    if (path === "/auth/v1/logout") { db.signedOut = true; return route.fulfill({ status: 204, body: "" }); }

    // ---- rpc ----
    const fn = path.split("/rpc/")[1];
    if (fn) {
      db.calls = [...(db.calls || []), { fn, body }];
      const create = (name, state) => { const id = newId(); db.households[id] = { name: name || "Our kitchen", state: state || {}, invite: newInvite() }; db.members[id] = [{ user_id: me.id, email: me.email, role: "owner" }]; return id; };
      switch (fn) {
        case "wf_my_households": return json(route, mine().map((id) => ({ id, name: db.households[id].name, role: "owner", members: db.members[id].length })));
        case "wf_create_household": return json(route, create(body.p_name, body.p_state));
        case "wf_claim_code": {
          const st = db.legacy[body.p_code];
          if (!st) return json(route, null);
          delete db.legacy[body.p_code];
          return json(route, create(body.p_name, st));
        }
        case "wf_join": {
          const id = Object.keys(db.households).find((h) => db.households[h].invite === body.p_invite);
          if (!id) return json(route, null);
          if (!db.members[id].some((m) => m.user_id === me.id)) db.members[id].push({ user_id: me.id, email: me.email, role: "member" });
          return json(route, id);
        }
        case "wf_invite_code": return json(route, db.households[body.p_household]?.invite ?? null);
        case "wf_new_invite": db.households[body.p_household].invite = "NEWC-0DE1"; return json(route, "NEWC-0DE1");
        case "wf_members": return json(route, (db.members[body.p_household] || []).map((m) => ({ ...m, joined_at: "2026-01-01" })));
        case "wf_leave": db.members[body.p_household] = (db.members[body.p_household] || []).filter((m) => m.user_id !== me.id); if (!db.members[body.p_household].length) delete db.households[body.p_household]; return route.fulfill({ status: 204, body: "" });
        case "wf_delete_account": db.accountDeleted = true; for (const id of mine()) { db.members[id] = db.members[id].filter((m) => m.user_id !== me.id); } return route.fulfill({ status: 204, body: "" });
        case "wf_save_kitchen": {
          if (db.noVersions) return json(route, { code: "PGRST202", message: "Could not find the function public.wf_save_kitchen" }, 404);
          const h = db.households[body.p_household];
          if (!h || !mine().includes(body.p_household)) return json(route, { message: "not a member of this household" }, 400);
          if ((h.version || 0) !== body.p_version) return json(route, -1);
          h.state = body.p_state; h.version = (h.version || 0) + 1; db.saves = [...(db.saves || []), body.p_household];
          return json(route, h.version);
        }
        default: return json(route, { message: `no fake for ${fn}` }, 404);
      }
    }

    // ---- households table ----
    if (path === "/rest/v1/wf_households") {
      const id = (url.searchParams.get("id") || "").replace("eq.", "");
      const ok = mine().includes(id);
      if (req.method() === "GET" && db.noVersions && /version/.test(url.searchParams.get("select") || "")) return json(route, { code: "42703", message: "column wf_households.version does not exist" }, 400);
      if (req.method() === "GET") return json(route, ok ? [{ state: db.households[id].state, name: db.households[id].name, version: db.households[id].version || 0 }] : []);
      if (req.method() === "PATCH") {
        if (ok) { if (body.state) { db.households[id].state = body.state; db.households[id].version = (db.households[id].version || 0) + 1; } if (body.name) db.households[id].name = body.name; db.saves = [...(db.saves || []), id]; }
        return route.fulfill({ status: 204, body: "" });
      }
    }
    return json(route, { message: "not faked: " + path }, 404);
  });
  return db;
}

/** Sign in through the real screen. */
// New visitors land on the front page first; this steps past it to the sign-in form.
export async function toSignIn(page) {
  const email = page.getByLabel("Email");
  const header = page.getByRole("button", { name: "Sign in", exact: true }).first();
  await expect(email.or(header).first()).toBeVisible();
  if (!(await email.isVisible())) await header.click();
}

export async function signIn(page, email = "reid@example.com", password = "password123") {
  await toSignIn(page);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).last().click();
}
