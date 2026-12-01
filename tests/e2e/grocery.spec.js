// Grocery list: each recipe once per week, pantry subtracted, checking off.
import { test, expect } from "@playwright/test";
import { RECIPES, openWithState, savedState, goToTab } from "./helpers.js";

test("the list counts each recipe once, subtracts the pantry and groups by aisle", async ({ page }) => {
  await openWithState(page, {
    recipes: [RECIPES.tacos], defaultServings: 4,
    inventory: [{ item: "black beans", qty: "5", unit: "can", lowAt: "" }],
    weeks: { this: { Monday: { dinner: { recipeId: "r2", servings: 4 } }, Tuesday: { dinner: { recipeId: "r2", servings: 4 } } }, next: {} },
  });
  await goToTab(page, "List");
  await expect(page.getByText("2 items · your pantry is already subtracted")).toBeVisible();   // turkey + cilantro, beans covered
  await expect(page.getByRole("heading", { name: "Produce", exact: true })).toBeVisible();
  await expect(page.getByText("1 lb")).toBeVisible();   // one batch even though it's on two days
  await expect(page.getByText("black beans")).toHaveCount(0);

  await page.getByText("ground turkey").click();
  expect(Object.values((await savedState(page)).checked)).toContain(true);
});

test("extras can be added and kept weekly", async ({ page }) => {
  await openWithState(page, {});
  await goToTab(page, "List");
  await page.getByPlaceholder("Add an item").fill("paper towels");
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: /one-time/ }).click();
  const x = (await savedState(page)).extras[0];
  expect(x.text).toBe("paper towels");
  expect(x.recurring).toBe(true);
});

test("Clear list empties it (and one-time extras), lasts after a reload, and can be brought back", async ({ page }) => {
  page.on("dialog", (d) => d.accept());
  await openWithState(page, {
    recipes: [RECIPES.tacos], defaultServings: 4,
    extras: [{ id: "x1", text: "paper towels", recurring: false, done: false }, { id: "x2", text: "coffee", recurring: true, done: true }],
    weeks: { this: { Monday: { dinner: { recipeId: "r2", servings: 4 } } }, next: {} },
  });
  await goToTab(page, "List");
  await expect(page.getByText("ground turkey")).toBeVisible();
  await page.getByRole("button", { name: "Clear list" }).click();
  await expect(page.getByText("ground turkey")).toHaveCount(0);
  await expect(page.getByText("paper towels", { exact: true })).toHaveCount(0);   // one-time extra removed
  await expect(page.getByText("coffee", { exact: true })).toBeVisible();            // weekly extra kept, unchecked
  let s = await savedState(page);
  expect(s.extras).toEqual([{ id: "x2", text: "coffee", recurring: true, done: false }]);
  expect(Object.keys(s.groceryCleared.this).length).toBeGreaterThan(0);

  // Survives a reload, and "Bring them back" restores the list.
  await page.reload();
  await goToTab(page, "List");
  await expect(page.getByText("ground turkey")).toHaveCount(0);
  await page.getByRole("button", { name: "Bring them back" }).click();
  await expect(page.getByText("ground turkey")).toBeVisible();
  s = await savedState(page);
  expect(s.groceryCleared.this).toBeUndefined();
});
