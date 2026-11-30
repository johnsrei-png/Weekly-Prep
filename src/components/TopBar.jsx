import React from "react";
import { RefreshCw, Utensils, ChevronDown, Home } from "lucide-react";
import { C, displayFont } from "../theme.js";
import { supabase, normalizeCode, isWeakCode } from "../supabase.js";
import { useKitchen } from "../state/KitchenContext.js";

// Sticky top bar: logo, desktop tabs, household menu.
export default function TopBar() {
  const {
    isMobile, isWide, household, codeInput, setCodeInput, showHousehold,
    setShowHousehold, updating, strengthenCode, joinHousehold, leaveHousehold, forceUpdate,
    tabBtn, tabs,
  } = useKitchen();
  return (
  <div style={{ position: "sticky", top: 0, zIndex: 35, background: "rgba(255,255,255,.92)", backdropFilter: "saturate(180%) blur(12px)", WebkitBackdropFilter: "saturate(180%) blur(12px)", borderBottom: `1px solid ${C.line}`, paddingTop: "env(safe-area-inset-top)" }}>
    <div style={{ maxWidth: isWide ? "none" : 960, margin: "0 auto", padding: isMobile ? "10px 16px" : isWide ? "0 40px" : "0 24px", display: "flex", alignItems: "center", gap: isMobile ? 10 : 28 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 9, flexShrink: 0 }}>
        <div style={{ background: C.cta, borderRadius: 999, width: 30, height: 30, display: "flex", alignItems: "center", justifyContent: "center" }}><Utensils size={16} color={C.ctaInk} strokeWidth={2.5} /></div>
        <span style={{ fontFamily: displayFont, fontSize: 23, letterSpacing: "-0.01em", lineHeight: 1 }}>Weekly<span style={{ color: C.sage }}>Forkast</span></span>
      </div>
      {!isMobile && <nav style={{ display: "flex", gap: 26, alignSelf: "stretch" }}>{tabs.map(([id, , long, Icon, badge]) => tabBtn(id, long, Icon, badge))}</nav>}
      {supabase && (
        <div style={{ marginLeft: "auto", position: "relative" }}>
          <button onClick={() => setShowHousehold((v) => !v)} aria-label="Household settings" style={{
            display: "flex", alignItems: "center", gap: 6, padding: "7px 13px", borderRadius: 999,
            border: `1.5px solid ${C.ink}`, background: C.cream, color: C.ink, fontSize: 13, cursor: "pointer", maxWidth: isMobile ? 150 : 220,
          }}>
            <Home size={15} color={C.ink} /> <strong style={{ fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{household}</strong>
            <ChevronDown size={14} style={{ transform: showHousehold ? "rotate(180deg)" : "none", transition: "transform .15s" }} />
          </button>
          {showHousehold && (
            <div style={{ position: "absolute", right: 0, top: "calc(100% + 6px)", background: C.cream, border: `1px solid ${C.line}`, borderRadius: 12, padding: 14, width: "min(260px, 80vw)", zIndex: 30, boxShadow: "0 8px 24px rgba(17,24,20,.12)" }}>
              <div style={{ fontSize: 12, color: C.sub, marginBottom: 8 }}>Shared kitchen code. Anyone using it shares this data.</div>
              <input
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && joinHousehold(codeInput)}
                placeholder="switch to another code…"
                style={{ width: "100%", padding: "9px 11px", borderRadius: 8, border: `1px solid ${C.line}`, fontSize: 13, background: C.bg, marginBottom: 8 }}
              />
              <button onClick={() => joinHousehold(codeInput)} disabled={!normalizeCode(codeInput)} style={{
                width: "100%", padding: "9px", background: C.sage, color: "#fff", border: "none", borderRadius: 8,
                fontSize: 13, fontWeight: 600, cursor: normalizeCode(codeInput) ? "pointer" : "not-allowed", opacity: normalizeCode(codeInput) ? 1 : .5, marginBottom: 8,
              }}>Switch kitchen</button>
              {isWeakCode(household) && (
                <div style={{ fontSize: 12, color: C.warn, background: C.warnBg, border: `1px solid ${C.clay}`, borderRadius: 8, padding: "7px 9px", marginBottom: 8, lineHeight: 1.4 }}>
                  This code is short, so someone could guess it.
                </div>
              )}
              <button onClick={strengthenCode} style={{
                width: "100%", padding: "8px", background: "transparent", color: C.sageD, border: `1px solid ${C.line}`, borderRadius: 8,
                fontSize: 12.5, fontWeight: 600, cursor: "pointer", marginBottom: 8,
              }}>Switch to a stronger code</button>
              <button onClick={leaveHousehold} style={{
                width: "100%", padding: "8px", background: "transparent", color: C.sub, border: `1px solid ${C.line}`, borderRadius: 8,
                fontSize: 12.5, cursor: "pointer",
              }}>Leave this device</button>
              <div style={{ borderTop: `1px solid ${C.line}`, margin: "10px 0 0", paddingTop: 10 }}>
                <button onClick={forceUpdate} disabled={updating} style={{
                  width: "100%", padding: "9px", background: C.clay, color: "#fff", border: "none", borderRadius: 8,
                  fontSize: 13, fontWeight: 600, cursor: updating ? "wait" : "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
                }}>
                  <RefreshCw size={14} /> {updating ? "Updating…" : "Update app to latest"}
                </button>
                <div style={{ fontSize: 11, color: C.sub, marginTop: 6, lineHeight: 1.4 }}>Use this if new features aren't showing up.</div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  </div>
  );
}
