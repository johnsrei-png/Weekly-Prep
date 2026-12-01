import React from "react";
import { ShoppingCart, Plus, X, Check, Download, RefreshCw, Send, DollarSign, GitMerge, Eraser } from "lucide-react";
import { CAT_ORDER, CAT_LABEL } from "../lib/constants.js";
import { norm, fmtNeed } from "../lib/units.js";
import { C, uiFont, displayFont } from "../theme.js";
import { useKitchen } from "../state/KitchenContext.js";

// Grocery List tab.
export default function GroceryTab() {
  const {
    isMobile, isWide, recipes, checked, gMergeFrom, setGMergeFrom,
    extras, extraInput, setExtraInput, costEstimate, costEstimating, costError,
    setShopMode, setShopChecked, groceryList, totalNeeded, toggleCheck, addExtra,
    toggleExtraDone, toggleExtraRecurring, removeExtra, takeOffItem, mergeGroceryInto, unmergeGrocery,
    mergedSources, estimateCost, exportList, shareList, pantryOnList, clearedCount, clearGroceryList, restoreGroceryList,
  } = useKitchen();
  return (

  <div>
    <div style={{ marginBottom: 18 }}>
      <h1 style={{ margin: 0, fontSize: isMobile ? 40 : 48, lineHeight: 1 }}>Grocery list</h1>
      <div style={{ fontSize: 15, color: C.sub, marginTop: 8 }}>{totalNeeded ? `${totalNeeded} item${totalNeeded !== 1 ? "s" : ""} · ${pantryOnList ? "your pantry is already subtracted" : "pantry not subtracted (turned off on the Pantry tab)"}` : clearedCount ? "List cleared" : "Nothing to buy for your recipes yet"}</div>
      {clearedCount > 0 && (
        <div style={{ fontSize: 14, color: C.sub, marginTop: 6 }}>
          {clearedCount} item{clearedCount !== 1 ? "s" : ""} cleared. They come back if a new meal needs more.{" "}
          <button onClick={restoreGroceryList} style={{ background: "none", border: "none", padding: 0, color: C.ink, fontSize: 14, fontWeight: 700, textDecoration: "underline", cursor: "pointer" }}>Bring them back</button>
        </div>
      )}
    </div>
    {totalNeeded === 0 ? (
      <div style={{ background: C.cream, borderRadius: 18, boxShadow: "0 2px 12px rgba(24,20,31,.06)", textAlign: "center", padding: "36px 20px", color: C.sub, marginBottom: 24 }}>
        <ShoppingCart size={34} color={C.sage} strokeWidth={1.6} />
        <p style={{ fontSize: 16, color: C.ink, fontWeight: 700, margin: "10px 0 4px" }}>You're all set</p>
        <p style={{ fontSize: 14, margin: 0 }}>{clearedCount ? "New items show up here as you plan more meals." : "Plan some meals, or add extras below."}</p>
      </div>
    ) : (
      <>
        {(() => {
          const outline = { display: "flex", alignItems: "center", gap: 7, padding: "10px 16px", background: "transparent", color: C.ink, border: `1.5px solid ${C.ink}`, borderRadius: 999, cursor: "pointer", fontSize: 14, fontWeight: 700 };
          return (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 20 }}>
              <button onClick={() => { setShopChecked({}); setShopMode(true); }} style={{ display: "flex", alignItems: "center", gap: 8, padding: "11px 20px", background: C.cta, color: C.ctaInk, border: "none", borderRadius: 999, cursor: "pointer", fontSize: 15, fontWeight: 800 }}>
                <ShoppingCart size={17} /> Start shopping
              </button>
              <button onClick={shareList} style={outline}><Send size={15} /> Text list</button>
              <button onClick={estimateCost} disabled={costEstimating} style={{ ...outline, opacity: costEstimating ? .6 : 1, cursor: costEstimating ? "wait" : "pointer" }}><DollarSign size={15} /> {costEstimating ? "Estimating…" : "Estimate cost"}</button>
              <button onClick={exportList} style={outline}><Download size={15} /> Export</button>
              <button onClick={() => { if (window.confirm("Clear the grocery list? Checked-off and one-time extras are removed too. Items come back only if a new meal needs more.")) clearGroceryList(); }} style={outline}><Eraser size={15} /> Clear list</button>
            </div>
          );
        })()}
        {costError && <div style={{ fontFamily: uiFont, fontSize: 13, color: C.danger, marginBottom: 14 }}>Couldn't estimate: {costError}</div>}
        {costEstimate !== null && (
          <div style={{ display: "flex", alignItems: "baseline", gap: 10, background: C.sage, color: "#fff", borderRadius: 18, padding: "16px 20px", marginBottom: 20, flexWrap: "wrap" }}>
            <span style={{ fontFamily: displayFont, fontSize: 34, lineHeight: 1 }}>≈ ${costEstimate.toFixed(2)}</span>
            <span style={{ fontSize: 13, color: "rgba(255,255,255,.8)" }}>rough estimate · average US prices, not your store or current sales</span>
          </div>
        )}
        {gMergeFrom && (
          <div style={{ display: "flex", alignItems: "center", gap: 10, background: C.tint, border: `1px solid ${C.sage}`, borderRadius: 12, padding: "10px 14px", marginBottom: 14, fontFamily: uiFont, fontSize: 14 }}>
            <GitMerge size={16} color={C.sageD} />
            <span style={{ flex: 1 }}>Tap the item to combine <strong>{gMergeFrom.item}</strong> into</span>
            <button onClick={() => setGMergeFrom(null)} style={{ background: "none", border: "none", color: C.sub, fontSize: 13, cursor: "pointer", textDecoration: "underline" }}>cancel</button>
          </div>
        )}
        <div style={isWide ? { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(400px, 1fr))", gap: "0 24px", alignItems: "start" } : undefined}>
        {CAT_ORDER.map((cat) => {
          const arr = groceryList[cat];
          if (!arr?.length) return null;
          return (
            <div key={cat} style={{ marginBottom: 24 }}>
              <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginBottom: 10 }}><h2 style={{ margin: 0, fontSize: isMobile ? 24 : 26, lineHeight: 1.1 }}>{CAT_LABEL[cat]}</h2><span style={{ fontSize: 14, color: C.sub }}>{arr.length}</span></div>
              <div style={{ background: C.cream, borderRadius: 18, boxShadow: "0 2px 12px rgba(24,20,31,.06)", overflow: "hidden" }}>
                {arr.map((n, i) => {
                  const key = norm(n.item) + n.unit;
                  const done = checked[key];
                  const isSource = gMergeFrom && norm(gMergeFrom.item) === norm(n.item);
                  const canTarget = gMergeFrom && !isSource && !n.isSnack;
                  const sources = mergedSources[norm(n.item)] || [];
                  return (
                    <div key={key} onClick={() => {
                      if (gMergeFrom) { if (canTarget) mergeGroceryInto(gMergeFrom, n); else if (isSource) setGMergeFrom(null); return; }
                      toggleCheck(key);
                    }} style={{ display: "flex", alignItems: "center", gap: 12, padding: isMobile ? "13px 14px" : "14px 18px", borderTop: i ? `1px solid ${C.line}` : "none", cursor: gMergeFrom && !canTarget && !isSource ? "default" : "pointer", background: isSource ? C.tint : canTarget ? "#FCFBFD" : "transparent", opacity: gMergeFrom && !canTarget && !isSource ? 0.5 : 1 }}>
                      <div style={{ width: 24, height: 24, borderRadius: 999, flexShrink: 0, border: `2px solid ${done ? C.sage : "#C9C6D0"}`, background: done ? C.sage : "transparent", display: "flex", alignItems: "center", justifyContent: "center" }}>{done && <Check size={14} color="#fff" strokeWidth={3} />}</div>
                      <span style={{ flex: 1, minWidth: 0, fontSize: 15.5, textDecoration: done ? "line-through" : "none", color: done ? C.sub : C.ink }}>
                        {n.isSnack ? n.item : <><span style={{ fontWeight: 700 }}>{n.item}</span> <span style={{ color: C.sub }}>{fmtNeed(n)}</span></>}
                        {sources.length > 0 && (
                          <span style={{ display: "block", fontSize: 12, color: C.sub, marginTop: 2, textDecoration: "none" }}>
                            includes {sources.map((sk, si) => (
                              <span key={sk}>{si ? ", " : ""}{sk}<button onClick={(e) => { e.stopPropagation(); unmergeGrocery(sk); }} title={`Split ${sk} back out`} style={{ background: "none", border: "none", padding: "0 2px", marginLeft: 2, color: C.sub, cursor: "pointer", fontSize: 12, verticalAlign: "baseline" }}>✕</button></span>
                            ))}
                          </span>
                        )}
                      </span>
                      {!n.isSnack && !gMergeFrom && (
                        <button onClick={(e) => { e.stopPropagation(); setGMergeFrom(n); }} title="Merge this into another item" aria-label="Merge into another item" style={{ flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", width: 32, height: 32, background: "transparent", border: "none", borderRadius: 999, color: C.sub, cursor: "pointer" }}>
                          <GitMerge size={16} />
                        </button>
                      )}
                      <button onClick={(e) => { e.stopPropagation(); takeOffItem(n); }} title="I already have this — take it off and add to pantry" style={{ flexShrink: 0, display: "flex", alignItems: "center", gap: 4, padding: "6px 12px", background: "transparent", border: `1.5px solid ${C.line}`, borderRadius: 999, color: C.ink, fontSize: 12.5, cursor: "pointer", fontWeight: 700, whiteSpace: "nowrap" }}>
                        Have it
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
        </div>
      </>
    )}

    {/* Extras — non-pantry add-ons */}
    <div style={{ marginBottom: 24 }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginBottom: 10 }}><h2 style={{ margin: 0, fontSize: isMobile ? 24 : 26, lineHeight: 1.1 }}>Extras</h2><span style={{ fontSize: 14, color: C.sub }}>paper towels, coffee, anything else</span></div>
      {extras.length > 0 && (
        <div style={{ background: C.cream, borderRadius: 18, boxShadow: "0 2px 12px rgba(24,20,31,.06)", overflow: "hidden", marginBottom: 10 }}>
          {extras.map((x, i) => (
            <div key={x.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: isMobile ? "13px 14px" : "14px 18px", borderTop: i ? `1px solid ${C.line}` : "none" }}>
              <div onClick={() => toggleExtraDone(x.id)} style={{ width: 24, height: 24, borderRadius: 999, flexShrink: 0, cursor: "pointer", border: `2px solid ${x.done ? C.sage : "#C9C6D0"}`, background: x.done ? C.sage : "transparent", display: "flex", alignItems: "center", justifyContent: "center" }}>{x.done && <Check size={14} color="#fff" strokeWidth={3} />}</div>
              <span onClick={() => toggleExtraDone(x.id)} style={{ flex: 1, fontSize: 15.5, fontWeight: 600, cursor: "pointer", textDecoration: x.done ? "line-through" : "none", color: x.done ? C.sub : C.ink }}>{x.text}</span>
              <button onClick={() => toggleExtraRecurring(x.id)} title={x.recurring ? "Recurring — kept each week. Tap to make one-time." : "One-time — clears next week. Tap to keep weekly."} style={{
                flexShrink: 0, display: "flex", alignItems: "center", gap: 4, padding: "6px 11px", borderRadius: 999, fontSize: 12.5, fontWeight: 700, cursor: "pointer",
                border: `1.5px solid ${x.recurring ? C.sage : C.line}`, background: x.recurring ? C.sage : "transparent", color: x.recurring ? "#fff" : C.ink,
              }}>
                <RefreshCw size={12} /> {x.recurring ? "weekly" : "one-time"}
              </button>
              <button onClick={() => removeExtra(x.id)} title="Remove" style={{ background: "none", border: "none", cursor: "pointer", color: C.sub, display: "flex", padding: 2, flexShrink: 0 }}><X size={16} /></button>
            </div>
          ))}
        </div>
      )}
      <div style={{ display: "flex", gap: 8, fontFamily: uiFont }}>
        <input
          value={extraInput}
          onChange={(e) => setExtraInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && addExtra(extraInput)}
          placeholder="Add an item"
          style={{ flex: 1, minWidth: 0, padding: "12px 18px", borderRadius: 999, border: `1px solid ${C.line}`, fontSize: 15, background: C.cream }}
        />
        <button onClick={() => addExtra(extraInput)} disabled={!extraInput.trim()} style={{
          display: "flex", alignItems: "center", gap: 6, padding: "12px 18px", borderRadius: 999, border: "none",
          background: extraInput.trim() ? C.ink : C.line, color: extraInput.trim() ? "#fff" : C.sub,
          fontSize: 14.5, fontWeight: 700, cursor: extraInput.trim() ? "pointer" : "default",
        }}><Plus size={16} /> Add</button>
      </div>
    </div>
  </div>
  );
}
