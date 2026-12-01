import React, { useState, useEffect, useMemo, useRef } from "react";
import { Calendar, ShoppingCart, Package, X, Check, Trash2, BookOpen, CalendarPlus, Star, FolderPlus, UtensilsCrossed, ShoppingBag } from "lucide-react";
import { SEED_RECIPES } from "../lib/seedRecipes.js";
import { DAYS, MEALS, CAT_ORDER, CAT_LABEL } from "../lib/constants.js";
import { toBase, norm, nameKey, addIntoPantryRow, unitsCompatible, splitSnack, fmtQty, fmtNeed } from "../lib/units.js";
import { recipeArt } from "../lib/art.js";
import { fileToCompressedBase64 } from "../lib/images.js";
import { C } from "../theme.js";
import {
  supabase, openedFromPasswordReset, signInWithPassword, createAccount, sendPasswordReset, setNewPassword, signOut, myHouseholds, createHousehold, claimOldCode, joinWithInvite,
  inviteCode as fetchInviteCode, newInviteCode, householdMembers, leaveHousehold as leaveHouseholdDb, removeMember,
  deleteMyAccount, loadKitchen, kitchenVersion, saveKitchenVersioned, renameHousehold, rememberHousehold, rememberedHousehold,
  oldHouseholdCode, forgetOldHouseholdCode,
} from "../supabase.js";
import { STAPLES } from "../staples.js";
import { merge3, same } from "../lib/merge.js";

// All of the app's data and actions. MealPlanner calls this once and shares the
// result with every screen through KitchenContext (screens use useKitchen()).
const NO_CLEARED = {};

export function useKitchenState() {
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
  const [groceryCleared, setGroceryCleared] = useState({});   // { this|next: { "item|unit": qty } } items cleared off the grocery list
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
  // ---- Accounts + households (Supabase). Local mode uses household "local". ----
  const [session, setSession] = useState(null);                 // Supabase sign-in session
  const [authReady, setAuthReady] = useState(!supabase);        // true once we know if someone's signed in
  const [recovering, setRecovering] = useState(!!(supabase && openedFromPasswordReset));   // opened from a password-reset email
  const [households, setHouseholds] = useState(null);           // my households (null = not loaded yet)
  const [householdsTick, setHouseholdsTick] = useState(0);      // bump to reload the list
  const [household, setHouseholdState] = useState(() => (supabase ? "" : "local"));   // current household id
  const [householdName, setHouseholdName] = useState("");
  const [showHousehold, setShowHousehold] = useState(false);
  const [members, setMembers] = useState(null);                 // people in the current household
  const [invite, setInvite] = useState("");                     // current household's invite code
  const [pendingJoin, setPendingJoin] = useState(() => {        // invite code from a ?join= link
    try {
      const q = new URLSearchParams(window.location.search).get("join");
      if (q) { sessionStorage.setItem("wf_pending_join", q); window.history.replaceState(null, "", window.location.pathname); }
      return sessionStorage.getItem("wf_pending_join") || "";
    } catch { return ""; }
  });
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
  // Shopping mode uses the same saved checks as the grocery list, so they show on everyone's phone.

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

  function applyState(s = {}) {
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
    setDefaultServings(s.defaultServings || 4);
    const basePrefs = { diet: "anything", avoid: "", dislikes: "", notes: "" };
    setPrefs({ ...basePrefs, ...(s.prefs || {}) });
    setPrefsDraft({ ...basePrefs, ...(s.prefs || {}) });
    setArchives(s.archives || []);
    setSavedIds(s.savedIds || []);
    setExtras(s.extras || []);
    setRatings(s.ratings || {});
    setRecipeCats(s.recipeCats || ["Breakfast", "Lunch", "Dinner", "Snacks"]);
    setRecipeCatMap(s.recipeCatMap || {});
    setGroceryMerges(s.groceryMerges || {});
    setNotDupes(s.notDupes || []);
    setGroceryCleared(s.groceryCleared || {});
    setPrepPlan(s.prepPlan || null);
  }

  // Which household the state on screen was loaded from. Saving is only allowed
  // when it matches, so switching codes can never write one kitchen over another.
  const loadedFor = useRef(null);
  // Syncing with other devices (Supabase only). `synced` is the kitchen as last seen on the
  // server (its version + state); `latest` is this device's current state.
  const synced = useRef({ version: null, state: null });
  const latest = useRef(null);
  const saving = useRef(false);
  const saveAgain = useRef(false);
  const saveTimer = useRef(null);
  const activeWeekRef = useRef("this");

  // Sign-in state: who's signed in (and stay updated as tokens refresh / people sign out).
  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    supabase.auth.getSession().then(({ data }) => { if (alive) { setSession(data.session); setAuthReady(true); } });
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      if (event === "PASSWORD_RECOVERY") setRecovering(true);
    });
    return () => { alive = false; sub.subscription.unsubscribe(); };
  }, []);
  const userId = session?.user?.id || "";
  const userEmail = session?.user?.email || "";

  // My households: load the list, accept a pending invite link, and open the last-used one.
  useEffect(() => {
    if (!supabase) return;
    if (!userId) { setHouseholds(null); setHouseholdState(""); return; }
    let alive = true;
    (async () => {
      try {
        let joined = "";
        if (pendingJoin) {
          joined = (await joinWithInvite(pendingJoin).catch(() => null)) || "";
          try { sessionStorage.removeItem("wf_pending_join"); } catch {}
          setPendingJoin("");
          if (!joined) window.alert("That invite code didn't work. Ask for a new invite link.");
        }
        const list = await myHouseholds();
        if (!alive) return;
        setLoadError(null);
        setHouseholds(list);
        const want = joined || rememberedHousehold(userId);
        const pick = list.find((h) => h.id === want) || list[0];
        setHouseholdState((cur) => (cur && list.some((h) => h.id === cur) && !joined ? cur : pick ? pick.id : ""));
      } catch (e) {
        if (alive) setLoadError(String(e?.message || e || "Couldn't load your households"));
      }
    })();
    return () => { alive = false; };
  }, [userId, householdsTick, loadTick]);

  useEffect(() => {
    (async () => {
      loadedFor.current = null;
      setLoaded(false);
      setLoadError(null);
      if (supabase) {
        if (!household) return;   // signed out, or no household yet (stays "not loaded" until one opens)
        // Safety: if the load fails, stay "not loaded" so the autosave never
        // writes an empty kitchen over the real saved data.
        let row = null;
        try {
          row = await loadKitchen(household);
          if (!row) throw new Error("This household isn't available (you may have been removed from it).");
        } catch (e) {
          setLoadError(String(e?.message || e || "Couldn't reach saved data"));
          return;
        }
        synced.current = { version: row.version, state: row.state || {} };
        latest.current = null;
        applyState(row.state || {});
        setHouseholdName(row.name || "Our kitchen");
        setMembers(null); setInvite("");
        rememberHousehold(userId, household);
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
    const state = { recipes, weeks, activeWeek, inventory, checked, defaultServings, prefs, archives, savedIds, extras, ratings, recipeCats, recipeCatMap, groceryMerges, notDupes, prepPlan, groceryCleared };
    if (supabase) {
      if (!household || loadedFor.current !== household) return;
      latest.current = state;
      clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => { flushSave().catch(() => {}); }, 300);
    } else {
      localStorage.setItem("wt_state", JSON.stringify(state));
    }
  }, [recipes, weeks, activeWeek, inventory, checked, defaultServings, prefs, archives, savedIds, extras, ratings, recipeCats, recipeCatMap, groceryMerges, notDupes, prepPlan, groceryCleared, loaded, household]);


  useEffect(() => { activeWeekRef.current = activeWeek; }, [activeWeek]);

  // Bring in someone else's saved kitchen: merge it with this device's unsaved changes.
  async function pullAndMerge(hh) {
    const remote = await loadKitchen(hh);
    if (!remote || loadedFor.current !== hh) return;
    const mine = latest.current || synced.current.state;
    const merged = merge3(synced.current.state, mine, remote.state || {});
    synced.current = { version: remote.version, state: remote.state || {} };
    if (!same(merged, mine)) {
      latest.current = merged;
      applyState({ ...merged, activeWeek: activeWeekRef.current });   // which week you're looking at stays yours
    }
  }

  // Save this device's changes. If someone else saved first, merge and try again.
  async function flushSave() {
    clearTimeout(saveTimer.current);
    const hh = loadedFor.current;
    if (!supabase || !hh) return;
    if (saving.current) { saveAgain.current = true; return; }
    saving.current = true;
    try {
      for (let tries = 0; tries < 5; tries++) {
        const snap = latest.current;
        if (!snap || same(snap, synced.current.state) || loadedFor.current !== hh) break;
        const v = await saveKitchenVersioned(hh, snap, synced.current.version);
        if (v === -1) { await pullAndMerge(hh); continue; }
        synced.current = { version: v, state: snap };
        break;
      }
    } finally {
      saving.current = false;
    }
    if (saveAgain.current) { saveAgain.current = false; await flushSave(); }
  }

  // Check for changes from other devices: every few seconds while the app is open, and on return.
  useEffect(() => {
    if (!supabase || !loaded || !household) return;
    let stop = false;
    const check = async () => {
      if (stop || document.visibilityState !== "visible" || saving.current || loadedFor.current !== household) return;
      if (synced.current.version == null) return;   // versions not set up yet (supabase-sync.sql)
      try {
        const v = await kitchenVersion(household);
        if (v != null && v !== synced.current.version && !saving.current) await pullAndMerge(household);
      } catch {}
    };
    const timer = setInterval(check, 8000);
    const onShow = () => { if (document.visibilityState === "visible") check(); };
    document.addEventListener("visibilitychange", onShow);
    window.addEventListener("focus", onShow);
    return () => { stop = true; clearInterval(timer); document.removeEventListener("visibilitychange", onShow); window.removeEventListener("focus", onShow); };
  }, [loaded, household]);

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
  // Headers for calls to our Netlify functions: they check that you're signed in and
  // a member of this household, so strangers can't use the AI features (and the bill).
  function fnHeaders() {
    const h = { "Content-Type": "application/json" };
    if (supabase && household) {
      h["x-household"] = household;
      if (session?.access_token) h.Authorization = `Bearer ${session.access_token}`;
    }
    return h;
  }
  const refreshHouseholds = () => setHouseholdsTick((t) => t + 1);
  function openHousehold(id) {
    if (!id || id === household) return;
    rememberHousehold(userId, id);
    setHouseholdState(id);
    setShowHousehold(false);
  }
  async function afterJoiningOrCreating(id) {
    rememberHousehold(userId, id);
    setHouseholdState(id);
    refreshHouseholds();
  }
  // The three ways into a household (used by the first-run screen and the menu).
  async function startKitchen(name) {
    await afterJoiningOrCreating(await createHousehold(name || "Our kitchen", {}));
  }
  async function bringOverKitchen(code, name) {
    const id = await claimOldCode(code, name || "Our kitchen");
    if (!id) throw new Error("No kitchen found with that code. Check the spelling, or start a new kitchen.");
    forgetOldHouseholdCode();
    await afterJoiningOrCreating(id);
  }
  async function joinKitchen(code) {
    const id = await joinWithInvite(code);
    if (!id) throw new Error("That invite code didn't work. Ask for a new one.");
    await afterJoiningOrCreating(id);
  }
  async function renameKitchen(name) {
    await renameHousehold(household, name);
    setHouseholdName(name.trim() || "Our kitchen");
    refreshHouseholds();
  }
  async function loadMembersAndInvite() {
    if (!supabase || !household) return;
    try {
      const [m, c] = await Promise.all([householdMembers(household), fetchInviteCode(household)]);
      setMembers(m || []); setInvite(c || "");
    } catch { setMembers([]); }
  }
  async function makeNewInvite() {
    if (!window.confirm("Make a new invite code? The old one will stop working.")) return;
    setInvite(await newInviteCode(household));
  }
  async function removePerson(person) {
    if (!window.confirm(`Remove ${person.email} from ${householdName}?`)) return;
    await removeMember(household, person.user_id);
    loadMembersAndInvite();
  }
  function clearKitchenOnScreen() {
    loadedFor.current = null;
    applyState({});
    setHouseholdName(""); setMembers(null); setInvite("");
  }
  async function leaveKitchen() {
    const alone = (members || []).length <= 1;
    if (!window.confirm(alone ? `You're the only member, so leaving deletes "${householdName}" and everything in it. Leave?` : `Leave "${householdName}"? You'll need a new invite to come back.`)) return;
    const id = household;
    clearKitchenOnScreen();
    setHouseholdState("");
    setShowHousehold(false);
    await leaveHouseholdDb(id);
    rememberHousehold(userId, "");
    refreshHouseholds();
  }
  async function signOutNow() {
    setShowHousehold(false);
    clearKitchenOnScreen();
    setHouseholdState("");
    setHouseholds(null);
    await signOut();
  }
  async function deleteAccountNow() {
    const typed = window.prompt('This permanently deletes your account. Households where you\'re the only member are deleted too.\n\nType DELETE to confirm.');
    if ((typed || "").trim().toUpperCase() !== "DELETE") return;
    try {
      await deleteMyAccount();
    } catch (e) {
      window.alert("Couldn't delete your account: " + (e?.message || e));
      return;
    }
    await signOutNow();
    window.alert("Your account has been deleted.");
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
        latest.current = { recipes, weeks, activeWeek, inventory, checked, defaultServings, prefs, archives, savedIds, extras, ratings, recipeCats, recipeCatMap, groceryMerges, notDupes, prepPlan, groceryCleared };
        await flushSave();
        if (!same(latest.current, synced.current.state)) throw new Error("not saved");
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
  // The Pantry tab's "Subtract from grocery list" switch (saved in prefs) can turn the pantry off.
  const pantryOnList = prefs.pantryOnList !== false;
  function setPantryOnList(on) {
    setPrefs((p) => ({ ...p, pantryOnList: on }));
    setPrefsDraft((p) => ({ ...p, pantryOnList: on }));
  }
  const fullGroceryList = useMemo(() => {
    const invMap = {};
    if (pantryOnList) inventory.forEach((inv) => { invMap[norm(inv.item)] = inv; });   // pantry toggle off: list everything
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
  }, [aggregated, inventory, plan, tripHidden, pantryOnList]);

  // "Clear list" hides what's on the list now. An item comes back only if more of it is
  // needed later (e.g. you add another meal that uses it).
  const clearedNow = groceryCleared[activeWeek] || NO_CLEARED;
  const groceryKey = (n) => norm(n.item) + "|" + (n.unit || "");
  const groceryList = useMemo(() => {
    if (!Object.keys(clearedNow).length) return fullGroceryList;
    const out = {};
    Object.entries(fullGroceryList).forEach(([cat, arr]) => {
      const keep = arr.filter((n) => !(groceryKey(n) in clearedNow) || n.needQty > clearedNow[groceryKey(n)] + 0.01);
      if (keep.length) out[cat] = keep;
    });
    return out;
  }, [fullGroceryList, clearedNow]);
  const clearedCount = Object.keys(clearedNow).length;
  function clearGroceryList() {
    const add = {};
    Object.values(fullGroceryList).forEach((arr) => arr.forEach((n) => { add[groceryKey(n)] = n.needQty; }));
    setGroceryCleared((prev) => ({ ...prev, [activeWeek]: { ...(prev[activeWeek] || {}), ...add } }));
    setChecked({});
    setExtras((prev) => prev.filter((x) => x.recurring).map((x) => ({ ...x, done: false })));
  }
  function restoreGroceryList() {
    setGroceryCleared((prev) => { const next = { ...prev }; delete next[activeWeek]; return next; });
  }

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

  function toggleCheck(key) { setChecked((prev) => ({ ...prev, [key]: !prev[key] })); }
  function shopIsDone(it) {
    if (it.key.startsWith("g:")) return !!checked[it.key.slice(2)];
    if (it.key.startsWith("x:")) return !!extras.find((x) => x.id === it.key.slice(2))?.done;
    return !!checked[it.key];
  }
  function shopToggle(it) {
    if (it.key.startsWith("g:")) toggleCheck(it.key.slice(2));
    else if (it.key.startsWith("x:")) toggleExtraDone(it.key.slice(2));
    else toggleCheck(it.key);
  }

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
    setGroceryCleared((prev) => (activeWeek === "this" ? { this: prev.next || {} } : { this: prev.this || {} }));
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

  return {
    tab, setTab, isMobile, setIsMobile, isWide, setIsWide, recipes, setRecipes,
    weeks, setWeeks, activeWeek, setActiveWeek, plan, setPlan, inventory, setInventory,
    checked, setChecked, tripHidden, setTripHidden, groceryCleared, clearedCount, clearGroceryList, restoreGroceryList, groceryMerges, setGroceryMerges, gMergeFrom, setGMergeFrom,
    loadError, setLoadError, loadTick, setLoadTick, extras, setExtras, ratings, setRatings,
    recipeCats, setRecipeCats, recipeCatMap, setRecipeCatMap, catPickup, setCatPickup, newCatInput, setNewCatInput,
    extraInput, setExtraInput, defaultServings, setDefaultServings, loaded, setLoaded, newInv, setNewInv,
    showSuggest, setShowSuggest, notDupes, setNotDupes, dupGroups, setDupGroups, dupLoading, setDupLoading,
    dupError, setDupError, mergeFrom, setMergeFrom, pantrySearch, setPantrySearch, viewRecipe, setViewRecipe,
    chatLog, setChatLog, chatInput, setChatInput, chatBusy, setChatBusy, addingFor, setAddingFor,
    addMeal, setAddMeal, dragDay, setDragDay, dragOver, setDragOver, moving, setMoving,
    prefs, setPrefs, prefsDraft, setPrefsDraft, pantryOnList, setPantryOnList, archives, setArchives, savedIds, setSavedIds,
    showArchives, setShowArchives, snackInputs, setSnackInputs, parsing, setParsing, parseError, setParseError,
    addingSavedFor, setAddingSavedFor, pickDays, setPickDays, receiptParsing, setReceiptParsing, receiptError, setReceiptError,
    receiptItems, setReceiptItems, costEstimate, setCostEstimate, costSig, setCostSig, costEstimating, setCostEstimating,
    costError, setCostError, prefsSaved, setPrefsSaved, prefsOpen, setPrefsOpen, household, setHouseholdState,
    showHousehold, setShowHousehold, updating, setUpdating, editDraft, setEditDraft, leftoverAsk, setLeftoverAsk,
    planOpen, setPlanOpen, planOpts, setPlanOpts, planBusy, setPlanBusy, planError, setPlanError,
    planResult, setPlanResult, planUndo, setPlanUndo, prepOpen, setPrepOpen, prepPick, setPrepPick,
    prepBusy, setPrepBusy, prepError, setPrepError, prepPlan, setPrepPlan, cook, setCook,
    chatOpen, setChatOpen, outEdit, setOutEdit, shopMode, setShopMode, shopIsDone, shopToggle,
    migratePlan, applyState, loadedFor, recipePhoto, scaledIngredients, weekRecipes, togglePrepPanel, makePrepPlan,
    togglePrepDone, fmtAt, fmtDur, startPrepCookMode, startRecipeCookMode, mealOf, planSlots, planWeek,
    undoPlanWeek, sendChat, addRecipeToSlot, addRecipeToDays, togglePickDay, moveSlot, tapSlot, addSnack,
    toggleSnackBuy, removeSnack, OUT_KINDS, setSlotOut, clearSlot, fnHeaders, forceUpdate, savePrefs,
    setSlotServings, aggregated, recipeUsage, recipeColors, itemIndex, itemSuggestions, groceryList, totalNeeded,
    lowStock, shoppingItems, addInventory, pickSuggestion, parseReceiptFile, toggleReceiptItem, editReceiptItem, cancelReceipt,
    confirmReceipt, adjustInv, removeInventory, mergeInventory, dupKey, findDuplicates, setDupKeep, combineDupGroup,
    dismissDupGroup, toggleCheck, addExtra, toggleExtraDone, toggleExtraRecurring, removeExtra, takeOffItem, mergeGroceryInto,
    unmergeGrocery, mergedSources, planIsEmpty, dayHasMeals, archiveWeek, reloadArchive, deleteArchive, savedRecipes,
    saveRecipe, unsaveRecipe, assignCat, addRecipeCat, renameRecipeCat, removeRecipeCat, setRating, startEdit,
    editField, editIngredient, addEditIngredient, removeEditIngredient, editStep, addEditStep, removeEditStep, saveEdit,
    slotsForRecipe, setRecipeCooked, findPantryRow, cookMeal, uncookRecipe, logLeftovers, weekRecipesUnsaved, parseImageFile,
    estimateCost, exportList, buildListText, shareList, tabBtn, navBtn, tabs, ratingsCount,
    renderRecipeCard, session, authReady, households, householdName, setHouseholdName, members, invite,
    pendingJoin, userId, userEmail, refreshHouseholds, openHousehold, startKitchen, bringOverKitchen, joinKitchen,
    renameKitchen, loadMembersAndInvite, makeNewInvite, removePerson, leaveKitchen, signOutNow, deleteAccountNow, oldHouseholdCode,
    signInWithPassword, createAccount, sendPasswordReset, setNewPassword, recovering, setRecovering,
  };
}
