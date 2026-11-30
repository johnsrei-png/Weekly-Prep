// Netlify serverless function: find food photos for recipes on Unsplash or Pexels.
// Claude turns each recipe into a short search phrase describing the finished
// dish (e.g. "Fajita Turkey Egg Bites" -> "egg bites"), then Pexels is searched.
// Input:  { recipes: [{ id, name, ingredients: ["eggs", ...] }], offset?: number }
// Output: { configured: true, photos: { [id]: { url, thumb, by, link, site } | null } }
//         or { configured: false } when no photo key is set yet.
// Set UNSPLASH_ACCESS_KEY (free at unsplash.com/developers) or PEXELS_API_KEY
// (pexels.com/api), plus ANTHROPIC_API_KEY, in Netlify. Unsplash is used if both are set.

import { guard } from "../lib/guard.js";

const MODEL = "claude-sonnet-5";

export default async (req) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const unsplashKey = process.env.UNSPLASH_ACCESS_KEY;
  const pexelsKey = process.env.PEXELS_API_KEY;
  if (!unsplashKey && !pexelsKey) return json({ configured: false });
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

  // 2) Search the photo site (one search per distinct phrase); same-phrase recipes get different photos.
  const phraseFor = (r) => String(queries[r.id] || r.name).replace(/[^\w\s'-]/g, " ").trim().slice(0, 60) || r.name;
  const phrases = [...new Set(recipes.map(phraseFor))];
  const results = {};
  await Promise.all(phrases.map(async (q) => {
    try { results[q] = unsplashKey ? await searchUnsplash(q, unsplashKey) : await searchPexels(q, pexelsKey); }
    catch { results[q] = []; }
  }));

  const used = {};
  const photos = {};
  for (const r of recipes) {
    const q = phraseFor(r);
    const list = results[q] || [];
    if (!list.length) { photos[r.id] = null; continue; }
    const n = used[q] = (used[q] ?? -1) + 1;          // next unused photo for this phrase
    const { track, ...photo } = list[(n + offset) % list.length];
    photos[r.id] = { ...photo, query: q };
    // Unsplash asks apps to report when a photo is used.
    if (track) fetch(track, { headers: { Authorization: `Client-ID ${unsplashKey}` } }).catch(() => {});
  }
  return json({ configured: true, photos });
};

// Each search returns [{ url, thumb, by, link, site, track? }].
async function searchUnsplash(q, key) {
  const res = await fetch(`https://api.unsplash.com/search/photos?query=${encodeURIComponent(q)}&per_page=30&orientation=landscape&content_filter=high`, {
    headers: { Authorization: `Client-ID ${key}`, "Accept-Version": "v1" },
  });
  if (!res.ok) return [];
  const utm = "utm_source=weeklyforkast&utm_medium=referral";
  return ((await res.json()).results || []).map((p) => ({
    url: p.urls?.regular, thumb: p.urls?.small || p.urls?.thumb,
    by: p.user?.name || "", link: `${p.user?.links?.html || "https://unsplash.com"}?${utm}`,
    site: "Unsplash", track: p.links?.download_location,
  })).filter((p) => p.url);
}
async function searchPexels(q, key) {
  const res = await fetch(`https://api.pexels.com/v1/search?query=${encodeURIComponent(q + " food")}&per_page=30&orientation=landscape`, {
    headers: { Authorization: key },
  });
  if (!res.ok) return [];
  return ((await res.json()).photos || []).map((p) => ({
    url: p.src?.landscape || p.src?.large, thumb: p.src?.small || p.src?.tiny,
    by: p.photographer || "", link: p.url || "https://www.pexels.com", site: "Pexels",
  })).filter((p) => p.url);
}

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
