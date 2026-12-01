import React, { useEffect, useState } from "react";
import { ShoppingCart, Plus, X, Check, RefreshCw, Trash2, Utensils, Sparkles, Minus, BookOpen, Send, MessageCircle, CalendarPlus, GripVertical, SlidersHorizontal, ChevronDown, Archive, Bookmark, ClipboardList, ChefHat, Clock, Store, ChevronRight } from "lucide-react";
import { DAYS, MEALS, DIETS } from "../lib/constants.js";
import { C, uiFont, displayFont, stepBtn, inp, prefLabel } from "../theme.js";
import { useKitchen } from "../state/KitchenContext.js";
import Welcome from "../components/Welcome.jsx";

// Meal Plan tab: the week, Plan my week, prep plan, chat.
export default function PlanTab() {
  const {
    tab, setTab, isMobile, isWide, recipes, weeks,
    activeWeek, setActiveWeek, plan, checked, ratings, defaultServings,
    setDefaultServings, setViewRecipe, chatLog, chatInput, setChatInput, chatBusy,
    addingFor, setAddingFor, addMeal, setAddMeal, dragDay, setDragDay,
    dragOver, setDragOver, moving, setMoving, prefs, prefsDraft,
    setPrefsDraft, archives, savedIds, showArchives, setShowArchives, snackInputs,
    setSnackInputs, pickDays, setPickDays, prefsSaved, prefsOpen, setPrefsOpen,
    planOpen, setPlanOpen, planOpts, setPlanOpts, planBusy, planError,
    setPlanError, planResult, setPlanResult, planUndo, prepOpen, prepPick,
    setPrepPick, prepBusy, prepError, prepPlan, setPrepPlan, cook,
    chatOpen, setChatOpen, outEdit, setOutEdit, recipePhoto, weekRecipes,
    togglePrepPanel, makePrepPlan, togglePrepDone, fmtAt, fmtDur, startPrepCookMode,
    planSlots, planWeek, undoPlanWeek, sendChat, addRecipeToDays, togglePickDay,
    moveSlot, tapSlot, addSnack, toggleSnackBuy, removeSnack, OUT_KINDS,
    setSlotOut, clearSlot, savePrefs, recipeUsage, recipeColors, planIsEmpty,
    archiveWeek, reloadArchive, deleteArchive, saveRecipe, unsaveRecipe, cookMeal,
    uncookRecipe, totalNeeded,
  } = useKitchen();
  // Day tiles show pictures of the meals; one day at a time opens for editing.
  // Today starts open. While moving a meal every day opens, so any slot can be the target.
  const todayName = DAYS[(new Date().getDay() + 6) % 7];
  const [openDay, setOpenDay] = useState(activeWeek === "this" ? todayName : null);
  useEffect(() => { setOpenDay(activeWeek === "this" ? todayName : null); }, [activeWeek]);   // eslint-disable-line
  const [hoverDay, setHoverDay] = useState(null);
  return (

  <div>
    <Welcome />

    {/* Week hero: green panel with the week, counts and actions */}
    {(() => {
      const monday = new Date(); monday.setHours(0, 0, 0, 0);
      monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7) + (activeWeek === "next" ? 7 : 0));
      const sunday = new Date(monday); sunday.setDate(monday.getDate() + 6);
      const md = (d) => d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
      const meals = DAYS.reduce((n, d) => n + MEALS.filter((m) => plan[d]?.[m.id]?.recipeId).length, 0);
      const outN = DAYS.reduce((n, d) => n + MEALS.filter((m) => plan[d]?.[m.id]?.out).length, 0);
      const cookedN = DAYS.reduce((n, d) => n + MEALS.filter((m) => plan[d]?.[m.id]?.cooked).length, 0);
      const ghost = (on) => ({ display: "flex", alignItems: "center", gap: 7, padding: "10px 16px", borderRadius: 999, border: "1.5px solid rgba(255,255,255,.7)", background: on ? "rgba(255,255,255,.16)" : "transparent", color: "#fff", fontSize: 14, fontWeight: 700, cursor: "pointer" });
      return (
        <div style={{ background: C.sage, color: "#fff", borderRadius: isMobile ? 20 : 24, padding: isMobile ? "22px 18px 18px" : "30px 32px 26px", marginBottom: 18, position: "relative", overflow: "hidden" }}>
          <div aria-hidden="true" style={{ position: "absolute", right: isMobile ? -70 : -60, top: isMobile ? -90 : -60, width: isMobile ? 170 : 220, height: isMobile ? 170 : 220, borderRadius: "50%", background: "rgba(255,200,78,.13)" }} />
          <div style={{ position: "relative", display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
            <div>
              <div style={{ fontSize: 13, fontWeight: 700, letterSpacing: ".04em", color: C.cta, marginBottom: 6 }}>{md(monday)} – {md(sunday)}</div>
              <h1 style={{ margin: 0, fontSize: isMobile ? 40 : 52, lineHeight: 1 }}>
                {activeWeek === "next" ? "Next week" : "This week"}
              </h1>
              <div style={{ fontSize: 15, color: "rgba(255,255,255,.85)", marginTop: 8 }}>
                {meals || outN ? [meals ? `${meals} meal${meals !== 1 ? "s" : ""} planned` : "", cookedN ? `${cookedN} cooked` : "", outN ? `${outN} out` : ""].filter(Boolean).join(" · ") : "Nothing planned yet"}
              </div>
            </div>
            <div role="tablist" style={{ display: "flex", background: "rgba(0,0,0,.18)", padding: 3, borderRadius: 999 }}>
              {[{ id: "this", label: "This week" }, { id: "next", label: "Next week" }].map((w) => {
                const active = activeWeek === w.id;
                return (
                  <button key={w.id} role="tab" aria-selected={active} onClick={() => setActiveWeek(w.id)} style={{
                    padding: "7px 14px", border: "none", borderRadius: 999, fontSize: 13.5, fontWeight: 700, cursor: "pointer",
                    background: active ? "#fff" : "transparent", color: active ? C.sage : "rgba(255,255,255,.85)",
                  }}>{w.label}</button>
                );
              })}
            </div>
          </div>
          <div style={{ position: "relative", display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", marginTop: isMobile ? 18 : 22 }}>
            <button onClick={() => { setPlanOpen((o) => !o); setPlanError(""); }} style={{
              display: "flex", alignItems: "center", gap: 8, padding: "11px 20px", borderRadius: 999, border: "none",
              background: planOpen ? C.ctaD : C.cta, color: C.ctaInk, fontSize: 15, fontWeight: 800, cursor: "pointer",
            }}>
              <Sparkles size={16} /> Plan my week
            </button>
            <button onClick={togglePrepPanel} style={ghost(prepOpen)}><ClipboardList size={16} /> Prep plan</button>
            <button onClick={() => setPrefsOpen((o) => !o)} style={ghost(prefsOpen)}><SlidersHorizontal size={16} /> Preferences</button>
            <div style={{ display: "flex", alignItems: "center", gap: 2, marginLeft: isMobile ? 0 : "auto", border: "1.5px solid rgba(255,255,255,.7)", borderRadius: 999, padding: 2 }}>
              <button onClick={() => setDefaultServings(Math.max(1, defaultServings - 1))} aria-label="Fewer servings" style={{ width: 34, height: 34, border: "none", background: "transparent", borderRadius: 999, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff" }}><Minus size={15} /></button>
              <span style={{ fontSize: 14, fontWeight: 700, padding: "0 2px", whiteSpace: "nowrap" }}>Serves {defaultServings}</span>
              <button onClick={() => setDefaultServings(defaultServings + 1)} aria-label="More servings" style={{ width: 34, height: 34, border: "none", background: "transparent", borderRadius: 999, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff" }}><Plus size={15} /></button>
            </div>
          </div>
        </div>
      );
    })()}

    {/* Preferences panel */}
    {prefsOpen && (
      <div style={{ background: C.cream, border: `1px solid ${C.line}`, borderRadius: 14, padding: 18, marginBottom: 16, fontFamily: uiFont }}>
        <p style={{ margin: "0 0 14px", fontSize: 13, color: C.sub }}>
          The assistant uses these on every request — it'll steer toward what you like and never suggest what you avoid.
        </p>

        <label style={prefLabel(C)}>Diet</label>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 16 }}>
          {DIETS.map((d) => (
            <button key={d.id} onClick={() => setPrefsDraft({ ...prefsDraft, diet: d.id })} style={{
              padding: "6px 14px", borderRadius: 20, fontSize: 13, cursor: "pointer", fontWeight: 500,
              border: `1px solid ${prefsDraft.diet === d.id ? C.sage : C.line}`,
              background: prefsDraft.diet === d.id ? C.sage : C.bg, color: prefsDraft.diet === d.id ? "#fff" : C.ink,
            }}>{d.label}</button>
          ))}
        </div>

        <label style={prefLabel(C)}>Allergies / never include</label>
        <input value={prefsDraft.avoid} onChange={(e) => setPrefsDraft({ ...prefsDraft, avoid: e.target.value })}
          placeholder="e.g. peanuts, shellfish, pork"
          style={{ ...inp(C, "1 1 100%"), width: "100%", marginBottom: 16 }} />

        <label style={prefLabel(C)}>Dislikes (avoid if possible)</label>
        <input value={prefsDraft.dislikes} onChange={(e) => setPrefsDraft({ ...prefsDraft, dislikes: e.target.value })}
          placeholder="e.g. cilantro, olives, very spicy food"
          style={{ ...inp(C, "1 1 100%"), width: "100%", marginBottom: 16 }} />

        <label style={prefLabel(C)}>Notes for the assistant</label>
        <textarea value={prefsDraft.notes} onChange={(e) => setPrefsDraft({ ...prefsDraft, notes: e.target.value })}
          placeholder="Anything else — e.g. prefer one-pot meals on weeknights, cooking for 2 adults + 2 kids, love Mediterranean flavors"
          rows={3}
          style={{ ...inp(C, "1 1 100%"), width: "100%", resize: "vertical", fontFamily: uiFont, marginBottom: 16 }} />

        {(() => {
          const dirty = JSON.stringify(prefsDraft) !== JSON.stringify(prefs);
          return (
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <button onClick={savePrefs} disabled={!dirty} style={{
                display: "flex", alignItems: "center", gap: 7, padding: "10px 18px", borderRadius: 10, border: "none",
                background: dirty ? C.sage : C.line, color: dirty ? "#fff" : C.sub, fontSize: 14, fontWeight: 700,
                cursor: dirty ? "pointer" : "default",
              }}>
                <Check size={16} /> Save preferences
              </button>
              {prefsSaved && (
                <span style={{ display: "flex", alignItems: "center", gap: 6, color: C.sage, fontSize: 13, fontWeight: 600 }}>
                  <Check size={15} /> Preferences saved
                </span>
              )}
              {!prefsSaved && dirty && (
                <span style={{ color: C.amber, fontSize: 13 }}>Unsaved changes</span>
              )}
            </div>
          );
        })()}
      </div>
    )}

    {/* Plan my week panel */}
    <div id="plan-my-week" style={{ scrollMarginTop: 80 }} />
    {planOpen && (() => {
      const slotCount = planSlots().length;
      const chip = (on) => ({
        padding: "6px 14px", borderRadius: 20, fontSize: 13, cursor: "pointer", fontWeight: 500,
        border: `1px solid ${on ? C.sage : C.line}`, background: on ? C.sage : C.bg, color: on ? "#fff" : C.ink,
      });
      const toggleRow = (key, label, sub) => (
        <label key={key} style={{ display: "flex", alignItems: "flex-start", gap: 10, fontSize: 14, cursor: "pointer", marginBottom: 10 }}>
          <input type="checkbox" checked={planOpts[key]} onChange={(e) => setPlanOpts({ ...planOpts, [key]: e.target.checked })} style={{ marginTop: 3, accentColor: C.sage }} />
          <span>{label}{sub && <span style={{ display: "block", fontSize: 12, color: C.sub }}>{sub}</span>}</span>
        </label>
      );
      return (
        <div style={{ background: C.cream, border: `1px solid ${C.clay}`, borderRadius: 14, padding: 18, marginBottom: 16, fontFamily: uiFont }}>
          <p style={{ margin: "0 0 14px", fontSize: 13, color: C.sub, lineHeight: 1.5 }}>
            Builds {activeWeek === "this" ? "this" : "next"} week around what's in your pantry and your top-rated recipes, and plans meals that share ingredients so leftovers like half a bunch of cilantro get used.
          </p>
          <label style={prefLabel(C)}>Which meals?</label>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 14 }}>
            {MEALS.map((m) => (
              <button key={m.id} onClick={() => setPlanOpts({ ...planOpts, meals: { ...planOpts.meals, [m.id]: !planOpts.meals[m.id] } })} style={chip(planOpts.meals[m.id])}>{m.label}</button>
            ))}
          </div>
          {MEALS.filter((m) => planOpts.meals[m.id]).map((m) => (
            <div key={m.id} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10, flexWrap: "wrap" }}>
              <span style={{ fontSize: 14, minWidth: 150 }}>Different {m.label.toLowerCase()}s:</span>
              <button onClick={() => setPlanOpts({ ...planOpts, distinct: { ...planOpts.distinct, [m.id]: Math.max(1, planOpts.distinct[m.id] - 1) } })} style={stepBtn(C)}><Minus size={14} /></button>
              <span style={{ minWidth: 20, textAlign: "center", fontWeight: 600 }}>{planOpts.distinct[m.id]}</span>
              <button onClick={() => setPlanOpts({ ...planOpts, distinct: { ...planOpts.distinct, [m.id]: Math.min(7, planOpts.distinct[m.id] + 1) } })} style={stepBtn(C)}><Plus size={14} /></button>
              <span style={{ fontSize: 12, color: C.sub }}>{planOpts.distinct[m.id] < 7 ? "batches spread across the week" : "a new one every day"}</span>
            </div>
          ))}
          <div style={{ marginTop: 6 }}>
            {toggleRow("usePantry", "Use what's in my pantry", "Favors perishables like meat, produce and dairy")}
            {toggleRow("useFavorites", "Include my favorites", savedIds.length ? "Mixes in 4–5★ saved recipes, skips 1–2★" : "Save and rate recipes to use this")}
            {toggleRow("onlyEmpty", "Only fill empty slots", "Off = replace what's already planned")}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", marginTop: 6 }}>
            <button onClick={planWeek} disabled={!!planBusy || !slotCount} style={{
              display: "flex", alignItems: "center", gap: 7, padding: "10px 18px", borderRadius: 10, border: "none",
              background: planBusy || !slotCount ? C.line : C.clay, color: planBusy || !slotCount ? C.sub : "#fff",
              fontSize: 14, fontWeight: 700, cursor: planBusy ? "wait" : slotCount ? "pointer" : "default",
            }}>
              <Sparkles size={16} /> {planBusy || (slotCount ? `Fill ${slotCount} slot${slotCount > 1 ? "s" : ""}` : "No empty slots")}
            </button>
            {planBusy && <span style={{ fontSize: 12, color: C.sub }}>Takes about 20–30 seconds</span>}
          </div>
          {planError && <div style={{ marginTop: 10, color: "#A6584F", fontSize: 13 }}>{planError}</div>}
        </div>
      );
    })()}

    {/* Plan my week result */}
    {planResult && (
      <div style={{ background: C.tint, border: `1px solid ${C.sage}`, borderRadius: 14, padding: 16, marginBottom: 16, fontFamily: uiFont, fontSize: 14, lineHeight: 1.5 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
          <Sparkles size={16} color={C.sageD} />
          <strong>Planned {planResult.filled} meal{planResult.filled !== 1 ? "s" : ""}</strong>
          <button onClick={() => setPlanResult(null)} title="Dismiss" style={{ marginLeft: "auto", background: "none", border: "none", cursor: "pointer", color: C.sub, display: "flex" }}><X size={16} /></button>
        </div>
        {planResult.summary && <div style={{ marginBottom: 8 }}>{planResult.summary}</div>}
        {planResult.shared.length > 0 && (
          <div style={{ marginBottom: 8 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: C.sageD, textTransform: "uppercase", letterSpacing: .5, marginBottom: 4 }}>Shared ingredients</div>
            {planResult.shared.map((s, i) => <div key={i} style={{ fontSize: 13 }}>• <strong>{s.item}</strong>{s.note ? ` — ${s.note}` : ""}</div>)}
          </div>
        )}
        {planResult.pantryUsed.length > 0 && (
          <div style={{ marginBottom: 8, fontSize: 13 }}><span style={{ color: C.sub }}>From your pantry:</span> {planResult.pantryUsed.join(", ")}</div>
        )}
        {planResult.favoritesUsed.length > 0 && (
          <div style={{ marginBottom: 8, fontSize: 13 }}><span style={{ color: C.sub }}>Favorites:</span> {planResult.favoritesUsed.join(", ")}</div>
        )}
        {(planResult.missed > 0 || planResult.failed.length > 0) && (
          <div style={{ marginBottom: 8, fontSize: 13, color: C.amber }}>
            {planResult.failed.length > 0 && `Couldn't write: ${planResult.failed.join(", ")}. `}
            {planResult.missed > 0 && `${planResult.missed} slot${planResult.missed > 1 ? "s" : ""} left empty — fill from chat or run it again.`}
          </div>
        )}
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 4 }}>
          <button onClick={() => setTab("grocery")} style={{ display: "flex", alignItems: "center", gap: 6, padding: "7px 12px", background: C.sage, color: "#fff", border: "none", borderRadius: 9, fontSize: 13, fontWeight: 600, cursor: "pointer" }}><ShoppingCart size={14} /> See grocery list</button>
          {planUndo && <button onClick={undoPlanWeek} style={{ padding: "7px 12px", background: "transparent", color: C.sub, border: `1px solid ${C.line}`, borderRadius: 9, fontSize: 13, cursor: "pointer" }}>Undo</button>}
        </div>
      </div>
    )}

    {/* Prep plan: pick recipes */}
    {prepOpen && (
      <div style={{ background: C.cream, border: `1px solid ${C.sage}`, borderRadius: 14, padding: 18, marginBottom: 16, fontFamily: uiFont }}>
        <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 4 }}>Prep-day game plan</div>
        <p style={{ margin: "0 0 12px", fontSize: 13, color: C.sub, lineHeight: 1.5 }}>
          Pick what you're cooking today. You'll get one schedule that starts the longest things first, does shared chopping once, and overlaps oven and stove time.
        </p>
        {weekRecipes.length === 0 ? (
          <div style={{ fontSize: 14, color: C.sub }}>Add some recipes to {activeWeek === "next" ? "next" : "this"} week first.</div>
        ) : (
          <>
            <div style={{ display: "grid", gap: 6, marginBottom: 12 }}>
              {weekRecipes.map(({ recipe: r, allCooked }) => {
                const on = prepPick.includes(r.id);
                return (
                  <button key={r.id} onClick={() => setPrepPick((prev) => (on ? prev.filter((x) => x !== r.id) : [...prev, r.id]))} style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 12px", borderRadius: 9, border: `1px solid ${on ? C.sage : C.line}`, background: on ? C.bg : "transparent", cursor: "pointer", textAlign: "left", color: C.ink, fontSize: 14 }}>
                    <span style={{ width: 20, height: 20, borderRadius: 6, flexShrink: 0, border: `2px solid ${on ? C.sage : C.line}`, background: on ? C.sage : "transparent", display: "flex", alignItems: "center", justifyContent: "center" }}>{on && <Check size={13} color="#fff" />}</span>
                    <span style={{ flex: 1 }}>{r.name}</span>
                    <span style={{ fontSize: 12, color: C.sub }}>{allCooked ? "cooked" : `${r.time || "?"} min`}</span>
                  </button>
                );
              })}
            </div>
            {prepError && <div style={{ color: C.danger, fontSize: 13, marginBottom: 10 }}>{prepError}</div>}
            <button onClick={makePrepPlan} disabled={prepBusy || !prepPick.length} style={{ display: "flex", alignItems: "center", gap: 7, padding: "10px 16px", background: prepBusy || !prepPick.length ? C.line : C.sage, color: prepBusy || !prepPick.length ? C.sub : "#fff", border: "none", borderRadius: 10, fontSize: 14, fontWeight: 700, cursor: prepBusy || !prepPick.length ? "default" : "pointer" }}>
              <ClipboardList size={16} /> {prepBusy ? "Building your prep plan…" : `Make my prep plan (${prepPick.length})`}
            </button>
          </>
        )}
      </div>
    )}

    {/* Prep plan: saved schedule */}
    {prepPlan && !prepOpen && (() => {
      const doneCount = prepPlan.steps.filter((_, k) => prepPlan.done?.[k]).length;
      return (
        <div style={{ background: C.cream, border: `1px solid ${C.line}`, borderRadius: 14, padding: isMobile ? 14 : 18, marginBottom: 16, fontFamily: uiFont }}>
          <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 10, marginBottom: 6 }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: 15, display: "flex", alignItems: "center", gap: 7 }}><ClipboardList size={16} color={C.sageD} /> Prep plan</div>
              <div style={{ fontSize: 12.5, color: C.sub, marginTop: 2, display: "flex", alignItems: "center", gap: 5, flexWrap: "wrap" }}>
                <Clock size={12} /> about {fmtDur(prepPlan.total_minutes || 0)} · {doneCount} of {prepPlan.steps.length} steps done
              </div>
            </div>
            <button onClick={() => { if (window.confirm("Clear this prep plan?")) setPrepPlan(null); }} title="Clear prep plan" style={{ background: "none", border: "none", color: C.sub, cursor: "pointer", display: "flex", padding: 4 }}><X size={17} /></button>
          </div>
          <div style={{ fontSize: 13, marginBottom: 8 }}><span style={{ color: C.sub }}>Cooking:</span> {prepPlan.names.join(", ")}</div>
          {prepPlan.summary && <div style={{ fontSize: 14, lineHeight: 1.5, marginBottom: 8 }}>{prepPlan.summary}</div>}
          {prepPlan.equipment?.length > 0 && <div style={{ fontSize: 13, marginBottom: 12 }}><span style={{ color: C.sub }}>Get out:</span> {prepPlan.equipment.join(", ")}</div>}
          <button onClick={startPrepCookMode} style={{ display: "flex", alignItems: "center", gap: 7, padding: "10px 16px", background: C.sage, color: "#fff", border: "none", borderRadius: 10, fontSize: 14, fontWeight: 700, cursor: "pointer", marginBottom: 12 }}>
            <ChefHat size={16} /> {doneCount ? "Continue in cook mode" : "Start cook mode"}
          </button>
          <div style={{ display: "grid", gap: 0, borderTop: `1px solid ${C.line}` }}>
            {prepPlan.steps.map((st, k) => {
              const d = !!prepPlan.done?.[k];
              return (
                <div key={k} style={{ display: "flex", gap: 10, padding: "10px 0", borderBottom: `1px solid ${C.line}`, opacity: d ? .55 : 1 }}>
                  <button onClick={() => togglePrepDone(k)} aria-label={d ? "Mark not done" : "Mark done"} style={{ width: 22, height: 22, marginTop: 1, borderRadius: 6, flexShrink: 0, border: `2px solid ${d ? C.sage : C.line}`, background: d ? C.sage : "transparent", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>{d && <Check size={13} color="#fff" />}</button>
                  <div style={{ width: 38, flexShrink: 0, fontSize: 12, color: C.sub, fontVariantNumeric: "tabular-nums", paddingTop: 3 }}>{fmtAt(st.at)}</div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 14, fontWeight: 600, textDecoration: d ? "line-through" : "none" }}>{st.title}{st.timer ? <span style={{ fontWeight: 400, color: C.clay, fontSize: 12 }}> · ⏱ {fmtDur(st.timer)}</span> : null}</div>
                    <div style={{ fontSize: 13.5, lineHeight: 1.5, color: C.ink }}>{st.text}</div>
                    {st.recipes?.length > 0 && <div style={{ fontSize: 11.5, color: C.sageD, marginTop: 3 }}>{st.recipes.join(" · ")}</div>}
                  </div>
                </div>
              );
            })}
          </div>
          {prepPlan.storage?.length > 0 && (
            <details style={{ marginTop: 12 }}>
              <summary style={{ cursor: "pointer", fontSize: 13.5, fontWeight: 600, color: C.sageD }}>Storing & reheating</summary>
              <div style={{ display: "grid", gap: 6, marginTop: 8 }}>
                {prepPlan.storage.map((x, k) => <div key={k} style={{ fontSize: 13, lineHeight: 1.5 }}><strong>{x.recipe}:</strong> {x.tip}</div>)}
              </div>
            </details>
          )}
        </div>
      );
    })()}

    {/* Chat assistant: a floating button opens it as a panel */}
    {!chatOpen && (
      <button onClick={() => setChatOpen(true)} style={{
        position: "fixed", right: isMobile ? 16 : 28, bottom: isMobile ? "calc(80px + env(safe-area-inset-bottom))" : 28, zIndex: 38,
        display: "flex", alignItems: "center", justifyContent: "center", gap: 8, padding: isMobile ? 0 : "13px 18px", width: isMobile ? 54 : "auto", height: isMobile ? 54 : "auto", borderRadius: 999, border: "none",
        background: C.ink, color: "#fff", fontSize: 14.5, fontWeight: 700, cursor: "pointer", boxShadow: "0 8px 24px rgba(17,24,20,.25)",
      }} aria-label="Ask for a recipe">
        <MessageCircle size={isMobile ? 23 : 18} />{!isMobile && " Ask for a recipe"}
      </button>
    )}
    {chatOpen && <div onClick={() => setChatOpen(false)} style={{ position: "fixed", inset: 0, background: "rgba(17,24,20,.35)", zIndex: 44 }} />}
    <div style={chatOpen ? {
      position: "fixed", zIndex: 45, background: C.cream, display: "flex", flexDirection: "column", overflow: "hidden", boxShadow: "0 20px 50px rgba(17,24,20,.3)",
      ...(isMobile ? { left: 0, right: 0, bottom: 0, height: "82vh", borderRadius: "20px 20px 0 0", paddingBottom: "env(safe-area-inset-bottom)" } : { right: 24, bottom: 24, width: 420, height: "min(640px, calc(100vh - 120px))", borderRadius: 18 }),
    } : { display: "none" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "14px 16px", borderBottom: `1px solid ${C.line}` }}>
        <div style={{ width: 32, height: 32, borderRadius: 10, background: C.tint, display: "flex", alignItems: "center", justifyContent: "center" }}><MessageCircle size={17} color={C.sageD} /></div>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 800, fontSize: 15.5 }}>Ask WeeklyForkast</div>
          <div style={{ fontSize: 12, color: C.sub }}>Knows your pantry and plan</div>
        </div>
        <button onClick={() => setChatOpen(false)} aria-label="Close chat" style={{ background: C.chip, border: "none", borderRadius: 999, width: 32, height: 32, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: C.ink }}><X size={17} /></button>
      </div>

      <div style={{ flex: 1, overflowY: "auto", padding: isMobile ? 12 : 16, display: "flex", flexDirection: "column", gap: 12 }}>
        {chatLog.length === 0 && (
          <div style={{ color: C.sub, fontSize: 14, lineHeight: 1.6 }}>
            Ask for a recipe and I'll suggest one you can drop straight into your week. Try:
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 10 }}>
              {["Something quick with what I have", "A vegetarian dinner for tonight", "Use up my chicken before it goes bad"].map((s) => (
                <button key={s} onClick={() => sendChat(s)} style={{ padding: "6px 12px", borderRadius: 16, border: `1px solid ${C.line}`, background: C.bg, color: C.ink, fontSize: 12.5, cursor: "pointer" }}>{s}</button>
              ))}
            </div>
          </div>
        )}

        {chatLog.map((m, i) => (
          <div key={i} style={{ alignSelf: m.role === "user" ? "flex-end" : "flex-start", maxWidth: "85%" }}>
            <div style={{
              padding: "10px 14px", borderRadius: 14, fontSize: 14, lineHeight: 1.5, whiteSpace: "pre-wrap",
              background: m.role === "user" ? C.sage : C.bg, color: m.role === "user" ? "#fff" : C.ink,
              border: m.role === "user" ? "none" : `1px solid ${C.line}`,
            }}>{m.content}</div>

            {/* recipe cards from assistant */}
            {m.role === "assistant" && m.recipes?.map((r) => (
              <div key={r.id} style={{ marginTop: 8, border: `1px solid ${C.sage}`, borderRadius: 12, padding: "12px 14px", background: C.tint }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 15 }}>{r.name}</div>
                    <div style={{ fontSize: 12, color: C.sub, marginTop: 2 }}>{r.time} min · serves {r.servings} · {(r.tags || []).filter((t) => t !== "dinner").join(", ")}</div>
                  </div>
                  <button onClick={() => setViewRecipe(r)} style={{ fontSize: 12, color: C.sageD, background: "none", border: "none", cursor: "pointer", textDecoration: "underline", flexShrink: 0 }}>view</button>
                </div>
                {addingFor === r.id ? (
                  <div style={{ marginTop: 10 }}>
                    <div style={{ fontSize: 12, color: C.sub, marginBottom: 6 }}>Which meal?</div>
                    <div style={{ display: "flex", gap: 6, marginBottom: 10 }}>
                      {MEALS.map((m) => (
                        <button key={m.id} onClick={() => setAddMeal(m.id)} style={{
                          padding: "5px 12px", borderRadius: 8, fontSize: 12, cursor: "pointer", fontWeight: 500,
                          border: `1px solid ${addMeal === m.id ? C.sage : C.line}`,
                          background: addMeal === m.id ? C.sage : C.cream, color: addMeal === m.id ? "#fff" : C.ink,
                        }}>{m.label}</button>
                      ))}
                    </div>
                    <div style={{ fontSize: 12, color: C.sub, marginBottom: 6 }}>Add {MEALS.find((m) => m.id === addMeal)?.label.toLowerCase()} to which days? <span style={{ opacity: 0.8 }}>(tap all that apply)</span></div>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                      {DAYS.map((d) => {
        const on = pickDays.includes(d);
        const filled = !!plan[d]?.[addMeal];
        return (
          <button key={d} onClick={() => togglePickDay(d)} title={filled ? "Already has a meal — will be replaced" : ""} style={{ padding: "5px 10px", borderRadius: 8, border: `1px solid ${on ? C.sage : C.line}`, background: on ? C.sage : C.cream, color: on ? "#fff" : C.ink, fontSize: 12, fontWeight: on ? 600 : 400, cursor: "pointer" }}>{d.slice(0, 3)}{filled ? " •" : ""}</button>
        );
      })}
    </div>
    <div style={{ display: "flex", gap: 8, marginTop: 10, alignItems: "center", flexWrap: "wrap" }}>
      <button disabled={!pickDays.length} onClick={() => { addRecipeToDays(r, pickDays, addMeal); }} style={{ padding: "7px 14px", borderRadius: 9, border: "none", background: pickDays.length ? C.sage : C.line, color: "#fff", fontSize: 13, fontWeight: 600, cursor: pickDays.length ? "pointer" : "default" }}>{pickDays.length ? `Add to ${pickDays.length} day${pickDays.length > 1 ? "s" : ""}` : "Pick days"}</button>
      <button onClick={() => setPickDays(pickDays.length === DAYS.length ? [] : [...DAYS])} style={{ padding: "5px 10px", borderRadius: 8, border: `1px solid ${C.line}`, background: "transparent", color: C.sub, fontSize: 12, cursor: "pointer" }}>{pickDays.length === DAYS.length ? "clear" : "all week"}</button>
      <button onClick={() => { setPickDays([]); setAddingFor(null); }} style={{ padding: "5px 10px", borderRadius: 8, border: "none", background: "transparent", color: C.sub, fontSize: 12, cursor: "pointer" }}>cancel</button>
                    </div>
                  </div>
                ) : (
                  <div style={{ marginTop: 10, display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <button onClick={() => { setPickDays([]); setAddingFor(r.id); setAddMeal((r.tags || []).includes("breakfast") ? "breakfast" : "dinner"); }} style={{ display: "flex", alignItems: "center", gap: 6, padding: "7px 12px", background: C.sage, color: "#fff", border: "none", borderRadius: 9, fontSize: 13, fontWeight: 600, cursor: "pointer" }}>
                      <CalendarPlus size={14} /> Add to plan
                    </button>
                    <button onClick={() => savedIds.includes(r.id) ? unsaveRecipe(r.id) : saveRecipe(r)} style={{
                      display: "flex", alignItems: "center", gap: 6, padding: "7px 12px", borderRadius: 9, fontSize: 13, fontWeight: 600, cursor: "pointer",
                      background: savedIds.includes(r.id) ? C.sage : "transparent",
                      color: savedIds.includes(r.id) ? "#fff" : C.sageD,
                      border: `1px solid ${savedIds.includes(r.id) ? C.sage : C.line}`,
                    }}>
                      <Bookmark size={14} fill={savedIds.includes(r.id) ? "#fff" : "none"} /> {savedIds.includes(r.id) ? "Saved" : "Save to Recipes"}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        ))}

        {chatBusy && <div style={{ alignSelf: "flex-start", color: C.sub, fontSize: 13, fontStyle: "italic" }}>WeeklyForkast is thinking…</div>}
      </div>

      <div style={{ display: "flex", gap: 8, padding: 12, borderTop: `1px solid ${C.line}` }}>
        <input
          value={chatInput}
          onChange={(e) => setChatInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && sendChat()}
          placeholder="Ask for a recipe…"
          disabled={chatBusy}
          style={{ flex: 1, padding: "10px 14px", borderRadius: 10, border: `1px solid ${C.line}`, fontSize: 14, background: C.bg }}
        />
        <button onClick={() => sendChat()} disabled={chatBusy || !chatInput.trim()} style={{
          display: "flex", alignItems: "center", gap: 6, padding: "10px 18px", background: C.cta, color: C.ctaInk,
          border: "none", borderRadius: 999, cursor: chatBusy ? "wait" : "pointer", fontSize: 14, fontWeight: 800,
          opacity: (chatBusy || !chatInput.trim()) ? .6 : 1,
        }}>
          <Send size={15} /> Send
        </button>
      </div>
    </div>

    {moving && (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, background: C.warnBg, border: `1px solid ${C.clay}`, borderRadius: 10, padding: "10px 14px", marginBottom: 12, fontFamily: uiFont, fontSize: 14 }}>
        <span>Moving a meal — tap where you want it.</span>
        <button onClick={() => setMoving(null)} style={{ background: "none", border: `1px solid ${C.clay}`, color: C.clay, borderRadius: 8, padding: "4px 12px", fontSize: 13, cursor: "pointer", fontWeight: 600 }}>Cancel</button>
      </div>
    )}

    {/* Days in an even grid: two columns on big screens, with a wrap-up tile in the 8th spot */}
    <div style={{ display: "grid", gap: isWide ? 18 : 12, gridTemplateColumns: isWide ? "repeat(2, minmax(0, 1fr))" : "1fr", alignItems: "start" }}>
      {DAYS.map((day, di) => {
        const monday = new Date(); monday.setHours(0, 0, 0, 0);
        monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7) + (activeWeek === "next" ? 7 : 0));
        const date = new Date(monday); date.setDate(monday.getDate() + di);
        const isToday = date.toDateString() === new Date().toDateString();
        const forceOpen = !!(moving || dragDay || (outEdit && outEdit.key.startsWith(day + "|")));
        const isOpen = forceOpen || openDay === day;
        const tagStyle = () => ({ display: "inline-block", width: isMobile ? 74 : 92, flexShrink: 0, fontSize: 13, fontWeight: 600, color: C.sub });
        const iconBtn = { width: 34, height: 34, border: "none", background: "transparent", borderRadius: 9, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: C.sub, flexShrink: 0 };
        return (
        <section key={day} aria-label={day} onMouseEnter={() => setHoverDay(day)} onMouseLeave={() => setHoverDay(null)} style={{
          background: C.cream, borderRadius: 18, overflow: "hidden", transition: "box-shadow .18s, transform .18s",
          boxShadow: !isOpen && hoverDay === day ? "0 10px 28px rgba(24,20,31,.13)" : "0 2px 12px rgba(24,20,31,.06)",
          transform: !isOpen && hoverDay === day && !isMobile ? "translateY(-2px)" : "none",
        }}>
          <button type="button" aria-expanded={isOpen} onClick={() => !forceOpen && setOpenDay(isOpen ? null : day)} style={{
            width: "100%", display: "flex", alignItems: "baseline", gap: 10, padding: isMobile ? "16px 16px 10px" : "20px 22px 12px",
            background: "none", border: "none", textAlign: "left", cursor: forceOpen ? "default" : "pointer", color: C.ink, fontFamily: uiFont,
          }}>
            <h2 style={{ margin: 0, fontSize: isMobile ? 24 : 26, lineHeight: 1.1 }}>{day}</h2>
            <span style={{ fontSize: 14, color: C.sub }}>{date.toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span>
            <span style={{ marginLeft: "auto", alignSelf: "center", display: "flex", alignItems: "center", gap: 8 }}>
              {isToday && <span style={{ fontSize: 12, fontWeight: 800, color: C.ctaInk, background: C.cta, borderRadius: 999, padding: "4px 11px" }}>Today</span>}
              {!forceOpen && <ChevronDown size={20} color={C.sub} style={{ transform: isOpen ? "rotate(180deg)" : "none", transition: "transform .2s" }} />}
            </span>
          </button>
          {!isOpen ? (
            // Closed: a picture of each meal. Tapping anywhere opens the day.
            <div onClick={() => setOpenDay(day)} style={{ cursor: "pointer", padding: isMobile ? "2px 16px 16px" : "2px 22px 20px" }}>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: isMobile ? 8 : 12 }}>
                {MEALS.map((m) => {
                  const entry = plan[day]?.[m.id];
                  const r = entry?.recipeId && recipes.find((x) => x.id === entry.recipeId);
                  const k = entry?.out ? (OUT_KINDS[entry.out] || OUT_KINDS.out) : null;
                  const h = isMobile ? 74 : 92;
                  let pic, name, sub;
                  if (r) {
                    pic = <div style={{ position: "relative", filter: entry.cooked ? "grayscale(.5) opacity(.8)" : "none" }}>{recipePhoto(r, { h, w: "100%", radius: 14 })}</div>;
                    name = r.name; sub = m.label;
                  } else if (k) {
                    const Ic = k.icon;
                    pic = <div style={{ height: h, borderRadius: 14, background: `linear-gradient(140deg, ${k.bg[0]}, ${k.bg[1]})`, display: "flex", alignItems: "center", justifyContent: "center" }}><Ic size={isMobile ? 28 : 34} color={k.fg} strokeWidth={1.8} /></div>;
                    name = entry.note || k.label; sub = m.label;
                  } else {
                    pic = <div style={{ height: h, borderRadius: 14, border: `2px dashed ${C.line}`, display: "flex", alignItems: "center", justifyContent: "center", color: "#B9B5C1" }}><Plus size={isMobile ? 20 : 24} /></div>;
                    name = null; sub = m.label;
                  }
                  return (
                    <div key={m.id} style={{ minWidth: 0 }}>
                      <div style={{ position: "relative" }}>
                        {pic}
                        {entry?.cooked && <span title="Cooked" style={{ position: "absolute", top: 6, right: 6, width: 22, height: 22, borderRadius: 999, background: C.sage, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 1px 3px rgba(0,0,0,.2)" }}><Check size={13} color="#fff" strokeWidth={3} /></span>}
                      </div>
                      <div style={{ fontSize: 12, color: C.sub, marginTop: 7 }}>{sub}</div>
                      <div style={{ fontSize: isMobile ? 13 : 14, lineHeight: 1.25, marginTop: 1, color: name ? (entry?.cooked ? C.sub : C.ink) : "#A4A0AD", fontWeight: name ? 700 : 500,
                        display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{name || "Nothing yet"}</div>
                    </div>
                  );
                })}
              </div>
              {(plan[day]?.snacks || []).length > 0 && (
                <div style={{ fontSize: 13, color: C.sub, marginTop: 12, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  <strong style={{ color: C.ink, fontWeight: 700 }}>Snacks:</strong> {(plan[day].snacks || []).map((sn) => sn.text).join(", ")}
                </div>
              )}
            </div>
          ) : (<>
          <div>
            {MEALS.map((m) => {
              const slotKey = `${day}|${m.id}`;
              const entry = plan[day]?.[m.id];
              const r = entry && recipes.find((x) => x.id === entry.recipeId);
              const isOver = dragOver === slotKey && dragDay !== slotKey;
              const rColor = r ? recipeColors[r.id] : null;
              const isPickedUp = moving === slotKey;
              const isDropTarget = moving && moving !== slotKey;
              const highlight = isOver || isDropTarget;
              const cooked = !!entry?.cooked;
              return (
                <div
                  key={m.id}
                  onDragOver={(e) => { if (dragDay) { e.preventDefault(); setDragOver(slotKey); } }}
                  onDragLeave={() => setDragOver((k) => (k === slotKey ? null : k))}
                  onDrop={(e) => { e.preventDefault(); if (dragDay) moveSlot(dragDay, slotKey); setDragDay(null); setDragOver(null); }}
                  onClick={() => { if (moving) tapSlot(slotKey, !!entry); }}
                  style={{
                    display: "flex", alignItems: "center", gap: isMobile ? 10 : 14, flexWrap: "nowrap",
                    padding: isMobile ? "13px 16px" : "14px 22px", borderTop: `1px solid ${C.line}`,
                    background: highlight ? C.tint : (isPickedUp ? C.warnBg : "transparent"),
                    outline: highlight ? `2px dashed ${C.sage}` : "none", outlineOffset: -4,
                    cursor: isDropTarget ? "pointer" : "default", transition: "background .12s",
                  }}
                >
                  {(() => {
                    const tag = <span style={isMobile ? { ...tagStyle(m.id), width: "auto", minWidth: 64 } : tagStyle(m.id)}>{m.label}</span>;
                    // Marking this slot as eating out / takeout
                    if (outEdit?.key === slotKey) {
                      const chipS = (on) => ({ display: "flex", alignItems: "center", gap: 6, padding: "7px 13px", borderRadius: 999, fontSize: 13.5, fontWeight: 700, cursor: "pointer", border: `1.5px solid ${on ? C.ink : C.line}`, background: on ? C.ink : "transparent", color: on ? "#fff" : C.ink });
                      const save = () => { setSlotOut(day, m.id, outEdit.kind, outEdit.note); setOutEdit(null); };
                      return (
                        <>
                          {!isMobile && tag}
                          <div onClick={(e) => e.stopPropagation()} style={{ flex: 1, minWidth: 0, display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
                            {isMobile && <div style={{ width: "100%" }}>{tag}</div>}
                            {Object.entries(OUT_KINDS).map(([k, v]) => { const Ic = v.icon; return <button key={k} onClick={() => setOutEdit({ ...outEdit, kind: k })} style={chipS(outEdit.kind === k)}><Ic size={15} /> {v.label}</button>; })}
                            <input autoFocus value={outEdit.note} onChange={(e) => setOutEdit({ ...outEdit, note: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter") save(); if (e.key === "Escape") setOutEdit(null); }} placeholder="Where? (optional)" style={{ flex: "1 1 150px", minWidth: 0, padding: "8px 14px", borderRadius: 999, border: `1px solid ${C.line}`, fontSize: 14, background: C.cream }} />
                            <button onClick={save} style={{ padding: "8px 16px", borderRadius: 999, border: "none", background: C.cta, color: C.ctaInk, fontSize: 13.5, fontWeight: 800, cursor: "pointer" }}>Save</button>
                            <button onClick={() => setOutEdit(null)} style={{ padding: "8px 10px", borderRadius: 999, border: "none", background: "transparent", color: C.sub, fontSize: 13.5, cursor: "pointer" }}>Cancel</button>
                          </div>
                        </>
                      );
                    }
                    // An eating-out / takeout slot
                    if (entry?.out) {
                      const k = OUT_KINDS[entry.out] || OUT_KINDS.out;
                      const Ic = k.icon;
                      const iconB = { width: isMobile ? 30 : 34, height: 34, border: "none", background: "transparent", borderRadius: 9, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: C.sub, flexShrink: 0 };
                      return (
                        <>
                          {tag}
                          <div onClick={(e) => { e.stopPropagation(); if (moving) tapSlot(slotKey, true); else setOutEdit({ key: slotKey, kind: entry.out, note: entry.note || "" }); }} style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 12, cursor: "pointer" }}>
                            <div aria-hidden="true" style={{ width: isMobile ? 46 : 52, height: isMobile ? 46 : 52, borderRadius: 12, flexShrink: 0, background: `linear-gradient(140deg, ${k.bg[0]}, ${k.bg[1]})`, display: "flex", alignItems: "center", justifyContent: "center" }}><Ic size={isMobile ? 22 : 24} color={k.fg} strokeWidth={1.8} /></div>
                            <div style={{ minWidth: 0 }}>
                              <div style={{ fontSize: 16, fontWeight: 700 }}>{k.label}</div>
                              <div style={{ fontSize: 13, color: C.sub, marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{entry.note || "No cooking needed"}</div>
                            </div>
                          </div>
                          <div style={{ display: "flex", alignItems: "center", flexShrink: 0 }}>
                            <button onClick={(e) => { e.stopPropagation(); tapSlot(slotKey, true); }} title={isPickedUp ? "Tap a slot to move it here, or tap again to cancel" : "Move to another day"} aria-label="Move" style={{ ...iconB, background: isPickedUp ? C.warn : "transparent", color: isPickedUp ? "#fff" : C.sub }}><GripVertical size={17} /></button>
                            <button onClick={(e) => { e.stopPropagation(); clearSlot(day, m.id); }} title="Clear" aria-label="Clear" style={iconB}><X size={17} /></button>
                          </div>
                        </>
                      );
                    }
                    if (!r) return tag;
                    const actions = (
                      <div style={{ display: "flex", alignItems: "center", gap: 0, flexShrink: 0, marginLeft: "auto" }}>
                        <button
                          onClick={(e) => { e.stopPropagation(); cooked ? uncookRecipe(r.id) : cookMeal(r, slotKey); }}
                          title={cooked ? "Cooked — tap to unmark and put the ingredients back in the pantry" : "Mark cooked — takes one batch out of the pantry (marks every day with this meal)"}
                          style={{ display: "flex", alignItems: "center", gap: 5, height: 32, padding: "0 13px", borderRadius: 999, cursor: "pointer", fontSize: 13, fontWeight: 700, marginRight: 4, whiteSpace: "nowrap",
                            border: `1.5px solid ${cooked ? C.sage : C.ink}`, background: cooked ? C.sage : "transparent", color: cooked ? "#fff" : C.ink }}
                        >
                          {cooked ? <><Check size={14} strokeWidth={3} /> Cooked</> : <><Utensils size={13} /> Mark cooked</>}
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); tapSlot(slotKey, true); }}
                          title={isPickedUp ? "Tap a slot to move it here, or tap again to cancel" : "Move to another day"}
                          aria-label="Move meal"
                          style={{ ...iconBtn, width: isMobile ? 30 : 34, background: isPickedUp ? C.warn : "transparent", color: isPickedUp ? "#fff" : C.sub, touchAction: "manipulation" }}
                        >
                          <GripVertical size={17} />
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); savedIds.includes(r.id) ? unsaveRecipe(r.id) : saveRecipe(r); }}
                          title={savedIds.includes(r.id) ? "Saved to Recipes — tap to remove" : "Save to Recipes"}
                          aria-label={savedIds.includes(r.id) ? "Unsave recipe" : "Save recipe"}
                          style={{ ...iconBtn, width: isMobile ? 30 : 34 }}
                        >
                          <Bookmark size={17} color={savedIds.includes(r.id) ? C.sage : C.sub} fill={savedIds.includes(r.id) ? C.sage : "none"} />
                        </button>
                        <button onClick={(e) => { e.stopPropagation(); clearSlot(day, m.id); }} title="Remove meal" aria-label="Remove meal" style={{ ...iconBtn, width: isMobile ? 30 : 34 }}><X size={17} /></button>
                      </div>
                    );
                    const nameBlock = (
                      <div
                        draggable
                        onDragStart={() => setDragDay(slotKey)}
                        onDragEnd={() => { setDragDay(null); setDragOver(null); }}
                        onClick={(e) => { e.stopPropagation(); if (moving) tapSlot(slotKey, true); else setViewRecipe(r); }}
                        style={{ flex: "1 1 auto", minWidth: 0, cursor: "pointer", opacity: dragDay === slotKey ? .4 : 1, display: "flex", alignItems: "center", gap: 12 }}
                      >
                        <div style={{ position: "relative", flexShrink: 0, filter: cooked ? "grayscale(.6) opacity(.75)" : "none" }}>{recipePhoto(r, { h: isMobile ? 54 : 52, w: isMobile ? 54 : 52, radius: 12 })}</div>
                        <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontSize: 16, fontWeight: 700, letterSpacing: "-0.005em", display: "flex", alignItems: "center", gap: 7, color: cooked ? C.sub : C.ink, textDecoration: cooked ? "line-through" : "none", textDecorationColor: "rgba(24,20,31,.35)" }}>
                          {rColor && <span title="Same color = same batch" style={{ width: 8, height: 8, borderRadius: "50%", background: rColor, flexShrink: 0 }} />}
                          <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: isMobile ? "normal" : "nowrap" }}>{r.name}</span>
                        </div>
                        <div style={{ fontSize: 13, color: C.sub, marginTop: 3 }}>
                          {ratings[r.id] ? <span style={{ color: C.ink, fontWeight: 700 }}>★ {ratings[r.id]} · </span> : null}
                          {r.time} min · {defaultServings === (r.servings || defaultServings) ? `makes ${r.servings}` : `scaled to ${defaultServings}`}
                          {recipeUsage[r.id] > 1 && ` · ${recipeUsage[r.id]} days`}
                        </div>
                        </div>
                      </div>
                    );
                    if (isMobile) return (
                      <div style={{ width: "100%" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                          <span style={{ ...tagStyle(m.id), width: "auto" }}>{m.label}</span>
                          {actions}
                        </div>
                        {nameBlock}
                      </div>
                    );
                    return <><span style={tagStyle(m.id)}>{m.label}</span>{nameBlock}{actions}</>;
                  })()}
                  {r || entry?.out || outEdit?.key === slotKey ? null : (
                    <>
                      <span style={{ flex: 1, color: isDropTarget ? C.sageD : "#A4A0AD", fontSize: 14, fontWeight: isDropTarget ? 600 : 400 }}>
                        {highlight ? "Move here" : "Nothing planned"}
                      </span>
                      {!moving && (
                        <button onClick={(e) => { e.stopPropagation(); setOutEdit({ key: slotKey, kind: "out", note: "" }); }} title="Mark as eating out or takeout" style={{ display: "flex", alignItems: "center", gap: 5, padding: "6px 11px", borderRadius: 999, border: `1.5px solid ${C.line}`, background: "transparent", color: C.sub, fontSize: 12.5, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap", flexShrink: 0 }}>
                          <Store size={14} /> Eating out?
                        </button>
                      )}
                    </>
                  )}
                </div>
              );
            })}
          </div>

          {/* Snacks for this day */}
          <div style={{ display: "flex", alignItems: "center", gap: isMobile ? 10 : 14, flexWrap: "wrap", padding: isMobile ? "12px 16px 14px" : "12px 22px 16px", borderTop: `1px solid ${C.line}` }}>
            <span style={tagStyle("snacks")}>Snacks</span>
            {(plan[day]?.snacks || []).map((sn, i) => (
              <span key={i} style={{ display: "inline-flex", alignItems: "center", gap: 6, background: C.chip, borderRadius: 999, padding: "4px 6px 4px 11px", fontSize: 13 }}>
                {sn.text}
                <button onClick={() => toggleSnackBuy(day, i)} title={sn.buy ? "On grocery list — tap to skip" : "Not on list — tap to add"} aria-label={sn.buy ? "Remove from grocery list" : "Add to grocery list"} style={{
                  display: "flex", alignItems: "center", justifyContent: "center", width: 22, height: 22, borderRadius: 999, border: "none", cursor: "pointer",
                  background: sn.buy ? C.sage : "transparent", color: sn.buy ? "#fff" : C.sub,
                }}>
                  <ShoppingCart size={12} />
                </button>
                <button onClick={() => removeSnack(day, i)} title="Remove snack" aria-label="Remove snack" style={{ background: "none", border: "none", cursor: "pointer", color: C.sub, display: "flex", padding: 2 }}>
                  <X size={13} />
                </button>
              </span>
            ))}
            <div style={{ flex: "1 1 140px", display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
              <input
                value={snackInputs[day] || ""}
                onChange={(e) => setSnackInputs({ ...snackInputs, [day]: e.target.value })}
                onKeyDown={(e) => { if (e.key === "Enter") { addSnack(day, snackInputs[day]); setSnackInputs({ ...snackInputs, [day]: "" }); } }}
                placeholder="Add a snack"
                style={{ flex: 1, minWidth: 0, padding: "7px 2px", border: "none", borderBottom: `1px solid transparent`, fontSize: 14, background: "transparent", color: C.ink, outline: "none" }}
              />
              {(snackInputs[day] || "").trim() && (
                <button onClick={() => { addSnack(day, snackInputs[day]); setSnackInputs({ ...snackInputs, [day]: "" }); }} aria-label="Add snack" style={{ width: 30, height: 30, borderRadius: 999, border: "none", background: C.sage, color: "#fff", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><Plus size={16} /></button>
              )}
            </div>
          </div>
          </>)}
        </section>
        );
      })}

      {/* Wrap-up tile: the week in numbers, the grocery list, and archiving */}
      {(() => {
        const slots = DAYS.flatMap((d) => MEALS.map((m) => plan[d]?.[m.id]).filter(Boolean));
        const planned = slots.filter((x) => x.recipeId).length;
        const cookedN = slots.filter((x) => x.cooked).length;
        const outN = slots.filter((x) => x.out).length;
        const open = DAYS.length * MEALS.length - slots.length;
        const stat = (n, label) => (
          <div style={{ background: C.bg, borderRadius: 14, padding: isMobile ? "12px 12px" : "14px 16px", minWidth: 0 }}>
            <div style={{ fontFamily: displayFont, fontSize: isMobile ? 28 : 32, lineHeight: 1 }}>{n}</div>
            <div style={{ fontSize: 13, color: C.sub, marginTop: 4 }}>{label}</div>
          </div>
        );
        const outline = { display: "flex", alignItems: "center", gap: 7, padding: "10px 16px", background: "transparent", color: C.ink, border: `1.5px solid ${C.ink}`, borderRadius: 999, cursor: "pointer", fontSize: 14, fontWeight: 700 };
        return (
          <section aria-label="Week wrap-up" style={{ background: C.cream, borderRadius: 18, boxShadow: "0 2px 12px rgba(24,20,31,.06)", padding: isMobile ? 16 : 22, display: "flex", flexDirection: "column", gap: 16 }}>
            <h2 style={{ margin: 0, fontSize: isMobile ? 24 : 26, lineHeight: 1.1 }}>Week at a glance</h2>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 10 }}>
              {stat(planned, `meal${planned !== 1 ? "s" : ""} planned`)}
              {stat(cookedN, "cooked")}
              {stat(outN, "eating out or takeout")}
              {stat(open, `open slot${open !== 1 ? "s" : ""}`)}
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: "auto" }}>
              <button onClick={() => setTab("grocery")} style={outline}><ShoppingCart size={15} /> Grocery list{totalNeeded ? ` (${totalNeeded})` : ""}</button>
              <button onClick={archiveWeek} disabled={planIsEmpty()} style={{ ...outline, opacity: planIsEmpty() ? .45 : 1, cursor: planIsEmpty() ? "default" : "pointer" }}>
                <Archive size={15} /> Archive {activeWeek === "this" ? "this week" : "next week"}
              </button>
              {archives.length > 0 && (
                <button onClick={() => setShowArchives((v) => !v)} style={{ ...outline, border: "none", padding: "10px 8px", textDecoration: "underline" }}>
                  Past weeks ({archives.length})
                  <ChevronDown size={15} style={{ transform: showArchives ? "rotate(180deg)" : "none", transition: "transform .15s" }} />
                </button>
              )}
            </div>
          </section>
        );
      })()}
    </div>

    {/* Past weeks */}
    <div style={{ marginTop: 20, fontFamily: uiFont }}>

      {showArchives && archives.length > 0 && (
        <div style={{ marginTop: 12, display: "grid", gap: 8 }}>
          {archives.map((a) => {
            const mealCount = Object.values(a.plan || {}).reduce((n, dp) => n + Object.keys(dp || {}).length, 0);
            return (
              <div key={a.id} style={{ background: C.cream, border: `1px solid ${C.line}`, borderRadius: 12, padding: "12px 16px", display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                <div style={{ flex: "1 1 180px" }}>
                  <div style={{ fontSize: 15, fontWeight: 600 }}>{a.label}</div>
                  <div style={{ fontSize: 12.5, color: C.sub, marginTop: 2 }}>{mealCount} meals · {(a.grocery || []).length} grocery items</div>
                </div>
                <button onClick={() => reloadArchive(a.id)} style={{
                  display: "flex", alignItems: "center", gap: 6, padding: "7px 14px", background: C.sage, color: "#fff",
                  border: "none", borderRadius: 9, fontSize: 13, fontWeight: 600, cursor: "pointer",
                }}><RefreshCw size={14} /> Load into this week</button>
                <button onClick={() => deleteArchive(a.id)} title="Delete archived week" style={{ background: "none", border: "none", cursor: "pointer", color: C.sub, display: "flex" }}>
                  <Trash2 size={17} />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  </div>
  );
}
