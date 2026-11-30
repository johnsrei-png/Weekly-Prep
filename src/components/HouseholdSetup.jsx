import React from "react";
import { Utensils } from "lucide-react";
import { C, uiFont } from "../theme.js";
import { normalizeCode, suggestCode } from "../supabase.js";
import { useKitchen } from "../state/KitchenContext.js";

// First screen when Supabase is on: enter or create a household code.
export default function HouseholdSetup() {
  const {
    plan, household, codeInput, setCodeInput, joinHousehold,
  } = useKitchen();
  return (
  <div style={{ background: C.bg, minHeight: "100vh", color: C.ink, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
    <div style={{ maxWidth: 440, width: "100%", background: C.cream, border: `1px solid ${C.line}`, borderRadius: 18, padding: 30 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
        <div style={{ background: C.sage, borderRadius: 10, padding: 8, display: "flex" }}><Utensils size={22} color="#fff" /></div>
        <h1 style={{ margin: 0, fontSize: 26 }}>WeeklyForkast</h1>
      </div>
      <p style={{ fontFamily: uiFont, fontSize: 14, color: C.sub, lineHeight: 1.6, marginTop: 0 }}>
        Enter a household code to open your shared kitchen. Everyone who uses the same code sees the same plan, pantry, and preferences — on any device. Pick a code together and share it.
      </p>
      <div style={{ fontFamily: uiFont }}>
        <input
          value={codeInput}
          onChange={(e) => setCodeInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && joinHousehold(codeInput)}
          placeholder="e.g. smith-family"
          style={{ width: "100%", padding: "12px 14px", borderRadius: 10, border: `1px solid ${C.line}`, fontSize: 15, background: C.bg, marginBottom: 6 }}
        />
        {codeInput && normalizeCode(codeInput) !== codeInput.trim().toLowerCase() && (
          <div style={{ fontSize: 12, color: C.sub, marginBottom: 6 }}>Will be saved as: <strong>{normalizeCode(codeInput)}</strong></div>
        )}
        <button onClick={() => joinHousehold(codeInput)} disabled={!normalizeCode(codeInput)} style={{
          width: "100%", padding: "12px", background: C.sage, color: "#fff", border: "none", borderRadius: 10,
          fontSize: 15, fontWeight: 700, cursor: normalizeCode(codeInput) ? "pointer" : "not-allowed", opacity: normalizeCode(codeInput) ? 1 : .5, marginBottom: 12,
        }}>Open kitchen</button>
        <button onClick={() => setCodeInput(suggestCode())} style={{
          width: "100%", padding: "10px", background: "transparent", color: C.sageD, border: `1px dashed ${C.line}`, borderRadius: 10,
          fontSize: 13, cursor: "pointer",
        }}>Suggest a code for me</button>
        <p style={{ fontSize: 12, color: C.sub, lineHeight: 1.5, marginTop: 16 }}>
          Anyone with the code can see and edit this kitchen, so treat it like a shared password. Choose something not easy to guess if you'd like it private.
        </p>
      </div>
    </div>
  </div>
  );
}
