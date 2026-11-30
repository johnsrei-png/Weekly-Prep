import React from "react";
import { Utensils, ChevronDown, Home } from "lucide-react";
import { C, displayFont } from "../theme.js";
import { supabase } from "../supabase.js";
import HouseholdMenu from "./HouseholdMenu.jsx";
import { useKitchen } from "../state/KitchenContext.js";

// Sticky top bar: logo, desktop tabs, household menu.
export default function TopBar() {
  const {
    isMobile, isWide, householdName, showHousehold, setShowHousehold, tabBtn, tabs,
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
            <Home size={15} color={C.ink} /> <strong style={{ fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{householdName || "Kitchen"}</strong>
            <ChevronDown size={14} style={{ transform: showHousehold ? "rotate(180deg)" : "none", transition: "transform .15s" }} />
          </button>
          {showHousehold && <HouseholdMenu />}
        </div>
      )}
    </div>
  </div>
  );
}
