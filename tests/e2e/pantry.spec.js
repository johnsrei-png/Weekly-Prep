// Pantry: adding items, receipt matching, find duplicates (Claude's answers are faked).
import { test, expect } from "@playwright/test";
import { openWithState, savedState, fakeFunction, goToTab } from "./helpers.js";

const tinyPng = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
const rows = (st) => st.inventory.map((i) => `${i.item}=${i.qty}${i.unit ? " " + i.unit : ""}`);

test("add an item by hand", async ({ page }) => {
  await openWithState(page, { inventory: [] });
  await goToTab(page, "Pantry");
  await page.getByPlaceholder("Item (e.g. olive oil)").fill("brown rice");
  await page.getByPlaceholder("Qty").fill("2");
  await page.getByRole("combobox").last().selectOption("cup");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  expect(rows(await savedState(page))).toEqual(["brown rice=2 cup"]);
});

test("receipt scan suggests pantry matches; Combine merges with unit conversion, Keep separate doesn't", async ({ page }) => {
  let sentPantry;
  await fakeFunction(page, "parse-receipt", (body) => {
    sentPantry = body.pantry;
    return { items: [
      { item: "boneless chicken breasts", qty: 2, unit: "lb", match: "chicken breast" },
      { item: "organic strawberries", qty: 1, unit: "pint", match: "" },   // caught by the app's own name check
      { item: "garlic powder", qty: 1, unit: "", match: "" },
      { item: "eggs", qty: 12, unit: "", match: "large eggs" },
    ] };
  });
  await openWithState(page, { inventory: [
    { item: "chicken breast", qty: "8", unit: "oz", lowAt: "" }, { item: "strawberries", qty: "1", unit: "pint", lowAt: "" },
    { item: "garlic", qty: "3", unit: "clove", lowAt: "" }, { item: "large eggs", qty: "4", unit: "", lowAt: "" },
  ] });
  await goToTab(page, "Pantry");
  await page.locator('input[type=file]').first().setInputFiles({ name: "r.png", mimeType: "image/png", buffer: tinyPng });
  await expect(page.getByText("Same as").first()).toBeVisible();
  expect(sentPantry).toEqual(["chicken breast", "strawberries", "garlic", "large eggs"]);
  await expect(page.getByText(/Same as/)).toHaveCount(3);   // garlic powder is NOT matched to garlic

  await page.getByRole("button", { name: "Keep separate" }).nth(2).click();   // eggs
  await page.getByRole("button", { name: /Add to pantry/ }).click();
  expect(rows(await savedState(page))).toEqual([
    "chicken breast=40 oz", "strawberries=2 pint", "garlic=3 clove", "large eggs=4", "garlic powder=1", "eggs=12",
  ]);
});

test("find duplicates: pick the name, combine, and 'Not the same' is remembered", async ({ page }) => {
  await fakeFunction(page, "pantry-duplicates", () => ({ groups: [
    { keep: "chicken breast", items: ["chicken breast", "boneless chicken breasts"] },
    { keep: "feta cheese", items: ["feta cheese", "athenos crumbled feta"] },
  ] }));
  await openWithState(page, { inventory: [
    { item: "chicken breast", qty: "8", unit: "oz", lowAt: "1" }, { item: "boneless chicken breasts", qty: "2", unit: "lb", lowAt: "" },
    { item: "strawberries", qty: "1", unit: "pint", lowAt: "" }, { item: "organic strawberry", qty: "1", unit: "pint", lowAt: "" },
    { item: "feta cheese", qty: "4", unit: "oz", lowAt: "" }, { item: "athenos crumbled feta", qty: "6", unit: "oz", lowAt: "" },
  ] });
  await goToTab(page, "Pantry");
  await page.getByRole("button", { name: /Find duplicates/ }).click();
  await expect(page.getByText("Possible duplicates (3)")).toBeVisible();
  await page.getByRole("button", { name: /^athenos crumbled feta ·/ }).click();       // keep this name instead
  await page.getByRole("button", { name: "Combine" }).first().click();             // chicken
  await page.getByRole("button", { name: "Not the same" }).nth(1).click();          // strawberries
  await page.getByRole("button", { name: "Combine" }).first().click();             // feta
  const st = await savedState(page);
  expect(rows(st)).toEqual(["chicken breast=40 oz", "strawberries=1 pint", "organic strawberry=1 pint", "athenos crumbled feta=10 oz"]);
  expect(st.inventory[0].lowAt).toBe("1");
  expect(st.notDupes).toEqual(["organic strawberry|strawberries"]);

  await page.getByRole("button", { name: "Close" }).first().click();
  await page.getByRole("button", { name: /Find duplicates/ }).click();
  await expect(page.getByText("No duplicates found")).toBeVisible();
});
