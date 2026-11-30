// Household mode (Supabase), against a fake Supabase so no real data is touched.
import { test, expect } from "@playwright/test";

const SB = "http://localhost:4174/";

async function fakeSupabase(page, db, { rpcInstalled = true } = {}) {
  const log = [];
  await page.route("https://fake.supabase.co/**", async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const body = req.postDataJSON?.() ?? {};
    const fn = url.pathname.split("/rpc/")[1];
    if (fn && !rpcInstalled) { log.push(`rpc ${fn} missing`); return route.fulfill({ status: 404, json: { code: "PGRST202", message: "Could not find the function" } }); }
    if (fn === "wf_load") { log.push("load"); return route.fulfill({ json: db[body.p_code] ?? null }); }
    if (fn === "wf_save") { log.push("save"); db[body.p_code] = body.p_state; return route.fulfill({ status: 204, body: "" }); }
    if (fn === "wf_move") { log.push("move"); db[body.p_new] = db[body.p_old]; delete db[body.p_old]; return route.fulfill({ json: "ok" }); }
    // old direct-table access (before supabase-security.sql is run)
    log.push(`table ${req.method()}`);
    if (req.method() === "GET") { const code = (url.searchParams.get("device_id") || "").replace("eq.", ""); return route.fulfill({ json: db[code] ? { state: db[code] } : null }); }
    return route.fulfill({ status: 201, json: [] });
  });
  return log;
}

for (const rpcInstalled of [true, false]) {
  test(`joining a household loads its data before saving anything (${rpcInstalled ? "after" : "before"} the security SQL)`, async ({ page }) => {
    const db = { "smith-family": { inventory: [{ item: "rice", qty: "2", unit: "lb", lowAt: "" }, { item: "beans", qty: "1", unit: "can", lowAt: "" }] } };
    const log = await fakeSupabase(page, db, { rpcInstalled });
    let aiHeader;
    await page.route("**/.netlify/functions/pantry-duplicates", (r) => { aiHeader = r.request().headers()["x-household"]; r.fulfill({ json: { groups: [] } }); });
    await page.goto(SB);
    await page.getByPlaceholder("e.g. smith-family").fill("smith-family");
    await page.getByRole("button", { name: "Open kitchen" }).click();
    await expect.poll(() => log.filter((l) => /save|POST/.test(l)).length).toBeGreaterThan(0);
    const firstLoad = log.findIndex((l) => /load|GET/.test(l));
    const firstSave = log.findIndex((l) => /save|POST/.test(l));
    expect(firstLoad).toBeGreaterThanOrEqual(0);
    expect(firstLoad).toBeLessThan(firstSave);
    expect(db["smith-family"].inventory.map((i) => i.item)).toEqual(["rice", "beans"]);   // not wiped

    await page.getByRole("button", { name: /Pantry/ }).last().click();
    await page.getByRole("button", { name: /Find duplicates/ }).click();
    await expect.poll(() => aiHeader).toBe("smith-family");   // AI requests carry the household code
  });
}

test("switching to a stronger code moves the data", async ({ page }) => {
  const db = { "smith-family": { inventory: [{ item: "rice", qty: "2", unit: "lb", lowAt: "" }] } };
  await fakeSupabase(page, db);
  let dialogs = 0;
  page.on("dialog", (d) => { dialogs++; d.accept().catch(() => {}); });
  await page.goto(SB);
  await page.getByPlaceholder("e.g. smith-family").fill("smith-family");
  await page.getByRole("button", { name: "Open kitchen" }).click();
  await page.getByRole("button", { name: "Household settings" }).click();
  await expect(page.getByText("someone could guess it")).toBeVisible();
  await page.getByRole("button", { name: "Switch to a stronger code" }).click();
  await expect.poll(() => Object.keys(db)).not.toContain("smith-family");
  const [newCode] = Object.keys(db);
  expect(newCode).toMatch(/^[a-z]+-[a-z]+-[a-z2-9]{6}$/);
  expect(db[newCode].inventory[0].item).toBe("rice");
  await expect.poll(() => dialogs).toBe(2);                                   // confirm, then "Done!"
  await expect(page.getByRole("button", { name: "Household settings" })).toContainText(newCode);
});
