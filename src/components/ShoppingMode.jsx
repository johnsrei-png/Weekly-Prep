import React from "react";
import { Check } from "lucide-react";
import { CAT_ORDER, CAT_LABEL } from "../lib/constants.js";
import { C, uiFont } from "../theme.js";
import { useKitchen } from "../state/KitchenContext.js";

// Full-screen in-store shopping checklist.
export default function ShoppingMode() {
  const {
    shopMode, setShopMode, shopChecked, setShopChecked, shoppingItems,
  } = useKitchen();
  if (!shopMode) return null;

  const remaining = shoppingItems.filter((it) => !shopChecked[it.key]).length;
  const groups = {};
  shoppingItems.forEach((it) => { (groups[it.group] ||= []).push(it); });
  const groupOrder = [...CAT_ORDER.map((c) => CAT_LABEL[c]), "Extras", "Restock"];
  return (
    <div style={{ position: "fixed", inset: 0, background: C.bg, zIndex: 60, display: "flex", flexDirection: "column", fontFamily: uiFont }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "16px 18px", borderBottom: `1px solid ${C.line}`, background: C.cream }}>
        <div>
          <div style={{ fontSize: 18, fontWeight: 700 }}>Shopping</div>
          <div style={{ fontSize: 13, color: C.sub }}>{remaining} of {shoppingItems.length} left</div>
        </div>
        <button onClick={() => setShopMode(false)} style={{ display: "flex", alignItems: "center", gap: 6, padding: "10px 18px", background: C.sage, color: "#fff", border: "none", borderRadius: 10, fontSize: 15, fontWeight: 600, cursor: "pointer" }}>
          <Check size={17} /> Done
        </button>
      </div>
      <div style={{ flex: 1, overflowY: "auto", padding: "12px 14px 40px", maxWidth: 700, margin: "0 auto", width: "100%" }}>
        {shoppingItems.length === 0 ? (
          <div style={{ textAlign: "center", color: C.sub, padding: "60px 20px", fontSize: 16 }}>Nothing to shop for.</div>
        ) : groupOrder.filter((g) => groups[g]?.length).map((g) => (
          <div key={g} style={{ marginBottom: 18 }}>
            <h3 style={{ fontSize: 12, letterSpacing: 1, textTransform: "uppercase", color: C.sageD, marginBottom: 6 }}>{g}</h3>
            <div style={{ display: "grid", gap: 8 }}>
              {groups[g].map((it) => {
                const done = shopChecked[it.key];
                return (
                  <button key={it.key} onClick={() => setShopChecked((p) => ({ ...p, [it.key]: !p[it.key] }))} style={{
                    display: "flex", alignItems: "center", gap: 14, padding: "16px 16px", borderRadius: 12, cursor: "pointer", textAlign: "left", width: "100%",
                    border: `1px solid ${C.line}`, background: done ? "#F0EFE8" : C.cream,
                  }}>
                    <div style={{ width: 28, height: 28, borderRadius: 8, flexShrink: 0, border: `2px solid ${done ? C.sage : C.line}`, background: done ? C.sage : "transparent", display: "flex", alignItems: "center", justifyContent: "center" }}>{done && <Check size={18} color="#fff" />}</div>
                    <span style={{ fontSize: 17, textDecoration: done ? "line-through" : "none", color: done ? C.sub : C.ink }}>{it.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
