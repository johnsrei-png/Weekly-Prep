import React, { useState, useEffect, useRef } from "react";
import { X, ChevronLeft, ChevronRight, Timer, Check, List, Sun } from "lucide-react";

// Full-screen, one-step-at-a-time cooking view.
//   steps:       [{ title?, text, timer?, note? }]  (timer = minutes to offer, on top of any found in the text)
//   ingredients: ["2 lb chicken breast", ...]      (optional, shown in a drawer)
//   done / onToggleDone(index): optional checkmarks (used by the prep plan so progress is saved)
// Keeps the screen awake while open and runs any number of countdown timers.

// Find cooking times in a step: "20 minutes", "1 hour", "5-7 min", "1 1/2 hours".
export function findTimes(text) {
  const out = [];
  const re = /(\d+(?:\.\d+)?)(?:\s+1\/2)?(?:\s*(?:-|–|to)\s*(\d+(?:\.\d+)?))?\s*(hours?|hrs?|minutes?|mins?)\b/gi;
  let m;
  while ((m = re.exec(text || ""))) {
    const half = /\s+1\/2/.test(m[0]) ? 0.5 : 0;
    const n = parseFloat(m[2] || m[1]) + half;   // for a range, use the longer time
    const minutes = /^h/i.test(m[3]) ? n * 60 : n;
    if (minutes > 0 && minutes <= 24 * 60 && !out.includes(minutes)) out.push(minutes);
  }
  return out;
}

const fmtClock = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}` : `${m}:${String(sec).padStart(2, "0")}`;
};
const fmtMin = (min) => (min >= 60 ? `${+(min / 60).toFixed(2)} hr` : `${min} min`);

export default function CookMode({ C, title, steps, ingredients = [], listLabel = "Ingredients", startAt = 0, done, onToggleDone, onClose }) {
  const [i, setI] = useState(Math.min(Math.max(0, startAt), Math.max(0, steps.length - 1)));
  const [showIngr, setShowIngr] = useState(false);
  const [timers, setTimers] = useState([]);   // [{id, label, end, rang}]
  const [now, setNow] = useState(Date.now());
  const [awake, setAwake] = useState(false);
  const audioRef = useRef(null);
  const wakeRef = useRef(null);

  const step = steps[i] || {};
  const times = [...new Set([...(step.timer ? [step.timer] : []), ...findTimes(`${step.title || ""} ${step.text || ""}`)])];

  // Keep the screen on while cooking (re-request after the app comes back to the front).
  useEffect(() => {
    let cancelled = false;
    async function lock() {
      try {
        if (!("wakeLock" in navigator) || document.visibilityState !== "visible") return;
        wakeRef.current = await navigator.wakeLock.request("screen");
        if (!cancelled) setAwake(true);
        wakeRef.current.addEventListener?.("release", () => !cancelled && setAwake(false));
      } catch { /* not supported or denied: carry on */ }
    }
    lock();
    const onVis = () => document.visibilityState === "visible" && lock();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVis);
      try { wakeRef.current?.release(); } catch {}
    };
  }, []);

  // Tick while any timer is running; ring the ones that just finished.
  useEffect(() => {
    if (!timers.some((t) => !t.rang)) return;
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      const due = timers.filter((tm) => !tm.rang && tm.end <= t).map((tm) => tm.id);
      if (due.length) {
        ring();
        setTimers((prev) => prev.map((tm) => (due.includes(tm.id) ? { ...tm, rang: true } : tm)));
      }
    }, 500);
    return () => clearInterval(id);
  }, [timers]);

  // Arrow keys on a computer.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "ArrowRight") setI((v) => Math.min(steps.length - 1, v + 1));
      if (e.key === "ArrowLeft") setI((v) => Math.max(0, v - 1));
      if (e.key === "Escape") tryClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function ring() {
    try { navigator.vibrate?.([400, 200, 400, 200, 400]); } catch {}
    const ctx = audioRef.current;
    if (!ctx) return;
    try {
      [0, 0.45, 0.9, 1.35].forEach((start) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = "sine"; o.frequency.value = 880;
        g.gain.setValueAtTime(0.0001, ctx.currentTime + start);
        g.gain.exponentialRampToValueAtTime(0.4, ctx.currentTime + start + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + 0.35);
        o.connect(g).connect(ctx.destination);
        o.start(ctx.currentTime + start); o.stop(ctx.currentTime + start + 0.4);
      });
    } catch {}
  }

  function startTimer(minutes) {
    // Phones only allow sound that was "unlocked" by a tap, so set it up now.
    try {
      if (!audioRef.current) audioRef.current = new (window.AudioContext || window.webkitAudioContext)();
      audioRef.current.resume?.();
    } catch {}
    const label = step.title || `Step ${i + 1}`;
    setTimers((prev) => [...prev, { id: Date.now() + Math.random(), label: `${label} · ${fmtMin(minutes)}`, end: Date.now() + minutes * 60000, rang: false }]);
    setNow(Date.now());
  }
  const removeTimer = (id) => setTimers((prev) => prev.filter((t) => t.id !== id));

  function tryClose() {
    if (timers.some((t) => !t.rang) && !window.confirm("A timer is still running. Leave cook mode and stop it?")) return;
    onClose();
  }

  const isDone = (k) => !!done?.[k];
  const last = i === steps.length - 1;
  const big = { fontSize: "clamp(22px, 5.4vw, 34px)", lineHeight: 1.35, fontWeight: 600, letterSpacing: "-0.01em", margin: 0 };

  return (
    <div role="dialog" aria-label="Cook mode" style={{ position: "fixed", inset: 0, background: C.bg, zIndex: 70, display: "flex", flexDirection: "column", fontFamily: "system-ui, -apple-system, sans-serif", color: C.ink }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "12px 16px", borderBottom: `1px solid ${C.line}`, background: C.cream }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 16, fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{title}</div>
          <div style={{ fontSize: 12, color: C.sub, display: "flex", alignItems: "center", gap: 6 }}>
            Step {i + 1} of {steps.length}
            {awake && <span style={{ display: "inline-flex", alignItems: "center", gap: 3 }}>· <Sun size={12} /> screen stays on</span>}
          </div>
        </div>
        {ingredients.length > 0 && (
          <button onClick={() => setShowIngr((v) => !v)} style={{ display: "flex", alignItems: "center", gap: 5, padding: "8px 12px", borderRadius: 9, border: `1px solid ${C.line}`, background: showIngr ? C.chip : C.cream, color: C.ink, fontSize: 13, fontWeight: 600, cursor: "pointer" }}>
            <List size={15} /> {listLabel}
          </button>
        )}
        <button onClick={tryClose} aria-label="Close cook mode" style={{ background: "none", border: "none", cursor: "pointer", color: C.sub, display: "flex", padding: 6 }}><X size={24} /></button>
      </div>

      {/* Progress bar */}
      <div style={{ height: 4, background: C.line }}>
        <div style={{ height: 4, width: `${((i + 1) / steps.length) * 100}%`, background: C.sage, transition: "width .2s" }} />
      </div>

      {/* Running timers */}
      {timers.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, padding: "10px 16px", borderBottom: `1px solid ${C.line}`, background: C.chip }}>
          {timers.map((t) => (
            <div key={t.id} style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 8px 6px 12px", borderRadius: 999, background: t.rang ? C.clay : C.cream, color: t.rang ? "#fff" : C.ink, border: `1px solid ${t.rang ? C.clay : C.line}`, fontSize: 13, animation: t.rang ? "wfPulse 1s ease-in-out infinite" : "none" }}>
              <Timer size={14} />
              <span style={{ maxWidth: 180, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{t.label}</span>
              <strong style={{ fontVariantNumeric: "tabular-nums" }}>{t.rang ? "Done!" : fmtClock(t.end - now)}</strong>
              <button onClick={() => removeTimer(t.id)} aria-label={t.rang ? "Dismiss timer" : "Cancel timer"} style={{ background: "none", border: "none", color: "inherit", cursor: "pointer", display: "flex", padding: 2 }}>{t.rang ? <Check size={15} /> : <X size={15} />}</button>
            </div>
          ))}
        </div>
      )}

      {/* Body */}
      <div style={{ flex: 1, overflowY: "auto", display: "flex", justifyContent: "center" }}>
        <div style={{ maxWidth: 760, width: "100%", padding: "24px 20px 32px" }}>
          {showIngr && (
            <div style={{ background: C.cream, border: `1px solid ${C.line}`, borderRadius: 12, padding: "12px 16px", marginBottom: 20 }}>
              <div style={{ fontSize: 12, letterSpacing: 1, textTransform: "uppercase", color: C.sageD, fontWeight: 700, marginBottom: 6 }}>{listLabel}</div>
              <ul style={{ margin: 0, paddingLeft: 20, fontSize: 16, lineHeight: 1.8 }}>
                {ingredients.map((x, k) => <li key={k}>{x}</li>)}
              </ul>
            </div>
          )}

          {step.title && <div style={{ fontSize: 14, fontWeight: 700, color: C.sageD, textTransform: "uppercase", letterSpacing: 1, marginBottom: 10 }}>{step.title}</div>}
          <p style={big}>{step.text}</p>
          {step.note && <div style={{ marginTop: 14, fontSize: 15, color: C.sub }}>{step.note}</div>}

          {times.length > 0 && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 22 }}>
              {times.map((m) => (
                <button key={m} onClick={() => startTimer(m)} style={{ display: "flex", alignItems: "center", gap: 8, padding: "12px 18px", borderRadius: 12, border: `2px solid ${C.clay}`, background: C.cream, color: C.clay, fontSize: 16, fontWeight: 700, cursor: "pointer" }}>
                  <Timer size={18} /> Start {fmtMin(m)} timer
                </button>
              ))}
            </div>
          )}

          {onToggleDone && (
            <button onClick={() => onToggleDone(i)} style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 22, padding: "10px 16px", borderRadius: 10, border: `1px solid ${isDone(i) ? C.sage : C.line}`, background: isDone(i) ? C.sage : "transparent", color: isDone(i) ? "#fff" : C.ink, fontSize: 15, cursor: "pointer" }}>
              <Check size={16} /> {isDone(i) ? "Done" : "Mark done"}
            </button>
          )}
        </div>
      </div>

      {/* Footer navigation: big, thumb-friendly buttons */}
      <div style={{ display: "flex", gap: 10, padding: "12px 16px calc(12px + env(safe-area-inset-bottom))", borderTop: `1px solid ${C.line}`, background: C.cream }}>
        <button onClick={() => setI((v) => Math.max(0, v - 1))} disabled={i === 0} style={{ flex: "0 0 auto", display: "flex", alignItems: "center", gap: 4, padding: "16px 18px", borderRadius: 12, border: `1px solid ${C.line}`, background: "transparent", color: i === 0 ? C.line : C.ink, fontSize: 16, fontWeight: 600, cursor: i === 0 ? "default" : "pointer" }}>
          <ChevronLeft size={20} /> Back
        </button>
        <button onClick={() => {
          if (onToggleDone && !isDone(i)) onToggleDone(i);   // moving on marks a prep step done
          if (last) tryClose(); else setI(i + 1);
        }} style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 6, padding: "16px", borderRadius: 12, border: "none", background: C.sage, color: "#fff", fontSize: 17, fontWeight: 700, cursor: "pointer" }}>
          {last ? <><Check size={20} /> Finish</> : <>Next <ChevronRight size={20} /></>}
        </button>
      </div>
      <style>{"@keyframes wfPulse { 0%,100% { opacity: 1 } 50% { opacity: .65 } }"}</style>
    </div>
  );
}
