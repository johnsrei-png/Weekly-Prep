import { describe, it, expect } from "vitest";
import { merge3 } from "../../src/lib/merge.js";

describe("merge3 (two people editing the kitchen at once)", () => {
  it("keeps changes each person made to different things", () => {
    const base = { checked: {}, weeks: { this: { Monday: { dinner: { recipeId: "a" } } } } };
    const mine = { checked: { "milk|": true }, weeks: base.weeks };
    const theirs = { checked: {}, weeks: { this: { Monday: { dinner: { recipeId: "a" } }, Tuesday: { dinner: { recipeId: "b" } } } } };
    expect(merge3(base, mine, theirs)).toEqual({ checked: { "milk|": true }, weeks: theirs.weeks });
  });

  it("two grocery checks at once both stick", () => {
    const base = { checked: {} };
    expect(merge3(base, { checked: { eggs: true } }, { checked: { bread: true } })).toEqual({ checked: { eggs: true, bread: true } });
  });

  it("recipes added on both phones are both kept; a deletion on one side sticks", () => {
    const a = { id: "a", name: "A" }, b = { id: "b", name: "B" }, c = { id: "c", name: "C" }, d = { id: "d", name: "D" };
    const out = merge3([a, b], [a, b, c], [b, d]);   // I added C; they removed A and added D
    expect(out.map((r) => r.id).sort()).toEqual(["b", "c", "d"]);
  });

  it("pantry rows are matched by name; edits to different rows both survive", () => {
    const base = [{ item: "milk", qty: "1", unit: "gal" }, { item: "eggs", qty: "12", unit: "" }];
    const mine = [{ item: "milk", qty: "0.5", unit: "gal" }, { item: "eggs", qty: "12", unit: "" }];
    const theirs = [{ item: "milk", qty: "1", unit: "gal" }, { item: "eggs", qty: "6", unit: "" }, { item: "rice", qty: "2", unit: "cup" }];
    expect(merge3(base, mine, theirs)).toEqual([{ item: "milk", qty: "0.5", unit: "gal" }, { item: "eggs", qty: "6", unit: "" }, { item: "rice", qty: "2", unit: "cup" }]);
  });

  it("when both change the same value, this device wins", () => {
    expect(merge3({ defaultServings: 4 }, { defaultServings: 6 }, { defaultServings: 2 })).toEqual({ defaultServings: 6 });
  });

  it("a removed key stays removed unless the other side changed it", () => {
    expect(merge3({ a: 1, b: 2 }, { a: 1 }, { a: 1, b: 2, c: 3 })).toEqual({ a: 1, c: 3 });
    expect(merge3({ a: 1, b: 2 }, { a: 1 }, { a: 1, b: 5 })).toEqual({ a: 1, b: 5 });
  });

  it("simple string lists merge as sets", () => {
    expect(merge3(["x"], ["x", "y"], ["x", "z"]).sort()).toEqual(["x", "y", "z"]);
  });
});
