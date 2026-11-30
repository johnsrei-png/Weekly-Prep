import React from "react";
import { C } from "../theme.js";
import { useKitchen } from "../state/KitchenContext.js";

// Phone: bottom tab bar.
export default function BottomNav() {
  const {
    navBtn, tabs,
  } = useKitchen();
  return (

  <nav style={{ position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 40, display: "flex", background: "rgba(255,255,255,.96)", backdropFilter: "saturate(180%) blur(12px)", WebkitBackdropFilter: "saturate(180%) blur(12px)", borderTop: `1px solid ${C.line}`, paddingBottom: "env(safe-area-inset-bottom)" }}>
    {tabs.map(([id, short, , Icon, badge]) => navBtn(id, short, Icon, badge))}
  </nav>
  );
}
