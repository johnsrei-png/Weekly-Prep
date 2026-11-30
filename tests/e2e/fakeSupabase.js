// A small in-memory stand-in for Supabase (auth + households), used by the
// account tests. It intercepts the app's requests to https://fake.supabase.co.

export const SB_APP = "http://localhost:4174/";

export async function fakeSupabase(page, { households = {}, members = {}, legacy = {}, code = "123456" } = {}) {
  const db = { households, members, legacy, log: [], users: {} };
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
    if (path === "/auth/v1/otp") { me.email = body.email; db.sentTo = body.email; return json(route, {}); }
    if (path === "/auth/v1/verify") {
      if (body.token !== code) return json(route, { code: 403, error_code: "otp_expired", msg: "Token has expired or is invalid" }, 403);
      const user = { id: me.id, aud: "authenticated", role: "authenticated", email: body.email, app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() };
      db.users[me.id] = body.email;
      return json(route, { access_token: "user-token-123", token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: "refresh-123", user });
    }
    if (path === "/auth/v1/user") return json(route, { id: me.id, aud: "authenticated", email: me.email });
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
        default: return json(route, { message: `no fake for ${fn}` }, 404);
      }
    }

    // ---- households table ----
    if (path === "/rest/v1/wf_households") {
      const id = (url.searchParams.get("id") || "").replace("eq.", "");
      const ok = mine().includes(id);
      if (req.method() === "GET") return json(route, ok ? [{ state: db.households[id].state, name: db.households[id].name }] : []);
      if (req.method() === "PATCH") {
        if (ok) { if (body.state) db.households[id].state = body.state; if (body.name) db.households[id].name = body.name; db.saves = [...(db.saves || []), id]; }
        return route.fulfill({ status: 204, body: "" });
      }
    }
    return json(route, { message: "not faked: " + path }, 404);
  });
  return db;
}

/** Sign in through the real screens. */
export async function signIn(page, email = "reid@example.com", code = "123456") {
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send my code" }).click();
  await page.getByLabel("6-digit code").fill(code);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}
