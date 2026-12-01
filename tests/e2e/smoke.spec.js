// Every tab opens without errors, on phone and desktop.
import { test, expect } from "@playwright/test";
import { RECIPES, openWithState, goToTab } from "./helpers.js";

const state = {
  recipes: [RECIPES.bowls, RECIPES.tacos, RECIPES.oats],
  savedIds: ["r1", "r2", "r3"],
  ratings: { r1: 5 },
  inventory: [{ item: "rice", qty: "3", unit: "cup", lowAt: "" }, { item: "olive oil", qty: "1", unit: "cup", lowAt: "2" }],
  weeks: { this: { Monday: { breakfast: { recipeId: "r3", servings: 4 }, dinner: { recipeId: "r1", servings: 4 } }, Wednesday: { dinner: { recipeId: "r2", servings: 4 } } }, next: {} },
  defaultServings: 4,
};

test("all tabs load without errors", async ({ page }) => {
  const errors = await openWithState(page, state);
  await expect(page.getByRole("heading", { name: "This week", exact: true })).toBeVisible();
  await expect(page.getByText("Overnight Oats").first()).toBeVisible();
  await expect(page.getByText(/Running low/)).toBeVisible();

  await goToTab(page, "List");
  await expect(page.getByRole("heading", { name: "Grocery list", exact: true })).toBeVisible();
  await expect(page.getByText("ground turkey")).toBeVisible();

  await goToTab(page, "Recipes");
  await expect(page.getByRole("heading", { name: "Recipes", exact: true })).toBeVisible();
  await expect(page.getByText("Turkey Taco Skillet")).toBeVisible();

  await goToTab(page, "Pantry");
  await expect(page.getByRole("heading", { name: "Pantry", exact: true })).toBeVisible();
  await expect(page.getByText("olive oil").first()).toBeVisible();

  expect(errors).toEqual([]);
});

test("recipe popup opens with ingredients scaled to servings", async ({ page }) => {
  await openWithState(page, { ...state, defaultServings: 8 });
  await goToTab(page, "Recipes");
  await page.getByText("Chicken Spinach Rice Bowls").first().click();
  await expect(page.getByRole("heading", { name: "Chicken Spinach Rice Bowls", exact: true })).toBeVisible();
  await expect(page.getByText("2 lb chicken breast")).toBeVisible();   // 1 lb for 4 servings -> 2 lb for 8
});

test("next week is a separate plan", async ({ page }) => {
  await openWithState(page, state);
  await page.getByRole("tab", { name: "Next week" }).click();
  await expect(page.getByRole("heading", { name: "Next week", exact: true })).toBeVisible();
  await expect(page.getByText("Nothing planned yet")).toBeVisible();
});

test("the week grid ends with a 'Week at a glance' tile (8 tiles, so rows come out even)", async ({ page }) => {
  await openWithState(page, {
    recipes: [RECIPES.tacos],
    weeks: { this: { Monday: { dinner: { recipeId: "r2", servings: 4, cooked: true } }, Friday: { dinner: { out: "out", note: "" } } }, next: {} },
  });
  const tile = page.getByRole("region", { name: "Week wrap-up" });
  await expect(tile).toContainText("1meal planned");
  await expect(tile).toContainText("1eating out or takeout");
  await expect(tile).toContainText("19open slots");
  await tile.getByRole("button", { name: /Grocery list/ }).click();
  await expect(page.getByRole("heading", { name: "Grocery list" })).toBeVisible();
});
