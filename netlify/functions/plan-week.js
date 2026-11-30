// Netlify serverless function: "Plan my week".
//
// Works in two quick steps so each call stays well under Netlify's 26s limit:
//   mode "outline" -> picks favorites from the saved library, invents names for
//                     any new recipes, assigns everything to day/meal slots,
//                     and plans which ingredients get shared across meals.
//   mode "recipe"  -> writes out ONE full recipe from the outline. The app fires
//                     these in parallel, one per new recipe.
// Set ANTHROPIC_API_KEY in Netlify > Site settings > Environment variables.

import { guard } from "../lib/guard.js";

const MODEL = "claude-sonnet-5";

export default async (req) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return json({ error: "Server missing ANTHROPIC_API_KEY" }, 500);

  // Only this site, with a real household code, under the daily limit.
  const blocked = await guard(req);
  if (blocked) return blocked;

  let body;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }

  try {
    if (body.mode === "recipe") return await recipeMode(body, key);
    return await outlineMode(body, key);
  } catch (e) {
    return json({ error: "Request failed", detail: String(e?.message || e) }, 500);
  }
};

// ---------------------------------------------------------------------------
// Shared prompt pieces
function prefsText(prefs = {}) {
  const diet = prefs.diet && prefs.diet !== "anything" ? prefs.diet : "no specific diet";
  return [
    `- Diet: ${diet}`,
    prefs.avoid ? `- MUST NEVER include (allergies / hard avoids): ${prefs.avoid}` : "",
    prefs.dislikes ? `- Try to avoid (dislikes): ${prefs.dislikes}` : "",
    prefs.notes ? `- Other notes: ${prefs.notes}` : "",
  ].filter(Boolean).join("\n");
}

function pantryText(pantry = []) {
  if (!pantry.length) return "(empty)";
  return pantry
    .map((p) => `${p.qty}${p.unit ? " " + p.unit : ""} ${p.item}${p.low ? " (running low)" : ""}`)
    .join(", ");
}

// ---------------------------------------------------------------------------
// Step 1: outline the week
async function outlineMode(body, key) {
  const {
    slots = [],            // [{day, meal}] slots to fill
    distinct = {},         // {dinner: 4, lunch: 2, breakfast: 2} different recipes per meal type
    pantry = [],
    favorites = [],        // [{id, name, rating, meal, time, ingredients: [names]}]
    avoidNames = [],       // recipes to not repeat (e.g. last week)
    usePantry = true,
    useFavorites = true,
    servings = 4,
    prefs = {},
  } = body;

  if (!slots.length) return json({ error: "No empty slots to fill" }, 400);

  const slotText = slots.map((s) => `${s.day} ${s.meal}`).join(", ");
  const distinctText = Object.entries(distinct)
    .filter(([meal]) => slots.some((s) => s.meal === meal))
    .map(([meal, n]) => `${meal}: ${n} different recipe${n > 1 ? "s" : ""}`)
    .join("; ");

  const favText = useFavorites && favorites.length
    ? favorites.map((f) => `- id "${f.id}": ${f.name} (${f.rating ? f.rating + "★" : "unrated"}, ${f.meal}, ${f.time || "?"} min; ${(f.ingredients || []).join(", ")})`).join("\n")
    : "(none — invent all recipes new)";

  const prompt = `You are planning a week of meals for a household meal-prep app.

SLOTS TO FILL: ${slotText}
HOW MANY DIFFERENT RECIPES PER MEAL TYPE: ${distinctText}
This household batch-cooks: each recipe is cooked ONCE and eaten on several days, so spread each recipe across about equal numbers of slots of the same meal type (e.g. 4 dinners over 7 days = recipes on 2,2,2,1 days). Put a recipe on days that are close together (leftovers keep 3-4 days).

PANTRY ON HAND: ${pantryText(pantry)}
SAVED RECIPE LIBRARY (may reuse by id):
${favText}
DO NOT REPEAT THESE RECENT RECIPES: ${avoidNames.slice(0, 20).join(", ") || "none"}
Servings per batch: ${servings}

FOOD PREFERENCES (follow on every recipe):
${prefsText(prefs)}

PLANNING GOALS, in priority order:
1. NEVER include anything on the MUST NEVER include list. This is an allergy safety rule.
${useFavorites ? "2. Reuse library recipes rated 4-5★ where they fit (aim for roughly a third to half of the recipes). Never use recipes rated 1-2★. Unrated ones are fine occasionally." : "2. Do not reuse library recipes; invent every recipe new."}
${usePantry ? "3. Use up what's in the pantry, especially perishables (meat, produce, dairy). Prefer recipes that need few extra purchases." : "3. The pantry does not need to drive choices."}
4. Share ingredients across recipes so nothing is wasted: if one recipe uses part of a bunch of herbs, a head of cabbage, a tub of sour cream, a package of tortillas, etc., use the rest in another recipe this week. Aim for at least 3 shared ingredients.
5. Vary proteins and cuisines so the week doesn't feel repetitive.
Note: pantry items named "leftover ..." are already-cooked servings. Don't build recipes from them, but you may mention in the summary that they could cover a meal early in the week.

Respond with ONLY raw JSON (no markdown, no code fences) in EXACTLY this shape:
{
  "summary": "1-2 friendly sentences about the week's plan",
  "new": [
    { "key": "n1", "name": "string", "meal": "dinner|lunch|breakfast", "time": number, "brief": "one line: what it is and how it's made",
      "uses_pantry": ["pantry item names it uses"], "shared": ["ingredient names it shares with another recipe this week"] }
  ],
  "assign": [ { "day": "Monday", "meal": "dinner", "ref": "saved:<library id>" or "new:<key>" } ],
  "shared_ingredients": [ { "item": "cilantro", "note": "1 bunch: half for the tacos, half for the rice bowls" } ],
  "pantry_used": ["pantry item names the week uses"]
}
Rules:
- "assign" must contain exactly one entry for every slot listed above, and no other slots.
- Every "new:<key>" ref must match a recipe in "new". Every "saved:<id>" must be an id from the library.
- At most 6 recipes in "new".
- Each recipe should only be assigned to slots of its own meal type.`;

  const text = await callClaude(key, [{ role: "user", content: prompt }], 1800);
  const outline = parseJson(text);
  if (!outline || !Array.isArray(outline.assign)) {
    return json({ error: "The planner returned something unreadable. Try again.", raw: text.slice(0, 500) }, 502);
  }
  outline.new = Array.isArray(outline.new) ? outline.new.slice(0, 6) : [];
  return json({ outline });
}

// ---------------------------------------------------------------------------
// Step 2: write one full recipe from the outline
async function recipeMode(body, key) {
  const { recipe = {}, others = [], shared = [], pantry = [], servings = 4, prefs = {} } = body;
  if (!recipe.name) return json({ error: "Missing recipe name" }, 400);

  const prompt = `Write out the full recipe for "${recipe.name}" (${recipe.meal || "dinner"}, about ${recipe.time || 30} min).
Description: ${recipe.brief || "(none)"}
It is part of a week that also includes: ${others.join(", ") || "nothing else"}.
Ingredient-sharing plan for the week (use these amounts so nothing is wasted): ${shared.map((s) => `${s.item} — ${s.note}`).join("; ") || "none"}
It should use these pantry items: ${(recipe.uses_pantry || []).join(", ") || "any"}
Full pantry on hand: ${pantryText(pantry)}

FOOD PREFERENCES:
${prefsText(prefs)}
NEVER include anything on the MUST NEVER include list (allergy safety rule).

Respond with ONLY one raw JSON object (no markdown, no code fences) in EXACTLY this shape:
{
  "name": "${recipe.name.replace(/"/g, "'")}",
  "time": number,
  "servings": ${servings},
  "tags": ["${recipe.meal || "dinner"}", ...short tags],
  "ingredients": [ { "item": "lowercase ingredient name", "qty": number, "unit": "g|oz|lb|cup|tbsp|tsp|clove|can|bunch|head|pint|", "cat": "produce|meat|dairy|bakery|pantry" } ],
  "steps": ["short step", ...]
}
Rules:
- Quantities for exactly ${servings} servings. "unit" may be "" for countable items (e.g. 2 lemons).
- Use the same ingredient names as the pantry when it's the same thing, so the grocery list can subtract them.
- 3-6 short steps.`;

  const text = await callClaude(key, [{ role: "user", content: prompt }], 1400);
  let parsed = parseJson(text);
  if (Array.isArray(parsed)) parsed = parsed[0];
  if (!parsed || !Array.isArray(parsed.ingredients)) {
    return json({ error: "Recipe came back unreadable", raw: text.slice(0, 500) }, 502);
  }
  return json({ recipe: parsed });
}

// ---------------------------------------------------------------------------
async function callClaude(key, messages, maxTokens) {
  const resp = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({ model: MODEL, max_tokens: maxTokens, messages }),
  });
  if (!resp.ok) throw new Error(`Anthropic API error: ${await resp.text()}`);
  const data = await resp.json();
  return (data.content || []).filter((b) => b.type === "text").map((b) => b.text).join("\n");
}

// Tolerant JSON extraction: strips code fences, then falls back to the
// outermost {...} or [...] in the text.
function parseJson(text) {
  const clean = String(text || "").replace(/```[a-z]*|```/gi, "").trim();
  try { return JSON.parse(clean); } catch {}
  for (const [open, close] of [["{", "}"], ["[", "]"]]) {
    const s = clean.indexOf(open), e = clean.lastIndexOf(close);
    if (s !== -1 && e > s) {
      try { return JSON.parse(clean.slice(s, e + 1)); } catch {}
    }
  }
  return null;
}

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), { status, headers: { "Content-Type": "application/json" } });
}
