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
