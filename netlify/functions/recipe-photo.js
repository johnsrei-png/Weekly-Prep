// Netlify serverless function: find food photos for recipes on Pexels.
// Claude turns each recipe into a short search phrase describing the finished
// dish (e.g. "Fajita Turkey Egg Bites" -> "egg bites"), then Pexels is searched.
// Input:  { recipes: [{ id, name, ingredients: ["eggs", ...] }], offset?: number }
// Output: { configured: true, photos: { [id]: { url, thumb, by, link } | null } }
//         or { configured: false } when PEXELS_API_KEY isn't set yet.
// Set PEXELS_API_KEY (free at pexels.com/api) and ANTHROPIC_API_KEY in Netlify.

import { guard } from "../lib/guard.js";

const MODEL = "claude-sonnet-5";

export default async (req) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const pexelsKey = process.env.PEXELS_API_KEY;
  if (!pexelsKey) return json({ configured: false });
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
  const recipes = (Array.isArray(body.recipes) ? body.recipes : []).filter((r) => r && r.id && r.name).slice(0, 12);
  if (!recipes.length) return json({ configured: true, photos: {} });
  const offset = Math.max(0, parseInt(body.offset, 10) || 0);

  // 1) One Claude call for all the search phrases.
  let queries = {};
  try {
    const list = recipes.map((r) => `- id "${r.id}": ${r.name} (${(r.ingredients || []).slice(0, 8).join(", ")})`).join("\n");
    const prompt = `For each recipe below, write a short stock-photo search phrase (2-4 words) that would find a photo of the FINISHED dish as it looks on the plate. Use the common name of the dish type, not the full recipe title or brand words. Examples: "Fajita Turkey Egg Bites" -> "egg bites"; "Turkey Taco Skillet" -> "ground turkey tacos"; "Overnight Oats with Berries" -> "overnight oats"; "Greek Chickpea Salad" -> "chickpea salad".

${list}

Respond with ONLY raw JSON (no markdown) mapping each id to its phrase: { "<id>": "phrase", ... }`;
    const resp = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: MODEL, max_tokens: 700, messages: [{ role: "user", content: prompt }] }),
    });
    if (resp.ok) {
      const data = await resp.json();
      const text = (data.content || []).filter((b) => b.type === "text").map((b) => b.text).join("\n");
      queries = parseJson(text) || {};
    }
  } catch { /* fall back to recipe names below */ }

  // 2) Search Pexels (one search per distinct phrase), give same-phrase recipes different photos.
  const phraseFor = (r) => String(queries[r.id] || r.name).replace(/[^\w\s'-]/g, " ").trim().slice(0, 60) || r.name;
  const phrases = [...new Set(recipes.map(phraseFor))];
  const results = {};
  await Promise.all(phrases.map(async (q) => {
    try {
      const res = await fetch(`https://api.pexels.com/v1/search?query=${encodeURIComponent(q + " food")}&per_page=30&orientation=landscape`, {
        headers: { Authorization: pexelsKey },
      });
      results[q] = res.ok ? (await res.json()).photos || [] : [];
    } catch {
      results[q] = [];
    }
  }));

  const used = {};
  const photos = {};
  for (const r of recipes) {
    const q = phraseFor(r);
    const list = results[q] || [];
    if (!list.length) { photos[r.id] = null; continue; }
    const n = used[q] = (used[q] ?? -1) + 1;          // next unused photo for this phrase
    const p = list[(n + offset) % list.length];
    photos[r.id] = {
      url: p.src?.landscape || p.src?.large || p.src?.medium,
      thumb: p.src?.small || p.src?.tiny || p.src?.medium,
      by: p.photographer || "",
      link: p.url || "https://www.pexels.com",
      query: q,
    };
  }
  return json({ configured: true, photos });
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
