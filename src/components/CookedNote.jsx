import React from "react";
import { X } from "lucide-react";
import { fmtQty } from "../lib/units.js";
import { C, uiFont } from "../theme.js";
import { useKitchen } from "../state/KitchenContext.js";

// Note after Mark cooked / unmark: what changed in the pantry, plus leftovers.
export default function CookedNote() {
  const {
    isMobile, leftoverAsk, setLeftoverAsk, logLeftovers,
  } = useKitchen();
  if (!leftoverAsk) return null;

  const n = leftoverAsk;
  const fmtList = (xs) => xs.map((u) => `${fmtQty(u.qty)}${u.unit ? " " + u.unit : ""} ${u.item}`).join(", ");
  const pill = { padding: "6px 11px", borderRadius: 8, border: `1px solid ${C.sage}`, background: C.cream, color: C.sageD, fontSize: 13, fontWeight: 600, cursor: "pointer" };
  return (
    <div role="status" style={{ position: "fixed", left: 12, right: 12, bottom: isMobile ? "calc(76px + env(safe-area-inset-bottom))" : 16, zIndex: 55, display: "flex", justifyContent: "center", pointerEvents: "none" }}>
      <div style={{ pointerEvents: "auto", width: "100%", maxWidth: 560, background: C.tint, border: `1px solid ${C.sage}`, borderRadius: 14, padding: "12px 14px", boxShadow: "0 10px 30px rgba(17,24,20,.18)", fontFamily: uiFont, fontSize: 14, lineHeight: 1.45, color: C.ink }}>
        <div style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            {n.restored ? (
              <>
                <div><strong>{n.name}</strong> unmarked.</div>
                <div style={{ fontSize: 13, color: C.sub }}>{n.restored.length ? `Put back: ${fmtList(n.restored)}` : "Nothing to put back (it was marked cooked before this was tracked)."}</div>
              </>
            ) : (
              <>
                <div><strong>{n.name}</strong> cooked.</div>
                <div style={{ fontSize: 13 }}>{n.used.length ? <><span style={{ color: C.sub }}>Took out:</span> {fmtList(n.used)}</> : <span style={{ color: C.sub }}>Nothing taken out — none of its ingredients are in your pantry.</span>}</div>
                {n.outOf.length > 0 && <div style={{ fontSize: 13 }}><span style={{ color: C.sub }}>Already out of:</span> {n.outOf.join(", ")}</div>}
                {n.missing.length > 0 && n.used.length > 0 && <div style={{ fontSize: 12.5, color: C.sub }}>Not tracked in pantry: {n.missing.join(", ")}</div>}
              </>
            )}
          </div>
          <button onClick={() => setLeftoverAsk(null)} aria-label="Close" style={{ background: "none", border: "none", color: C.sub, cursor: "pointer", display: "flex", padding: 2 }}><X size={17} /></button>
        </div>
        {!n.restored && (
          <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", marginTop: 10 }}>
            <span style={{ fontSize: 13, marginRight: 2 }}>Leftovers?</span>
            {[1, 2, 3, 4].map((k) => <button key={k} onClick={() => logLeftovers(n.name, k)} style={pill}>{k}{k === 4 ? "+" : ""}</button>)}
            <span style={{ fontSize: 12, color: C.sub }}>servings</span>
            <button onClick={() => setLeftoverAsk(null)} style={{ ...pill, border: "none", background: "transparent", color: C.sub, fontWeight: 400 }}>None</button>
          </div>
        )}
      </div>
    </div>
  );
}
