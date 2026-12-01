// Two devices editing the same kitchen at once: nothing gets lost, and changes show up on the other phone.
import { test, expect } from "@playwright/test";
import { fakeSupabase, signIn, SB_APP } from "./fakeSupabase.js";
import { RECIPES, goToTab } from "./helpers.js";

const H = "aaaa0000-0000-4000-8000-00000000000a";
const me = { user_id: "aaaaaaaa-1111-4111-8111-111111111111", email: "reid@example.com", role: "owner" };
const kitchen = {
  recipes: [RECIPES.tacos], defaultServings: 4,
  weeks: { this: { Monday: { dinner: { recipeId: "r2", servings: 4 } } }, next: {} },
};
const pullNow = (page) => page.evaluate(() => window.dispatchEvent(new Event("focus")));   // instead of waiting for the timer

test("two phones edit at once: both changes are kept, and each sees the other's", async ({ browser }) => {
  const a = await (await browser.newContext()).newPage();
  const b = await (await browser.newContext()).newPage();
  const db = await fakeSupabase(a, { households: { [H]: { name: "Home", state: kitchen, invite: "AAAA-AAAA" } }, members: { [H]: [me] } });
  await fakeSupabase(b, { db });
  for (const p of [a, b]) { await p.goto(SB_APP); await signIn(p); await goToTab(p, "List"); await expect(p.getByText("ground turkey")).toBeVisible(); }

  // Both add a grocery extra before seeing each other's.
  await a.getByPlaceholder("Add an item").fill("paper towels");
  await a.keyboard.press("Enter");
  await expect.poll(() => (db.households[H].state.extras || []).map((x) => x.text)).toEqual(["paper towels"]);
  await b.getByPlaceholder("Add an item").fill("coffee");
  await b.keyboard.press("Enter");
  // B's save is turned away (A saved first), so B merges and saves both.
  await expect.poll(() => (db.households[H].state.extras || []).map((x) => x.text).sort()).toEqual(["coffee", "paper towels"]);
  await expect(b.getByText("paper towels", { exact: true })).toBeVisible();

  // A picks up B's change.
  await pullNow(a);
  await expect(a.getByText("coffee", { exact: true })).toBeVisible();

  // Live grocery list: A checks something off, B sees it checked.
  await a.getByText("ground turkey").click();
  await expect.poll(() => Object.values(db.households[H].state.checked || {})).toContain(true);
  await pullNow(b);
  await expect(b.getByText("ground turkey").locator("..")).toHaveCSS("text-decoration-line", "line-through");
});

test("before supabase-sync.sql is run, saving still works the old way", async ({ page }) => {
  const db = await fakeSupabase(page, { households: { [H]: { name: "Home", state: kitchen, invite: "AAAA-AAAA" } }, members: { [H]: [me] } });
  db.noVersions = true;
  await page.goto(SB_APP);
  await signIn(page);
  await goToTab(page, "List");
  await page.getByPlaceholder("Add an item").fill("paper towels");
  await page.keyboard.press("Enter");
  await expect.poll(() => (db.households[H].state.extras || []).map((x) => x.text)).toEqual(["paper towels"]);
  expect(db.log.some((l) => l.startsWith("PATCH"))).toBe(true);
});
