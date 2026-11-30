// Helper logic: units, name matching, dish illustrations, cook-mode timers.
import { describe, it, expect } from "vitest";
import { toBase, norm, nameKey, addIntoPantryRow, unitsCompatible, splitSnack, fmtQty, fmtGrocery, fmtNeed } from "../../src/lib/units.js";
import { recipeArt, ART } from "../../src/lib/art.js";
import { findTimes } from "../../src/CookMode.jsx";
import { DAYS, MEALS } from "../../src/lib/constants.js";

describe("units", () => {
  it("converts weights to ounces and volumes to tablespoons", () => {
    expect(toBase(2, "lb")).toEqual({ val: 32, base: "weight" });
    expect(toBase(1, "cup")).toEqual({ val: 16, base: "volume" });
    expect(toBase(3, "")).toEqual({ val: 3, base: "count" });
    expect(toBase(1, "LB").base).toBe("weight");
  });
  it("adds into a pantry row in that row's unit", () => {
    expect(addIntoPantryRow({ item: "chicken", qty: "1", unit: "lb" }, 8, "oz").qty).toBe("1.5");
    expect(addIntoPantryRow({ item: "oil", qty: "2", unit: "cup" }, 4, "tbsp").qty).toBe("2.25");
    expect(addIntoPantryRow({ item: "eggs", qty: "4", unit: "" }, 12, "").qty).toBe("16");
  });
  it("knows which units can be added together", () => {
    expect(unitsCompatible("lb", "oz")).toBe(true);
    expect(unitsCompatible("cup", "tbsp")).toBe(true);
    expect(unitsCompatible("", "")).toBe(true);
    expect(unitsCompatible("", "can")).toBe(false);
    expect(unitsCompatible("lb", "cup")).toBe(false);
  });
  it("formats quantities for people", () => {
    expect(fmtQty(1.5)).toBe("1.5");
    expect(fmtQty(2)).toBe(2);
    expect(fmtQty(0.3333)).toBe("0.33");
    expect(fmtGrocery(20, "oz")).toBe("1.25 lb");
    expect(fmtGrocery(8, "oz")).toBe("8 oz");
    expect(fmtGrocery(2, "can")).toBe("2 can");
    expect(fmtNeed({ needQty: 1, unit: "bunch" })).toBe("1 bunch");
    expect(fmtNeed({ parts: [{ qty: 1, unit: "bunch" }, { qty: 3, unit: "" }] })).toBe("1 bunch + 3");
  });
  it("splits a snack into items", () => {
    expect(splitSnack("apple + peanut butter")).toEqual(["apple", "peanut butter"]);
    expect(splitSnack("carrots and hummus, crackers")).toEqual(["carrots", "hummus", "crackers"]);
  });
});

describe("loose name matching (nameKey)", () => {
  const same = (a, b) => nameKey(a) === nameKey(b);
  it("treats plurals, word order, case and filler words as the same item", () => {
    expect(same("chicken breasts", "Chicken Breast")).toBe(true);
    expect(same("eggs", "large eggs")).toBe(true);
    expect(same("organic strawberries", "strawberries")).toBe(true);
    expect(same("cheese, cheddar", "cheddar cheese")).toBe(true);
    expect(same("tomatoes", "tomato")).toBe(true);
    expect(same("berries", "berry")).toBe(true);
  });
  it("keeps genuinely different items apart", () => {
    expect(same("garlic", "garlic powder")).toBe(false);
    expect(same("chicken thighs", "chicken breast")).toBe(false);
    expect(same("milk", "almond milk")).toBe(false);
    expect(same("egg whites", "eggs")).toBe(false);
  });
  it("norm just trims and lowercases", () => {
    expect(norm("  Olive Oil ")).toBe("olive oil");
    expect(norm(undefined)).toBe("");
  });
});

describe("dish illustrations (recipeArt)", () => {
  const art = (name, items = []) => recipeArt({ name, ingredients: items.map((item) => ({ item })) });
  it("picks the dish type from the name, dish words beating proteins", () => {
    expect(art("Fajita Turkey Egg Bites")).toBe(ART.egg);
    expect(art("Greek Chickpea Salad")).toBe(ART.salad);
    expect(art("White Chicken Chili")).toBe(ART.soup);
    expect(art("Turkey Taco Skillet")).toBe(ART.wrap);
    expect(art("Overnight Oats")).toBe(ART.oats);
    expect(art("Lemon Garlic Salmon")).toBe(ART.fish);
    expect(art("Chicken Spinach Rice Bowls")).toBe(ART.poultry);
    expect(art("Banana Protein Pancakes")).toBe(ART.bakery);
  });
  it("falls back to the main protein, then the meal type", () => {
    expect(art("Grandma Special", ["ground beef", "onion"])).toBe(ART.meat);
    expect(art("Grandma Special")).toBe(ART.dish);
    expect(recipeArt({ name: "Mystery", ingredients: [] }, () => "breakfast")).toBe(ART.bakery);
  });
  it("doesn't call shepherd's pie a dessert", () => {
    expect(art("Shepherds Pie")).not.toBe(ART.sweet);
    expect(art("Apple Pie")).toBe(ART.sweet);
  });
});

describe("cook mode timers (findTimes)", () => {
  it("finds cooking times in steps", () => {
    expect(findTimes("Simmer 20 minutes, stirring.")).toEqual([20]);
    expect(findTimes("Roast for 25-30 min until golden.")).toEqual([30]);
    expect(findTimes("Bake 1 hour.")).toEqual([60]);
    expect(findTimes("Cook on low 1 1/2 hours.")).toEqual([90]);
    expect(findTimes("Rest 5 mins then slice. Bake another 10 minutes.")).toEqual([5, 10]);
    expect(findTimes("Cook 3 to 4 minutes per side")).toEqual([4]);
  });
  it("ignores temperatures and amounts", () => {
    expect(findTimes("Preheat oven to 425°F.")).toEqual([]);
    expect(findTimes("Add 2 cups broth")).toEqual([]);
  });
});

describe("constants", () => {
  it("has a Monday-first week and three meals", () => {
    expect(DAYS[0]).toBe("Monday");
    expect(DAYS).toHaveLength(7);
    expect(MEALS.map((m) => m.id)).toEqual(["breakfast", "lunch", "dinner"]);
  });
});
