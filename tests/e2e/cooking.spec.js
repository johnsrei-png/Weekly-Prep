// Mark cooked / undo, and eating-out slots.
import { test, expect } from "@playwright/test";
import { RECIPES, openWithState, savedState, fakeFunction, openDay } from "./helpers.js";

const pantry = [
  { item: "chicken breasts", qty: "3", unit: "lb", lowAt: "" },     // plural on purpose: loose matching
  { item: "Organic Spinach", qty: "10", unit: "oz", lowAt: "" },    // "organic" on purpose
  { item: "onion", qty: "0", unit: "", lowAt: "" },
  { item: "olive oil", qty: "2", unit: "cup", lowAt: "" },
];
const base = {
  recipes: [RECIPES.bowls, RECIPES.tacos],
  inventory: pantry,
  defaultServings: 8,
  weeks: { this: { Saturday: { dinner: { recipeId: "r1", servings: 8 } }, Sunday: { dinner: { recipeId: "r1", servings: 8 } } }, next: {} },
};
const pantryText = (st) => st.inventory.map((i) => `${i.item}=${i.qty}${i.unit ? " " + i.unit : ""}`).join(", ");

test("Mark cooked takes one batch out of the pantry, and unmarking puts it back", async ({ page }) => {
  await openWithState(page, base);
  await openDay(page, "Saturday");
  await page.getByRole("button", { name: "Mark cooked" }).last().click();

  const note = page.getByRole("status");
  await expect(note).toContainText("Took out: 2 lb chicken breasts, 8 oz Organic Spinach, 0.25 cup olive oil");
  await expect(note).toContainText("Already out of: onion");
  await expect(note).toContainText("Not tracked in pantry: rice");

  let st = await savedState(page);
  expect(pantryText(st)).toBe("chicken breasts=1 lb, Organic Spinach=2 oz, onion=0, olive oil=1.75 cup");
  expect(st.weeks.this.Saturday.dinner.cooked).toBe(true);   // the whole batch, every day it's eaten

  await page.getByRole("button", { name: "None" }).click();
  await page.getByRole("button", { name: /^Cooked$/ }).last().click();
  await expect(page.getByRole("status")).toContainText("Put back: 2 lb chicken breasts");
  st = await savedState(page);
  expect(pantryText(st)).toBe(pantryText(base));
  expect(st.weeks.this.Saturday.dinner.cooked).toBeUndefined();
});

test("cooked meals drop off the grocery list", async ({ page }) => {
  await openWithState(page, { ...base, inventory: [] });
  await openDay(page, "Sunday");
  await page.getByRole("button", { name: "Mark cooked" }).last().click();
  await page.getByRole("button", { name: "None" }).click();
  const st = await savedState(page);
  expect(st.weeks.this.Sunday.dinner.cooked).toBe(true);
  await page.getByRole("button", { name: /List/ }).last().click();
  await expect(page.getByText("Nothing to buy for your recipes yet")).toBeVisible();
});

test("a meal can be marked eating out / takeout, edited, moved and cleared", async ({ page }) => {
  let chatBody;
  await fakeFunction(page, "chat", (body) => { chatBody = body; return { reply: "ok" }; });
  await openWithState(page, { recipes: [RECIPES.tacos], weeks: { this: { Monday: { dinner: { recipeId: "r2", servings: 4 } } }, next: {} } });

  await openDay(page, "Monday");
  await page.locator('section[aria-label="Monday"]').getByRole("button", { name: /Eating out\?/ }).nth(1).click();   // Monday lunch
  await page.getByRole("button", { name: "Takeout" }).click();
  await page.getByPlaceholder("Where? (optional)").fill("Chipotle");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  let st = await savedState(page);
  expect(st.weeks.this.Monday.lunch).toEqual({ out: "takeout", note: "Chipotle" });
  await expect(page.getByText(/1 meal planned · 1 out/)).toBeVisible();

  await page.getByText("Chipotle").click();
  await page.getByRole("button", { name: "Eating out", exact: true }).click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  expect((await savedState(page)).weeks.this.Monday.lunch.out).toBe("out");

  await page.locator('section[aria-label="Monday"]').getByRole("button", { name: "Move", exact: true }).click();
  await page.locator('section[aria-label="Tuesday"]').getByText("Move here").nth(2).click();   // Tuesday dinner
  st = await savedState(page);
  expect(st.weeks.this.Monday.lunch).toBeUndefined();
  expect(st.weeks.this.Tuesday.dinner).toEqual({ out: "out", note: "Chipotle" });

  // Plan my week never fills it, even when replacing planned meals
  await page.getByRole("button", { name: /Plan my week/ }).click();
  await expect(page.getByRole("button", { name: /Fill 5 slots/ })).toBeVisible();
  await page.getByText("Only fill empty slots").click();
  await expect(page.getByRole("button", { name: /Fill 6 slots/ })).toBeVisible();
  await page.getByRole("button", { name: /Plan my week/ }).click();

  // The chat assistant is told
  await page.getByRole("button", { name: "Ask for a recipe" }).click();
  await page.getByPlaceholder("Ask for a recipe…").fill("hi");
  await page.keyboard.press("Enter");
  await expect.poll(() => chatBody?.plan).toContainEqual({ day: "Tuesday", meal: "Dinner", name: "Eating out (Chipotle) — no cooking needed" });
  await page.getByRole("button", { name: "Close chat" }).click();

  await openDay(page, "Tuesday");
  await page.locator('section[aria-label="Tuesday"]').getByRole("button", { name: "Clear", exact: true }).click();
  expect((await savedState(page)).weeks.this.Tuesday?.dinner).toBeUndefined();
});
