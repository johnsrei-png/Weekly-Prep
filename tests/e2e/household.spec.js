// Accounts and households, against a fake Supabase (no real data is touched).
import { test, expect } from "@playwright/test";
import { fakeSupabase, signIn, toSignIn, SB_APP } from "./fakeSupabase.js";

const pantry = (items) => ({ inventory: items.map((item) => ({ item, qty: "1", unit: "", lowAt: "" })) });

test("sign in with email + password; a wrong password shows an error", async ({ page }) => {
  await fakeSupabase(page);
  await page.goto(SB_APP);
  await toSignIn(page);
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await signIn(page, "reid@example.com", "wrong-password");
  await expect(page.getByRole("alert")).toContainText("don't match");
  await signIn(page);
  await expect(page.getByRole("heading", { name: "Set up your kitchen" })).toBeVisible();   // no households yet
});

test("anyone signed out sees the front page, with Sign in and Get started", async ({ page }) => {
  await fakeSupabase(page);
  await page.goto(SB_APP);
  await expect(page.getByRole("heading", { name: /Plan the week/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Everything your week needs" })).toBeVisible();
  const noSideScroll = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  expect(noSideScroll).toBe(true);
  await page.getByRole("button", { name: "Sign in", exact: true }).last().click();   // the one next to Get started
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await page.getByRole("button", { name: "About WeeklyForkast" }).click();
  await expect(page.getByRole("heading", { name: /Plan the week/ })).toBeVisible();

  await signIn(page);
  await expect(page.getByRole("heading", { name: "Set up your kitchen" })).toBeVisible();
  await page.evaluate(() => localStorage.removeItem(Object.keys(localStorage).find((k) => k.startsWith("sb-")) || "none"));
  await page.reload();
  await expect(page.getByRole("heading", { name: /Plan the week/ })).toBeVisible();   // signed out again: front page
});

test("an invite link skips the front page", async ({ page }) => {
  await fakeSupabase(page);
  await page.goto(SB_APP + "?join=K7QX-2MPA");
  await expect(page.getByText("join the household you were invited to")).toBeVisible();
});

test("create an account (and a friendly error if the email already has one)", async ({ page }) => {
  const db = await fakeSupabase(page);
  await page.goto(SB_APP);
  await page.getByRole("button", { name: "Get started" }).first().click();   // the front page opens Create account
  await expect(page.getByRole("tab", { name: "Create account" })).toHaveAttribute("aria-selected", "true");
  await page.getByLabel("Email").fill("reid@example.com");
  await page.getByLabel("Password", { exact: true }).fill("short");
  await expect(page.getByRole("button", { name: "Create account", exact: true }).last()).toBeDisabled();   // 8+ characters
  await page.getByLabel("Password", { exact: true }).fill("longenough1");
  await page.getByRole("button", { name: "Create account", exact: true }).last().click();
  await expect(page.getByRole("alert")).toContainText("already an account");
  await page.getByLabel("Email").fill("new@example.com");
  await page.getByRole("button", { name: "Create account", exact: true }).last().click();
  await expect(page.getByRole("heading", { name: "Set up your kitchen" })).toBeVisible();
  expect(db.created).toBe("new@example.com");
});

test("forgot password: sends a reset email; the link opens a 'set a new password' screen", async ({ page }) => {
  const db = await fakeSupabase(page);
  await page.goto(SB_APP);
  await toSignIn(page);
  await page.getByRole("button", { name: "Forgot password?" }).click();
  await page.getByLabel("Email").fill("reid@example.com");
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByRole("status")).toContainText("reset link is on its way");
  expect(db.resetFor).toBe("reid@example.com");

  // Opening the emailed link (a fresh page load, like tapping the link in an email)
  await page.goto("about:blank");
  await page.goto(SB_APP + "#access_token=recovery-token&refresh_token=r1&expires_in=3600&expires_at=" + (Math.floor(Date.now() / 1000) + 3600) + "&token_type=bearer&type=recovery");
  await expect(page.getByRole("heading", { name: "Set a new password" })).toBeVisible();
  await page.getByLabel("New password").fill("brand-new-pass");
  await page.getByRole("button", { name: "Save password" }).click();
  await expect(page.getByRole("heading", { name: "Set up your kitchen" })).toBeVisible();
  expect(db.newPassword).toBe("brand-new-pass");
});

test("bring over the old kitchen: its data comes along and loads before anything is saved", async ({ page }) => {
  const db = await fakeSupabase(page, { legacy: { "smith-family": pantry(["rice", "beans"]) } });
  await page.addInitScript(() => { if (!sessionStorage.getItem("s")) { localStorage.setItem("wt_household_code", "smith-family"); sessionStorage.setItem("s", "1"); } });
  await page.goto(SB_APP);
  await signIn(page);
  await expect(page.getByLabel("Old household code")).toHaveValue("smith-family");   // remembered from this device
  await page.getByLabel("Kitchen name").fill("The Johnsons");
  await page.getByRole("button", { name: "Bring it over" }).click();
  await expect(page.getByRole("heading", { name: "This week", exact: true })).toBeVisible();

  const [id] = Object.keys(db.households);
  expect(db.households[id].name).toBe("The Johnsons");
  expect(db.legacy["smith-family"]).toBeUndefined();
  expect(await page.evaluate(() => localStorage.getItem("wt_household_code"))).toBeNull();
  const firstLoad = db.log.findIndex((l) => l === "GET /wf_households");
  const firstSave = db.log.findIndex((l) => l === "PATCH /wf_households");
  expect(firstLoad).toBeGreaterThanOrEqual(0);
  expect(firstSave === -1 || firstLoad < firstSave).toBe(true);
  await page.getByRole("button", { name: /Pantry/ }).last().click();
  await expect(page.getByText("beans").first()).toBeVisible();
  await expect.poll(() => db.households[id].state.inventory?.map((i) => i.item)).toEqual(["rice", "beans"]);   // not wiped
});

test("start a new kitchen, see members and the invite code; AI requests carry the sign-in", async ({ page }) => {
  const db = await fakeSupabase(page);
  let aiHeaders;
  await page.route("**/.netlify/functions/pantry-duplicates", (r) => { aiHeaders = r.request().headers(); r.fulfill({ json: { groups: [] } }); });
  await page.goto(SB_APP);
  await signIn(page);
  await page.getByRole("button", { name: /Start a new kitchen/ }).click();
  await page.getByLabel("Kitchen name").fill("Test Kitchen");
  await page.getByRole("button", { name: "Start my kitchen" }).click();
  await expect(page.getByRole("button", { name: "Household settings" })).toContainText("Test Kitchen");

  await page.getByRole("button", { name: "Household settings" }).click();
  const menu = page.getByRole("dialog", { name: "Household" });
  await expect(menu).toContainText("reid@example.com (you)");
  await expect(menu).toContainText("Owner");
  const [id] = Object.keys(db.households);
  await expect(menu.locator("code")).toHaveText(db.households[id].invite);
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);                                   // Escape closes the menu

  await page.getByRole("button", { name: /Pantry/ }).last().click();
  await page.getByPlaceholder("Item (e.g. olive oil)").fill("rice"); await page.keyboard.press("Enter");
  await page.getByPlaceholder("Item (e.g. olive oil)").fill("beans"); await page.keyboard.press("Enter");
  await page.getByRole("button", { name: /Find duplicates/ }).click();
  await expect.poll(() => aiHeaders?.authorization).toBe("Bearer user-token-123");
  expect(aiHeaders["x-household"]).toBe(id);
  await expect.poll(() => db.households[id].state.inventory?.length).toBe(2);   // saved to this household
});

test("an invite link joins the household after signing in", async ({ page }) => {
  const otherId = "99999999-0000-4000-8000-000000000009";
  const db = await fakeSupabase(page, {
    households: { [otherId]: { name: "Partner's kitchen", state: pantry(["tortillas"]), invite: "K7QX-2MPA" } },
    members: { [otherId]: [{ user_id: "someone-else", email: "partner@example.com", role: "owner" }] },
  });
  await page.goto(SB_APP + "?join=K7QX-2MPA");
  await expect(page.getByText(/to join the household you were invited to/)).toBeVisible();
  await signIn(page);
  await expect(page.getByRole("button", { name: "Household settings" })).toContainText("Partner's kitchen");
  expect(db.members[otherId].map((m) => m.email)).toContain("reid@example.com");
  await page.getByRole("button", { name: /Pantry/ }).last().click();
  await expect(page.getByText("tortillas").first()).toBeVisible();
});

test("switching households keeps their data separate; leave, sign out", async ({ page }) => {
  const A = "aaaa0000-0000-4000-8000-00000000000a", B = "bbbb0000-0000-4000-8000-00000000000b";
  const me = "aaaaaaaa-1111-4111-8111-111111111111";
  const db = await fakeSupabase(page, {
    households: { [A]: { name: "Home", state: pantry(["home rice"]), invite: "AAAA-AAAA" }, [B]: { name: "Cabin", state: pantry(["cabin coffee"]), invite: "BBBB-BBBB" } },
    members: { [A]: [{ user_id: me, email: "reid@example.com", role: "owner" }], [B]: [{ user_id: me, email: "reid@example.com", role: "owner" }] },
  });
  page.on("dialog", (d) => d.accept().catch(() => {}));
  await page.goto(SB_APP);
  await signIn(page);
  await expect(page.getByRole("button", { name: "Household settings" })).toContainText("Home");
  await page.getByRole("button", { name: /Pantry/ }).last().click();
  await expect(page.getByText("home rice").first()).toBeVisible();

  await page.getByRole("button", { name: "Household settings" }).click();
  await page.getByRole("button", { name: /Switch to Cabin/ }).click();
  await expect(page.getByRole("button", { name: "Household settings" })).toContainText("Cabin");
  await expect(page.getByText("cabin coffee").first()).toBeVisible();
  await expect(page.getByText("home rice")).toHaveCount(0);
  expect(db.households[A].state.inventory.map((i) => i.item)).toEqual(["home rice"]);    // Home untouched
  expect(db.households[B].state.inventory.map((i) => i.item)).toEqual(["cabin coffee"]);

  await page.getByRole("button", { name: "Household settings" }).click();
  await page.getByRole("button", { name: /Leave Cabin/ }).click();
  await expect.poll(() => db.households[B]).toBeUndefined();          // last member left -> deleted
  await expect(page.getByRole("button", { name: "Household settings" })).toContainText("Home");

  await page.getByRole("button", { name: "Household settings" }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("heading", { name: /Plan the week/ })).toBeVisible();   // back to the front page
});

test("delete account asks you to type DELETE, then signs you out", async ({ page }) => {
  const A = "aaaa0000-0000-4000-8000-00000000000a";
  const db = await fakeSupabase(page, {
    households: { [A]: { name: "Home", state: {}, invite: "AAAA-AAAA" } },
    members: { [A]: [{ user_id: "aaaaaaaa-1111-4111-8111-111111111111", email: "reid@example.com", role: "owner" }] },
  });
  let answer = "nope";
  page.on("dialog", (d) => (d.type() === "prompt" ? d.accept(answer) : d.accept()).catch(() => {}));
  await page.goto(SB_APP);
  await signIn(page);
  await page.getByRole("button", { name: "Household settings" }).click();
  await page.getByRole("button", { name: "Delete account" }).click();
  expect(db.accountDeleted).toBeUndefined();                          // wrong word: nothing happens
  answer = "DELETE";
  await page.getByRole("button", { name: "Delete account" }).click();
  await expect(page.getByRole("heading", { name: /Plan the week/ })).toBeVisible();
  expect(db.accountDeleted).toBe(true);
});

test("privacy and terms pages open from the front page, signed out", async ({ page }) => {
  await fakeSupabase(page);
  await page.goto(SB_APP);
  await page.getByRole("link", { name: "Privacy" }).click();
  await expect(page.getByRole("heading", { name: "Privacy policy" })).toBeVisible();
  await expect(page.getByText("We don't sell your information")).toBeVisible();
  await page.getByRole("link", { name: "terms of use" }).click();
  await expect(page.getByRole("heading", { name: "Terms of use" })).toBeVisible();
  await page.getByRole("link", { name: "Back to the app" }).click();
  await expect(page.getByRole("heading", { name: /Plan the week/ })).toBeVisible();
});
