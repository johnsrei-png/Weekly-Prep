import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Opened from a password-reset email? (Read before Supabase consumes the link.)
export const openedFromPasswordReset = typeof window !== "undefined" && /(^|[#&?])type=recovery(&|$)/.test(window.location.hash + window.location.search);

// Without the env vars the app runs in local mode (data in this browser only).
export const supabase = url && anonKey ? createClient(url, anonKey, { auth: { persistSession: true, autoRefreshToken: true } }) : null;

// ---- Sign-in: email + password ----------------------------------------------------
// With "Confirm email" turned off in Supabase, sign-up signs you straight in (no email
// needed). Forgot-password emails a reset link that opens the app's "new password" screen.
const friendly = (e) => {
  const m = e?.message || String(e || "");
  if (/invalid login credentials/i.test(m)) return "That email and password don't match. Try again, or reset your password.";
  if (/already registered|already been registered|user already exists/i.test(m)) return "There's already an account with that email. Sign in instead.";
  if (/password should be at least|weak password/i.test(m)) return "Please use a longer password (at least 8 characters).";
  if (/email not confirmed/i.test(m)) return "This account still needs its email confirmed. Turn off \"Confirm email\" in Supabase, or use the link in the email.";
  if (/rate limit|too many|security purposes/i.test(m)) return "Too many tries. Wait a minute and try again.";
  return m || "Something went wrong.";
};
export async function signInWithPassword(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw new Error(friendly(error));
  return data.session;
}
// Returns the session, or null if Supabase still requires email confirmation.
export async function createAccount(email, password) {
  const { data, error } = await supabase.auth.signUp({ email: email.trim(), password });
  if (error) throw new Error(friendly(error));
  if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) throw new Error(friendly({ message: "already registered" }));
  return data.session;
}
export async function sendPasswordReset(email) {
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin });
  if (error) throw new Error(friendly(error));
}
export async function setNewPassword(password) {
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw new Error(friendly(error));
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

// Kitchens carry a version number (supabase-sync.sql) so saves from two devices can't
// overwrite each other. Before that SQL is run there's no version, and saving falls back
// to a plain update.
const missingColumn = (e) => /column .*version.* does not exist|42703/i.test(`${e?.code} ${e?.message}`);
const missingFunction = (e) => /PGRST202|Could not find the function|404/i.test(`${e?.code} ${e?.message} ${e?.status}`);
export async function loadKitchen(householdId) {
  let { data, error } = await supabase.from("wf_households").select("state, name, version").eq("id", householdId).maybeSingle();
  if (error && missingColumn(error)) ({ data, error } = await supabase.from("wf_households").select("state, name").eq("id", householdId).maybeSingle());
  if (error) throw error;
  return data && { ...data, version: data.version ?? null };   // null if it doesn't exist or you're not a member
}
export async function kitchenVersion(householdId) {
  const { data, error } = await supabase.from("wf_households").select("version").eq("id", householdId).maybeSingle();
  if (error) throw error;
  return data ? data.version : null;
}
// Returns the new version, -1 if someone else saved first, or null when versions aren't set up.
export async function saveKitchenVersioned(householdId, state, version) {
  if (version == null) { await saveKitchen(householdId, state); return null; }
  const { data, error } = await supabase.rpc("wf_save_kitchen", { p_household: householdId, p_state: state, p_version: version });
  if (error && missingFunction(error)) { await saveKitchen(householdId, state); return null; }
  if (error) throw error;
  return data;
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
