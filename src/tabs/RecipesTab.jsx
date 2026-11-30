import React from "react";
import { Plus, X, BookOpen, Camera, Pencil } from "lucide-react";
import Empty from "../components/Empty.jsx";
import { C, uiFont } from "../theme.js";
import { useKitchen } from "../state/KitchenContext.js";

// Recipes tab: saved library by category.
export default function RecipesTab() {
  const {
    isMobile, isWide, recipes, plan, recipeCats, recipeCatMap,
    catPickup, setCatPickup, newCatInput, setNewCatInput, parsing, parseError,
    savedRecipes, saveRecipe, assignCat, addRecipeCat, renameRecipeCat, removeRecipeCat,
    weekRecipesUnsaved, parseImageFile, ratingsCount, renderRecipeCard,
  } = useKitchen();
  return (

  <div>
    {/* Heading + add from a photo */}
    <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 12, flexWrap: "wrap", marginBottom: 20 }}>
      <div>
        <h1 style={{ margin: 0, fontSize: isMobile ? 40 : 48, lineHeight: 1 }}>Recipes</h1>
        <div style={{ fontSize: 15, color: C.sub, marginTop: 8 }}>{savedRecipes.length} saved{ratingsCount(savedRecipes) ? ` · ${ratingsCount(savedRecipes)} rated` : ""}</div>
      </div>
      <label style={{
        display: "inline-flex", alignItems: "center", gap: 8, padding: "11px 20px", borderRadius: 999,
        background: parsing ? C.line : C.cta, color: parsing ? C.sub : C.ctaInk, fontSize: 15, fontWeight: 800,
        cursor: parsing ? "default" : "pointer",
      }}>
        <Camera size={17} /> {parsing ? "Reading recipe…" : "Add from a photo"}
        <input type="file" accept="image/*" disabled={parsing}
          onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; parseImageFile(f); }}
          style={{ display: "none" }} />
      </label>
    </div>
    {parseError && <div style={{ color: C.danger, fontSize: 14, margin: "-8px 0 16px" }}>Couldn't read that image: {parseError}</div>}

    {/* Save from this week */}
    {weekRecipesUnsaved.length > 0 && (
      <div style={{ marginBottom: 18, fontFamily: uiFont }}>
        <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 10 }}>On this week's plan, not saved yet</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {weekRecipesUnsaved.map((r) => (
            <button key={r.id} onClick={() => saveRecipe(r)} style={{
              display: "flex", alignItems: "center", gap: 6, padding: "8px 14px", borderRadius: 999,
              border: `1.5px solid ${C.ink}`, background: C.cream, color: C.ink, fontSize: 13.5, fontWeight: 600, cursor: "pointer",
            }}>
              <Plus size={13} color={C.sage} /> {r.name}
            </button>
          ))}
        </div>
      </div>
    )}

    {/* Saved library, grouped by category */}

    {catPickup && (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, background: C.warnBg, border: `1px solid ${C.clay}`, borderRadius: 10, padding: "10px 14px", marginBottom: 12, fontFamily: uiFont, fontSize: 14 }}>
        <span>Categorizing — tap a category heading below to add/remove it.</span>
        <button onClick={() => setCatPickup(null)} style={{ background: "none", border: `1px solid ${C.clay}`, color: C.clay, borderRadius: 8, padding: "4px 12px", fontSize: 13, cursor: "pointer", fontWeight: 600 }}>Done</button>
      </div>
    )}

    {savedRecipes.length === 0 ? (
      <Empty C={C} icon={BookOpen} title="No saved recipes yet." sub="Add a photo above, or save recipes from your week." />
    ) : (() => {
      const uncategorized = savedRecipes.filter((r) => !(recipeCatMap[r.id]?.length));
      return (
        <div style={{ display: "grid", gap: 20 }}>
          {recipeCats.map((cat) => {
            const inCat = savedRecipes.filter((r) => (recipeCatMap[r.id] || []).includes(cat));
            if (!inCat.length && !catPickup) return null;   // empty categories show only while categorizing
            return (
              <div key={cat}>
                <div
                  onClick={() => { if (catPickup) assignCat(catPickup, cat); }}
                  style={{
                    display: "flex", alignItems: "center", gap: 8, marginBottom: 8, fontFamily: uiFont,
                    cursor: catPickup ? "pointer" : "default",
                    background: catPickup ? C.tint : "transparent", border: catPickup ? `1px dashed ${C.sage}` : "1px solid transparent",
                    borderRadius: 8, padding: catPickup ? "6px 10px" : "0",
                  }}>
                  <h2 style={{ margin: 0, fontSize: isMobile ? 24 : 28, lineHeight: 1.1 }}>{cat}</h2>
                  <span style={{ fontSize: 14, color: C.sub }}>{inCat.length}</span>
                  {catPickup && <span style={{ fontSize: 12, color: C.sageD, marginLeft: "auto" }}>tap to {(recipeCatMap[catPickup] || []).includes(cat) ? "remove" : "add"}</span>}
                  {!catPickup && (
                    <div style={{ marginLeft: "auto", display: "flex", gap: 4 }}>
                      <button onClick={() => { const n = prompt(`Rename "${cat}" to:`, cat); if (n) renameRecipeCat(cat, n); }} title="Rename category" style={{ background: "none", border: "none", cursor: "pointer", color: C.sub, display: "flex", padding: 2 }}><Pencil size={13} /></button>
                      <button onClick={() => { if (confirm(`Remove the "${cat}" category? Recipes stay saved, just uncategorized from it.`)) removeRecipeCat(cat); }} title="Remove category" style={{ background: "none", border: "none", cursor: "pointer", color: C.sub, display: "flex", padding: 2 }}><X size={14} /></button>
                    </div>
                  )}
                </div>
                {inCat.length > 0 ? (
                  <div style={{ display: "grid", gridTemplateColumns: isMobile ? "repeat(2, minmax(0, 1fr))" : `repeat(auto-fill, minmax(${isWide ? 240 : 210}px, 1fr))`, gap: isMobile ? 10 : 16 }}>{inCat.map(renderRecipeCard)}</div>
                ) : (
                  <div style={{ fontSize: 14, color: C.sub }}>Nothing here yet. Tap the folder icon on a recipe to add it.</div>
                )}
              </div>
            );
          })}

          {/* Uncategorized */}
          {uncategorized.length > 0 && (
            <div>
              <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginBottom: 10 }}><h2 style={{ margin: 0, fontSize: isMobile ? 24 : 28, lineHeight: 1.1 }}>{uncategorized.length === savedRecipes.length ? "All recipes" : "Everything else"}</h2><span style={{ fontSize: 14, color: C.sub }}>{uncategorized.length}</span></div>
              <div style={{ display: "grid", gridTemplateColumns: isMobile ? "repeat(2, minmax(0, 1fr))" : `repeat(auto-fill, minmax(${isWide ? 240 : 210}px, 1fr))`, gap: isMobile ? 10 : 16 }}>{uncategorized.map(renderRecipeCard)}</div>
            </div>
          )}
          {/* Add a new category */}
          <div style={{ display: "flex", gap: 8, fontFamily: uiFont }}>
            <input
              value={newCatInput}
              onChange={(e) => setNewCatInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") { addRecipeCat(newCatInput); setNewCatInput(""); } }}
              placeholder="New category…"
              style={{ flex: "0 1 220px", padding: "10px 16px", borderRadius: 999, border: `1px solid ${C.line}`, fontSize: 14, background: C.cream }}
            />
            <button onClick={() => { addRecipeCat(newCatInput); setNewCatInput(""); }} disabled={!newCatInput.trim()} style={{
              display: "flex", alignItems: "center", gap: 5, padding: "10px 16px", borderRadius: 999, border: `1.5px solid ${newCatInput.trim() ? C.ink : C.line}`,
              background: "transparent", color: newCatInput.trim() ? C.ink : C.sub, fontSize: 14, fontWeight: 700, cursor: newCatInput.trim() ? "pointer" : "default",
            }}><Plus size={15} /> Add category</button>
          </div>

        </div>
      );
    })()}
  </div>
  );
}
