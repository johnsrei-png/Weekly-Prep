import React, { useState, useEffect, useMemo, useRef } from "react";
import { Calendar, ShoppingCart, Package, Plus, X, Check, Download, RefreshCw, Trash2, Utensils, Sparkles, Minus, AlertTriangle, BookOpen, Send, MessageCircle, CalendarPlus, GripVertical, SlidersHorizontal, ChevronDown, Home, Archive, Camera, Bookmark, DollarSign, GitMerge, Search, Star, Pencil, FolderPlus, ClipboardList, ChefHat, Clock, ChevronRight, UtensilsCrossed, ShoppingBag, Store, EggFried, Salad, Soup, Fish, Drumstick, Beef, Sandwich, Pizza, Cookie, Croissant, CupSoda, Apple, Carrot, CookingPot, Wheat, Coffee } from "lucide-react";
import CookMode from "./CookMode.jsx";
import { supabase, getHousehold, setHousehold, clearHousehold, normalizeCode, suggestCode, isWeakCode, loadHousehold, saveHousehold, moveHousehold } from "./supabase.js";
import { STAPLES, STAPLE_INDEX } from "./staples.js";

// ---- Seed recipe bank (used offline / as fallback) ------------------------
const SEED_RECIPES = [
  { id: "r1", name: "Sheet-Pan Lemon Chicken", tags: ["dinner", "quick"], time: 40, servings: 4,
    ingredients: [
      { item: "chicken thighs", qty: 2, unit: "lb", cat: "meat" },
      { item: "lemon", qty: 2, unit: "", cat: "produce" },
      { item: "baby potatoes", qty: 1.5, unit: "lb", cat: "produce" },
      { item: "green beans", qty: 1, unit: "lb", cat: "produce" },
      { item: "olive oil", qty: 3, unit: "tbsp", cat: "pantry" },
      { item: "garlic", qty: 4, unit: "clove", cat: "produce" },
    ], steps: ["Toss everything with oil, garlic, lemon.", "Roast at 425°F for 35 min."] },
  { id: "r2", name: "Black Bean Tacos", tags: ["dinner", "vegetarian", "quick"], time: 25, servings: 4,
    ingredients: [
      { item: "black beans", qty: 2, unit: "can", cat: "pantry" },
      { item: "corn tortillas", qty: 12, unit: "", cat: "bakery" },
      { item: "avocado", qty: 2, unit: "", cat: "produce" },
      { item: "red onion", qty: 1, unit: "", cat: "produce" },
      { item: "cilantro", qty: 1, unit: "bunch", cat: "produce" },
      { item: "lime", qty: 2, unit: "", cat: "produce" },
      { item: "cheddar cheese", qty: 1, unit: "cup", cat: "dairy" },
    ], steps: ["Warm beans with spices.", "Fill tortillas, top with everything."] },
  { id: "r3", name: "Teriyaki Salmon Bowl", tags: ["dinner", "healthy"], time: 35, servings: 4,
    ingredients: [
      { item: "salmon fillet", qty: 1.5, unit: "lb", cat: "meat" },
      { item: "jasmine rice", qty: 2, unit: "cup", cat: "pantry" },
      { item: "broccoli", qty: 1, unit: "head", cat: "produce" },
      { item: "soy sauce", qty: 0.25, unit: "cup", cat: "pantry" },
      { item: "honey", qty: 3, unit: "tbsp", cat: "pantry" },
    ], steps: ["Glaze salmon, bake 15 min.", "Serve over rice with broccoli."] },
  { id: "r4", name: "Veggie Stir-Fry", tags: ["dinner", "vegetarian", "quick"], time: 20, servings: 4,
    ingredients: [
      { item: "tofu", qty: 14, unit: "oz", cat: "produce" },
      { item: "bell pepper", qty: 2, unit: "", cat: "produce" },
      { item: "snap peas", qty: 2, unit: "cup", cat: "produce" },
      { item: "carrots", qty: 3, unit: "", cat: "produce" },
      { item: "soy sauce", qty: 3, unit: "tbsp", cat: "pantry" },
      { item: "jasmine rice", qty: 2, unit: "cup", cat: "pantry" },
    ], steps: ["Sear tofu, add veg.", "Sauce and serve over rice."] },
  { id: "r5", name: "Greek Chicken Bowls", tags: ["dinner", "healthy"], time: 35, servings: 4,
    ingredients: [
      { item: "chicken breast", qty: 1.5, unit: "lb", cat: "meat" },
      { item: "cucumber", qty: 1, unit: "", cat: "produce" },
      { item: "cherry tomatoes", qty: 1, unit: "pint", cat: "produce" },
      { item: "feta cheese", qty: 1, unit: "cup", cat: "dairy" },
      { item: "quinoa", qty: 1.5, unit: "cup", cat: "pantry" },
      { item: "olive oil", qty: 3, unit: "tbsp", cat: "pantry" },
    ], steps: ["Grill chicken.", "Build bowls over quinoa."] },
];

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const MEALS = [{ id: "breakfast", label: "Breakfast" }, { id: "lunch", label: "Lunch" }, { id: "dinner", label: "Dinner" }];
const CAT_ORDER = ["produce", "meat", "dairy", "bakery", "pantry", "snacks"];
const CAT_LABEL = { produce: "Produce", meat: "Meat & Seafood", dairy: "Dairy & Eggs", bakery: "Bakery", pantry: "Pantry & Dry Goods", snacks: "Snacks" };
const DIETS = [
  { id: "anything", label: "Anything" },
  { id: "vegetarian", label: "Vegetarian" },
  { id: "quick", label: "Quick (≤30m)" },
  { id: "healthy", label: "Healthy" },
];

// unit conversion to a common base for pantry math (weight->oz, volume->tbsp)
const WEIGHT = { oz: 1, lb: 16, g: 0.035274, kg: 35.274 };
const VOLUME = { tsp: 1 / 3, tbsp: 1, cup: 16, "fl oz": 2, ml: 0.0676, l: 67.6 };
function toBase(qty, unit) {
  const u = (unit || "").toLowerCase();
  if (WEIGHT[u]) return { val: qty * WEIGHT[u], base: "weight" };
  if (VOLUME[u]) return { val: qty * VOLUME[u], base: "volume" };
  return { val: qty, base: "count" };
}
function norm(s) { return (s || "").trim().toLowerCase(); }

// ---- Recipe art: a colored tile with an illustration for the kind of dish ----
// Picked from the recipe name first (dish words beat proteins: "chicken salad" is a salad),
// then the main protein in the ingredients, then the meal type. Always accurate, no photos needed.
const ART = {
  egg:      { icon: EggFried,  bg: ["#FFF3C4", "#FFE08A"], fg: "#9A6400" },
  oats:     { icon: Wheat,     bg: ["#F6EBDC", "#EBD6B8"], fg: "#8A5A2B" },
  bakery:   { icon: Croissant, bg: ["#FBE9D7", "#F3D2AE"], fg: "#99551F" },
  salad:    { icon: Salad,     bg: ["#E3F4DF", "#C6E8BE"], fg: "#2F6B2A" },
  soup:     { icon: Soup,      bg: ["#FFE6D5", "#FFCBA8"], fg: "#A4441A" },
  wrap:     { icon: Sandwich,  bg: ["#FFEBD0", "#FFD39E"], fg: "#9A5410" },
  pizza:    { icon: Pizza,     bg: ["#FFE1D9", "#FFC1B0"], fg: "#A83A22" },
  pasta:    { icon: CookingPot,bg: ["#FCEFD6", "#F5DBA6"], fg: "#8E5D10" },
  fish:     { icon: Fish,      bg: ["#DDEEFB", "#BBDCF5"], fg: "#1D5F8F" },
  poultry:  { icon: Drumstick, bg: ["#FCE8D2", "#F6CFA3"], fg: "#94531A" },
  meat:     { icon: Beef,      bg: ["#FADDDB", "#F2BBB6"], fg: "#952B24" },
  drink:    { icon: CupSoda,   bg: ["#F1E4FA", "#E0C7F3"], fg: "#6B2E94" },
  coffee:   { icon: Coffee,    bg: ["#EFE3D8", "#DEC6B0"], fg: "#6B4226" },
  sweet:    { icon: Cookie,    bg: ["#FBE3EE", "#F5C4DA"], fg: "#9B2C5E" },
  fruit:    { icon: Apple,     bg: ["#FDE2E2", "#F9C2C2"], fg: "#A12A2A" },
  veg:      { icon: Carrot,    bg: ["#FFE9D6", "#FFD0A8"], fg: "#A8501A" },
  dish:     { icon: Utensils,  bg: ["#E5F2EB", "#C9E5D5"], fg: "#00693E" },
};
const ART_RULES = [
  ["egg",    /\b(eggs?|omelet+e?s?|frittatas?|quiches?|scramble|shakshuka|egg bites)\b/],
  ["drink",  /\b(smoothies?|shakes?|juice|lemonade|latte)\b/],
  ["coffee", /\b(coffee|cold brew|espresso)\b/],
  ["oats",   /\b(oats?|oatmeal|porridge|granola|chia|cereal|yogurt|parfait)\b/],
  ["bakery", /\b(pancakes?|waffles?|french toast|toast|muffins?|biscuits?|scones?|bagels?|bread|croissants?)\b/],
  ["sweet",  /\b(cookies?|brownies?|cakes?|cupcakes?|bars?|energy balls?|desserts?|pudding|cobbler|fudge|apple pie|pumpkin pie)\b/],
  ["salad",  /\b(salads?|slaw|poke)\b/],
  ["soup",   /\b(soups?|chili|stew|chowder|curry|bisque|ramen|pho|gumbo)\b/],
  ["pizza",  /\b(pizzas?|flatbreads?|calzones?)\b/],
  ["wrap",   /\b(tacos?|burritos?|quesadillas?|fajitas?|enchiladas?|wraps?|sandwich(es)?|burgers?|sliders?|pitas?|subs?|melts?|gyros?)\b/],
  ["pasta",  /\b(pasta|spaghetti|penne|lasagna|mac|noodles?|lo mein|alfredo|ziti|gnocchi|risotto|casserole)\b/],
  ["fish",   /\b(fish|salmon|tuna|cod|tilapia|shrimp|prawns?|halibut|seafood|crab|scallops?|mahi)\b/],
  ["poultry",/\b(chicken|turkey|wings?|drumsticks?)\b/],
  ["meat",   /\b(beef|steak|pork|sausage|meatballs?|bacon|ham|lamb|brisket|ribs?|meatloaf|chorizo)\b/],
  ["fruit",  /\b(fruit|apples?|berries|berry|bananas?|peach(es)?|mango)\b/],
  ["veg",    /\b(veggies?|vegetables?|roasted|stir.?fry|cauliflower|broccoli|zucchini|squash|sweet potato(es)?|tofu)\b/],
];
function recipeArt(r, mealOf) {
  const name = String(r?.name || "").toLowerCase();
  for (const [key, re] of ART_RULES) if (re.test(name)) return ART[key];
  const ingr = (r?.ingredients || []).map((i) => String(i.item || "").toLowerCase()).join(" | ");
  for (const key of ["fish", "poultry", "meat", "egg"]) {
    const rule = ART_RULES.find(([k]) => k === key);
    if (rule && rule[1].test(ingr)) return ART[key];
  }
  const meal = mealOf ? mealOf(r) : "dinner";
  return meal === "breakfast" ? ART.bakery : meal === "lunch" ? ART.salad : (r?.tags || []).includes("snack") ? ART.fruit : ART.dish;
}

// Looser key for spotting the same pantry item under a slightly different name:
// ignores case, punctuation, word order, simple plurals and filler words.
const NAME_FILLER = new Set(["organic", "fresh", "large", "small", "medium", "whole", "the", "of", "a", "an"]);
function nameKey(s) {
  return norm(s)
    .replace(/[^a-z0-9 ]+/g, " ")
    .split(/\s+/)
    .filter((w) => w && !NAME_FILLER.has(w))
    .map((w) => (w.length > 3 && w.endsWith("ies") ? w.slice(0, -3) + "y"
      : w.length > 4 && /(ches|shes|oes)$/.test(w) ? w.slice(0, -2)
      : w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w))
    .sort()
    .join(" ");
}
// Add qty/unit into an existing pantry row, converting when both are weight or both volume.
function addIntoPantryRow(row, qty, unit) {
  const a = toBase(parseFloat(row.qty) || 0, row.unit);
  const b = toBase(parseFloat(qty) || 0, unit);
  let total;
  if (a.base === b.base && a.base !== "count") total = (a.val + b.val) / (toBase(1, row.unit).val || 1);
  else total = (parseFloat(row.qty) || 0) + (parseFloat(qty) || 0);
  return { ...row, qty: String(Math.round(total * 100) / 100) };
}
// Can these two units be added together sensibly?
function unitsCompatible(u1, u2) {
  const a = toBase(1, u1).base, b = toBase(1, u2).base;
  if (a !== b) return false;
  return a !== "count" || (u1 || "") === (u2 || "");
}
// Split a freeform snack ("apple + peanut butter", "carrots and hummus") into items.
function splitSnack(text) {
  return (text || "")
    .split(/\s*(?:\+|,|\band\b|\bwith\b|&)\s*/i)
    .map((s) => s.trim())
    .filter(Boolean);
}
function fmtQty(q) {
  const n = Math.round(q * 100) / 100;
  return Number.isInteger(n) ? n : n.toFixed(2).replace(/\.?0+$/, "");
}

// Display a grocery quantity. Weight units (g/kg/oz/lb) are converted to oz,
// then shown as lb once they're 16 oz or more (easier to read). Everything else
// — counts, cups, tbsp, bunches, cans — is left in its original unit.
function fmtGrocery(qty, unit) {
  const u = (unit || "").toLowerCase();
  if (WEIGHT[u]) {
    const oz = qty * WEIGHT[u];               // WEIGHT is oz-based
    if (oz >= 16) {
      const lb = oz / 16;
      return `${fmtQty(lb)} lb`;
    }
    return `${fmtQty(oz)} oz`;
  }
  // non-weight: keep as-is
  return `${fmtQty(qty)}${unit ? " " + unit : ""}`;
}

// Quantity text for a grocery line, including combined parts ("1 bunch + 3").
function fmtNeed(n) {
  if (n.parts && n.parts.length > 1) return n.parts.map((p) => fmtGrocery(p.qty, p.unit)).join(" + ");
  return fmtGrocery(n.needQty, n.unit);
}

// Read an image file, downscale it (max ~1600px long edge) and re-encode as
// JPEG so uploads stay small and reliable. Returns { base64, mediaType }.
// Falls back to the raw file if anything goes wrong.
function fileToCompressedBase64(file, maxDim = 1600, quality = 0.8) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        try {
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width >= height) { height = Math.round(height * (maxDim / width)); width = maxDim; }
            else { width = Math.round(width * (maxDim / height)); height = maxDim; }
          }
          const canvas = document.createElement("canvas");
          canvas.width = width; canvas.height = height;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL("image/jpeg", quality);
          resolve({ base64: dataUrl.split(",")[1], mediaType: "image/jpeg" });
        } catch (e) {
          // fall back to raw
          const raw = String(reader.result);
          resolve({ base64: raw.split(",")[1], mediaType: file.type || "image/jpeg" });
        }
      };
      img.onerror = () => reject(new Error("Could not load image"));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error("Could not read file"));
    reader.readAsDataURL(file);
  });
}

export default function MealPlanner() {
  const [tab, setTab] = useState("plan");
  const [isMobile, setIsMobile] = useState(typeof window !== "undefined" && window.innerWidth < 640);
  const [isWide, setIsWide] = useState(typeof window !== "undefined" && window.innerWidth >= 1100);   // big screens: multi-column layouts
  useEffect(() => {
    const onResize = () => { setIsMobile(window.innerWidth < 640); setIsWide(window.innerWidth >= 1100); };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  const [recipes, setRecipes] = useState(SEED_RECIPES);
  const [weeks, setWeeks] = useState({ this: {}, next: {} });  // two live weeks
  const [activeWeek, setActiveWeek] = useState("this");        // which one you're viewing
  const plan = weeks[activeWeek] || {};
  // setPlan proxies to the active week so all existing plan code works unchanged.
  const setPlan = (updater) => {
    setWeeks((prev) => {
      const cur = prev[activeWeek] || {};
      const nextPlan = typeof updater === "function" ? updater(cur) : updater;
      return { ...prev, [activeWeek]: nextPlan };
    });
  };
  const [inventory, setInventory] = useState([]); // [{item, qty, unit, lowAt}]
  const [checked, setChecked] = useState({});
  const [tripHidden, setTripHidden] = useState([]);  // item keys taken off for this shopping trip only
  const [groceryMerges, setGroceryMerges] = useState({}); // {sourceNameNorm: {item, cat}} grocery items combined into another
  const [gMergeFrom, setGMergeFrom] = useState(null);           // grocery item picked up to merge into another
  const [loadError, setLoadError] = useState(null);           // set when saved data couldn't be loaded
  const [loadTick, setLoadTick] = useState(0);                // bump to retry loading
  const [extras, setExtras] = useState([]);          // [{id, text, recurring, done}] non-pantry grocery add-ons
  const [ratings, setRatings] = useState({});        // recipeId -> 1..5 stars
  const [recipeCats, setRecipeCats] = useState(["Breakfast", "Lunch", "Dinner", "Snacks"]); // customizable category names
  const [recipeCatMap, setRecipeCatMap] = useState({}); // recipeId -> [category names]
  const [catPickup, setCatPickup] = useState(null);  // recipe id "picked up" to assign to a category
  const [newCatInput, setNewCatInput] = useState("");
  const [extraInput, setExtraInput] = useState("");
  const [defaultServings, setDefaultServings] = useState(4);
  const [loaded, setLoaded] = useState(false);
  const [newInv, setNewInv] = useState({ item: "", qty: "", unit: "oz", lowAt: "" });
  const [showSuggest, setShowSuggest] = useState(false);
  const [notDupes, setNotDupes] = useState([]);     // pantry name groups the user said are NOT duplicates
  const [dupGroups, setDupGroups] = useState(null);   // [{keep, items:[names]}] suggestions awaiting review
  const [dupLoading, setDupLoading] = useState(false);
  const [dupError, setDupError] = useState("");
  const [mergeFrom, setMergeFrom] = useState(null);   // index of pantry item being merged into another
  const [pantrySearch, setPantrySearch] = useState("");
  const [viewRecipe, setViewRecipe] = useState(null);
  const [chatLog, setChatLog] = useState([]);   // [{role, content, recipes?}]
  const [chatInput, setChatInput] = useState("");
  const [chatBusy, setChatBusy] = useState(false);
  const [addingFor, setAddingFor] = useState(null); // recipe id pending slot-pick
  const [addMeal, setAddMeal] = useState("dinner");  // chosen meal type in the add flow
  const [dragDay, setDragDay] = useState(null);     // slot currently being dragged (desktop)
  const [dragOver, setDragOver] = useState(null);   // slot being hovered over (desktop)
  const [moving, setMoving] = useState(null);       // slot "picked up" via tap (works on touch + mouse)
  const [prefs, setPrefs] = useState({ diet: "anything", avoid: "", dislikes: "", notes: "" });
  const [prefsDraft, setPrefsDraft] = useState({ diet: "anything", avoid: "", dislikes: "", notes: "" });
  const [archives, setArchives] = useState([]);   // [{id, label, savedAt, plan, grocery}]
  const [savedIds, setSavedIds] = useState([]);   // recipe ids the user has saved to their library
  const [showArchives, setShowArchives] = useState(false);
  const [snackInputs, setSnackInputs] = useState({});  // { day: "text being typed" }
  const [parsing, setParsing] = useState(false);       // image parse in progress
  const [parseError, setParseError] = useState("");
  const [addingSavedFor, setAddingSavedFor] = useState(null); // {recipeId, meal} slot-pick in Recipes tab
  const [pickDays, setPickDays] = useState([]); // days selected in the multi-day add picker
  const [receiptParsing, setReceiptParsing] = useState(false);
  const [receiptError, setReceiptError] = useState("");
  const [receiptItems, setReceiptItems] = useState(null);     // [{item, qty, unit, include}] pending review
  const [costEstimate, setCostEstimate] = useState(null);     // total USD number
  const [costSig, setCostSig] = useState(null);               // signature of the list the estimate was for
  const [costEstimating, setCostEstimating] = useState(false);
  const [costError, setCostError] = useState("");
  const [prefsSaved, setPrefsSaved] = useState(false);
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [household, setHouseholdState] = useState(() => (supabase ? getHousehold() : "local"));
  const [codeInput, setCodeInput] = useState("");
  const [showHousehold, setShowHousehold] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [editDraft, setEditDraft] = useState(null);   // editable copy of the recipe in the modal
  // Cooked state lives on each plan entry ({recipeId, servings, cooked}) so it
  // saves with the week and survives reloads / other plan edits.
  const [leftoverAsk, setLeftoverAsk] = useState(null); // after tapping Cooked: {name, used, outOf, missing, restored?}
  // ---- "Plan my week" ----
  const [planOpen, setPlanOpen] = useState(false);
  const [planOpts, setPlanOpts] = useState({
    meals: { breakfast: false, lunch: false, dinner: true },
    distinct: { breakfast: 2, lunch: 2, dinner: 4 },
    onlyEmpty: true, usePantry: true, useFavorites: true,
  });
  const [planBusy, setPlanBusy] = useState("");      // status text while planning
  const [planError, setPlanError] = useState("");
  const [planResult, setPlanResult] = useState(null); // {summary, shared, pantryUsed, filled, missed}
  const [planUndo, setPlanUndo] = useState(null);     // {week, plan, recipeIds} snapshot for Undo
  // ---- Prep plan + cook mode ----
  const [prepOpen, setPrepOpen] = useState(false);
  const [prepPick, setPrepPick] = useState([]);         // recipe ids chosen for the prep plan
  const [prepBusy, setPrepBusy] = useState(false);
  const [prepError, setPrepError] = useState("");
  const [prepPlan, setPrepPlan] = useState(null);       // saved: {week, created, names, summary, total_minutes, equipment, steps, storage, done}
  const [cook, setCook] = useState(null);               // open cook mode: {title, steps, ingredients, prep?}
  const [chatOpen, setChatOpen] = useState(false);      // chat assistant panel
  const [outEdit, setOutEdit] = useState(null);         // slot being marked out: {key, kind, note}
  const [shopMode, setShopMode] = useState(false);      // full-screen in-store shopping view
  const [shopChecked, setShopChecked] = useState({});   // checked state within shopping mode

  // ---- Load state (Supabase keyed by household code, else localStorage) ----
  function migratePlan(oldPlan) {
    // Old shape: { Monday: {recipeId, servings} }. New: { Monday: { dinner: {...} } }.
    const next = {};
    Object.entries(oldPlan || {}).forEach(([day, val]) => {
      if (!val) return;
      if (val.recipeId) next[day] = { dinner: val };   // migrate old entry into Dinner
      else next[day] = val;                             // already new shape
    });
    return next;
  }

  function applyState(s) {
    setRecipes(s.recipes || SEED_RECIPES);
    // migrate: old saves had a single `plan`; new saves have `weeks`
    if (s.weeks) {
      setWeeks({ this: migratePlan(s.weeks.this), next: migratePlan(s.weeks.next) });
    } else {
      setWeeks({ this: migratePlan(s.plan), next: {} });
    }
    setActiveWeek(s.activeWeek === "next" ? "next" : "this");
    setInventory(s.inventory || []);
    setChecked(s.checked || {});
    if (s.defaultServings) setDefaultServings(s.defaultServings);
    setPrefs((p) => ({ ...p, ...(s.prefs || {}) }));
    if (s.prefs) setPrefsDraft((p) => ({ ...p, ...s.prefs }));
    setArchives(s.archives || []);
    setSavedIds(s.savedIds || []);
    setExtras(s.extras || []);
    setRatings(s.ratings || {});
    if (s.recipeCats) setRecipeCats(s.recipeCats);
    setRecipeCatMap(s.recipeCatMap || {});
    setGroceryMerges(s.groceryMerges || {});
    setNotDupes(s.notDupes || []);
    setPrepPlan(s.prepPlan || null);
  }

  // Which household the state on screen was loaded from. Saving is only allowed
  // when it matches, so switching codes can never write one kitchen over another.
  const loadedFor = useRef(null);

  useEffect(() => {
    (async () => {
      loadedFor.current = null;
      setLoaded(false);
      setLoadError(null);
      if (supabase) {
        if (!household) { setLoaded(true); return; } // wait for a code
        // Safety: if the load fails, stay "not loaded" so the autosave never
        // writes an empty kitchen over the real saved data.
        let data = null;
        try {
          const state = await loadHousehold(household);
          data = state ? { state } : null;
        } catch (e) {
          setLoadError(String(e?.message || e || "Couldn't reach saved data"));
          return;
        }
        if (data?.state) applyState(data.state);
        loadedFor.current = household;
      } else {
        const raw = localStorage.getItem("wt_state");
        if (raw) applyState(JSON.parse(raw));
      }
      setLoaded(true);
    })();
  }, [household, loadTick]);

  // ---- Persist on any change ----------------------------------------------
  useEffect(() => {
    if (!loaded) return;
    const state = { recipes, weeks, activeWeek, inventory, checked, defaultServings, prefs, archives, savedIds, extras, ratings, recipeCats, recipeCatMap, groceryMerges, notDupes, prepPlan };
    if (supabase) {
      if (!household || loadedFor.current !== household) return;
      saveHousehold(household, state).catch(() => {});
    } else {
      localStorage.setItem("wt_state", JSON.stringify(state));
    }
  }, [recipes, weeks, activeWeek, inventory, checked, defaultServings, prefs, archives, savedIds, extras, ratings, recipeCats, recipeCatMap, groceryMerges, notDupes, prepPlan, loaded, household]);


  // A recipe's picture: a colored tile with an illustration for its kind of dish.
  const recipePhoto = (r, { h = 160, w = "100%", radius = 0 } = {}) => {
    const art = recipeArt(r, mealOf);
    const Icon = art.icon;
    const size = Math.round(Math.min(h, typeof w === "number" ? w : h * 2) * (h <= 80 ? 0.5 : 0.42));
    return (
      <div aria-hidden="true" style={{ position: "relative", overflow: "hidden", width: w, height: h, borderRadius: radius, background: `linear-gradient(140deg, ${art.bg[0]}, ${art.bg[1]})`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
        {h > 80 && <div style={{ position: "absolute", width: h * 1.1, height: h * 1.1, borderRadius: "50%", right: -h * 0.35, bottom: -h * 0.55, background: "rgba(255,255,255,.28)" }} />}
        {h > 80 && <div style={{ position: "absolute", width: h * 0.5, height: h * 0.5, borderRadius: "50%", left: -h * 0.12, top: -h * 0.16, background: "rgba(255,255,255,.22)" }} />}
        <Icon size={size} color={art.fg} strokeWidth={h <= 80 ? 1.8 : 1.5} style={{ position: "relative" }} />
      </div>
    );
  };

  // ---- Prep plan + cook mode ---------------------------------------------
  // Ingredient lines for a recipe, scaled to the current servings (same as the recipe popup).
  const scaledIngredients = (r) => {
    const scale = defaultServings / (r.servings || 1);
    return (r.ingredients || []).map((ing) => `${fmtQty(ing.qty * scale)}${ing.unit ? " " + ing.unit : ""} ${ing.item}`);
  };
  // This week's distinct recipes, and whether every meal using each one is already cooked.
  const weekRecipes = useMemo(() => {
    const byId = {};
    DAYS.forEach((day) => MEALS.forEach((m) => {
      const e = plan[day]?.[m.id];
      if (!e?.recipeId) return;
      const r = recipes.find((x) => x.id === e.recipeId);
      if (!r) return;
      byId[r.id] ||= { recipe: r, allCooked: true };
      if (!e.cooked) byId[r.id].allCooked = false;
    }));
    return Object.values(byId);
  }, [plan, recipes]);

  function togglePrepPanel() {
    setPrepError("");
    if (!prepOpen) setPrepPick(weekRecipes.filter((w) => !w.allCooked).map((w) => w.recipe.id));
    setPrepOpen((o) => !o);
  }
  async function makePrepPlan() {
    const chosen = weekRecipes.map((w) => w.recipe).filter((r) => prepPick.includes(r.id));
    if (!chosen.length) { setPrepError("Pick at least one recipe."); return; }
    setPrepBusy(true);
    setPrepError("");
    try {
      const resp = await fetch("/.netlify/functions/prep-plan", {
        method: "POST",
        headers: fnHeaders(),
        body: JSON.stringify({
          recipes: chosen.map((r) => ({ name: r.name, servings: defaultServings, time: r.time, ingredients: scaledIngredients(r), steps: r.steps || [] })),
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.plan) throw new Error(data.error || "Couldn't make a prep plan");
      setPrepPlan({ ...data.plan, week: activeWeek, created: Date.now(), names: chosen.map((r) => r.name), done: {} });
      setPrepOpen(false);
    } catch (e) {
      setPrepError(String(e.message || e));
    } finally {
      setPrepBusy(false);
    }
  }
  function togglePrepDone(k) {
    setPrepPlan((p) => (p ? { ...p, done: { ...(p.done || {}), [k]: !p.done?.[k] } } : p));
  }
  const fmtAt = (min) => `${Math.floor(min / 60)}:${String(min % 60).padStart(2, "0")}`;
  const fmtDur = (min) => (min >= 60 ? `${Math.floor(min / 60)} hr${min % 60 ? ` ${min % 60} min` : ""}` : `${min} min`);
  function startPrepCookMode() {
    if (!prepPlan) return;
    setCook({
      prep: true,
      title: `Prep plan · ${prepPlan.names.length} recipe${prepPlan.names.length !== 1 ? "s" : ""}`,
      steps: prepPlan.steps.map((st) => ({
        title: st.title, text: st.text, timer: st.timer,
        note: [st.at ? `About ${fmtAt(st.at)} in` : "Start here", st.recipes?.length ? st.recipes.join(", ") : ""].filter(Boolean).join(" · "),
      })),
      ingredients: prepPlan.equipment || [],
      listLabel: "Equipment",
      startAt: Math.max(0, prepPlan.steps.findIndex((_, k) => !prepPlan.done?.[k])),
    });
  }
  function startRecipeCookMode(r) {
    const steps = (r.steps || []).filter(Boolean).map((t) => ({ text: t }));
    if (!steps.length) return;
    setViewRecipe(null);
    setCook({ title: r.name, steps, ingredients: scaledIngredients(r) });
  }

  // ---- Plan my week: pantry-first, ingredient-sharing, favorites ----------
  const mealOf = (r) => {
    const tags = r.tags || [];
    const cats = (recipeCatMap[r.id] || []).map((c) => c.toLowerCase());
    if (tags.includes("breakfast") || cats.includes("breakfast")) return "breakfast";
    if (tags.includes("lunch") || cats.includes("lunch")) return "lunch";
    return "dinner";
  };

  function planSlots() {
    const out = [];
    DAYS.forEach((day) => MEALS.forEach((m) => {
      if (!planOpts.meals[m.id]) return;
      if (plan[day]?.[m.id]?.out) return;                    // eating out / takeout: never fill
      if (planOpts.onlyEmpty && plan[day]?.[m.id]) return;
      out.push({ day, meal: m.id });
    }));
    return out;
  }

  async function planWeek() {
    const slots = planSlots();
    if (!slots.length) { setPlanError("No empty slots to fill for the meals you picked."); return; }
    const week = activeWeek;          // lock in the week being planned
    const startPlan = plan;
    setPlanError(""); setPlanResult(null);
    setPlanBusy("Planning your week…");

    // Saved library, best-rated first. Skip 1-2 star recipes entirely.
    const favorites = savedIds
      .map((id) => recipes.find((r) => r.id === id))
      .filter((r) => r && !((ratings[r.id] || 0) > 0 && ratings[r.id] <= 2))
      .sort((a, b) => (ratings[b.id] || 0) - (ratings[a.id] || 0))
      .slice(0, 40)
      .map((r) => ({ id: r.id, name: r.name, rating: ratings[r.id] || 0, meal: mealOf(r), time: r.time, ingredients: (r.ingredients || []).slice(0, 8).map((i) => i.item) }));

    // Don't repeat last archived week.
    const lastWeek = archives[0]?.plan || {};
    const avoidNames = [];
    Object.values(lastWeek).forEach((dp) => MEALS.forEach((m) => {
      const r = recipes.find((x) => x.id === dp?.[m.id]?.recipeId);
      if (r && !avoidNames.includes(r.name)) avoidNames.push(r.name);
    }));

    const pantry = inventory.map((inv) => ({
      item: inv.item, qty: inv.qty, unit: inv.unit,
      low: !!(inv.lowAt && parseFloat(inv.qty) <= parseFloat(inv.lowAt)),
    }));
    const distinct = {};
    MEALS.forEach((m) => { if (planOpts.meals[m.id]) distinct[m.id] = planOpts.distinct[m.id]; });
    const base = { servings: defaultServings, prefs, pantry: planOpts.usePantry ? pantry : [] };

    try {
      // Step 1: outline
      const r1 = await fetch("/.netlify/functions/plan-week", {
        method: "POST", headers: fnHeaders(),
        body: JSON.stringify({ ...base, mode: "outline", slots, distinct, favorites, avoidNames, usePantry: planOpts.usePantry, useFavorites: planOpts.useFavorites && favorites.length > 0 }),
      });
      const d1 = await r1.json();
      if (!r1.ok) throw new Error(d1.error || "Planning failed");
      const outline = d1.outline;
      const newList = outline.new || [];

      // Step 2: write each new recipe in parallel
      setPlanBusy(newList.length ? `Writing ${newList.length} new recipe${newList.length > 1 ? "s" : ""}…` : "Filling your week…");
      const shared = outline.shared_ingredients || [];
      const allNames = [
        ...newList.map((n) => n.name),
        ...(outline.assign || []).filter((a) => String(a.ref).startsWith("saved:")).map((a) => recipes.find((r) => r.id === String(a.ref).slice(6))?.name).filter(Boolean),
      ];
      const stamp = Date.now();
      const results = await Promise.allSettled(newList.map(async (n) => {
        const resp = await fetch("/.netlify/functions/plan-week", {
          method: "POST", headers: fnHeaders(),
          body: JSON.stringify({ ...base, mode: "recipe", recipe: n, others: [...new Set(allNames.filter((x) => x !== n.name))], shared }),
        });
        const d = await resp.json();
        if (!resp.ok) throw new Error(d.error || "Recipe failed");
        return { ...d.recipe, id: `plan_${stamp}_${n.key}`, servings: d.recipe.servings || defaultServings };
      }));
      const byKey = {};
      const failed = [];
      newList.forEach((n, i) => {
        if (results[i].status === "fulfilled") byKey[n.key] = results[i].value;
        else failed.push(n.name);
      });

      // Resolve each assignment to a recipe
      const valid = new Set(slots.map((s) => `${s.day}|${s.meal}`));
      const assignments = [];
      (outline.assign || []).forEach((a) => {
        const k = `${a.day}|${a.meal}`;
        if (!valid.has(k)) return;
        valid.delete(k);
        const ref = String(a.ref || "");
        const r = ref.startsWith("new:") ? byKey[ref.slice(4)] : ref.startsWith("saved:") ? recipes.find((x) => x.id === ref.slice(6)) : null;
        if (r) assignments.push({ day: a.day, meal: a.meal, r });
      });
      if (!assignments.length) throw new Error("The planner couldn't fill any slots. Try again.");

      const fresh = Object.values(byKey);
      setRecipes((prev) => [...fresh, ...prev]);
      setPlanUndo({ week, plan: startPlan, recipeIds: fresh.map((r) => r.id) });
      setWeeks((prev) => {
        const next = { ...(prev[week] || {}) };
        assignments.forEach(({ day, meal, r }) => {
          next[day] = { ...(next[day] || {}), [meal]: { recipeId: r.id, servings: r.servings || defaultServings } };
        });
        return { ...prev, [week]: next };
      });
      setChecked({});
      setPlanResult({
        summary: outline.summary || "",
        shared,
        pantryUsed: outline.pantry_used || [],
        filled: assignments.length,
        missed: slots.length - assignments.length,
        failed,
        favoritesUsed: [...new Set(assignments.filter(({ r }) => savedIds.includes(r.id)).map(({ r }) => r.name))],
      });
      setPlanOpen(false);
    } catch (e) {
      setPlanError(String(e.message || e));
    } finally {
      setPlanBusy("");
    }
  }

  function undoPlanWeek() {
    if (!planUndo) return;
    const { week, plan: prevPlan, recipeIds } = planUndo;
    setWeeks((prev) => ({ ...prev, [week]: prevPlan }));
    // drop generated recipes unless the user saved them in the meantime
    setRecipes((prev) => prev.filter((r) => !recipeIds.includes(r.id) || savedIds.includes(r.id)));
    setPlanUndo(null);
    setPlanResult(null);
  }

  // ---- Chat --------------------------------------------------------------
  async function sendChat(text) {
    const msg = (text ?? chatInput).trim();
    if (!msg || chatBusy) return;
    setChatInput("");
    const nextLog = [...chatLog, { role: "user", content: msg }];
    setChatLog(nextLog);
    setChatBusy(true);
    try {
      const planContext = [];
      DAYS.forEach((d) => {
        const dp = plan[d];
        if (!dp) return;
        MEALS.forEach((m) => {
          const entry = dp[m.id];
          if (!entry) return;
          if (entry.out) { planContext.push({ day: d, meal: m.label, name: `${OUT_KINDS[entry.out]?.label || "Eating out"}${entry.note ? ` (${entry.note})` : ""} — no cooking needed` }); return; }
          const r = recipes.find((x) => x.id === entry.recipeId);
          if (r) planContext.push({ day: d, meal: m.label, name: r.name });
        });
      });
      const resp = await fetch("/.netlify/functions/chat", {
        method: "POST",
        headers: fnHeaders(),
        body: JSON.stringify({
          messages: nextLog.map((m) => ({ role: m.role, content: m.content })),
          pantry: inventory,
          plan: planContext,
          servings: defaultServings,
          prefs,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "Chat failed");
      const fresh = data.recipes || [];
      if (fresh.length) setRecipes((prev) => [...fresh, ...prev]);
      setChatLog([...nextLog, { role: "assistant", content: data.reply || "…", recipes: fresh }]);
    } catch (e) {
      setChatLog([...nextLog, { role: "assistant", content: `Sorry — something went wrong: ${e.message}. Check that the chat function and API key are set up.`, recipes: [] }]);
    } finally {
      setChatBusy(false);
    }
  }

  function addRecipeToSlot(recipe, day, meal) {
    // ensure recipe is saved
    setRecipes((prev) => (prev.find((r) => r.id === recipe.id) ? prev : [recipe, ...prev]));
    setPlan((prev) => ({
      ...prev,
      [day]: { ...(prev[day] || {}), [meal]: { recipeId: recipe.id, servings: recipe.servings || defaultServings } },
    }));
    setAddingFor(null);
  }

  // Assign one recipe to the same meal slot on several days at once.
  function addRecipeToDays(recipe, days, meal) {
    if (!days || !days.length) return;
    setRecipes((prev) => (prev.find((r) => r.id === recipe.id) ? prev : [recipe, ...prev]));
    setPlan((prev) => {
      const next = { ...prev };
      days.forEach((day) => {
        next[day] = { ...(prev[day] || {}), [meal]: { recipeId: recipe.id, servings: recipe.servings || defaultServings } };
      });
      return next;
    });
    setAddingFor(null);
    setPickDays([]);
  }
  function togglePickDay(d) {
    setPickDays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : DAYS.filter((x) => x === d || prev.includes(x))));
  }

  // Move (swap) a meal between two slots, each identified as "day|meal".
  function moveSlot(fromKey, toKey) {
    if (fromKey === toKey) return;
    const [fromDay, fromMeal] = fromKey.split("|");
    const [toDay, toMeal] = toKey.split("|");
    setPlan((prev) => {
      const next = { ...prev };
      const fromDP = { ...(prev[fromDay] || {}) };
      const toDP = fromDay === toDay ? fromDP : { ...(prev[toDay] || {}) };
      const a = fromDP[fromMeal];
      const b = toDP[toMeal];
      if (b) fromDP[fromMeal] = b; else delete fromDP[fromMeal];
      if (a) toDP[toMeal] = a; else delete toDP[toMeal];
      // write back, dropping empty day objects
      if (Object.keys(fromDP).length) next[fromDay] = fromDP; else delete next[fromDay];
      if (Object.keys(toDP).length) next[toDay] = toDP; else delete next[toDay];
      return next;
    });
    setChecked({});
  }

  // Tap-to-move: works on touch and mouse. Tap a filled slot's handle to pick it
  // up, then tap any slot to move it there. Tapping the same slot cancels.
  function tapSlot(slotKey, hasMeal) {
    if (moving) {
      if (moving === slotKey) { setMoving(null); return; }  // tapped same -> cancel
      moveSlot(moving, slotKey);
      setMoving(null);
    } else if (hasMeal) {
      setMoving(slotKey);   // pick up
    }
  }


  // ---- Snacks (per day, freeform, optional buy toggle) -------------------
  function addSnack(day, text) {
    const t = (text || "").trim();
    if (!t) return;
    setPlan((prev) => {
      const dp = { ...(prev[day] || {}) };
      const snacks = [...(dp.snacks || []), { text: t, buy: true }];
      return { ...prev, [day]: { ...dp, snacks } };
    });
  }
  function toggleSnackBuy(day, idx) {
    setPlan((prev) => {
      const dp = { ...(prev[day] || {}) };
      const snacks = (dp.snacks || []).map((s, i) => (i === idx ? { ...s, buy: !s.buy } : s));
      return { ...prev, [day]: { ...dp, snacks } };
    });
  }
  function removeSnack(day, idx) {
    setPlan((prev) => {
      const dp = { ...(prev[day] || {}) };
      const snacks = (dp.snacks || []).filter((_, i) => i !== idx);
      if (snacks.length) dp.snacks = snacks; else delete dp.snacks;
      if (Object.keys(dp).length) return { ...prev, [day]: dp };
      const next = { ...prev }; delete next[day]; return next;
    });
  }

  // A slot can be "out" instead of a recipe: { out: "out" | "takeout", note }.
  // Out slots have no recipeId, so the grocery list, Mark cooked and the prep plan skip them.
  const OUT_KINDS = {
    out: { label: "Eating out", icon: UtensilsCrossed, bg: ["#EEE8FB", "#DCD0F6"], fg: "#5B3FA6" },
    takeout: { label: "Takeout", icon: ShoppingBag, bg: ["#E3F0FB", "#C7E0F5"], fg: "#1F5E8E" },
  };
  function setSlotOut(day, meal, kind, note) {
    setPlan((prev) => ({ ...prev, [day]: { ...(prev[day] || {}), [meal]: { out: kind, note: (note || "").trim() } } }));
    setChecked({});
  }

  function clearSlot(day, meal) {
    setPlan((prev) => {
      const next = { ...prev };
      const dp = { ...(prev[day] || {}) };
      delete dp[meal];
      if (Object.keys(dp).length) next[day] = dp; else delete next[day];
      return next;
    });
    setChecked({});
  }

  // ---- Household ----------------------------------------------------------
  // Headers for calls to our Netlify functions: they check the household code
  // so strangers can't use the AI features (and the API bill).
  function fnHeaders() {
    return { "Content-Type": "application/json", "x-household": supabase && household && household !== "local" ? household : "" };
  }
  async function strengthenCode() {
    if (!supabase || !household) return;
    const next = suggestCode();
    if (!window.confirm(`Switch your household code to:\n\n${next}\n\nYour data moves with it. Other phones or computers will need to enter the new code once.`)) return;
    try {
      const res = await moveHousehold(household, next);
      if (res === "ok") {
        setHousehold(next);
        setHouseholdState(next);
        setShowHousehold(false);
        window.alert(`Done! Your new code is:\n\n${next}\n\nWrite it down and enter it on your other devices.`);
      } else if (res === "needs-update") {
        window.alert("This needs the database security update first (supabase-security.sql).");
      } else {
        window.alert("Couldn't change the code (" + res + "). Please try again.");
      }
    } catch (e) {
      window.alert("Couldn't change the code: " + (e?.message || e));
    }
  }
  function joinHousehold(code) {
    const clean = setHousehold(code);
    if (!clean) return;
    setHouseholdState(clean);   // triggers the load effect for this code
    setCodeInput("");
    setShowHousehold(false);
  }
  function leaveHousehold() {
    clearHousehold();
    setHouseholdState("");
    // reset to a clean slate locally so the next household starts fresh in the UI
    setRecipes(SEED_RECIPES); setWeeks({ this: {}, next: {} }); setActiveWeek("this"); setInventory([]); setChecked({});
    setPrefs({ diet: "anything", avoid: "", dislikes: "", notes: "" });
    setPrefsDraft({ diet: "anything", avoid: "", dislikes: "", notes: "" });
    setShowHousehold(false);
  }

  // Force the PWA to fetch the latest deploy. IMPORTANT: we save the current
  // state to Supabase and WAIT for it to finish BEFORE clearing caches and
  // reloading — otherwise an in-flight save (e.g. recipes you just added) can
  // be interrupted by the reload and appear to "disappear" afterward.
  async function forceUpdate() {
    setUpdating(true);
    // 1) Flush current state to Supabase and wait for confirmation.
    try {
      if (supabase && household && loadedFor.current === household) {
        const state = { recipes, weeks, activeWeek, inventory, checked, defaultServings, prefs, archives, savedIds, extras, ratings, recipeCats, recipeCatMap, groceryMerges, notDupes, prepPlan };
        await saveHousehold(household, state);
      }
    } catch (e) {
      // If the save fails, STOP — don't wipe caches and reload over unsaved data.
      setUpdating(false);
      alert("Couldn't save your latest changes before updating. Check your connection and try again.");
      return;
    }
    // 2) Now it's safe to clear caches, drop the service worker, and hard-reload.
    try {
      if ("caches" in window) {
        const names = await caches.keys();
        await Promise.all(names.map((n) => caches.delete(n)));
      }
      if ("serviceWorker" in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
    } catch (e) {
      // even if clearing fails, still try a hard reload
    }
    window.location.reload();
  }

  function savePrefs() {
    setPrefs({ ...prefsDraft });   // this write triggers the sync effect
    setPrefsSaved(true);
    setTimeout(() => setPrefsSaved(false), 2500);
  }

  function setSlotServings(day, meal, servings) {
    const dp = plan[day];
    if (!dp || !dp[meal]) return;
    setPlan({ ...plan, [day]: { ...dp, [meal]: { ...dp[meal], servings: Math.max(1, servings) } } });
  }

  // ---- Aggregate ingredients (scaled by per-day servings) -----------------
  const aggregated = useMemo(() => {
    // Meal-prep model: each distinct recipe is cooked ONCE per week (one batch
    // at its own serving size), no matter how many days/slots it appears on.
    // So we collect the unique set of planned recipe ids, then add each recipe's
    // ingredients a single time.
    const usedRecipeIds = new Set();
    DAYS.forEach((day) => {
      const dayPlan = plan[day];
      if (!dayPlan) return;
      MEALS.forEach((m) => {
        const entry = dayPlan[m.id];
        // already-cooked meals are out of the pantry; don't put them back on the list
        if (entry?.recipeId && !entry.cooked) usedRecipeIds.add(entry.recipeId);
      });
    });

    const map = {};
    usedRecipeIds.forEach((rid) => {
      const r = recipes.find((x) => x.id === rid);
      if (!r) return;
      const scale = defaultServings / (r.servings || 1);   // match the popup's scaling
      r.ingredients.forEach((ing0) => {
        const tgt = groceryMerges[norm(ing0.item)];   // user-merged into another grocery item?
        const ing = tgt ? { ...ing0, item: tgt.item, cat: tgt.cat || ing0.cat } : ing0;
        const key = norm(ing.item) + "|" + ing.unit;
        if (!map[key]) map[key] = { ...ing, qty: 0 };
        map[key].qty += ing.qty * scale;   // one batch, scaled to the chosen serving size
      });
    });
    return Object.values(map);
  }, [plan, recipes, defaultServings, groceryMerges]);

  // How many day-slots each recipe fills this week (for the "cooked once, eaten N days" note)
  const recipeUsage = useMemo(() => {
    const counts = {};
    DAYS.forEach((day) => {
      MEALS.forEach((m) => {
        const rid = plan[day]?.[m.id]?.recipeId;
        if (rid) counts[rid] = (counts[rid] || 0) + 1;
      });
    });
    return counts;
  }, [plan]);

  // Assign a stable color to each recipe that appears on more than one slot,
  // so matching (batch-shared) meals are easy to spot at a glance.
  const recipeColors = useMemo(() => {
    const palette = ["#C67B4E", "#6B7B5A", "#4E7A8A", "#A6584F", "#8A6D3B", "#7A5C86", "#4F8A6B", "#B5793F"];
    // order recipe ids by first appearance in the week for consistent coloring
    const order = [];
    DAYS.forEach((day) => MEALS.forEach((m) => {
      const rid = plan[day]?.[m.id]?.recipeId;
      if (rid && !order.includes(rid)) order.push(rid);
    }));
    const map = {};
    let i = 0;
    order.forEach((rid) => {
      if (recipeUsage[rid] > 1) { map[rid] = palette[i % palette.length]; i++; }
    });
    return map;
  }, [plan, recipeUsage]);

  // Merged autocomplete index: built-in staples + items from recipes + past pantry entries.
  const itemIndex = useMemo(() => {
    const map = {};   // name -> {unit, cat}
    // 1) staples (lowest priority, filled first so others can override the unit)
    STAPLES.forEach(([name, unit, cat]) => { map[name.toLowerCase()] = { name, unit, cat }; });
    // 2) recipe ingredients (so pantry names match recipe names exactly)
    recipes.forEach((r) => (r.ingredients || []).forEach((ing) => {
      const key = norm(ing.item);
      if (key && !map[key]) map[key] = { name: ing.item, unit: ing.unit || "", cat: ing.cat || "pantry" };
    }));
    // 3) items already in the pantry (remembered)
    inventory.forEach((inv) => {
      const key = norm(inv.item);
      if (key && !map[key]) map[key] = { name: inv.item, unit: inv.unit || "", cat: "pantry" };
    });
    return Object.values(map).sort((a, b) => a.name.localeCompare(b.name));
  }, [recipes, inventory]);

  // Suggestions for the current pantry-input text.
  const itemSuggestions = useMemo(() => {
    const q = norm(newInv.item);
    if (!q) return [];
    const starts = [], contains = [];
    for (const it of itemIndex) {
      const n = it.name.toLowerCase();
      if (n === q) continue;
      if (n.startsWith(q)) starts.push(it);
      else if (n.includes(q)) contains.push(it);
      if (starts.length >= 8) break;
    }
    return [...starts, ...contains].slice(0, 8);
  }, [newInv.item, itemIndex]);

  // ---- Grocery list = needed minus pantry (with unit conversion) ----------
  const groceryList = useMemo(() => {
    const invMap = {};
    inventory.forEach((inv) => { invMap[norm(inv.item)] = inv; });
    const neededRaw = aggregated.map((ing) => {
      const have = invMap[norm(ing.item)];
      let needQty = ing.qty;
      if (have) {
        const needBase = toBase(ing.qty, ing.unit);
        const haveBase = toBase(parseFloat(have.qty) || 0, have.unit);
        if (needBase.base === haveBase.base && needBase.base !== "count") {
          const remainBase = Math.max(0, needBase.val - haveBase.val);
          needQty = needBase.val > 0 ? (remainBase / needBase.val) * ing.qty : 0;
        } else if (needBase.base === "count" && haveBase.base === "count") {
          needQty = Math.max(0, ing.qty - (parseFloat(have.qty) || 0));
        } else {
          needQty = 0; // have some form of it
        }
      }
      return { ...ing, needQty, have: !!have };
    }).filter((x) => x.needQty > 0.01);

    // Combine lines that share a name (e.g. after a merge, or "2 cups milk" +
    // "3 tbsp milk") into one entry. Compatible units are added together;
    // incompatible ones are kept side by side ("1 bunch + 3").
    const combinedMap = {};
    const needed = [];
    neededRaw.forEach((n) => {
      const k = norm(n.item);
      const ex = combinedMap[k];
      if (!ex) {
        const e = { ...n, parts: [{ qty: n.needQty, unit: n.unit || "" }] };
        combinedMap[k] = e; needed.push(e); return;
      }
      const nb = toBase(n.needQty, n.unit);
      let added = false;
      for (const part of ex.parts) {
        if ((part.unit || "").toLowerCase() === (n.unit || "").toLowerCase()) { part.qty += n.needQty; added = true; break; }
        const pb = toBase(1, part.unit);
        if (pb.base === nb.base && pb.base !== "count") { part.qty += nb.val / pb.val; added = true; break; }
      }
      if (!added) ex.parts.push({ qty: n.needQty, unit: n.unit || "" });
      ex.needQty = ex.parts[0].qty; ex.unit = ex.parts[0].unit;
    });

    const byCat = {};
    needed.forEach((n) => { (byCat[n.cat] ||= []).push(n); });

    // Add snack items that are toggled "buy", split into individual items,
    // deduped, and skipping anything already in the pantry.
    const snackItems = {};
    DAYS.forEach((day) => {
      (plan[day]?.snacks || []).forEach((sn) => {
        if (!sn.buy) return;
        splitSnack(sn.text).forEach((item) => {
          const key = norm(item);
          if (!key || invMap[key]) return;      // skip if owned
          snackItems[key] = item;               // dedupe by normalized name
        });
      });
    });
    const snackList = Object.values(snackItems).map((item) => ({ item, needQty: 1, unit: "", cat: "snacks", isSnack: true }));
    if (snackList.length) byCat.snacks = snackList;

    // Remove any items the user "took off" for this trip.
    if (tripHidden.length) {
      Object.keys(byCat).forEach((cat) => {
        byCat[cat] = byCat[cat].filter((n) => !tripHidden.includes(norm(n.item) + "|" + (n.unit || "")));
        if (!byCat[cat].length) delete byCat[cat];
      });
    }

    return byCat;
  }, [aggregated, inventory, plan, tripHidden]);

  const totalNeeded = Object.values(groceryList).reduce((a, arr) => a + arr.length, 0);
  const lowStock = inventory.filter((inv) => inv.lowAt && parseFloat(inv.qty) <= parseFloat(inv.lowAt));

  // Combined shopping list for in-store mode: grocery items + extras + low-stock staples.
  const shoppingItems = useMemo(() => {
    const out = [];
    CAT_ORDER.forEach((cat) => {
      (groceryList[cat] || []).forEach((n) => {
        out.push({ key: "g:" + norm(n.item) + (n.unit || ""), label: n.isSnack ? n.item : `${fmtNeed(n)} ${n.item}`, group: CAT_LABEL[cat] });
      });
    });
    extras.forEach((x) => out.push({ key: "x:" + x.id, label: x.text, group: "Extras" }));
    lowStock.forEach((inv) => out.push({ key: "l:" + norm(inv.item), label: `${inv.item} (running low)`, group: "Restock" }));
    return out;
  }, [groceryList, extras, lowStock]);

  // ---- Inventory ops ------------------------------------------------------
  function addInventory() {
    if (!newInv.item.trim()) return;
    const item = newInv.item.trim();
    const unit = newInv.unit.trim();
    const addQty = parseFloat(newInv.qty) || (newInv.qty === "" ? 1 : 0);
    setInventory((prev) => {
      // merge into an existing row with the same name AND same unit
      const idx = prev.findIndex((inv) => norm(inv.item) === norm(item) && (inv.unit || "") === unit);
      if (idx >= 0) {
        const next = [...prev];
        const cur = parseFloat(next[idx].qty) || 0;
        next[idx] = {
          ...next[idx],
          qty: String(Math.round((cur + addQty) * 100) / 100),
          // keep an existing low-at, or set it if this add specifies one
          lowAt: next[idx].lowAt || newInv.lowAt.trim(),
        };
        return next;
      }
      return [...prev, { item, qty: newInv.qty || "1", unit, lowAt: newInv.lowAt.trim() }];
    });
    setNewInv({ item: "", qty: "", unit: "oz", lowAt: "" });
    setShowSuggest(false);
  }
  function pickSuggestion(it) {
    // Fill the item name and a sensible default unit; keep qty/lowAt as-is.
    setNewInv((prev) => ({ ...prev, item: it.name, unit: it.unit || prev.unit }));
    setShowSuggest(false);
  }

  // ---- Receipt scanning --------------------------------------------------
  async function parseReceiptFile(file) {
    if (!file) return;
    setReceiptError("");
    setReceiptItems(null);
    setReceiptParsing(true);
    try {
      const { base64, mediaType } = await fileToCompressedBase64(file);
      const resp = await fetch("/.netlify/functions/parse-receipt", {
        method: "POST",
        headers: fnHeaders(),
        body: JSON.stringify({ imageBase64: base64, mediaType, pantry: inventory.map((inv) => inv.item) }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "Couldn't read that receipt");
      const items = (data.items || []).map((it) => {
        // Use Claude's suggested pantry match; otherwise fall back to a near-identical name.
        let match = it.match && inventory.some((inv) => norm(inv.item) === norm(it.match)) ? it.match : "";
        if (!match) {
          const k = nameKey(it.item);
          const hit = k && inventory.find((inv) => nameKey(inv.item) === k);
          if (hit) match = hit.item;
        }
        return { ...it, match, combine: !!match, include: true };
      });
      if (!items.length) throw new Error("No food items found on that receipt");
      setReceiptItems(items);
    } catch (e) {
      setReceiptError(String(e.message || e));
    } finally {
      setReceiptParsing(false);
    }
  }

  function toggleReceiptItem(idx) {
    setReceiptItems((prev) => prev.map((it, i) => (i === idx ? { ...it, include: !it.include } : it)));
  }
  function editReceiptItem(idx, field, value) {
    setReceiptItems((prev) => prev.map((it, i) => (i === idx ? { ...it, [field]: value } : it)));
  }
  function cancelReceipt() {
    setReceiptItems(null);
    setReceiptError("");
  }
  function confirmReceipt() {
    const chosen = (receiptItems || []).filter((it) => it.include && it.item.trim());
    if (!chosen.length) { setReceiptItems(null); return; }
    setInventory((prev) => {
      const next = [...prev];
      chosen.forEach((it) => {
        // 1) the user agreed to combine with a suggested pantry item
        let idx = it.match && it.combine ? next.findIndex((inv) => norm(inv.item) === norm(it.match)) : -1;
        // 2) otherwise merge into a row with the same name and a compatible unit
        if (idx < 0) idx = next.findIndex((inv) => norm(inv.item) === norm(it.item) && unitsCompatible(inv.unit, it.unit));
        if (idx >= 0) {
          next[idx] = addIntoPantryRow(next[idx], it.qty, it.unit);
        } else {
          next.push({ item: it.item.trim(), qty: String(it.qty || 1), unit: it.unit || "", lowAt: "" });
        }
      });
      return next;
    });
    setReceiptItems(null);
  }

  function adjustInv(idx, delta) {
    const next = [...inventory];
    const cur = parseFloat(next[idx].qty) || 0;
    next[idx] = { ...next[idx], qty: String(Math.max(0, Math.round((cur + delta) * 100) / 100)) };
    setInventory(next);
  }
  function removeInventory(idx) { setInventory(inventory.filter((_, i) => i !== idx)); }

  // Manually merge pantry item at fromIdx INTO the item at intoIdx, then remove the source.
  // Combines quantities, converting units when both are the same measurement type.
  function mergeInventory(fromIdx, intoIdx) {
    if (fromIdx === intoIdx) { setMergeFrom(null); return; }
    setInventory((prev) => {
      const from = prev[fromIdx];
      const into = prev[intoIdx];
      if (!from || !into) return prev;
      const fromBase = toBase(parseFloat(from.qty) || 0, from.unit);
      const intoBase = toBase(parseFloat(into.qty) || 0, into.unit);
      let newQty;
      if (fromBase.base === intoBase.base && fromBase.base !== "count") {
        // same measurement type (both weight or both volume): convert into the target's unit
        const targetUnitFactor = toBase(1, into.unit).val || 1;
        newQty = (intoBase.val + fromBase.val) / targetUnitFactor;
      } else {
        // different or countable units: just add the raw numbers, keep target's unit
        newQty = (parseFloat(into.qty) || 0) + (parseFloat(from.qty) || 0);
      }
      const merged = { ...into, qty: String(Math.round(newQty * 100) / 100), lowAt: into.lowAt || from.lowAt };
      // rebuild list: replace target, drop source
      return prev
        .map((inv, i) => (i === intoIdx ? merged : inv))
        .filter((_, i) => i !== fromIdx);
    });
    setMergeFrom(null);
  }
  // ---- Find duplicate pantry rows ------------------------------------------
  const dupKey = (names) => names.map(norm).sort().join("|");
  async function findDuplicates() {
    setDupError("");
    setDupGroups(null);
    setDupLoading(true);
    let groups = [];
    try {
      const resp = await fetch("/.netlify/functions/pantry-duplicates", {
        method: "POST",
        headers: fnHeaders(),
        body: JSON.stringify({ items: inventory.map(({ item, qty, unit }) => ({ item, qty, unit })) }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(data.error || "Couldn't check for duplicates");
      // keep only names that are still in the pantry
      const have = new Set(inventory.map((inv) => norm(inv.item)));
      groups = (data.groups || [])
        .map((g) => ({ ...g, items: (g.items || []).filter((n) => have.has(norm(n))) }))
        .filter((g) => g.items.length > 1);
    } catch (e) {
      setDupError(String(e.message || e) + " (showing only exact-name matches)");
    }
    // Backup: rows whose names are near-identical (plurals, word order, "organic").
    const used = new Set(groups.flatMap((g) => g.items.map(norm)));
    const byKey = {};
    inventory.forEach((inv) => {
      const k = nameKey(inv.item);
      if (k && !used.has(norm(inv.item))) (byKey[k] ||= []).push(inv.item);
    });
    Object.values(byKey).forEach((names) => {
      if (names.length > 1) groups.push({ keep: names[0], items: names });
    });
    const skip = new Set(notDupes);
    setDupGroups(groups.filter((g) => g.items.length > 1 && !skip.has(dupKey(g.items))));
    setDupLoading(false);
  }
  function setDupKeep(gi, name) {
    setDupGroups((prev) => prev.map((g, i) => (i === gi ? { ...g, keep: name } : g)));
  }
  function combineDupGroup(gi) {
    const g = dupGroups?.[gi];
    if (!g) return;
    const members = new Set(g.items.map(norm));
    setInventory((prev) => {
      const rows = prev.filter((inv) => members.has(norm(inv.item)));
      if (rows.length < 2) return prev;
      const target = rows.find((r) => norm(r.item) === norm(g.keep)) || rows[0];
      let merged = { ...target };
      rows.forEach((r) => {
        if (r === target) return;
        merged = addIntoPantryRow(merged, r.qty, r.unit);
        if (!merged.lowAt && r.lowAt) merged.lowAt = r.lowAt;
      });
      return prev.flatMap((inv) => (inv === target ? [merged] : rows.includes(inv) ? [] : [inv]));
    });
    setDupGroups((prev) => prev.filter((_, i) => i !== gi));
  }
  function dismissDupGroup(gi) {
    const g = dupGroups?.[gi];
    if (!g) return;
    setNotDupes((prev) => [...new Set([...prev, dupKey(g.items)])]);
    setDupGroups((prev) => prev.filter((_, i) => i !== gi));
  }

  function toggleCheck(key) { setChecked({ ...checked, [key]: !checked[key] }); }

  // ---- Extras: non-pantry grocery add-ons (paper towels, coffee, etc.) ----
  function addExtra(text) {
    const t = (text || "").trim();
    if (!t) return;
    setExtras((prev) => [...prev, { id: `x_${Date.now()}`, text: t, recurring: false, done: false }]);
    setExtraInput("");
  }
  function toggleExtraDone(id) {
    setExtras((prev) => prev.map((x) => (x.id === id ? { ...x, done: !x.done } : x)));
  }
  function toggleExtraRecurring(id) {
    setExtras((prev) => prev.map((x) => (x.id === id ? { ...x, recurring: !x.recurring } : x)));
  }
  function removeExtra(id) {
    setExtras((prev) => prev.filter((x) => x.id !== id));
  }

  // "Take off": you actually have this item; the pantry name just didn't match.
  // Add it to the pantry with enough quantity to cover the need (so it matches
  // and clears going forward), and hide it from THIS trip's list.
  function takeOffItem(n) {
    const already = inventory.find((inv) => norm(inv.item) === norm(n.item) && (inv.unit || "") === (n.unit || ""));
    if (!already) {
      // stock it at the needed amount (rounded up a touch) so deduction fully clears it
      const qty = n.isSnack ? 1 : Math.max(1, Math.ceil((n.needQty || 1) * 10) / 10);
      setInventory((prev) => [...prev, { item: n.item, qty: String(qty), unit: n.unit || "", lowAt: "" }]);
    }
    // hide for this trip only (resets when the plan changes / next week)
    const key = norm(n.item) + "|" + (n.unit || "");
    setTripHidden((prev) => (prev.includes(key) ? prev : [...prev, key]));
  }

  // ---- Grocery merges -------------------------------------------------------
  // Merge one grocery item into another (e.g. "scallions" into "green onions").
  // Remembered, so the same ingredients stay combined in future weeks.
  function mergeGroceryInto(src, tgt) {
    const s = norm(src.item), t = norm(tgt.item);
    setGMergeFrom(null);
    if (!s || s === t) return;
    setGroceryMerges((prev) => {
      const next = {};
      Object.entries(prev).forEach(([k, v]) => {
        next[k] = norm(v.item) === s ? { item: tgt.item, cat: tgt.cat } : v; // re-point anything already merged into src
      });
      next[s] = { item: tgt.item, cat: tgt.cat };
      delete next[t];
      return next;
    });
    setChecked({});
  }
  function unmergeGrocery(srcKey) {
    setGroceryMerges((prev) => { const next = { ...prev }; delete next[srcKey]; return next; });
    setChecked({});
  }
  const mergedSources = useMemo(() => {
    const m = {};
    Object.entries(groceryMerges).forEach(([k, v]) => { (m[norm(v.item)] ||= []).push(k); });
    return m;
  }, [groceryMerges]);

  // ---- Week archive ------------------------------------------------------
  function planIsEmpty() {
    return !Object.values(plan).some((dp) => dp && Object.keys(dp).length);
  }
  // helper: does a day have any meal in a slot (ignoring snacks)?
  function dayHasMeals(dp) {
    return MEALS.some((m) => dp && dp[m.id]);
  }

  function archiveWeek() {
    if (planIsEmpty()) return;
    // Snapshot the current grocery list, flattened by category.
    const grocery = [];
    CAT_ORDER.forEach((cat) => {
      (groceryList[cat] || []).forEach((n) =>
        grocery.push({ cat, item: n.item, qty: n.needQty, unit: n.unit })
      );
    });
    const now = new Date();
    const label = now.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
    const entry = {
      id: `week_${now.getTime()}`,
      label: `Week of ${label}`,
      savedAt: now.toISOString(),
      plan,            // snapshot of the week being archived
      grocery,
    };
    setArchives((prev) => [entry, ...prev]);
    setChecked({});
    setExtras((prev) => prev.filter((x) => x.recurring).map((x) => ({ ...x, done: false })));

    // Roll forward: if archiving "this" week, slide "next" into "this" and empty "next".
    // If archiving "next", just empty "next".
    setWeeks((prev) => {
      if (activeWeek === "this") return { this: prev.next || {}, next: {} };
      return { ...prev, next: {} };
    });
    setActiveWeek("this");
    setShowArchives(true);
  }

  function reloadArchive(id) {
    const a = archives.find((x) => x.id === id);
    if (!a) return;
    // reload as fresh (un-cooked) meals
    const fresh = {};
    Object.entries(a.plan || {}).forEach(([day, dp]) => {
      const ndp = { ...dp };
      MEALS.forEach((m) => { if (ndp[m.id]) { ndp[m.id] = { ...ndp[m.id] }; delete ndp[m.id].cooked; delete ndp[m.id].used; } });
      fresh[day] = ndp;
    });
    setPlan(fresh);
    setChecked({});
    setShowArchives(false);
    setTab("plan");
  }

  function deleteArchive(id) {
    setArchives((prev) => prev.filter((x) => x.id !== id));
  }

  // ---- Saved recipe library ----------------------------------------------
  const savedRecipes = useMemo(
    () => savedIds
      .map((id) => recipes.find((r) => r.id === id))
      .filter(Boolean)
      .sort((a, b) => (ratings[b.id] || 0) - (ratings[a.id] || 0)),   // highest rated first
    [savedIds, recipes, ratings]
  );

  function saveRecipe(recipe) {
    // ensure the recipe exists in the pool, then mark it saved
    setRecipes((prev) => (prev.find((r) => r.id === recipe.id) ? prev : [recipe, ...prev]));
    setSavedIds((prev) => (prev.includes(recipe.id) ? prev : [recipe.id, ...prev]));
  }
  function unsaveRecipe(id) {
    setSavedIds((prev) => prev.filter((x) => x !== id));
  }
  // ---- Recipe categories -------------------------------------------------
  function assignCat(recipeId, cat) {
    setRecipeCatMap((prev) => {
      const cur = prev[recipeId] || [];
      const next = cur.includes(cat) ? cur.filter((c) => c !== cat) : [...cur, cat];  // toggle
      const map = { ...prev };
      if (next.length) map[recipeId] = next; else delete map[recipeId];
      return map;
    });
  }
  function addRecipeCat(name) {
    const n = (name || "").trim();
    if (!n || recipeCats.includes(n)) return;
    setRecipeCats((prev) => [...prev, n]);
  }
  function renameRecipeCat(oldName, newName) {
    const n = (newName || "").trim();
    if (!n || (n !== oldName && recipeCats.includes(n))) return;
    setRecipeCats((prev) => prev.map((c) => (c === oldName ? n : c)));
    setRecipeCatMap((prev) => {
      const map = {};
      Object.entries(prev).forEach(([rid, cats]) => { map[rid] = cats.map((c) => (c === oldName ? n : c)); });
      return map;
    });
  }
  function removeRecipeCat(name) {
    setRecipeCats((prev) => prev.filter((c) => c !== name));
    setRecipeCatMap((prev) => {
      const map = {};
      Object.entries(prev).forEach(([rid, cats]) => {
        const kept = cats.filter((c) => c !== name);
        if (kept.length) map[rid] = kept;
      });
      return map;
    });
  }

  function setRating(id, stars) {
    setRatings((prev) => {
      const next = { ...prev };
      if (prev[id] === stars) delete next[id];   // tapping the current rating clears it
      else next[id] = stars;
      return next;
    });
  }

  // ---- Recipe editing ----------------------------------------------------
  function startEdit(recipe) {
    // deep copy so edits don't touch the live recipe until saved
    setEditDraft(JSON.parse(JSON.stringify(recipe)));
  }
  function editField(field, value) {
    setEditDraft((prev) => ({ ...prev, [field]: value }));
  }
  function editIngredient(i, field, value) {
    setEditDraft((prev) => {
      const ingredients = prev.ingredients.map((ing, idx) => (idx === i ? { ...ing, [field]: value } : ing));
      return { ...prev, ingredients };
    });
  }
  function addEditIngredient() {
    setEditDraft((prev) => ({ ...prev, ingredients: [...prev.ingredients, { item: "", qty: 1, unit: "", cat: "pantry" }] }));
  }
  function removeEditIngredient(i) {
    setEditDraft((prev) => ({ ...prev, ingredients: prev.ingredients.filter((_, idx) => idx !== i) }));
  }
  function editStep(i, value) {
    setEditDraft((prev) => ({ ...prev, steps: (prev.steps || []).map((s, idx) => (idx === i ? value : s)) }));
  }
  function addEditStep() {
    setEditDraft((prev) => ({ ...prev, steps: [...(prev.steps || []), ""] }));
  }
  function removeEditStep(i) {
    setEditDraft((prev) => ({ ...prev, steps: (prev.steps || []).filter((_, idx) => idx !== i) }));
  }
  function saveEdit() {
    const d = editDraft;
    if (!d) return;
    // clean up: coerce numbers, drop blank ingredients/steps
    const cleaned = {
      ...d,
      time: parseInt(d.time) || 0,
      servings: Math.max(1, parseInt(d.servings) || 1),
      tags: Array.isArray(d.tags) ? d.tags : String(d.tags || "").split(",").map((t) => t.trim()).filter(Boolean),
      ingredients: d.ingredients
        .filter((ing) => ing.item.trim())
        .map((ing) => ({ ...ing, item: ing.item.trim().toLowerCase(), qty: parseFloat(ing.qty) || 0 })),
      steps: (d.steps || []).map((s) => s.trim()).filter(Boolean),
    };
    setRecipes((prev) => prev.map((r) => (r.id === cleaned.id ? cleaned : r)));
    setViewRecipe(cleaned);   // keep modal open showing the saved version
    setEditDraft(null);
  }

  // ---- Cook a meal: subtract its ingredients from the pantry ----
  // Helper: all slot keys ("day|meal") currently using this recipe id.
  function slotsForRecipe(recipeId) {
    const keys = [];
    DAYS.forEach((day) => MEALS.forEach((m) => {
      if (plan[day]?.[m.id]?.recipeId === recipeId) keys.push(`${day}|${m.id}`);
    }));
    return keys;
  }

  // Set/clear the cooked flag on every slot in this week that uses the recipe.
  // `used` records exactly what was taken out of the pantry, so unmarking can put it back.
  function setRecipeCooked(recipeId, cooked, used) {
    setPlan((prev) => {
      const next = { ...prev };
      DAYS.forEach((day) => {
        const dp = prev[day];
        if (!dp) return;
        let changed = false;
        const ndp = { ...dp };
        MEALS.forEach((m) => {
          if (dp[m.id]?.recipeId === recipeId) {
            const e = { ...dp[m.id] };
            if (cooked) { e.cooked = true; if (used) e.used = used; }
            else { delete e.cooked; delete e.used; }
            ndp[m.id] = e; changed = true;
          }
        });
        if (changed) next[day] = ndp;
      });
      return next;
    });
  }

  // Find the pantry row for an ingredient: exact name first, then a loose match
  // ("chicken breasts" = "chicken breast", "organic spinach" = "spinach").
  function findPantryRow(list, name) {
    let i = list.findIndex((inv) => norm(inv.item) === norm(name));
    if (i < 0) {
      const k = nameKey(name);
      if (k) i = list.findIndex((inv) => nameKey(inv.item) === k);
    }
    return i;
  }

  function cookMeal(recipe, slotKey) {
    if (!recipe) return;
    const [sDay, sMeal] = slotKey.split("|");
    if (plan[sDay]?.[sMeal]?.cooked) return;   // already cooked — don't deplete twice
    // one batch, scaled to the current default servings (matches the grocery model)
    const scale = defaultServings / (recipe.servings || 1);
    const next = inventory.map((inv) => ({ ...inv }));
    const used = [];      // [{item, qty, unit}] in the pantry row's own unit
    const outOf = [];     // in the pantry but already at 0
    const missing = [];   // not tracked in the pantry at all
    (recipe.ingredients || []).forEach((ing) => {
      let idx = findPantryRow(next, ing.item);
      const merged = groceryMerges[norm(ing.item)]?.item;   // grocery-list merge, e.g. scallions -> green onions
      if (idx < 0 && merged) idx = findPantryRow(next, merged);
      if (idx < 0) { missing.push(ing.item); return; }
      const row = next[idx];
      const have = parseFloat(row.qty) || 0;
      if (have <= 0) { outOf.push(row.item); return; }
      const need = (parseFloat(ing.qty) || 0) * scale;
      const nb = toBase(need, ing.unit), hb = toBase(have, row.unit);
      let take = nb.base === hb.base && nb.base !== "count" ? nb.val / (toBase(1, row.unit).val || 1) : need;
      take = Math.round(Math.min(have, take) * 100) / 100;
      if (take <= 0) return;
      next[idx] = { ...row, qty: String(Math.round((have - take) * 100) / 100) };
      const u = used.find((x) => norm(x.item) === norm(row.item));
      if (u) u.qty = Math.round((u.qty + take) * 100) / 100;
      else used.push({ item: row.item, qty: take, unit: row.unit || "" });
    });
    setInventory(next);
    // mark EVERY slot using this recipe as cooked (batch cooked once, eaten across days)
    setRecipeCooked(recipe.id, true, used);
    setLeftoverAsk({ name: recipe.name, used, outOf, missing });
  }

  // Unmark a recipe as cooked and put back exactly what cooking it took out of the pantry.
  function uncookRecipe(recipeId) {
    let used = null;
    DAYS.forEach((day) => MEALS.forEach((m) => {
      const e = plan[day]?.[m.id];
      if (!used && e?.recipeId === recipeId && e.cooked && Array.isArray(e.used)) used = e.used;
    }));
    if (used?.length) {
      setInventory((prev) => {
        const next = [...prev];
        used.forEach((u) => {
          const i = next.findIndex((inv) => norm(inv.item) === norm(u.item));
          if (i >= 0) next[i] = addIntoPantryRow(next[i], u.qty, u.unit);
          else next.push({ item: u.item, qty: String(u.qty), unit: u.unit || "", lowAt: "" });   // row was deleted since
        });
        return next;
      });
    }
    setRecipeCooked(recipeId, false);
    const r = recipes.find((x) => x.id === recipeId);
    setLeftoverAsk({ name: r?.name || "this meal", restored: used || [] });
  }

  // Log leftover servings into the pantry so the assistant and planner know about them.
  function logLeftovers(name, servings) {
    const item = `leftover ${name.toLowerCase()}`;
    setInventory((prev) => {
      const idx = prev.findIndex((inv) => norm(inv.item) === norm(item));
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: String((parseFloat(next[idx].qty) || 0) + servings) };
        return next;
      }
      return [...prev, { item, qty: String(servings), unit: "serving", lowAt: "" }];
    });
    setLeftoverAsk(null);
  }

  // The "unmarked, put back ..." note closes itself; the "cooked" note waits for a leftovers answer.
  useEffect(() => {
    if (!leftoverAsk?.restored) return;
    const t = setTimeout(() => setLeftoverAsk((cur) => (cur === leftoverAsk ? null : cur)), 6000);
    return () => clearTimeout(t);
  }, [leftoverAsk]);

  // Recipes currently used in the week that aren't yet saved (for quick "save from week")
  const weekRecipesUnsaved = useMemo(() => {
    const ids = new Set();
    DAYS.forEach((day) => MEALS.forEach((m) => {
      const rid = plan[day]?.[m.id]?.recipeId;
      if (rid && !savedIds.includes(rid)) ids.add(rid);
    }));
    return [...ids].map((id) => recipes.find((r) => r.id === id)).filter(Boolean);
  }, [plan, savedIds, recipes]);

  async function parseImageFile(file) {
    if (!file) return;
    setParseError("");
    setParsing(true);
    try {
      const { base64, mediaType } = await fileToCompressedBase64(file);
      const resp = await fetch("/.netlify/functions/parse-recipe", {
        method: "POST",
        headers: fnHeaders(),
        body: JSON.stringify({ imageBase64: base64, mediaType }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "Couldn't read that image");
      if (data.recipe) saveRecipe(data.recipe);   // save straight to library
    } catch (e) {
      setParseError(String(e.message || e));
    } finally {
      setParsing(false);
    }
  }

  // Clear a stale cost estimate whenever the grocery list changes.
  useEffect(() => { setCostEstimate(null); setCostSig(null); }, [aggregated, plan]);
  // Reset "taken off for this trip" items when the plan changes (new trip).
  useEffect(() => { setTripHidden([]); }, [plan]);

  async function estimateCost() {
    setCostError("");
    // flatten the grocery list into item + qty + unit
    const items = [];
    CAT_ORDER.forEach((cat) => {
      (groceryList[cat] || []).forEach((n) => {
        items.push({ item: n.item, qty: n.isSnack ? 1 : Math.round(n.needQty * 100) / 100, unit: n.unit || "" });
      });
    });
    if (!items.length) { setCostEstimate(0); return; }
    // If we already estimated this exact list, reuse it (stable + free).
    const sig = JSON.stringify(items);
    if (costEstimate !== null && costSig === sig) return;

    setCostEstimating(true);
    try {
      const resp = await fetch("/.netlify/functions/estimate-cost", {
        method: "POST",
        headers: fnHeaders(),
        body: JSON.stringify({ items }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "Couldn't estimate cost");
      const prices = data.prices || {};
      const total = Object.values(prices).reduce((a, v) => a + (parseFloat(v) || 0), 0);
      setCostEstimate(Math.round(total * 100) / 100);
      setCostSig(sig);
    } catch (e) {
      setCostError(String(e.message || e));
    } finally {
      setCostEstimating(false);
    }
  }

  function exportList() {
    let txt = "GROCERY LIST\n" + "=".repeat(30) + "\n\n";
    CAT_ORDER.forEach((cat) => {
      const arr = groceryList[cat];
      if (!arr?.length) return;
      txt += CAT_LABEL[cat].toUpperCase() + "\n";
      arr.forEach((n) => { txt += n.isSnack ? `  [ ] ${n.item}\n` : `  [ ] ${fmtNeed(n)} ${n.item}\n`; });
      txt += "\n";
    });
    if (extras.length) {
      txt += "EXTRAS\n";
      extras.forEach((x) => { txt += `  [ ] ${x.text}\n`; });
      txt += "\n";
    }
    const blob = new Blob([txt], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "grocery-list.txt"; a.click();
    URL.revokeObjectURL(url);
  }

  // Build the grocery list as clean plain text for texting / pasting.
  function buildListText() {
    let txt = "🛒 Grocery List\n\n";
    CAT_ORDER.forEach((cat) => {
      const arr = groceryList[cat];
      if (!arr?.length) return;
      txt += CAT_LABEL[cat] + "\n";
      arr.forEach((n) => { txt += n.isSnack ? `• ${n.item}\n` : `• ${fmtNeed(n)} ${n.item}\n`; });
      txt += "\n";
    });
    if (extras.length) {
      txt += "Extras\n";
      extras.forEach((x) => { txt += `• ${x.text}\n`; });
    }
    return txt.trim();
  }

  // Share/copy the grocery list so it can go into a text message, notes, etc.
  // On phones this opens the native share sheet (which includes Messages);
  // otherwise it copies to the clipboard.
  async function shareList() {
    const txt = buildListText();
    if (!txt) { alert("Nothing on the list yet."); return; }
    // Prefer the native share sheet on phones (lets you pick Messages directly).
    if (navigator.share) {
      try { await navigator.share({ title: "Grocery List", text: txt }); return; }
      catch (e) { /* user cancelled or share unavailable — fall through to copy */ }
    }
    // Otherwise copy to clipboard.
    try {
      await navigator.clipboard.writeText(txt);
      alert("Grocery list copied — paste it into a text message.");
    } catch (e) {
      // very old browsers: show it so it can be copied by hand
      prompt("Copy your grocery list:", txt);
    }
  }

  // Design tokens. "sage" is the accent green (name kept from the old palette);
  // "clay" used to be orange and now maps to the same green for primary buttons.
  const C = {
    bg: "#F3F2F4", ink: "#18141F", sub: "#6E6A78", line: "#E6E4EA",
    sage: "#00693E", sageD: "#00532F", clay: "#00693E", cream: "#FFFFFF", chip: "#F0EFF2", amber: "#B45309",
    tint: "#E5F2EB", warnBg: "#FFF4DB", warn: "#9A5B00", danger: "#B42318",
    cta: "#FFC84E", ctaD: "#F5B82E", ctaInk: "#18141F",   // yellow pill buttons with dark text
  };
  // Colored tags per meal type.
  const MEAL_TAG = {
    breakfast: { bg: "#FEF3C7", fg: "#92400E" },
    lunch: { bg: "#E0F2FE", fg: "#075985" },
    dinner: { bg: "#DCFCE7", fg: "#166534" },
    snacks: { bg: "#F3E8FF", fg: "#6B21A8" },
  };

  // Desktop: underline tabs in the header. Phone: fixed bottom tab bar.
  const tabBtn = (id, label, Icon, badge) => {
    const active = tab === id;
    return (
      <button key={id} onClick={() => setTab(id)} aria-current={active ? "page" : undefined} style={{
        display: "flex", alignItems: "center", gap: 8, padding: "18px 2px 16px", border: "none", background: "transparent",
        borderBottom: `3px solid ${active ? C.sage : "transparent"}`, marginBottom: -1,
        cursor: "pointer", fontSize: 15, fontWeight: active ? 700 : 500, color: active ? C.ink : C.sub, whiteSpace: "nowrap",
      }}>
        <Icon size={18} strokeWidth={active ? 2.4 : 2} color={active ? C.sage : C.sub} />
        {label}
        {badge > 0 && <span style={{ background: active ? C.sage : C.chip, color: active ? "#fff" : C.sub, borderRadius: 999, padding: "1px 7px", fontSize: 11.5, fontWeight: 700 }}>{badge}</span>}
      </button>
    );
  };
  const navBtn = (id, label, Icon, badge) => {
    const active = tab === id;
    return (
      <button key={id} onClick={() => { setTab(id); window.scrollTo({ top: 0 }); }} aria-current={active ? "page" : undefined} style={{
        flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 3, padding: "8px 0 6px",
        border: "none", background: "transparent", cursor: "pointer", color: active ? C.sage : C.sub, position: "relative",
      }}>
        <span style={{ position: "relative", display: "flex" }}>
          <Icon size={23} strokeWidth={active ? 2.4 : 1.9} />
          {badge > 0 && <span style={{ position: "absolute", top: -5, right: -11, minWidth: 18, height: 18, padding: "0 5px", borderRadius: 999, background: active ? C.sage : C.ink, color: "#fff", fontSize: 10.5, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", border: "2px solid #fff" }}>{badge}</span>}
        </span>
        <span style={{ fontSize: 11, fontWeight: active ? 700 : 500 }}>{label}</span>
      </button>
    );
  };
  const tabs = [
    ["plan", "Plan", "Meal Plan", Calendar, 0],
    ["grocery", "List", "Grocery List", ShoppingCart, totalNeeded],
    ["recipes", "Recipes", "Recipes", BookOpen, 0],
    ["inventory", "Pantry", "Pantry", Package, 0],
  ];

  const uiFont = "Figtree, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
  const displayFont = "'DM Serif Display', Georgia, serif";

  // Household setup screen (only when Supabase is on and no code joined yet)
  if (supabase && !household) {
    return (
      <div style={{ background: C.bg, minHeight: "100vh", color: C.ink, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
        <div style={{ maxWidth: 440, width: "100%", background: C.cream, border: `1px solid ${C.line}`, borderRadius: 18, padding: 30 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
            <div style={{ background: C.sage, borderRadius: 10, padding: 8, display: "flex" }}><Utensils size={22} color="#fff" /></div>
            <h1 style={{ margin: 0, fontSize: 26 }}>WeeklyForkast</h1>
          </div>
          <p style={{ fontFamily: uiFont, fontSize: 14, color: C.sub, lineHeight: 1.6, marginTop: 0 }}>
            Enter a household code to open your shared kitchen. Everyone who uses the same code sees the same plan, pantry, and preferences — on any device. Pick a code together and share it.
          </p>
          <div style={{ fontFamily: uiFont }}>
            <input
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && joinHousehold(codeInput)}
              placeholder="e.g. smith-family"
              style={{ width: "100%", padding: "12px 14px", borderRadius: 10, border: `1px solid ${C.line}`, fontSize: 15, background: C.bg, marginBottom: 6 }}
            />
            {codeInput && normalizeCode(codeInput) !== codeInput.trim().toLowerCase() && (
              <div style={{ fontSize: 12, color: C.sub, marginBottom: 6 }}>Will be saved as: <strong>{normalizeCode(codeInput)}</strong></div>
            )}
            <button onClick={() => joinHousehold(codeInput)} disabled={!normalizeCode(codeInput)} style={{
              width: "100%", padding: "12px", background: C.sage, color: "#fff", border: "none", borderRadius: 10,
              fontSize: 15, fontWeight: 700, cursor: normalizeCode(codeInput) ? "pointer" : "not-allowed", opacity: normalizeCode(codeInput) ? 1 : .5, marginBottom: 12,
            }}>Open kitchen</button>
            <button onClick={() => setCodeInput(suggestCode())} style={{
              width: "100%", padding: "10px", background: "transparent", color: C.sageD, border: `1px dashed ${C.line}`, borderRadius: 10,
              fontSize: 13, cursor: "pointer",
            }}>Suggest a code for me</button>
            <p style={{ fontSize: 12, color: C.sub, lineHeight: 1.5, marginTop: 16 }}>
              Anyone with the code can see and edit this kitchen, so treat it like a shared password. Choose something not easy to guess if you'd like it private.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const ratingsCount = (list) => list.filter((r) => ratings[r.id]).length;
  // Renders one saved-recipe card (used within each category group).
  function renderRecipeCard(r) {
    const cats = recipeCatMap[r.id] || [];
    const pickedUp = catPickup === r.id;
    const adding = addingSavedFor?.recipeId === r.id;
    const iconBtn = { width: 34, height: 34, borderRadius: 999, border: "none", background: "transparent", color: C.sub, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 };
    return (
      <div key={r.id} style={{ gridColumn: adding ? "1 / -1" : undefined, background: C.cream, borderRadius: 18, overflow: "hidden", boxShadow: pickedUp ? `0 0 0 2px ${C.sage}` : "0 2px 12px rgba(24,20,31,.06)", display: "flex", flexDirection: "column" }}>
        <div style={{ display: adding && !isMobile ? "flex" : "block" }}>
          <div onClick={() => setViewRecipe(r)} style={{ cursor: "pointer", width: adding && !isMobile ? 220 : "100%", flexShrink: 0 }}>
            {recipePhoto(r, { h: isMobile ? 120 : 170, radius: 0 })}
          </div>
          <div style={{ padding: isMobile ? "10px 12px 10px" : "14px 16px 12px", flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 1, marginBottom: 4 }}>
              {[1, 2, 3, 4, 5].map((st) => (
                <button key={st} onClick={() => setRating(r.id, st)} title={`${st} star${st > 1 ? "s" : ""}`} aria-label={`Rate ${st} star${st > 1 ? "s" : ""}`} style={{ background: "none", border: "none", cursor: "pointer", padding: 1, display: "flex" }}>
                  <Star size={isMobile ? 13 : 14} color={C.ink} fill={(ratings[r.id] || 0) >= st ? C.ink : "none"} strokeWidth={1.8} />
                </button>
              ))}
            </div>
            <div onClick={() => setViewRecipe(r)} style={{ fontSize: isMobile ? 15 : 16.5, fontWeight: 700, lineHeight: 1.25, cursor: "pointer" }}>{r.name}</div>
            <div style={{ fontSize: 12.5, color: C.sub, marginTop: 3 }}>{r.time} min · makes {r.servings}</div>
            {cats.length > 0 && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginTop: 8 }}>
                {cats.map((c) => (
                  <span key={c} style={{ display: "inline-flex", alignItems: "center", gap: 3, fontSize: 11.5, fontWeight: 600, color: C.ink, background: C.chip, borderRadius: 999, padding: "2px 4px 2px 9px" }}>
                    {c}
                    <button onClick={() => assignCat(r.id, c)} title={`Remove from ${c}`} aria-label={`Remove from ${c}`} style={{ background: "none", border: "none", cursor: "pointer", color: C.sub, display: "flex", padding: 1 }}><X size={11} /></button>
                  </span>
                ))}
              </div>
            )}
            <div style={{ display: "flex", alignItems: "center", gap: 2, marginTop: "auto", paddingTop: 10 }}>
              <button onClick={() => { setPickDays([]); setAddingSavedFor(adding ? null : { recipeId: r.id, meal: (r.tags || []).includes("breakfast") ? "breakfast" : (r.tags || []).includes("lunch") ? "lunch" : "dinner" }); }} style={{
                display: "flex", alignItems: "center", gap: 5, padding: isMobile ? "7px 11px" : "8px 14px", background: adding ? C.ctaD : C.cta, color: C.ctaInk,
                border: "none", borderRadius: 999, fontSize: 13, fontWeight: 800, cursor: "pointer", marginRight: "auto", whiteSpace: "nowrap",
              }}><CalendarPlus size={14} /> {isMobile ? "Add" : "Add to plan"}</button>
              <button onClick={() => setCatPickup(pickedUp ? null : r.id)} title={pickedUp ? "Tap a category heading to add it" : "Categorize"} aria-label="Categorize" style={{ ...iconBtn, background: pickedUp ? C.sage : "transparent", color: pickedUp ? "#fff" : C.sub }}><FolderPlus size={16} /></button>
              <button onClick={() => unsaveRecipe(r.id)} title="Remove from library" aria-label="Remove from library" style={iconBtn}><Trash2 size={16} /></button>
            </div>
          </div>
        </div>

        {addingSavedFor?.recipeId === r.id && (
          <div style={{ padding: isMobile ? "12px 12px 14px" : "14px 16px 16px", borderTop: `1px solid ${C.line}` }}>
            <div style={{ fontSize: 12, color: C.sub, marginBottom: 6 }}>Which meal?</div>
            <div style={{ display: "flex", gap: 6, marginBottom: 10, flexWrap: "wrap" }}>
              {MEALS.map((mm) => (
                <button key={mm.id} onClick={() => setAddingSavedFor({ recipeId: r.id, meal: mm.id })} style={{
                  padding: "5px 12px", borderRadius: 8, fontSize: 12, cursor: "pointer", fontWeight: 500,
                  border: `1px solid ${addingSavedFor.meal === mm.id ? C.sage : C.line}`,
                  background: addingSavedFor.meal === mm.id ? C.sage : C.cream, color: addingSavedFor.meal === mm.id ? "#fff" : C.ink,
                }}>{mm.label}</button>
              ))}
            </div>
            <div style={{ fontSize: 12, color: C.sub, marginBottom: 6 }}>Add to which days? <span style={{ opacity: 0.8 }}>(tap all that apply)</span></div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {DAYS.map((d) => {
                const on = pickDays.includes(d);
                const filled = !!plan[d]?.[addingSavedFor.meal];
                return (
                  <button key={d} onClick={() => togglePickDay(d)} title={filled ? "Already has a meal — will be replaced" : ""} style={{ padding: "5px 10px", borderRadius: 8, border: `1px solid ${on ? C.sage : C.line}`, background: on ? C.sage : C.cream, color: on ? "#fff" : C.ink, fontSize: 12, fontWeight: on ? 600 : 400, cursor: "pointer" }}>{d.slice(0, 3)}{filled ? " •" : ""}</button>
                );
              })}
            </div>
            <div style={{ display: "flex", gap: 8, marginTop: 10, alignItems: "center", flexWrap: "wrap" }}>
              <button disabled={!pickDays.length} onClick={() => { addRecipeToDays(r, pickDays, addingSavedFor.meal); setAddingSavedFor(null); setTab("plan"); }} style={{ padding: "7px 14px", borderRadius: 9, border: "none", background: pickDays.length ? C.sage : C.line, color: "#fff", fontSize: 13, fontWeight: 600, cursor: pickDays.length ? "pointer" : "default" }}>{pickDays.length ? `Add to ${pickDays.length} day${pickDays.length > 1 ? "s" : ""}` : "Pick days"}</button>
              <button onClick={() => setPickDays(pickDays.length === DAYS.length ? [] : [...DAYS])} style={{ padding: "5px 10px", borderRadius: 8, border: `1px solid ${C.line}`, background: "transparent", color: C.sub, fontSize: 12, cursor: "pointer" }}>{pickDays.length === DAYS.length ? "clear" : "all week"}</button>
              <button onClick={() => { setPickDays([]); setAddingSavedFor(null); }} style={{ padding: "5px 10px", borderRadius: 8, border: "none", background: "transparent", color: C.sub, fontSize: 12, cursor: "pointer" }}>cancel</button>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (!loaded && loadError) return (
    <div style={{ padding: 40, fontFamily: uiFont, color: "#4A443A", maxWidth: 520, margin: "0 auto" }}>
      <h2 style={{ marginTop: 0 }}>Couldn't load your kitchen</h2>
      <p style={{ lineHeight: 1.5 }}>WeeklyForkast couldn't reach your saved data, so it's paused instead of showing an empty kitchen. Nothing has been changed or overwritten.</p>
      <p style={{ lineHeight: 1.5, fontSize: 14, color: "#7A7264" }}>If this keeps happening, check that your Supabase project isn't paused.</p>
      <p style={{ fontSize: 12, color: "#9A9284", wordBreak: "break-word" }}>Details: {loadError}</p>
      <button onClick={() => setLoadTick((t) => t + 1)} style={{ padding: "10px 18px", background: "#6B8F5E", color: "#fff", border: "none", borderRadius: 10, fontSize: 15, fontWeight: 600, cursor: "pointer" }}>Try again</button>
    </div>
  );
  if (!loaded) return <div style={{ padding: 40, fontFamily: uiFont, color: "#7A7264" }}>Loading your kitchen…</div>;

  return (
    <div style={{ background: C.bg, minHeight: "100vh", color: C.ink, fontFamily: uiFont }}>
      {/* Top bar */}
      <div style={{ position: "sticky", top: 0, zIndex: 35, background: "rgba(255,255,255,.92)", backdropFilter: "saturate(180%) blur(12px)", WebkitBackdropFilter: "saturate(180%) blur(12px)", borderBottom: `1px solid ${C.line}`, paddingTop: "env(safe-area-inset-top)" }}>
        <div style={{ maxWidth: isWide ? "none" : 960, margin: "0 auto", padding: isMobile ? "10px 16px" : isWide ? "0 40px" : "0 24px", display: "flex", alignItems: "center", gap: isMobile ? 10 : 28 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 9, flexShrink: 0 }}>
            <div style={{ background: C.cta, borderRadius: 999, width: 30, height: 30, display: "flex", alignItems: "center", justifyContent: "center" }}><Utensils size={16} color={C.ctaInk} strokeWidth={2.5} /></div>
            <span style={{ fontFamily: displayFont, fontSize: 23, letterSpacing: "-0.01em", lineHeight: 1 }}>Weekly<span style={{ color: C.sage }}>Forkast</span></span>
          </div>
          {!isMobile && <nav style={{ display: "flex", gap: 26, alignSelf: "stretch" }}>{tabs.map(([id, , long, Icon, badge]) => tabBtn(id, long, Icon, badge))}</nav>}
          {supabase && (
            <div style={{ marginLeft: "auto", position: "relative" }}>
              <button onClick={() => setShowHousehold((v) => !v)} aria-label="Household settings" style={{
                display: "flex", alignItems: "center", gap: 6, padding: "7px 13px", borderRadius: 999,
                border: `1.5px solid ${C.ink}`, background: C.cream, color: C.ink, fontSize: 13, cursor: "pointer", maxWidth: isMobile ? 150 : 220,
              }}>
                <Home size={15} color={C.ink} /> <strong style={{ fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{household}</strong>
                <ChevronDown size={14} style={{ transform: showHousehold ? "rotate(180deg)" : "none", transition: "transform .15s" }} />
              </button>
              {showHousehold && (
                <div style={{ position: "absolute", right: 0, top: "calc(100% + 6px)", background: C.cream, border: `1px solid ${C.line}`, borderRadius: 12, padding: 14, width: "min(260px, 80vw)", zIndex: 30, boxShadow: "0 8px 24px rgba(17,24,20,.12)" }}>
                  <div style={{ fontSize: 12, color: C.sub, marginBottom: 8 }}>Shared kitchen code. Anyone using it shares this data.</div>
                  <input
                    value={codeInput}
                    onChange={(e) => setCodeInput(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && joinHousehold(codeInput)}
                    placeholder="switch to another code…"
                    style={{ width: "100%", padding: "9px 11px", borderRadius: 8, border: `1px solid ${C.line}`, fontSize: 13, background: C.bg, marginBottom: 8 }}
                  />
                  <button onClick={() => joinHousehold(codeInput)} disabled={!normalizeCode(codeInput)} style={{
                    width: "100%", padding: "9px", background: C.sage, color: "#fff", border: "none", borderRadius: 8,
                    fontSize: 13, fontWeight: 600, cursor: normalizeCode(codeInput) ? "pointer" : "not-allowed", opacity: normalizeCode(codeInput) ? 1 : .5, marginBottom: 8,
                  }}>Switch kitchen</button>
                  {isWeakCode(household) && (
                    <div style={{ fontSize: 12, color: C.warn, background: C.warnBg, border: `1px solid ${C.clay}`, borderRadius: 8, padding: "7px 9px", marginBottom: 8, lineHeight: 1.4 }}>
                      This code is short, so someone could guess it.
                    </div>
                  )}
                  <button onClick={strengthenCode} style={{
                    width: "100%", padding: "8px", background: "transparent", color: C.sageD, border: `1px solid ${C.line}`, borderRadius: 8,
                    fontSize: 12.5, fontWeight: 600, cursor: "pointer", marginBottom: 8,
                  }}>Switch to a stronger code</button>
                  <button onClick={leaveHousehold} style={{
                    width: "100%", padding: "8px", background: "transparent", color: C.sub, border: `1px solid ${C.line}`, borderRadius: 8,
                    fontSize: 12.5, cursor: "pointer",
                  }}>Leave this device</button>
                  <div style={{ borderTop: `1px solid ${C.line}`, margin: "10px 0 0", paddingTop: 10 }}>
                    <button onClick={forceUpdate} disabled={updating} style={{
                      width: "100%", padding: "9px", background: C.clay, color: "#fff", border: "none", borderRadius: 8,
                      fontSize: 13, fontWeight: 600, cursor: updating ? "wait" : "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
                    }}>
                      <RefreshCw size={14} /> {updating ? "Updating…" : "Update app to latest"}
                    </button>
                    <div style={{ fontSize: 11, color: C.sub, marginTop: 6, lineHeight: 1.4 }}>Use this if new features aren't showing up.</div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div style={{ maxWidth: isWide ? "none" : 960, margin: "0 auto", padding: isMobile ? "16px 16px calc(96px + env(safe-area-inset-bottom))" : isWide ? "32px 40px 72px" : "28px 24px 64px" }}>
        {/* Low-stock notice (tap to open the pantry) */}
        {lowStock.length > 0 && (
          <button onClick={() => setTab("inventory")} style={{ width: "100%", display: "flex", alignItems: "center", gap: 10, background: C.warnBg, border: "none", borderRadius: 12, padding: "11px 14px", marginBottom: isMobile ? 16 : 22, fontSize: 14, color: C.ink, cursor: "pointer", textAlign: "left" }}>
            <AlertTriangle size={17} color={C.warn} style={{ flexShrink: 0 }} />
            <span style={{ flex: 1, minWidth: 0 }}><span style={{ color: C.warn, fontWeight: 700 }}>Running low</span> · {lowStock.map((l) => l.item).join(", ")}</span>
            <ChevronRight size={16} color={C.warn} />
          </button>
        )}

        {/* ---------------- PLAN ---------------- */}
        {tab === "plan" && (
          <div>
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

            <div style={{ display: "grid", gap: isWide ? 18 : 12, gridTemplateColumns: isWide ? "repeat(auto-fill, minmax(560px, 1fr))" : "1fr", alignItems: "start" }}>
              {DAYS.map((day, di) => {
                const monday = new Date(); monday.setHours(0, 0, 0, 0);
                monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7) + (activeWeek === "next" ? 7 : 0));
                const date = new Date(monday); date.setDate(monday.getDate() + di);
                const isToday = date.toDateString() === new Date().toDateString();
                const tagStyle = () => ({ display: "inline-block", width: isMobile ? 74 : 92, flexShrink: 0, fontSize: 13, fontWeight: 600, color: C.sub });
                const iconBtn = { width: 34, height: 34, border: "none", background: "transparent", borderRadius: 9, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: C.sub, flexShrink: 0 };
                return (
                <section key={day} style={{ background: C.cream, borderRadius: 18, boxShadow: "0 2px 12px rgba(24,20,31,.06)", overflow: "hidden" }}>
                  <div style={{ display: "flex", alignItems: "baseline", gap: 10, padding: isMobile ? "16px 16px 10px" : "20px 22px 12px" }}>
                    <h2 style={{ margin: 0, fontSize: isMobile ? 24 : 26, lineHeight: 1.1 }}>{day}</h2>
                    <span style={{ fontSize: 14, color: C.sub }}>{date.toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span>
                    {isToday && <span style={{ marginLeft: "auto", alignSelf: "center", fontSize: 12, fontWeight: 800, color: C.ctaInk, background: C.cta, borderRadius: 999, padding: "4px 11px" }}>Today</span>}
                  </div>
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
                </section>
                );
              })}
            </div>

            {/* Week archive controls */}
            <div style={{ marginTop: 20, fontFamily: uiFont }}>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                <button onClick={archiveWeek} disabled={planIsEmpty()} style={{
                  display: "flex", alignItems: "center", gap: 8, padding: "10px 18px", borderRadius: 10, border: "none",
                  background: C.cream, color: planIsEmpty() ? C.sub : C.ink, boxShadow: `inset 0 0 0 1px ${C.line}`, opacity: planIsEmpty() ? .6 : 1,
                  fontSize: 14, fontWeight: 600, cursor: planIsEmpty() ? "default" : "pointer",
                }}>
                  <Archive size={16} /> Archive {activeWeek === "this" ? "this week" : "next week"}
                </button>
                {archives.length > 0 && (
                  <button onClick={() => setShowArchives((v) => !v)} style={{
                    display: "flex", alignItems: "center", gap: 7, padding: "10px 16px", borderRadius: 10,
                    border: `1px solid ${C.line}`, background: showArchives ? C.chip : C.cream, color: C.ink, fontSize: 14, fontWeight: 600, cursor: "pointer",
                  }}>
                    <BookOpen size={15} /> Past weeks ({archives.length})
                    <ChevronDown size={15} style={{ transform: showArchives ? "rotate(180deg)" : "none", transition: "transform .15s" }} />
                  </button>
                )}
              </div>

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
        )}

        {/* ---------------- RECIPES ---------------- */}
        {tab === "recipes" && (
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
        )}

        {/* ---------------- GROCERY ---------------- */}
        {tab === "grocery" && (
          <div>
            <div style={{ marginBottom: 18 }}>
              <h1 style={{ margin: 0, fontSize: isMobile ? 40 : 48, lineHeight: 1 }}>Grocery list</h1>
              <div style={{ fontSize: 15, color: C.sub, marginTop: 8 }}>{totalNeeded ? `${totalNeeded} item${totalNeeded !== 1 ? "s" : ""} · your pantry is already subtracted` : "Nothing to buy for your recipes yet"}</div>
            </div>
            {totalNeeded === 0 ? (
              <div style={{ background: C.cream, borderRadius: 18, boxShadow: "0 2px 12px rgba(24,20,31,.06)", textAlign: "center", padding: "36px 20px", color: C.sub, marginBottom: 24 }}>
                <ShoppingCart size={34} color={C.sage} strokeWidth={1.6} />
                <p style={{ fontSize: 16, color: C.ink, fontWeight: 700, margin: "10px 0 4px" }}>You're all set</p>
                <p style={{ fontSize: 14, margin: 0 }}>Plan some meals, or add extras below.</p>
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
        )}

        {/* ---------------- INVENTORY ---------------- */}
        {tab === "inventory" && (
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
        )}
      </div>

      {/* Phone: bottom tab bar */}
      {isMobile && (
        <nav style={{ position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 40, display: "flex", background: "rgba(255,255,255,.96)", backdropFilter: "saturate(180%) blur(12px)", WebkitBackdropFilter: "saturate(180%) blur(12px)", borderTop: `1px solid ${C.line}`, paddingBottom: "env(safe-area-inset-bottom)" }}>
          {tabs.map(([id, short, , Icon, badge]) => navBtn(id, short, Icon, badge))}
        </nav>
      )}

      {/* Recipe modal */}
      {viewRecipe && (() => {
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
      })()}
      {/* After Cooked / unmark: what changed in the pantry (fixed to the bottom so it's seen from any day) */}
      {leftoverAsk && (() => {
        const n = leftoverAsk;
        const fmtList = (xs) => xs.map((u) => `${fmtQty(u.qty)}${u.unit ? " " + u.unit : ""} ${u.item}`).join(", ");
        const pill = { padding: "6px 11px", borderRadius: 8, border: `1px solid ${C.sage}`, background: C.cream, color: C.sageD, fontSize: 13, fontWeight: 600, cursor: "pointer" };
        return (
          <div role="status" style={{ position: "fixed", left: 12, right: 12, bottom: isMobile ? "calc(76px + env(safe-area-inset-bottom))" : 16, zIndex: 55, display: "flex", justifyContent: "center", pointerEvents: "none" }}>
            <div style={{ pointerEvents: "auto", width: "100%", maxWidth: 560, background: C.tint, border: `1px solid ${C.sage}`, borderRadius: 14, padding: "12px 14px", boxShadow: "0 10px 30px rgba(17,24,20,.18)", fontFamily: uiFont, fontSize: 14, lineHeight: 1.45, color: C.ink }}>
              <div style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  {n.restored ? (
                    <>
                      <div><strong>{n.name}</strong> unmarked.</div>
                      <div style={{ fontSize: 13, color: C.sub }}>{n.restored.length ? `Put back: ${fmtList(n.restored)}` : "Nothing to put back (it was marked cooked before this was tracked)."}</div>
                    </>
                  ) : (
                    <>
                      <div><strong>{n.name}</strong> cooked.</div>
                      <div style={{ fontSize: 13 }}>{n.used.length ? <><span style={{ color: C.sub }}>Took out:</span> {fmtList(n.used)}</> : <span style={{ color: C.sub }}>Nothing taken out — none of its ingredients are in your pantry.</span>}</div>
                      {n.outOf.length > 0 && <div style={{ fontSize: 13 }}><span style={{ color: C.sub }}>Already out of:</span> {n.outOf.join(", ")}</div>}
                      {n.missing.length > 0 && n.used.length > 0 && <div style={{ fontSize: 12.5, color: C.sub }}>Not tracked in pantry: {n.missing.join(", ")}</div>}
                    </>
                  )}
                </div>
                <button onClick={() => setLeftoverAsk(null)} aria-label="Close" style={{ background: "none", border: "none", color: C.sub, cursor: "pointer", display: "flex", padding: 2 }}><X size={17} /></button>
              </div>
              {!n.restored && (
                <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", marginTop: 10 }}>
                  <span style={{ fontSize: 13, marginRight: 2 }}>Leftovers?</span>
                  {[1, 2, 3, 4].map((k) => <button key={k} onClick={() => logLeftovers(n.name, k)} style={pill}>{k}{k === 4 ? "+" : ""}</button>)}
                  <span style={{ fontSize: 12, color: C.sub }}>servings</span>
                  <button onClick={() => setLeftoverAsk(null)} style={{ ...pill, border: "none", background: "transparent", color: C.sub, fontWeight: 400 }}>None</button>
                </div>
              )}
            </div>
          </div>
        );
      })()}
      {/* Cook mode — full-screen, one step at a time */}
      {cook && (
        <CookMode
          C={C}
          title={cook.title}
          steps={cook.steps}
          ingredients={cook.ingredients}
          listLabel={cook.listLabel}
          startAt={cook.startAt}
          done={cook.prep ? prepPlan?.done || {} : undefined}
          onToggleDone={cook.prep ? togglePrepDone : undefined}
          onClose={() => setCook(null)}
        />
      )}
      {/* Shopping mode — full-screen in-store checklist */}
      {shopMode && (() => {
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
      })()}
    </div>
  );
}
function stepBtn(C) {
  return { width: 26, height: 26, borderRadius: 7, border: `1px solid ${C.line}`, background: C.cream, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: C.ink };
}
function inp(C, flex) {
  return { flex, padding: "12px 16px", borderRadius: 999, border: `1px solid ${C.line}`, fontSize: 15, background: C.cream, color: C.ink, minWidth: 0 };
}
function prefLabel(C) {
  return { display: "block", fontSize: 12, fontWeight: 700, color: C.sageD, marginBottom: 6 };
}
function Empty({ C, icon: Icon, title, sub }) {
  return (
    <div style={{ textAlign: "center", padding: "56px 20px", color: C.sub, fontFamily: "system-ui" }}>
      <Icon size={40} style={{ opacity: .4 }} />
      <p style={{ fontSize: 16, marginBottom: 4 }}>{title}</p>
      <p style={{ fontSize: 14, marginTop: 0 }}>{sub}</p>
    </div>
  );
}
