import React, { useState } from "react";
import { Home, Users, Plus } from "lucide-react";
import { C } from "../theme.js";
import { useKitchen } from "../state/KitchenContext.js";
import AuthLayout, { field, primaryBtn, linkBtn } from "./AuthLayout.jsx";

// First run after signing in, when you aren't in a household yet:
// bring over your old kitchen, join with an invite, or start a new one.
export default function Onboarding() {
  const { userEmail, oldHouseholdCode, bringOverKitchen, joinKitchen, startKitchen, signOutNow, households, openHousehold } = useKitchen();
  const oldCode = oldHouseholdCode();
  const [mode, setMode] = useState(oldCode ? "bring" : "");
  const [value, setValue] = useState(oldCode);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function run(fn) {
    setBusy(true); setError("");
    try { await fn(); } catch (e) { setError(e?.message || "Something went wrong."); setBusy(false); }
  }
  const choice = (id, Icon, title, sub) => (
    <button onClick={() => { setMode(id); setError(""); setValue(id === "bring" ? oldCode : ""); }} style={{
      width: "100%", display: "flex", alignItems: "center", gap: 14, padding: "14px 16px", marginBottom: 10, textAlign: "left", cursor: "pointer",
      borderRadius: 16, border: `1.5px solid ${mode === id ? C.ink : C.line}`, background: mode === id ? "#FBFAFC" : C.cream, color: C.ink,
    }}>
      <span style={{ width: 40, height: 40, borderRadius: 999, background: C.tint, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><Icon size={19} color={C.sage} /></span>
      <span><span style={{ display: "block", fontSize: 16, fontWeight: 700 }}>{title}</span><span style={{ fontSize: 13.5, color: C.sub }}>{sub}</span></span>
    </button>
  );
  const others = (households || []).length > 0;

  return (
    <AuthLayout title="Set up your kitchen" subtitle={`Signed in as ${userEmail}.`}
      footer={<>{others && <><button onClick={() => openHousehold(households[0].id)} style={linkBtn}>Back to my kitchen</button> · </>}<button onClick={signOutNow} style={linkBtn}>Sign out</button></>}>
      {choice("bring", Home, "Bring over my kitchen", "Use your old household code. Everything comes with it.")}
      {choice("join", Users, "Join a household", "Someone sent you an invite code.")}
      {choice("new", Plus, "Start a new kitchen", "Begin with an empty plan and pantry.")}

      {mode && (
        <div style={{ marginTop: 8 }}>
          {mode !== "new" && (
            <input value={value} onChange={(e) => setValue(e.target.value)} autoFocus
              placeholder={mode === "bring" ? "Old household code, e.g. smith-family" : "Invite code, e.g. K7QX-2MPA"}
              aria-label={mode === "bring" ? "Old household code" : "Invite code"} style={field} />
          )}
          {mode !== "join" && (
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Kitchen name, e.g. The Johnsons" aria-label="Kitchen name" style={field} />
          )}
          {error && <div role="alert" style={{ color: C.danger, fontSize: 14, margin: "2px 4px 10px" }}>{error}</div>}
          <button disabled={busy || (mode !== "new" && !value.trim())} style={primaryBtn(!busy && (mode === "new" || !!value.trim()))}
            onClick={() => run(() => mode === "bring" ? bringOverKitchen(value, name) : mode === "join" ? joinKitchen(value) : startKitchen(name))}>
            {busy ? "One moment…" : mode === "bring" ? "Bring it over" : mode === "join" ? "Join" : "Start my kitchen"}
          </button>
        </div>
      )}
    </AuthLayout>
  );
}
