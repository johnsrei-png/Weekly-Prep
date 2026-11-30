import React from "react";
import { Plus, X, Check, Pencil, ChefHat } from "lucide-react";
import { CAT_ORDER, CAT_LABEL } from "../lib/constants.js";
import { fmtQty } from "../lib/units.js";
import { C, uiFont, displayFont, inp, prefLabel } from "../theme.js";
import { useKitchen } from "../state/KitchenContext.js";

// Recipe popup (view and edit).
export default function RecipeModal() {
  const {
    isMobile, defaultServings, viewRecipe, setViewRecipe, editDraft, setEditDraft,
    recipePhoto, startRecipeCookMode, startEdit, editField, editIngredient, addEditIngredient,
    removeEditIngredient, editStep, addEditStep, removeEditStep, saveEdit,
  } = useKitchen();
  if (!viewRecipe) return null;

  const editing = editDraft && editDraft.id === viewRecipe.id;
  const baseServings = viewRecipe.servings || 1;
  const scale = defaultServings / baseServings;
  const scaled = scale !== 1;
  const closeAll = () => { setViewRecipe(null); setEditDraft(null); };
  return (
  <div onClick={closeAll} style={{ position: "fixed", inset: 0, background: "rgba(24,20,31,.5)", display: "flex", alignItems: isMobile ? "flex-end" : "center", justifyContent: "center", padding: isMobile ? 0 : 20, zIndex: 50 }}>
    <div onClick={(e) => e.stopPropagation()} style={{ background: C.cream, borderRadius: isMobile ? "22px 22px 0 0" : 22, maxWidth: 560, width: "100%", maxHeight: isMobile ? "92vh" : "88vh", overflow: "auto", padding: isMobile ? "0 18px 28px" : "0 28px 28px" }}>
      {!editing && (
        <div style={{ margin: isMobile ? "0 -18px 18px" : "0 -28px 20px", position: "relative" }}>
          {recipePhoto(viewRecipe, { h: isMobile ? 180 : 210, radius: 0 })}
        </div>
      )}
      {editing && <div style={{ height: isMobile ? 18 : 26 }} />}

      {editing ? (
        /* ---- EDIT MODE ---- */
        <div style={{ fontFamily: uiFont }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
            <span style={{ fontSize: 18, fontWeight: 800 }}>Edit recipe</span>
            <button onClick={() => setEditDraft(null)} style={{ background: "none", border: "none", cursor: "pointer", color: C.sub }}><X size={22} /></button>
          </div>

          <label style={prefLabel(C)}>Name</label>
          <input value={editDraft.name} onChange={(e) => editField("name", e.target.value)} style={{ ...inp(C, "1 1 100%"), width: "100%", marginBottom: 12 }} />

          <div style={{ display: "flex", gap: 10, marginBottom: 12 }}>
            <div style={{ flex: 1 }}>
              <label style={prefLabel(C)}>Time (min)</label>
              <input value={editDraft.time} onChange={(e) => editField("time", e.target.value)} inputMode="numeric" style={{ ...inp(C, "1 1 100%"), width: "100%" }} />
            </div>
            <div style={{ flex: 1 }}>
              <label style={prefLabel(C)}>Servings</label>
              <input value={editDraft.servings} onChange={(e) => editField("servings", e.target.value)} inputMode="numeric" style={{ ...inp(C, "1 1 100%"), width: "100%" }} />
            </div>
          </div>

          <label style={prefLabel(C)}>Tags (comma-separated)</label>
          <input value={Array.isArray(editDraft.tags) ? editDraft.tags.join(", ") : editDraft.tags} onChange={(e) => editField("tags", e.target.value.split(",").map((t) => t.trim()).filter(Boolean))} placeholder="dinner, quick, vegetarian" style={{ ...inp(C, "1 1 100%"), width: "100%", marginBottom: 16 }} />

          <label style={prefLabel(C)}>Ingredients</label>
          <div style={{ display: "grid", gap: 6, marginBottom: 8 }}>
            {editDraft.ingredients.map((ing, i) => (
              <div key={i} style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: isMobile ? "wrap" : "nowrap" }}>
                <input value={ing.qty} onChange={(e) => editIngredient(i, "qty", e.target.value)} placeholder="qty" inputMode="decimal" style={{ ...inp(C, "0 0 auto"), width: 52, padding: "7px 8px", fontSize: 13 }} />
                <select value={ing.unit} onChange={(e) => editIngredient(i, "unit", e.target.value)} style={{ ...inp(C, "0 0 auto"), width: 72, padding: "7px 6px", fontSize: 13 }}>
                  {["", "oz", "lb", "g", "kg", "cup", "tbsp", "tsp", "can", "clove", "bunch", "head", "pint", "bag"].map((u) => <option key={u || "each"} value={u}>{u || "each"}</option>)}
                </select>
                <input value={ing.item} onChange={(e) => editIngredient(i, "item", e.target.value)} placeholder="ingredient" style={{ ...inp(C, "1 1 90px"), padding: "7px 9px", fontSize: 13 }} />
                <select value={ing.cat} onChange={(e) => editIngredient(i, "cat", e.target.value)} style={{ ...inp(C, "0 0 auto"), width: 96, padding: "7px 6px", fontSize: 12 }}>
                  {CAT_ORDER.filter((c) => c !== "snacks").map((c) => <option key={c} value={c}>{CAT_LABEL[c]}</option>)}
                </select>
                <button onClick={() => removeEditIngredient(i)} style={{ background: "none", border: "none", cursor: "pointer", color: C.sub, display: "flex", flexShrink: 0, padding: 2 }}><X size={15} /></button>
              </div>
            ))}
          </div>
          <button onClick={addEditIngredient} style={{ display: "flex", alignItems: "center", gap: 5, padding: "6px 12px", background: "transparent", border: `1px dashed ${C.line}`, borderRadius: 8, color: C.sageD, fontSize: 13, cursor: "pointer", marginBottom: 16 }}><Plus size={14} /> Add ingredient</button>

          <label style={prefLabel(C)}>Steps</label>
          <div style={{ display: "grid", gap: 6, marginBottom: 8 }}>
            {(editDraft.steps || []).map((s, i) => (
              <div key={i} style={{ display: "flex", gap: 6, alignItems: "flex-start" }}>
                <span style={{ fontSize: 13, color: C.sub, marginTop: 9, flexShrink: 0 }}>{i + 1}.</span>
                <textarea value={s} onChange={(e) => editStep(i, e.target.value)} rows={2} style={{ ...inp(C, "1 1 100%"), width: "100%", padding: "7px 9px", fontSize: 13, resize: "vertical", fontFamily: uiFont }} />
                <button onClick={() => removeEditStep(i)} style={{ background: "none", border: "none", cursor: "pointer", color: C.sub, display: "flex", flexShrink: 0, padding: 2, marginTop: 6 }}><X size={15} /></button>
              </div>
            ))}
          </div>
          <button onClick={addEditStep} style={{ display: "flex", alignItems: "center", gap: 5, padding: "6px 12px", background: "transparent", border: `1px dashed ${C.line}`, borderRadius: 8, color: C.sageD, fontSize: 13, cursor: "pointer", marginBottom: 18 }}><Plus size={14} /> Add step</button>

          <div style={{ display: "flex", gap: 8 }}>
            <button onClick={saveEdit} style={{ display: "flex", alignItems: "center", gap: 6, padding: "10px 18px", background: C.sage, color: "#fff", border: "none", borderRadius: 10, fontSize: 14, fontWeight: 700, cursor: "pointer" }}><Check size={16} /> Save changes</button>
            <button onClick={() => setEditDraft(null)} style={{ padding: "10px 18px", background: "transparent", color: C.sub, border: `1px solid ${C.line}`, borderRadius: 10, fontSize: 14, cursor: "pointer" }}>Cancel</button>
          </div>
        </div>
      ) : (
        /* ---- VIEW MODE ---- */
        <>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
        <h2 style={{ margin: 0, fontSize: isMobile ? 28 : 32, lineHeight: 1.1 }}>{viewRecipe.name}</h2>
        <div style={{ display: "flex", alignItems: "center", gap: 4, flexShrink: 0 }}>
          <button onClick={() => startEdit(viewRecipe)} title="Edit recipe" style={{ background: "none", border: "none", cursor: "pointer", color: C.sageD, display: "flex", padding: 4 }}><Pencil size={19} /></button>
          <button onClick={closeAll} style={{ background: "none", border: "none", cursor: "pointer", color: C.sub, display: "flex", padding: 4 }}><X size={22} /></button>
        </div>
      </div>
      <p style={{ fontFamily: uiFont, fontSize: 13, color: C.sub }}>
        {viewRecipe.time} min · scaled to {defaultServings} {defaultServings === 1 ? "serving" : "servings"}
        {scaled && <span style={{ color: C.clay }}> (recipe makes {baseServings})</span>}
      </p>
      {viewRecipe.steps?.length > 0 && (
        <button onClick={() => startRecipeCookMode(viewRecipe)} style={{ display: "flex", alignItems: "center", gap: 7, padding: "11px 20px", background: C.cta, color: C.ctaInk, border: "none", borderRadius: 999, fontFamily: uiFont, fontSize: 15, fontWeight: 800, cursor: "pointer", marginBottom: 6 }}>
          <ChefHat size={16} /> Cook mode
        </button>
      )}
      <h3 style={{ fontFamily: displayFont, fontWeight: 400, fontSize: 24, margin: "22px 0 6px" }}>Ingredients</h3>
      <ul style={{ fontSize: 15.5, lineHeight: 1.8, paddingLeft: 20, marginTop: 0 }}>
        {viewRecipe.ingredients.map((ing, i) => <li key={i}>{fmtQty(ing.qty * scale)}{ing.unit ? " " + ing.unit : ""} {ing.item}</li>)}
      </ul>
      {viewRecipe.steps?.length > 0 && (
        <>
          <h3 style={{ fontFamily: displayFont, fontWeight: 400, fontSize: 24, margin: "22px 0 6px" }}>Steps</h3>
          <ol style={{ fontSize: 15.5, lineHeight: 1.7, paddingLeft: 20, marginTop: 0 }}>
            {viewRecipe.steps.map((s, i) => <li key={i}>{s}</li>)}
          </ol>
        </>
      )}
        </>
      )}
    </div>
  </div>
  );
}
