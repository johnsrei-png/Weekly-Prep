// Quantities, units and item names: conversion, formatting and loose name matching.

// unit conversion to a common base for pantry math (weight->oz, volume->tbsp)
export const WEIGHT = { oz: 1, lb: 16, g: 0.035274, kg: 35.274 };
export const VOLUME = { tsp: 1 / 3, tbsp: 1, cup: 16, "fl oz": 2, ml: 0.0676, l: 67.6 };
export function toBase(qty, unit) {
  const u = (unit || "").toLowerCase();
  if (WEIGHT[u]) return { val: qty * WEIGHT[u], base: "weight" };
  if (VOLUME[u]) return { val: qty * VOLUME[u], base: "volume" };
  return { val: qty, base: "count" };
}
export function norm(s) { return (s || "").trim().toLowerCase(); }

// Looser key for spotting the same pantry item under a slightly different name:
// ignores case, punctuation, word order, simple plurals and filler words.
export const NAME_FILLER = new Set(["organic", "fresh", "large", "small", "medium", "whole", "the", "of", "a", "an"]);
export function nameKey(s) {
  return norm(s)
    .replace(/[^a-z0-9 ]+/g, " ")
    .split(/\s+/)
    .filter((w) => w && !NAME_FILLER.has(w))
    .map((w) => (w.length > 3 && w.endsWith("ies") ? w.slice(0, -3) + "y"
      : w.length > 4 && /(ches|shes|oes)$/.test(w) ? w.slice(0, -2)
      : w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w))
    .sort()
    .join(" ");
}
// Add qty/unit into an existing pantry row, converting when both are weight or both volume.
export function addIntoPantryRow(row, qty, unit) {
  const a = toBase(parseFloat(row.qty) || 0, row.unit);
  const b = toBase(parseFloat(qty) || 0, unit);
  let total;
  if (a.base === b.base && a.base !== "count") total = (a.val + b.val) / (toBase(1, row.unit).val || 1);
  else total = (parseFloat(row.qty) || 0) + (parseFloat(qty) || 0);
  return { ...row, qty: String(Math.round(total * 100) / 100) };
}
// Can these two units be added together sensibly?
export function unitsCompatible(u1, u2) {
  const a = toBase(1, u1).base, b = toBase(1, u2).base;
  if (a !== b) return false;
  return a !== "count" || (u1 || "") === (u2 || "");
}
// Split a freeform snack ("apple + peanut butter", "carrots and hummus") into items.
export function splitSnack(text) {
  return (text || "")
    .split(/\s*(?:\+|,|\band\b|\bwith\b|&)\s*/i)
    .map((s) => s.trim())
    .filter(Boolean);
}
export function fmtQty(q) {
  const n = Math.round(q * 100) / 100;
  return Number.isInteger(n) ? n : n.toFixed(2).replace(/\.?0+$/, "");
}

// Display a grocery quantity. Weight units (g/kg/oz/lb) are converted to oz,
// then shown as lb once they're 16 oz or more (easier to read). Everything else
// — counts, cups, tbsp, bunches, cans — is left in its original unit.
export function fmtGrocery(qty, unit) {
  const u = (unit || "").toLowerCase();
  if (WEIGHT[u]) {
    const oz = qty * WEIGHT[u];               // WEIGHT is oz-based
    if (oz >= 16) {
      const lb = oz / 16;
      return `${fmtQty(lb)} lb`;
    }
    return `${fmtQty(oz)} oz`;
  }
  // non-weight: keep as-is
  return `${fmtQty(qty)}${unit ? " " + unit : ""}`;
}

// Quantity text for a grocery line, including combined parts ("1 bunch + 3").
export function fmtNeed(n) {
  if (n.parts && n.parts.length > 1) return n.parts.map((p) => fmtGrocery(p.qty, p.unit)).join(" + ");
  return fmtGrocery(n.needQty, n.unit);
}
