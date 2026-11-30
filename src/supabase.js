import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = url && anonKey ? createClient(url, anonKey) : null;

// Household code: everyone who enters the same code shares one kitchen.
// Stored locally so a device remembers which household it belongs to.
const KEY = "wt_household_code";

export function getHousehold() {
  return localStorage.getItem(KEY) || "";
}
export function setHousehold(code) {
  const clean = normalizeCode(code);
  if (clean) localStorage.setItem(KEY, clean);
  return clean;
}
export function clearHousehold() {
  localStorage.removeItem(KEY);
}
// Normalize so "Smith Family", "smith-family", "SMITH  FAMILY" all match.
export function normalizeCode(code) {
  return (code || "").trim().toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");
}
// A friendly but hard-to-guess code like "maple-otter-k7q2xm".
// The random 6-character ending gives about 2 billion combinations per word pair.
export function suggestCode() {
  const a = ["maple", "cedar", "sage", "amber", "river", "harbor", "meadow", "juniper", "aspen", "birch", "coral", "dune", "ember", "fern", "hazel", "ivy"];
  const b = ["otter", "finch", "heron", "willow", "bramble", "pepper", "basil", "clover", "badger", "plum", "thyme", "wren", "lark", "fig", "mint", "pine"];
  const chars = "abcdefghjkmnpqrstuvwxyz23456789";   // no look-alikes (0/o, 1/l/i)
  const rnd = new Uint32Array(8);
  crypto.getRandomValues(rnd);
  const tail = Array.from(rnd.slice(2), (n) => chars[n % chars.length]).join("");
  return `${a[rnd[0] % a.length]}-${b[rnd[1] % b.length]}-${tail}`;
}
// Rough check: short or simple codes are easy for someone to guess.
export function isWeakCode(code) {
  return (code || "").replace(/-/g, "").length < 14;
}

// ---- Saved data -------------------------------------------------------------
// The app reads and writes through database functions (see supabase-security.sql),
// so nobody can list every household. Until that SQL has been run, fall back to
// the old direct table access so the app keeps working.
const missingFn = (error) => error && (error.code === "PGRST202" || /could not find the function/i.test(error.message || ""));

export async function loadHousehold(code) {
  const { data, error } = await supabase.rpc("wf_load", { p_code: code });
  if (!missingFn(error)) {
    if (error) throw error;
    return data || null;
  }
  const res = await supabase.from("meal_planner").select("state").eq("device_id", code).maybeSingle();
  if (res.error) throw res.error;
  return res.data?.state || null;
}

export async function saveHousehold(code, state) {
  const { error } = await supabase.rpc("wf_save", { p_code: code, p_state: state });
  if (!missingFn(error)) {
    if (error) throw error;
    return;
  }
  const res = await supabase.from("meal_planner").upsert({ device_id: code, state, updated_at: new Date().toISOString() });
  if (res.error) throw res.error;
}

// Move this household's data to a new code. Returns "ok", "taken", "short", "missing" or "needs-update".
export async function moveHousehold(oldCode, newCode) {
  const { data, error } = await supabase.rpc("wf_move", { p_old: oldCode, p_new: newCode });
  if (missingFn(error)) return "needs-update";
  if (error) throw error;
  return data;
}
