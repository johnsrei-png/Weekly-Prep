// Netlify serverless function: "Prep plan".
// Turns the week's batch-cook recipes into ONE ordered prep-day schedule:
// longest items started first, shared chopping done once, oven/stove time
// overlapped, plus how to store and reheat each recipe.
// Input:  { recipes: [{ name, servings, time, ingredients: ["2 lb chicken"], steps: ["..."] }] }
// Output: { plan: { summary, total_minutes, equipment[], steps[], storage[] } }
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

  const recipes = (Array.isArray(body.recipes) ? body.recipes : []).filter((r) => r && r.name).slice(0, 8);
  if (!recipes.length) return json({ error: "Pick at least one recipe" }, 400);
  const names = recipes.map((r) => String(r.name));

  const recipeText = recipes.map((r, n) => `RECIPE ${n + 1}: ${r.name} (makes ${r.servings || "?"} servings, about ${r.time || "?"} min)
Ingredients: ${(r.ingredients || []).join("; ") || "(none listed)"}
Steps: ${(r.steps || []).map((s, k) => `${k + 1}. ${s}`).join(" ") || "(none listed)"}`).join("\n\n");

  const prompt = `A household batch-cooks once a week: every recipe below is cooked in ONE session today, then portioned and stored for the week.
Write a single prep-day game plan that cooks ALL of them as efficiently as possible in one home kitchen (one oven, four burners, one cook).

${recipeText}

How to plan:
- Start the longest, mostly hands-off items first (slow cooker, braises, rice, roasting, things that must cool).
- Do shared prep ONCE: if two recipes need diced onion, chop it all in one step and say how to split it.
- Overlap work: chop or assemble while things roast/simmer. Combine oven items at the same temperature.
- Keep raw meat separate from ready-to-eat food; wash the board between.
- Finish with cooling, portioning into containers and cleanup.
- Use the recipes' own quantities and temperatures. Don't invent new dishes.

Respond with ONLY raw JSON (no markdown, no code fences) in exactly this shape:
{
  "summary": "1-2 friendly sentences: the order of attack and roughly how long it takes",
  "total_minutes": number,
  "equipment": ["sheet pan x2", "large pot", ...],
  "steps": [
    { "at": minutes from start (number), "title": "3-6 word title", "text": "what to do, specific, at most 35 words",
      "recipes": ["recipe names this step is for, copied exactly"], "timer": minutes to set a timer for, or 0 }
  ],
  "storage": [ { "recipe": "name copied exactly", "tip": "how to store and reheat, and how many days it keeps" } ]
}
Rules:
- 8 to 20 steps, in the order the cook does them ("at" never decreases).
- Use "timer" for anything that cooks or rests unattended (e.g. 25 for "roast 25 minutes").
- One storage entry per recipe.`;

  try {
    const resp = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: MODEL, max_tokens: 3000, messages: [{ role: "user", content: prompt }] }),
    });
    if (!resp.ok) return json({ error: "Anthropic API error", detail: await resp.text() }, 502);
    const data = await resp.json();
    const text = (data.content || []).filter((b) => b.type === "text").map((b) => b.text).join("\n");
    const raw = parseJson(text);
    if (!raw || !Array.isArray(raw.steps) || !raw.steps.length) {
      return json({ error: "The prep plan came back unreadable. Try again.", raw: text.slice(0, 300) }, 502);
    }

    // Tidy up so the app can trust the shape.
    const known = (n) => names.find((x) => x.toLowerCase() === String(n || "").trim().toLowerCase());
    let lastAt = 0;
    const steps = raw.steps.slice(0, 24).map((s) => {
      const at = Math.max(lastAt, Math.round(Number(s.at) || 0));
      lastAt = at;
      const timer = Math.round(Number(s.timer) || 0);
      return {
        at,
        title: String(s.title || "").slice(0, 60),
        text: String(s.text || "").slice(0, 400),
        recipes: [...new Set((Array.isArray(s.recipes) ? s.recipes : []).map(known).filter(Boolean))],
        timer: timer > 0 && timer <= 24 * 60 ? timer : 0,
      };
    }).filter((s) => s.text);

    const plan = {
      summary: String(raw.summary || ""),
      total_minutes: Math.round(Number(raw.total_minutes) || lastAt),
      equipment: (Array.isArray(raw.equipment) ? raw.equipment : []).map(String).slice(0, 15),
      steps,
      storage: (Array.isArray(raw.storage) ? raw.storage : [])
        .filter((x) => x && x.tip)
        .map((x) => ({ recipe: known(x.recipe) || String(x.recipe || ""), tip: String(x.tip) })),
    };
    return json({ plan });
  } catch (e) {
    return json({ error: "Request failed", detail: String(e?.message || e) }, 500);
  }
};

function parseJson(text) {
  const clean = String(text || "").replace(/```[a-z]*|```/gi, "").trim();
  try { return JSON.parse(clean); } catch {}
  const s = clean.indexOf("{"), e = clean.lastIndexOf("}");
  if (s !== -1 && e > s) { try { return JSON.parse(clean.slice(s, e + 1)); } catch {} }
  return null;
}

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), { status, headers: { "Content-Type": "application/json" } });
}
