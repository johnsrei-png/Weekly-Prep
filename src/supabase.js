import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Without the env vars the app runs in local mode (data in this browser only).
export const supabase = url && anonKey ? createClient(url, anonKey, { auth: { persistSession: true, autoRefreshToken: true } }) : null;

// ---- Sign-in: email + 6-digit code ------------------------------------------------
// The code arrives by email (Supabase's "Magic Link" / "Confirm signup" templates must
// include {{ .Token }}). Typing a code works inside the installed phone app, unlike links.
export async function sendSignInCode(email) {
  const { error } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: true } });
  if (error) throw error;
}
export async function verifySignInCode(email, code) {
  const { data, error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.replace(/\s+/g, ""), type: "email" });
  if (error) throw error;
  return data.session;
}
export async function signOut() {
  await supabase.auth.signOut();
}

// ---- Households --------------------------------------------------------------------
// All checks happen in the database (supabase-accounts.sql): people only ever see
// households they're members of.
const rpc = async (fn, args) => {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw error;
  return data;
};
export const myHouseholds = () => rpc("wf_my_households");
export const createHousehold = (name, state) => rpc("wf_create_household", { p_name: name, p_state: state || {} });
export const claimOldCode = (code, name) => rpc("wf_claim_code", { p_code: normalizeCode(code), p_name: name });
export const joinWithInvite = (invite) => rpc("wf_join", { p_invite: invite.trim().toUpperCase() });
export const inviteCode = (householdId) => rpc("wf_invite_code", { p_household: householdId });
export const newInviteCode = (householdId) => rpc("wf_new_invite", { p_household: householdId });
export const householdMembers = (householdId) => rpc("wf_members", { p_household: householdId });
export const leaveHousehold = (householdId) => rpc("wf_leave", { p_household: householdId });
export const removeMember = (householdId, userId) => rpc("wf_remove_member", { p_household: householdId, p_user: userId });
export const deleteMyAccount = () => rpc("wf_delete_account");

export async function loadKitchen(householdId) {
  const { data, error } = await supabase.from("wf_households").select("state, name").eq("id", householdId).maybeSingle();
  if (error) throw error;
  return data;   // null if it doesn't exist or you're not a member
}
export async function saveKitchen(householdId, state) {
  const { error } = await supabase.from("wf_households").update({ state, updated_at: new Date().toISOString() }).eq("id", householdId);
  if (error) throw error;
}
export async function renameHousehold(householdId, name) {
  const { error } = await supabase.from("wf_households").update({ name: name.trim() || "Our kitchen" }).eq("id", householdId);
  if (error) throw error;
}

// Which household this device last had open (per signed-in person).
const currentKey = (userId) => `wf_current_household_${userId}`;
export function rememberHousehold(userId, householdId) {
  try { householdId ? localStorage.setItem(currentKey(userId), householdId) : localStorage.removeItem(currentKey(userId)); } catch {}
}
export function rememberedHousehold(userId) {
  try { return localStorage.getItem(currentKey(userId)) || ""; } catch { return ""; }
}

// ---- The old household-code system (only used to bring a kitchen over) ----------------
const OLD_KEY = "wt_household_code";
export function oldHouseholdCode() {
  try { return localStorage.getItem(OLD_KEY) || ""; } catch { return ""; }
}
export function forgetOldHouseholdCode() {
  try { localStorage.removeItem(OLD_KEY); } catch {}
}
// Normalize so "Smith Family", "smith-family", "SMITH  FAMILY" all match.
export function normalizeCode(code) {
  return (code || "").trim().toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");
}

// Link that opens the app and joins a household after signing in.
export function inviteLink(code) {
  return `${window.location.origin}/?join=${encodeURIComponent(code)}`;
}
