import React, { useEffect, useState } from "react";
import { Utensils, CalendarDays, ShoppingCart, Receipt, ListChecks, ChefHat, Users, Check, Sparkles } from "lucide-react";
import { C, uiFont, displayFont } from "../theme.js";
import { ART } from "../lib/art.js";

// The public front page for people who aren't signed in yet.
// onStart("create") opens Create account, onStart("signin") opens Sign in.
export default function Landing({ onStart }) {
  const [w, setW] = useState(typeof window !== "undefined" ? window.innerWidth : 1200);
  useEffect(() => {
    const on = () => setW(window.innerWidth);
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  const phone = w < 640, twoCol = w >= 900;
  const pad = phone ? 16 : 32;
  const wrap = { maxWidth: 1180, margin: "0 auto", padding: `0 ${pad}px` };

  const primary = { padding: phone ? "14px 26px" : "15px 30px", borderRadius: 999, border: "none", background: C.cta, color: C.ctaInk, fontSize: 16.5, fontWeight: 800, cursor: "pointer", fontFamily: uiFont };
  const secondary = { padding: phone ? "12.5px 22px" : "13.5px 26px", borderRadius: 999, border: `1.5px solid ${C.ink}`, background: "transparent", color: C.ink, fontSize: 15.5, fontWeight: 700, cursor: "pointer", fontFamily: uiFont };

  return (
    <div style={{ minHeight: "100vh", background: C.bg, color: C.ink, fontFamily: uiFont, overflowX: "hidden" }}>
      {/* Header */}
      <header style={{ background: C.cream, borderBottom: `1px solid ${C.line}` }}>
        <div style={{ ...wrap, display: "flex", alignItems: "center", justifyContent: "space-between", height: phone ? 60 : 68 }}>
          <Logo size={phone ? 24 : 27} />
          <button onClick={() => onStart("signin")} style={{ ...secondary, padding: "9px 20px", fontSize: 14.5 }}>Sign in</button>
        </div>
      </header>

      {/* Hero */}
      <section style={{ background: C.cream, paddingBottom: phone ? 40 : 72 }}>
        <div style={{ ...wrap, display: "flex", flexDirection: twoCol ? "row" : "column", alignItems: "center", gap: twoCol ? 56 : 36, paddingTop: phone ? 32 : 64 }}>
          <div style={{ flex: "1 1 0", minWidth: 0 }}>
            <div style={{ display: "inline-flex", alignItems: "center", gap: 6, background: C.tint, color: C.sageD, borderRadius: 999, padding: "6px 12px", fontSize: 13.5, fontWeight: 700, marginBottom: 18 }}>
              <Sparkles size={14} /> Meal planning that does the thinking
            </div>
            <h1 style={{ margin: 0, fontSize: phone ? 40 : twoCol ? 60 : 52, lineHeight: 1.04, fontWeight: 400 }}>
              Plan the week.<br />Shop once.<br /><span style={{ color: C.sage }}>Actually cook.</span>
            </h1>
            <p style={{ margin: "20px 0 0", fontSize: phone ? 17 : 19, lineHeight: 1.55, color: C.sub, maxWidth: 520 }}>
              WeeklyForkast plans your meals, builds a grocery list from what you don't already have, and turns prep day into a simple step-by-step plan.
            </p>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 28 }}>
              <button onClick={() => onStart("create")} style={primary}>Get started</button>
              <button onClick={() => onStart("signin")} style={secondary}>Sign in</button>
            </div>
            <p style={{ margin: "16px 0 0", fontSize: 14, color: C.sub }}>Works on your phone and computer. Add it to your home screen like an app.</p>
          </div>
          <div style={{ flex: "1 1 0", minWidth: 0, width: "100%", maxWidth: twoCol ? 520 : 480 }}>
            <WeekPreview phone={phone} />
          </div>
        </div>
      </section>

      {/* Features */}
      <section style={{ padding: phone ? "48px 0" : "80px 0" }}>
        <div style={wrap}>
          <h2 style={{ margin: 0, fontSize: phone ? 32 : 42, fontWeight: 400, textAlign: "center" }}>Everything your week needs</h2>
          <p style={{ margin: "12px auto 0", textAlign: "center", color: C.sub, fontSize: 16.5, maxWidth: 560, lineHeight: 1.5 }}>From deciding what's for dinner to knowing what's left in the fridge.</p>
          <div style={{ display: "grid", gridTemplateColumns: phone ? "1fr" : w < 900 ? "1fr 1fr" : "1fr 1fr 1fr", gap: phone ? 12 : 18, marginTop: phone ? 28 : 44 }}>
            {FEATURES.map((f) => (
              <div key={f.title} style={{ background: C.cream, borderRadius: 18, boxShadow: "0 1px 3px rgba(24,20,31,.06), 0 4px 14px rgba(24,20,31,.05)", padding: phone ? "20px 18px" : "26px 24px" }}>
                <div style={{ width: 44, height: 44, borderRadius: 12, background: f.bg, display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 14 }}>
                  <f.icon size={22} color={f.fg} strokeWidth={2.2} />
                </div>
                <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>{f.title}</h3>
                <p style={{ margin: "8px 0 0", fontSize: 15, lineHeight: 1.55, color: C.sub }}>{f.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section style={{ background: C.cream, padding: phone ? "48px 0" : "80px 0" }}>
        <div style={wrap}>
          <h2 style={{ margin: 0, fontSize: phone ? 32 : 42, fontWeight: 400, textAlign: "center" }}>How it works</h2>
          <div style={{ display: "grid", gridTemplateColumns: phone ? "1fr" : "1fr 1fr 1fr", gap: phone ? 22 : 36, marginTop: phone ? 28 : 48 }}>
            {STEPS.map((s, i) => (
              <div key={s.title} style={{ display: "flex", flexDirection: phone ? "row" : "column", gap: phone ? 14 : 14, alignItems: "flex-start" }}>
                <div style={{ flexShrink: 0, width: 44, height: 44, borderRadius: 999, background: C.cta, color: C.ctaInk, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: displayFont, fontSize: 22 }}>{i + 1}</div>
                <div>
                  <h3 style={{ margin: phone ? "2px 0 0" : 0, fontSize: 19, fontWeight: 800 }}>{s.title}</h3>
                  <p style={{ margin: "6px 0 0", fontSize: 15, lineHeight: 1.55, color: C.sub }}>{s.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Closing call to action */}
      <section style={{ padding: phone ? "40px 0" : "72px 0" }}>
        <div style={wrap}>
          <div style={{ background: C.sage, color: "#fff", borderRadius: 24, padding: phone ? "36px 22px" : "56px 48px", textAlign: "center" }}>
            <h2 style={{ margin: 0, fontSize: phone ? 32 : 44, fontWeight: 400, color: "#fff" }}>Your week, sorted.</h2>
            <p style={{ margin: "12px auto 0", fontSize: 16.5, lineHeight: 1.5, maxWidth: 460, color: "rgba(255,255,255,.85)" }}>Set up your kitchen in a minute, then invite the rest of your household.</p>
            <button onClick={() => onStart("create")} style={{ ...primary, marginTop: 24 }}>Get started</button>
          </div>
        </div>
      </section>

      <footer style={{ borderTop: `1px solid ${C.line}`, background: C.cream }}>
        <div style={{ ...wrap, display: "flex", flexDirection: phone ? "column" : "row", gap: 10, alignItems: phone ? "flex-start" : "center", justifyContent: "space-between", padding: `22px ${pad}px`, fontSize: 14, color: C.sub }}>
          <Logo size={20} />
          <div>Questions? <a href="mailto:hello@weeklyforkast.com" style={{ color: C.ink, fontWeight: 600 }}>hello@weeklyforkast.com</a></div>
          <div style={{ display: "flex", gap: 14, alignItems: "center", flexWrap: "wrap" }}>
            <a href="/privacy" style={{ color: C.sub }}>Privacy</a>
            <a href="/terms" style={{ color: C.sub }}>Terms</a>
            <span>© {new Date().getFullYear()} WeeklyForkast</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

function Logo({ size }) {
  const dot = Math.round(size * 1.3);
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <div style={{ background: C.cta, borderRadius: 999, width: dot, height: dot, display: "flex", alignItems: "center", justifyContent: "center" }}><Utensils size={Math.round(size * 0.65)} color={C.ctaInk} strokeWidth={2.5} /></div>
      <span style={{ fontFamily: displayFont, fontSize: size, lineHeight: 1 }}>Weekly<span style={{ color: C.sage }}>Forkast</span></span>
    </div>
  );
}

// A small picture of the app's week view (built from the same dish tiles the app uses).
const PREVIEW = [
  { day: "Mon", meal: "Sheet-pan chicken", art: "poultry", cooked: true },
  { day: "Tue", meal: "Turkey tacos", art: "wrap", cooked: true },
  { day: "Wed", meal: "Lemon garlic salmon", art: "fish" },
  { day: "Thu", meal: "Dinner out", out: true },
  { day: "Fri", meal: "Homemade pizza", art: "pizza" },
];
function WeekPreview({ phone }) {
  return (
    <div style={{ background: C.bg, borderRadius: 24, padding: phone ? 14 : 20, boxShadow: "0 10px 40px rgba(24,20,31,.10)" }}>
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", padding: "2px 6px 12px" }}>
        <span style={{ fontFamily: displayFont, fontSize: phone ? 22 : 26 }}>This week</span>
        <span style={{ fontSize: 13, color: C.sub, fontWeight: 600 }}>Dinners</span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {PREVIEW.map((p) => {
          const a = p.out ? null : ART[p.art];
          return (
            <div key={p.day} style={{ display: "flex", alignItems: "center", gap: 12, background: C.cream, borderRadius: 14, padding: 8, paddingRight: 12 }}>
              <div style={{ width: 34, fontSize: 13, fontWeight: 800, color: C.sub, textAlign: "center", flexShrink: 0 }}>{p.day}</div>
              <div style={{ width: 46, height: 46, borderRadius: 10, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center",
                background: a ? `linear-gradient(135deg, ${a.bg[0]}, ${a.bg[1]})` : C.chip }}>
                {a ? <a.icon size={22} color={a.fg} strokeWidth={2} /> : <Utensils size={18} color={C.sub} />}
              </div>
              <div style={{ flex: 1, minWidth: 0, fontSize: 14.5, fontWeight: 700, color: p.out ? C.sub : C.ink, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{p.meal}</div>
              {p.cooked && <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 12, fontWeight: 700, color: C.sage, background: C.tint, borderRadius: 999, padding: "4px 9px", flexShrink: 0 }}><Check size={12} strokeWidth={3} />Cooked</span>}
            </div>
          );
        })}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 12, background: C.cream, borderRadius: 14, padding: "12px 14px" }}>
        <ShoppingCart size={18} color={C.sage} />
        <span style={{ fontSize: 14, fontWeight: 700 }}>Grocery list: 14 items</span>
        <span style={{ fontSize: 13, color: C.sub, marginLeft: "auto" }}>9 already in pantry</span>
      </div>
    </div>
  );
}

const FEATURES = [
  { icon: CalendarDays, title: "Plan my week", text: "Get a full week of meals in one tap, built around what you like, your schedule and what's already in your kitchen.", bg: "#E5F2EB", fg: C.sage },
  { icon: ShoppingCart, title: "A smarter grocery list", text: "Only lists what you actually need. Anything in your pantry comes off the list, grouped by aisle.", bg: "#FFF3D1", fg: "#9A6400" },
  { icon: Receipt, title: "Scan your receipt", text: "Snap a photo after shopping and your pantry fills itself in, without double entries.", bg: "#DDEEFB", fg: "#1D5F8F" },
  { icon: ListChecks, title: "Prep day game plan", text: "Turns the week's recipes into one ordered schedule, so prep day runs smoothly, with tips for storing it all.", bg: "#FCE8D2", fg: "#94531A" },
  { icon: ChefHat, title: "Cook mode", text: "Big step-by-step instructions with built-in timers, and your screen stays on while you cook.", bg: "#FBE3EE", fg: "#9B2C5E" },
  { icon: Users, title: "Share with your household", text: "Everyone sees the same plan, list and pantry. Invite people with a link.", bg: "#F1E4FA", fg: "#6B2E94" },
];
const STEPS = [
  { title: "Plan", text: "Pick meals from your recipes, or let WeeklyForkast fill the week. Mark nights you're eating out." },
  { title: "Shop", text: "Take the grocery list to the store, then scan the receipt to stock your pantry." },
  { title: "Cook", text: "Follow the prep plan or cook mode. Mark meals cooked and the ingredients come out of your pantry." },
];
