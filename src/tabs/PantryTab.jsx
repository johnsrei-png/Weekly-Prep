import React from "react";
import { Package, Plus, X, Check, Trash2, Minus, Camera, GitMerge, Search } from "lucide-react";
import Empty from "../components/Empty.jsx";
import { CAT_LABEL } from "../lib/constants.js";
import { norm, fmtQty } from "../lib/units.js";
import { C, uiFont, displayFont, inp } from "../theme.js";
import { useKitchen } from "../state/KitchenContext.js";

// Pantry tab: items, receipt scanning, duplicates.
export default function PantryTab() {
  const {
    isMobile, isWide, inventory, newInv, setNewInv, showSuggest,
    setShowSuggest, dupGroups, setDupGroups, dupLoading, dupError, setDupError,
    mergeFrom, setMergeFrom, pantrySearch, setPantrySearch, receiptParsing, receiptError,
    receiptItems, itemSuggestions, lowStock, addInventory, pickSuggestion, parseReceiptFile,
    toggleReceiptItem, editReceiptItem, cancelReceipt, confirmReceipt, adjustInv, removeInventory,
    mergeInventory, findDuplicates, setDupKeep, combineDupGroup, dismissDupGroup, pantryOnList, setPantryOnList,
  } = useKitchen();
  return (

  <div>
    <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 12, flexWrap: "wrap", marginBottom: 20 }}>
      <div>
        <h1 style={{ margin: 0, fontSize: isMobile ? 40 : 48, lineHeight: 1 }}>Pantry</h1>
        <div style={{ fontSize: 15, color: C.sub, marginTop: 8 }}>{inventory.length} item{inventory.length !== 1 ? "s" : ""}{lowStock.length ? ` · ${lowStock.length} running low` : ""}</div>
      </div>
      <label style={{
        display: "inline-flex", alignItems: "center", gap: 8, padding: "11px 20px", borderRadius: 999,
        background: receiptParsing ? C.line : C.cta, color: receiptParsing ? C.sub : C.ctaInk, fontSize: 15, fontWeight: 800,
        cursor: receiptParsing ? "default" : "pointer",
      }}>
        <Camera size={17} /> {receiptParsing ? "Reading receipt…" : "Scan a receipt"}
        <input type="file" accept="image/*" disabled={receiptParsing}
          onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; parseReceiptFile(f); }}
          style={{ display: "none" }} />
      </label>
    </div>

    {/* Whether the grocery list takes what's in the pantry into account */}
    <div style={{ display: "flex", alignItems: "center", gap: 14, background: C.cream, borderRadius: 18, boxShadow: "0 2px 12px rgba(24,20,31,.06)", padding: isMobile ? "14px 16px" : "16px 20px", marginBottom: 18 }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div id="pantry-on-list" style={{ fontSize: 15.5, fontWeight: 700 }}>Subtract pantry from grocery list</div>
        <div style={{ fontSize: 13.5, color: C.sub, marginTop: 3, lineHeight: 1.4 }}>
          {pantryOnList ? "On: things you already have are left off the list." : "Off: the list shows everything your meals need, even if it's in the pantry."}
        </div>
      </div>
      <button role="switch" aria-checked={pantryOnList} aria-labelledby="pantry-on-list" onClick={() => setPantryOnList(!pantryOnList)} style={{
        flexShrink: 0, width: 52, height: 30, borderRadius: 999, border: "none", padding: 3, cursor: "pointer",
        background: pantryOnList ? C.sage : "#C9C6D0", display: "flex", justifyContent: pantryOnList ? "flex-end" : "flex-start", transition: "background .15s",
      }}>
        <span style={{ width: 24, height: 24, borderRadius: 999, background: "#fff", boxShadow: "0 1px 3px rgba(0,0,0,.25)" }} />
      </button>
    </div>

    <div style={isWide ? { display: "grid", gridTemplateColumns: "400px minmax(0, 1fr)", gap: 32, alignItems: "start" } : undefined}>
    <div style={isWide ? { position: "sticky", top: 84 } : undefined}>
    {/* Receipt review (only while there's something to review) */}
    <div style={receiptItems || receiptError ? { background: C.cream, borderRadius: 18, boxShadow: "0 2px 12px rgba(24,20,31,.06)", padding: isMobile ? 14 : 18, marginBottom: 18 } : { display: "none" }}>
      {receiptItems && <div style={{ fontFamily: displayFont, fontSize: 24, lineHeight: 1.1, marginBottom: 4 }}>From your receipt</div>}
      {receiptError && <div style={{ color: C.danger, fontSize: 14 }}>Couldn't read that receipt: {receiptError}</div>}

      {/* Review parsed items */}
      {receiptItems && (
        <div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10, flexWrap: "wrap", gap: 8 }}>
            <span style={{ fontSize: 13, color: C.sub }}>{receiptItems.filter((i) => i.include).length} of {receiptItems.length} selected · uncheck any you don't want, edit as needed{receiptItems.some((i) => i.include && i.match && i.combine) ? ` · ${receiptItems.filter((i) => i.include && i.match && i.combine).length} will combine with pantry items` : ""}</span>
          </div>
          <div style={{ display: "grid", gap: 6, marginBottom: 12 }}>
            {receiptItems.map((it, idx) => (
              <div key={idx} style={{ display: "flex", alignItems: isMobile ? "flex-start" : "center", gap: 8, background: it.include ? C.bg : "transparent", border: `1px solid ${C.line}`, borderRadius: 9, padding: "8px 10px", opacity: it.include ? 1 : .55 }}>
                <button onClick={() => toggleReceiptItem(idx)} style={{ width: 22, height: 22, borderRadius: 6, flexShrink: 0, marginTop: isMobile ? 2 : 0, border: `2px solid ${it.include ? C.sage : C.line}`, background: it.include ? C.sage : "transparent", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
                  {it.include && <Check size={14} color="#fff" />}
                </button>
                <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: "flex", flexDirection: isMobile ? "column" : "row", gap: 6, minWidth: 0 }}>
                  <input value={it.item} onChange={(e) => editReceiptItem(idx, "item", e.target.value)} placeholder="item" style={{ flex: isMobile ? "1 1 auto" : "2 1 100px", width: isMobile ? "100%" : "auto", padding: "7px 9px", borderRadius: 7, border: `1px solid ${C.line}`, fontSize: 13, background: C.cream }} />
                  <div style={{ display: "flex", gap: 6 }}>
                    <input value={it.qty} onChange={(e) => editReceiptItem(idx, "qty", e.target.value)} placeholder="qty" style={{ flex: isMobile ? "1 1 0" : "0 1 50px", width: isMobile ? "auto" : undefined, padding: "7px 9px", borderRadius: 7, border: `1px solid ${C.line}`, fontSize: 13, background: C.cream, minWidth: 0 }} />
                    <select value={it.unit} onChange={(e) => editReceiptItem(idx, "unit", e.target.value)} style={{ flex: isMobile ? "1 1 0" : "0 1 74px", width: isMobile ? "auto" : undefined, padding: "7px 6px", borderRadius: 7, border: `1px solid ${C.line}`, fontSize: 13, background: C.cream, minWidth: 0 }}>
                      {["", "oz", "lb", "g", "kg", "cup", "can", "bunch", "head", "pint", "bag"].map((u) => <option key={u || "each"} value={u}>{u || "each"}</option>)}
                    </select>
                  </div>
                </div>
                {it.match && it.include && (() => {
                  const have = inventory.find((inv) => norm(inv.item) === norm(it.match));
                  const pill = (on) => ({ padding: "4px 10px", borderRadius: 999, fontSize: 12, cursor: "pointer", border: `1px solid ${on ? C.sage : C.line}`, background: on ? C.sage : "transparent", color: on ? "#fff" : C.ink, fontWeight: on ? 600 : 400 });
                  return (
                    <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 6, marginTop: 7, fontSize: 12, color: C.sub }}>
                      <span>Same as <b style={{ color: C.ink }}>{it.match}</b>{have ? ` (${fmtQty(parseFloat(have.qty) || 0)}${have.unit ? " " + have.unit : ""})` : ""} in your pantry?</span>
                      <button onClick={() => editReceiptItem(idx, "combine", true)} style={pill(it.combine)}>Combine</button>
                      <button onClick={() => editReceiptItem(idx, "combine", false)} style={pill(!it.combine)}>Keep separate</button>
                    </div>
                  );
                })()}
                </div>
              </div>
            ))}
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button onClick={confirmReceipt} style={{ display: "flex", alignItems: "center", gap: 6, padding: "11px 20px", background: C.cta, color: C.ctaInk, border: "none", borderRadius: 999, fontSize: 15, fontWeight: 800, cursor: "pointer" }}>
              <Plus size={16} /> Add to pantry
            </button>
            <button onClick={cancelReceipt} style={{ padding: "11px 18px", background: "transparent", color: C.ink, border: `1.5px solid ${C.ink}`, borderRadius: 999, fontSize: 14, fontWeight: 700, cursor: "pointer" }}>Cancel</button>
          </div>
        </div>
      )}
    </div>

    <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 8 }}>Add an item</div>
    <div style={{ display: "flex", gap: 8, marginBottom: 24, flexWrap: "wrap", alignItems: "center" }}>
      <div style={{ position: "relative", flex: isMobile || isWide ? "1 1 100%" : "2 1 150px" }}>
        <input
          placeholder="Item (e.g. olive oil)"
          value={newInv.item}
          onChange={(e) => { setNewInv({ ...newInv, item: e.target.value }); setShowSuggest(true); }}
          onFocus={() => setShowSuggest(true)}
          onBlur={() => setTimeout(() => setShowSuggest(false), 150)}
          onKeyDown={(e) => { if (e.key === "Enter") addInventory(); if (e.key === "Escape") setShowSuggest(false); }}
          style={{ ...inp(C, "1 1 100%"), width: "100%" }}
        />
        {showSuggest && itemSuggestions.length > 0 && (
          <div style={{ position: "absolute", top: "calc(100% + 4px)", left: 0, right: 0, background: C.cream, border: `1px solid ${C.line}`, borderRadius: 10, zIndex: 40, overflow: "hidden", boxShadow: "0 8px 24px rgba(17,24,20,.12)", maxHeight: 260, overflowY: "auto" }}>
            {itemSuggestions.map((it) => (
              <div key={it.name} onMouseDown={(e) => { e.preventDefault(); pickSuggestion(it); }} style={{ padding: "9px 12px", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, borderBottom: `1px solid ${C.bg}` }}
                onMouseEnter={(e) => (e.currentTarget.style.background = C.chip)}
                onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}>
                <span style={{ fontSize: 14 }}>{it.name}</span>
                <span style={{ fontSize: 11, color: C.sub }}>{CAT_LABEL[it.cat] || it.cat}{it.unit ? ` · ${it.unit}` : ""}</span>
              </div>
            ))}
          </div>
        )}
      </div>
      <input placeholder="Qty" value={newInv.qty} onChange={(e) => setNewInv({ ...newInv, qty: e.target.value })} onKeyDown={(e) => e.key === "Enter" && addInventory()} style={inp(C, isMobile || isWide ? "1 1 60px" : "0 1 60px")} />
      <select value={newInv.unit} onChange={(e) => setNewInv({ ...newInv, unit: e.target.value })} style={inp(C, isMobile || isWide ? "1 1 80px" : "0 1 90px")}>
        {["oz", "lb", "g", "kg", "cup", "tbsp", "tsp", "can", "clove", "bunch", "head", "pint", "bag", "scoop", "each"].map((u) => <option key={u} value={u === "each" ? "" : u}>{u}</option>)}
      </select>
      <input placeholder="Low at" value={newInv.lowAt} onChange={(e) => setNewInv({ ...newInv, lowAt: e.target.value })} onKeyDown={(e) => e.key === "Enter" && addInventory()} style={inp(C, isMobile || isWide ? "1 1 70px" : "0 1 70px")} title="Warn when quantity drops to this" />
      <button onClick={addInventory} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6, padding: "12px 20px", background: C.ink, color: "#fff", border: "none", borderRadius: 999, cursor: "pointer", fontSize: 14.5, fontWeight: 700, flex: isMobile || isWide ? "1 1 100%" : "0 0 auto" }}><Plus size={16} /> Add</button>
    </div>

    </div>
    <div>
    {inventory.length === 0 ? (
      <Empty C={C} icon={Package} title="Your pantry is empty." sub="Add staples like oil, rice, or spices you keep on hand." />
    ) : (
      <>
        {inventory.length > 1 && (
          <div style={{ marginBottom: 10, fontFamily: uiFont }}>
            {dupGroups === null ? (
              <button onClick={findDuplicates} disabled={dupLoading} style={{ display: "flex", alignItems: "center", gap: 6, padding: "9px 15px", background: "transparent", color: dupLoading ? C.sub : C.ink, border: `1.5px solid ${dupLoading ? C.line : C.ink}`, borderRadius: 999, fontSize: 13.5, fontWeight: 700, cursor: dupLoading ? "default" : "pointer" }}>
                <Search size={14} /> {dupLoading ? "Checking for duplicates…" : "Find duplicates"}
              </button>
            ) : (
              <div style={{ background: C.cream, border: `1px solid ${C.line}`, borderRadius: 12, padding: "12px 14px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: dupGroups.length ? 10 : 0 }}>
                  <strong style={{ fontSize: 14 }}>{dupGroups.length ? `Possible duplicates (${dupGroups.length})` : "No duplicates found 👍"}</strong>
                  <button onClick={() => { setDupGroups(null); setDupError(""); }} style={{ background: "none", border: "none", color: C.sub, cursor: "pointer", display: "flex", padding: 4 }} title="Close"><X size={16} /></button>
                </div>
                {dupError && <div style={{ color: C.danger, fontSize: 12, marginBottom: 8 }}>{dupError}</div>}
                {dupGroups.length > 0 && <div style={{ fontSize: 12, color: C.sub, marginBottom: 10 }}>Pick the name to keep. Combining adds the amounts together.</div>}
                <div style={{ display: "grid", gap: 8 }}>
                  {dupGroups.map((g, gi) => (
                    <div key={g.items.join("|")} style={{ background: C.bg, border: `1px solid ${C.line}`, borderRadius: 9, padding: "9px 11px" }}>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 8 }}>
                        {[...new Set(g.items)].map((name) => {
                          const rows = inventory.filter((inv) => norm(inv.item) === norm(name));
                          const amt = rows.map((r) => `${fmtQty(parseFloat(r.qty) || 0)}${r.unit ? " " + r.unit : ""}`).join(" + ");
                          const on = norm(g.keep) === norm(name);
                          return (
                            <button key={name} onClick={() => setDupKeep(gi, name)} title="Keep this name" style={{ padding: "5px 10px", borderRadius: 999, fontSize: 13, cursor: "pointer", border: `1px solid ${on ? C.sage : C.line}`, background: on ? C.sage : C.cream, color: on ? "#fff" : C.ink, fontWeight: on ? 600 : 400 }}>
                              {on && <Check size={12} style={{ marginRight: 4, verticalAlign: "-1px" }} />}{name}{amt ? <span style={{ opacity: .75, fontWeight: 400 }}> · {amt}</span> : null}
                            </button>
                          );
                        })}
                      </div>
                      <div style={{ display: "flex", gap: 6 }}>
                        <button onClick={() => combineDupGroup(gi)} style={{ padding: "5px 12px", background: C.sage, color: "#fff", border: "none", borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: "pointer" }}>Combine</button>
                        <button onClick={() => dismissDupGroup(gi)} style={{ padding: "5px 12px", background: "transparent", color: C.sub, border: `1px solid ${C.line}`, borderRadius: 8, fontSize: 13, cursor: "pointer" }}>Not the same</button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
        {mergeFrom !== null && (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, background: C.warnBg, border: `1px solid ${C.clay}`, borderRadius: 10, padding: "10px 14px", marginBottom: 10, fontFamily: uiFont, fontSize: 14 }}>
            <span>Merging <strong>{inventory[mergeFrom]?.item}</strong> — tap the item to combine it into.</span>
            <button onClick={() => setMergeFrom(null)} style={{ background: "none", border: `1px solid ${C.clay}`, color: C.clay, borderRadius: 8, padding: "4px 12px", fontSize: 13, cursor: "pointer", fontWeight: 600 }}>Cancel</button>
          </div>
        )}
        {inventory.length > 4 && (
          <div style={{ position: "relative", marginBottom: 10, fontFamily: uiFont }}>
            <Search size={16} color={C.sub} style={{ position: "absolute", left: 15, top: "50%", transform: "translateY(-50%)" }} />
            <input
              value={pantrySearch}
              onChange={(e) => setPantrySearch(e.target.value)}
              placeholder="Search pantry…"
              style={{ width: "100%", padding: "11px 14px 11px 38px", borderRadius: 999, border: `1px solid ${C.line}`, fontSize: 15, background: C.cream }}
            />
            {pantrySearch && (
              <button onClick={() => setPantrySearch("")} style={{ position: "absolute", right: 8, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", color: C.sub, display: "flex", padding: 4 }}><X size={15} /></button>
            )}
          </div>
        )}
        {(() => {
          const q = norm(pantrySearch);
          const shown = inventory.filter((inv) => !q || norm(inv.item).includes(q));
          if (!shown.length) {
            return <div style={{ fontFamily: uiFont, fontSize: 14, color: C.sub, padding: "16px 4px" }}>No pantry items match "{pantrySearch}".</div>;
          }
          return (
        <div style={{ background: C.cream, borderRadius: 18, boxShadow: "0 2px 12px rgba(24,20,31,.06)", overflow: "hidden" }}>
          {inventory.map((inv, i) => {
            if (q && !norm(inv.item).includes(q)) return null;
            const low = inv.lowAt && parseFloat(inv.qty) <= parseFloat(inv.lowAt);
            const isMergeSource = mergeFrom === i;
            const isMergeTarget = mergeFrom !== null && mergeFrom !== i;
            return (
              <div key={i}
                onClick={() => { if (isMergeTarget) mergeInventory(mergeFrom, i); }}
                style={{ display: "flex", alignItems: "center", gap: 8, padding: isMobile ? "12px 12px 12px 16px" : "13px 14px 13px 20px", borderTop: `1px solid ${C.line}`, background: isMergeSource ? C.warnBg : "transparent", cursor: isMergeTarget ? "pointer" : "default", outline: isMergeTarget ? `1px dashed ${C.sage}` : "none", outlineOffset: -3 }}>
                <span style={{ flex: 1, minWidth: 0, fontSize: 15.5 }}>
                  <span style={{ fontWeight: 700 }}>{inv.item}</span>
                  <span style={{ display: "block", fontSize: 13, color: C.sub, marginTop: 1 }}>
                    {inv.qty}{inv.unit ? " " + inv.unit : ""}{inv.lowAt ? ` · low at ${inv.lowAt}` : ""}
                    {low && <span style={{ marginLeft: 6, color: C.warn, background: C.warnBg, fontWeight: 700, fontSize: 11.5, borderRadius: 999, padding: "1px 8px" }}>Running low</span>}
                  </span>
                  {isMergeTarget && <span style={{ color: C.sageD, fontSize: 12, marginLeft: 8 }}>· tap to merge here</span>}
                </span>
                {mergeFrom === null && (
                  <>
                    <div style={{ display: "flex", alignItems: "center", border: `1.5px solid ${C.line}`, borderRadius: 999, flexShrink: 0 }}>
                      <button onClick={() => adjustInv(i, -1)} aria-label={`Less ${inv.item}`} style={{ width: 32, height: 30, border: "none", background: "transparent", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: C.ink }}><Minus size={14} /></button>
                      <button onClick={() => adjustInv(i, 1)} aria-label={`More ${inv.item}`} style={{ width: 32, height: 30, border: "none", borderLeft: `1px solid ${C.line}`, background: "transparent", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: C.ink }}><Plus size={14} /></button>
                    </div>
                    <button onClick={() => setMergeFrom(i)} title="Merge this into another item" style={{ background: "none", border: "none", cursor: "pointer", color: C.sub, display: "flex", padding: 4 }} disabled={inventory.length < 2}><GitMerge size={16} /></button>
                    <button onClick={() => removeInventory(i)} title="Remove" style={{ background: "none", border: "none", cursor: "pointer", color: C.sub, display: "flex" }}><Trash2 size={17} /></button>
                  </>
                )}
                {isMergeSource && <span style={{ fontSize: 12, color: C.clay, fontWeight: 600 }}>merging…</span>}
              </div>
            );
          })}
        </div>
          );
        })()}
      </>
    )}
    </div>
    </div>
  </div>
  );
}
