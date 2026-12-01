// Prep plan + cook mode (Claude's answer is faked).
import { test, expect } from "@playwright/test";
import { RECIPES, openWithState, savedState, fakeFunction, goToTab, openDay } from "./helpers.js";

const plan = {
  summary: "Start the chili first, cook rice while it simmers.", total_minutes: 70, equipment: ["large pot", "rice cooker"],
  steps: [
    { at: 0, title: "Chop onions", text: "Dice both onions.", recipes: ["Chicken Chili"], timer: 0 },
    { at: 10, title: "Brown the chicken", text: "Brown the chicken, about 8 minutes.", recipes: ["Chicken Chili"], timer: 8 },
    { at: 20, title: "Simmer chili", text: "Add beans and broth, simmer 30 minutes.", recipes: ["Chicken Chili"], timer: 30 },
    { at: 55, title: "Portion & cool", text: "Portion into containers.", recipes: ["Chicken Chili", "Overnight Oats"], timer: 0 },
  ],
  storage: [{ recipe: "Chicken Chili", tip: "Fridge 4 days." }],
};
const state = {
  recipes: [RECIPES.chili, RECIPES.oats], defaultServings: 8,
  weeks: { this: { Monday: { dinner: { recipeId: "r4", servings: 8 }, breakfast: { recipeId: "r3", servings: 8 } } }, next: {} },
};

test("prep plan: sends the week's recipes, saves the plan, and cook mode resumes where you left off", async ({ page }) => {
  await page.clock.install();
  let sent;
  await fakeFunction(page, "prep-plan", (body) => { sent = body; return { plan }; });
  await openWithState(page, state);

  await page.getByRole("button", { name: /Prep plan/ }).click();
  await page.getByRole("button", { name: /Make my prep plan \(2\)/ }).click();
  await expect(page.getByText("Storing & reheating")).toBeVisible();
  expect(sent.recipes.map((r) => r.name).sort()).toEqual(["Chicken Chili", "Overnight Oats"]);
  expect(sent.recipes.find((r) => r.name === "Chicken Chili").ingredients).toContain("2 lb chicken breast");   // scaled to 8

  await page.getByRole("button", { name: "Mark done" }).first().click();
  await page.getByRole("button", { name: /Continue in cook mode/ }).click();
  await expect(page.getByText("Step 2 of 4")).toBeVisible();

  await page.getByRole("button", { name: /Start 8 min timer/ }).click();
  await page.clock.fastForward("03:00");
  await expect(page.getByText("5:00")).toBeVisible();
  await page.clock.fastForward("05:30");
  await expect(page.getByText("Done!")).toBeVisible();

  await page.getByRole("button", { name: "Next", exact: true }).click();   // moving on marks the step done
  await page.getByRole("button", { name: "Close cook mode" }).click();
  expect((await savedState(page)).prepPlan.done).toEqual({ 0: true, 1: true });
});

test("recipe cook mode offers timers for times in the steps and shows scaled ingredients", async ({ page }) => {
  await openWithState(page, state);
  await goToTab(page, "Plan");
  await openDay(page, "Monday");
  await page.locator('section[aria-label="Monday"]').getByText("Chicken Chili").first().click();
  await page.getByRole("button", { name: /Cook mode/ }).click();
  await expect(page.getByRole("button", { name: /Start 8 min timer/ })).toBeVisible();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByRole("button", { name: /Start 30 min timer/ })).toBeVisible();   // "25-30 min" -> the longer time
  await page.getByRole("button", { name: /Ingredients/ }).click();
  await expect(page.getByText("2 lb chicken breast")).toBeVisible();
});
