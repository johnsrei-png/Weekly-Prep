import React from "react";
import { Sparkles, Package, Users, Check, X } from "lucide-react";
import { DAYS, MEALS } from "../lib/constants.js";
import { supabase } from "../supabase.js";
import { C, displayFont } from "../theme.js";
import { useKitchen } from "../state/KitchenContext.js";

// A getting-started guide at the top of the Meal Plan tab for brand-new kitchens.
// It goes away once a meal is planned and the pantry has something in it, or when dismissed.
export default function Welcome() {
  const { weeks, inventory, archives, prefs, setPrefs, setPrefsDraft, setPlanOpen, setTab, setShowHousehold, isMobile } = useKitchen();
  const planned = ["this", "next"].some((w) => DAYS.some((d) => MEALS.some((m) => weeks[w]?.[d]?.[m.id])));
  const stocked = inventory.length > 0;
  if (prefs.welcomeDone || archives.length || (planned && stocked)) return null;

  const dismiss = () => {
    setPrefs((p) => ({ ...p, welcomeDone: true }));
    setPrefsDraft((p) => ({ ...p, welcomeDone: true }));
  };
  const steps = [
    { done: planned, icon: Sparkles, title: "Plan your first week", text: "Let WeeklyForkast fill the week for you, or pick from the starter recipes.",
      actions: [["Plan my week", () => { setPlanOpen(true); setTimeout(() => document.getElementById("plan-my-week")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50); }, true], ["Browse recipes", () => setTab("recipes")]] },
    { done: stocked, icon: Package, title: "Tell it what you have", text: "Scan a grocery receipt or add a few staples, and they'll come off your grocery list.",
      actions: [["Go to pantry", () => setTab("inventory")]] },
    ...(supabase ? [{ done: false, icon: Users, title: "Invite your household", text: "Share a link so everyone sees the same plan and grocery list.",
      actions: [["Invite people", () => { window.scrollTo({ top: 0, behavior: "smooth" }); setShowHousehold(true); }]] }] : []),
  ];
  const pill = (primary) => ({ padding: "8px 15px", borderRadius: 999, fontSize: 13.5, fontWeight: 800, cursor: "pointer", whiteSpace: "nowrap",
    border: primary ? "none" : `1.5px solid ${C.ink}`, background: primary ? C.cta : "transparent", color: C.ink });

  return (
    <section aria-label="Getting started" style={{ position: "relative", background: C.cream, borderRadius: isMobile ? 20 : 24, boxShadow: "0 2px 12px rgba(24,20,31,.06)", padding: isMobile ? "20px 16px 16px" : "26px 28px 24px", marginBottom: 18 }}>
      <button onClick={dismiss} aria-label="Hide getting started" title="Hide this" style={{ position: "absolute", top: 12, right: 12, width: 34, height: 34, borderRadius: 999, border: "none", background: "transparent", color: C.sub, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><X size={18} /></button>
      <h2 style={{ margin: 0, fontSize: isMobile ? 28 : 34, lineHeight: 1.1, paddingRight: 36 }}>Welcome to your kitchen</h2>
      <p style={{ margin: "8px 0 0", color: C.sub, fontSize: 15, lineHeight: 1.5 }}>
        {steps.length === 3 ? "Three" : "Two"} quick steps to get going. A few starter recipes are already in your Recipes tab.
      </p>
      <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : `repeat(${steps.length}, minmax(0, 1fr))`, gap: isMobile ? 10 : 14, marginTop: 18 }}>
        {steps.map((s, i) => (
          <div key={s.title} style={{ background: s.done ? C.tint : C.bg, borderRadius: 16, padding: isMobile ? 14 : 18, display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span style={{ width: 32, height: 32, borderRadius: 999, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", background: s.done ? C.sage : C.cta, color: s.done ? "#fff" : C.ctaInk, fontFamily: displayFont, fontSize: 17 }}>
                {s.done ? <Check size={17} strokeWidth={3} /> : i + 1}
              </span>
              <strong style={{ fontSize: 16, textDecoration: s.done ? "line-through" : "none", color: s.done ? C.sub : C.ink }}>{s.title}</strong>
            </div>
            <div style={{ fontSize: 14, color: C.sub, lineHeight: 1.45 }}>{s.text}</div>
            {!s.done && (
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: "auto" }}>
                {s.actions.map(([label, fn, primary]) => <button key={label} onClick={fn} style={pill(primary)}>{label}</button>)}
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
