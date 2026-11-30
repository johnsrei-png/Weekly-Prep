// Netlify functions, with Claude / Supabase faked (no network, no API keys).
import { describe, it, expect, beforeEach, vi } from "vitest";
import { guard } from "../../netlify/lib/guard.js";

const site = "https://weeklyforkast.netlify.app";
const req = (body, headers = {}) => new Request(`${site}/.netlify/functions/x`, { method: "POST", headers: { origin: site, "x-household": "maple-otter-k7q2xm", ...headers }, body: JSON.stringify(body || {}) });
const claudeSays = (text) => new Response(JSON.stringify({ content: [{ type: "text", text }] }));

beforeEach(() => {
  vi.restoreAllMocks();
  process.env.VITE_SUPABASE_URL = "https://x.supabase.co";
  process.env.VITE_SUPABASE_ANON_KEY = "anon";
  process.env.ANTHROPIC_API_KEY = "test";
  delete process.env.AI_DAILY_LIMIT;
});

describe("guard (runs before every AI function)", () => {
  const supabaseReplies = (status, body) => vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(body), { status })));
  const status = async (r) => (r ? r.status : "allowed");

  it("allows this site with a real household under the limit", async () => {
    supabaseReplies(200, "ok");
    expect(await status(await guard(req()))).toBe("allowed");
  });
  it("blocks other websites", async () => {
    supabaseReplies(200, "ok");
    expect(await status(await guard(req({}, { origin: "https://evil.example" })))).toBe(403);
  });
  it("blocks requests without a household code", async () => {
    supabaseReplies(200, "ok");
    expect(await status(await guard(req({}, { "x-household": "" })))).toBe(401);
  });
  it("blocks unknown households and households over the daily limit", async () => {
    supabaseReplies(200, "unknown");
    expect(await status(await guard(req()))).toBe(403);
    supabaseReplies(200, "limit");
    expect(await status(await guard(req()))).toBe(429);
  });
  it("passes the daily limit from AI_DAILY_LIMIT", async () => {
    process.env.AI_DAILY_LIMIT = "40";
    const f = vi.fn(async () => new Response(JSON.stringify("ok")));
    vi.stubGlobal("fetch", f);
    await guard(req());
    expect(JSON.parse(f.mock.calls[0][1].body)).toEqual({ p_code: "maple-otter-k7q2xm", p_limit: 40 });
  });
  it("lets requests through if the security SQL isn't installed yet, or Supabase isn't configured", async () => {
    supabaseReplies(404, { code: "PGRST202" });
    expect(await status(await guard(req()))).toBe("allowed");
    delete process.env.VITE_SUPABASE_URL;
    expect(await status(await guard(req({}, { "x-household": "" })))).toBe("allowed");
  });
  it("fails closed when Supabase errors", async () => {
    supabaseReplies(500, {});
    expect(await status(await guard(req()))).toBe(503);
  });
});

describe("guard for signed-in members (accounts)", () => {
  const HID = "0b9f1c2e-1111-4111-8111-123456789abc";
  const memberReq = (headers = {}) => req({}, { "x-household": HID, authorization: "Bearer user-jwt", ...headers });
  const status = async (r) => (r ? r.status : "allowed");

  it("asks the database as that person, with their token", async () => {
    const f = vi.fn(async () => new Response(JSON.stringify("ok")));
    vi.stubGlobal("fetch", f);
    expect(await status(await guard(memberReq()))).toBe("allowed");
    const [url, opts] = f.mock.calls[0];
    expect(url).toBe("https://x.supabase.co/rest/v1/rpc/wf_use_ai_member");
    expect(opts.headers.Authorization).toBe("Bearer user-jwt");
    expect(opts.headers.apikey).toBe("anon");
    expect(JSON.parse(opts.body)).toEqual({ p_household: HID, p_limit: 150 });
  });
  it("blocks non-members, over-limit households and expired sign-ins", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify("unknown"))));
    expect(await status(await guard(memberReq()))).toBe(403);
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify("limit"))));
    expect(await status(await guard(memberReq()))).toBe(429);
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 401 })));
    expect(await status(await guard(memberReq()))).toBe(401);
  });
  it("rejects a token with a non-household id, and a household id without a token", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify("ok"))));
    expect(await status(await guard(memberReq({ "x-household": "smith-family" })))).toBe(400);
    expect(await status(await guard(req({}, { "x-household": HID })))).toBe(401);
  });
  it("doesn't treat the public key as a sign-in", async () => {
    const f = vi.fn(async () => new Response(JSON.stringify("ok")));
    vi.stubGlobal("fetch", f);
    await guard(req({}, { authorization: "Bearer anon" }));   // old-style code + public key -> legacy check
    expect(f.mock.calls[0][0]).toContain("/rpc/wf_use_ai");
    expect(f.mock.calls[0][0]).not.toContain("wf_use_ai_member");
  });
});

// Functions call guard() first; make Supabase say "not installed" so guard allows them.
const withClaude = (text) => vi.stubGlobal("fetch", vi.fn(async (url) =>
  String(url).includes("anthropic") ? claudeSays(text) : new Response("{}", { status: 404 })));

describe("parse-receipt", async () => {
  const { default: handler } = await import("../../netlify/functions/parse-receipt.js");
  it("keeps only matches that really are pantry names, and tidies quantities", async () => {
    withClaude(JSON.stringify([
      { item: " boneless chicken breasts ", qty: 2, unit: "lb", match: "Chicken Breast" },
      { item: "eggs", qty: 0, unit: "", match: "made-up name" },
    ]));
    const res = await (await handler(req({ imageBase64: "x", pantry: ["chicken breast", "rice"] }))).json();
    expect(res.items).toEqual([
      { item: "boneless chicken breasts", qty: 2, unit: "lb", match: "chicken breast" },
      { item: "eggs", qty: 1, unit: "", match: "" },
    ]);
  });
  it("recovers items from a cut-off reply", async () => {
    withClaude('[{"item":"milk","qty":1,"unit":""},{"item":"bread","qty":1,"un');
    const res = await (await handler(req({ imageBase64: "x" }))).json();
    expect(res.items.map((i) => i.item)).toEqual(["milk"]);
  });
});

describe("pantry-duplicates", async () => {
  const { default: handler } = await import("../../netlify/functions/pantry-duplicates.js");
  it("drops names that aren't in the pantry and groups of one, and never repeats a row", async () => {
    withClaude(JSON.stringify({ groups: [
      { keep: "Feta Cheese", items: ["feta cheese", "athenos crumbled feta", "invented"] },
      { keep: "x", items: ["feta cheese", "rice"] },        // feta already used -> only rice left -> dropped
    ] }));
    const items = ["feta cheese", "athenos crumbled feta", "rice"].map((item) => ({ item, qty: "1", unit: "" }));
    const res = await (await handler(req({ items }))).json();
    expect(res.groups).toEqual([{ keep: "feta cheese", items: ["feta cheese", "athenos crumbled feta"] }]);
  });
});

describe("prep-plan", async () => {
  const { default: handler } = await import("../../netlify/functions/prep-plan.js");
  it("keeps steps in time order, drops unknown recipe names and bad timers", async () => {
    withClaude(JSON.stringify({ summary: "s", total_minutes: 50, equipment: ["pot"], storage: [{ recipe: "chili", tip: "fridge" }],
      steps: [
        { at: 10, title: "A", text: "first", recipes: ["Chili", "Imaginary"], timer: 5 },
        { at: 4, title: "B", text: "second", recipes: [], timer: -3 },
        { at: 30, title: "C", text: "", recipes: [], timer: 0 },
      ] }));
    const { plan } = await (await handler(req({ recipes: [{ name: "Chili", ingredients: [], steps: [] }] }))).json();
    expect(plan.steps).toEqual([
      { at: 10, title: "A", text: "first", recipes: ["Chili"], timer: 5 },
      { at: 10, title: "B", text: "second", recipes: [], timer: 0 },      // "at" never goes backwards
    ]);
    expect(plan.storage[0].recipe).toBe("Chili");
  });
});
