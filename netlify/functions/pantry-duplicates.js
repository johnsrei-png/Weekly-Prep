// Netlify serverless function: find pantry rows that are probably the same item
// under different names (e.g. "chicken breast" and "boneless chicken breasts").
// Input:  { items: [{ item, qty, unit }] }
// Output: { groups: [{ keep: "name to keep", items: ["name", "name", ...] }] }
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

  const items = (Array.isArray(body.items) ? body.items : [])
    .filter((x) => x && String(x.item || "").trim())
    .slice(0, 400);
  if (items.length < 2) return json({ groups: [] });

  const names = items.map((x) => String(x.item).trim());
  const list = items
    .map((x) => `- ${JSON.stringify(String(x.item).trim())} (${x.qty || "?"}${x.unit ? " " + x.unit : ""})`)
    .join("\n");

  const prompt = `Here is a household's pantry list. Some rows may be the SAME item entered under different names (plural vs singular, word order, brand names, "organic"/"fresh", abbreviations, receipt-style names).

${list}

Find groups of rows that should really be ONE pantry row.
- Only group rows that are the same product. Do NOT group different products that share a word: "garlic" is not "garlic powder" or "roasted garlic hummus"; "chicken breast" is not "chicken thighs"; "milk" is not "almond milk"; "eggs" is not "egg whites"; "brown rice" is not "white rice".
- Items named "leftover ..." are cooked leftovers; never group them with raw ingredients.
- For each group, pick the clearest plain name to keep ("keep"), copied exactly from the list.
- Copy every name EXACTLY as written in the list.
- If there are no duplicates, return an empty array.

Respond with ONLY raw JSON (no markdown, no code fences) in exactly this shape:
{ "groups": [ { "keep": "name", "items": ["name", "name"] } ] }`;

  try {
    const resp = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: MODEL, max_tokens: 2000, messages: [{ role: "user", content: prompt }] }),
    });
    if (!resp.ok) return json({ error: "Anthropic API error", detail: await resp.text() }, 502);
    const data = await resp.json();
    const text = (data.content || []).filter((b) => b.type === "text").map((b) => b.text).join("\n");
    const parsed = parseJson(text);
    if (!parsed) return json({ error: "Couldn't read the duplicate check. Try again.", raw: text.slice(0, 300) }, 502);

    // Keep only names that really are in the list, and groups with 2+ rows.
    const lookup = (n) => names.find((x) => x.toLowerCase() === String(n || "").trim().toLowerCase());
    const used = new Set();
    const groups = [];
    for (const g of Array.isArray(parsed.groups) ? parsed.groups : []) {
      const members = [...new Set((Array.isArray(g.items) ? g.items : []).map(lookup).filter(Boolean))]
        .filter((n) => !used.has(n));
      if (members.length < 2) continue;
      members.forEach((n) => used.add(n));
      const keep = lookup(g.keep);
      groups.push({ keep: members.includes(keep) ? keep : members[0], items: members });
    }
    return json({ groups });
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
