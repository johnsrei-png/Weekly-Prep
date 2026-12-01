// Shared helpers for the browser tests.
import { expect } from "@playwright/test";

export const RECIPES = {
  bowls: { id: "r1", name: "Chicken Spinach Rice Bowls", time: 40, servings: 4, tags: ["dinner"], steps: ["Cook rice.", "Sear chicken 8 minutes.", "Assemble."],
    ingredients: [{ item: "chicken breast", qty: 1, unit: "lb", cat: "meat" }, { item: "spinach", qty: 4, unit: "oz", cat: "produce" }, { item: "onion", qty: 1, unit: "", cat: "produce" }, { item: "rice", qty: 1, unit: "cup", cat: "pantry" }, { item: "olive oil", qty: 2, unit: "tbsp", cat: "pantry" }] },
  tacos: { id: "r2", name: "Turkey Taco Skillet", time: 30, servings: 4, tags: ["dinner"], steps: ["Brown turkey.", "Add beans; simmer 10 minutes."],
    ingredients: [{ item: "ground turkey", qty: 1, unit: "lb", cat: "meat" }, { item: "black beans", qty: 1, unit: "can", cat: "pantry" }, { item: "cilantro", qty: 1, unit: "bunch", cat: "produce" }] },
  oats: { id: "r3", name: "Overnight Oats", time: 5, servings: 4, tags: ["breakfast"], steps: ["Mix and chill overnight."],
    ingredients: [{ item: "oats", qty: 2, unit: "cup", cat: "pantry" }, { item: "milk", qty: 2, unit: "cup", cat: "dairy" }] },
  chili: { id: "r4", name: "Chicken Chili", time: 60, servings: 4, tags: ["dinner"], steps: ["Dice the onion and brown the chicken, about 8 minutes.", "Add beans and broth; simmer 25-30 min.", "Season and serve."],
    ingredients: [{ item: "chicken breast", qty: 1, unit: "lb", cat: "meat" }, { item: "onion", qty: 1, unit: "", cat: "produce" }] },
};

/** Load the app with a saved kitchen (local mode). Only seeds on the first load of the page. */
export async function openWithState(page, state, path = "/") {
  await page.addInitScript((st) => {
    try {
      if (!sessionStorage.getItem("wf-test-seeded")) {
        localStorage.setItem("wt_state", JSON.stringify(st));
        sessionStorage.setItem("wf-test-seeded", "1");
      }
    } catch {}
  }, state);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(path);
  await page.getByText("WeeklyForkast", { exact: false }).first().waitFor();
  return errors;
}

/** What the app has saved right now (local mode). */
export async function savedState(page) {
  return JSON.parse(await page.evaluate(() => localStorage.getItem("wt_state")));
}

/** Go to a tab by its label (works with the phone bottom bar and desktop tabs). */
export async function goToTab(page, label) {
  await page.getByRole("button", { name: new RegExp(label) }).last().click();
}

/** Fake a Netlify function's response. */
export async function fakeFunction(page, name, handler) {
  await page.route(`**/.netlify/functions/${name}`, async (route) => {
    const body = route.request().postDataJSON?.() ?? null;
    const res = await handler(body, route.request());
    await route.fulfill({ status: res?.status || 200, json: res?.json ?? res });
  });
}

// Day tiles on the Meal Plan tab are closed (pictures only) except today's; this opens one.
export async function openDay(page, day) {
  const header = page.locator(`section[aria-label="${day}"] button[aria-expanded]`);
  if ((await header.getAttribute("aria-expanded")) !== "true") await header.click();
  await expect(header).toHaveAttribute("aria-expanded", "true");
}
