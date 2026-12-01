import React, { useEffect, useState } from "react";
import { AlertTriangle, ChevronRight } from "lucide-react";
import { supabase } from "./supabase.js";
import { C, uiFont } from "./theme.js";
import { KitchenContext } from "./state/KitchenContext.js";
import { useKitchenState } from "./state/useKitchenState.jsx";
import TopBar from "./components/TopBar.jsx";
import BottomNav from "./components/BottomNav.jsx";
import SignIn from "./components/SignIn.jsx";
import Landing from "./components/Landing.jsx";
import NewPassword from "./components/NewPassword.jsx";
import Onboarding from "./components/Onboarding.jsx";
import RecipeModal from "./components/RecipeModal.jsx";
import CookedNote from "./components/CookedNote.jsx";
import CookModeHost from "./components/CookModeHost.jsx";
import ShoppingMode from "./components/ShoppingMode.jsx";
import PlanTab from "./tabs/PlanTab.jsx";
import RecipesTab from "./tabs/RecipesTab.jsx";
import GroceryTab from "./tabs/GroceryTab.jsx";
import PantryTab from "./tabs/PantryTab.jsx";

// The app shell: loads the kitchen, then lays out the top bar, the current tab,
// the phone tab bar and the pop-ups. Screens live in src/tabs and src/components.
export default function MealPlanner() {
  const kitchen = useKitchenState();
  const { authReady, session, recovering, households, household, setHouseholdState, refreshHouseholds, signOutNow, loaded, loadError, setLoadTick, isMobile, isWide, tab, setTab, lowStock, pendingJoin } = kitchen;
  // Signed-out screen: new visitors see the front page first; invite links, the installed
  // app and devices that have signed in before go straight to sign-in.
  const [authView, setAuthView] = useState(() => (pendingJoin || isInstalledApp() || hasSignedInHere()) ? "signin" : null);
  useEffect(() => { if (session) { try { localStorage.setItem(RETURNING_KEY, "1"); } catch {} } }, [session]);
  return <KitchenContext.Provider value={kitchen}>{renderBody()}</KitchenContext.Provider>;

  function renderBody() {
    const loading = <div style={{ padding: 40, fontFamily: uiFont, color: C.sub }}>Loading your kitchen…</div>;
    if (supabase && !authReady) return loading;
    if (supabase && !session) {
      if (!authView) return <Landing onStart={setAuthView} />;
      return <SignIn key={authView} initialMode={authView} onBack={() => { setAuthView(null); window.scrollTo(0, 0); }} />;
    }
    if (supabase && recovering) return <NewPassword />;
    if (supabase && households === null && !loadError) return loading;
    if (supabase && !household && !loadError) return <Onboarding />;
    if (!loaded && loadError) return (
      <div style={{ padding: "48px 20px", fontFamily: uiFont, color: C.ink, maxWidth: 520, margin: "0 auto" }}>
        <h2 style={{ marginTop: 0, fontSize: 30 }}>Couldn't load your kitchen</h2>
        <p style={{ lineHeight: 1.5 }}>WeeklyForkast couldn't reach your saved data, so it's paused instead of showing an empty kitchen. Nothing has been changed or overwritten.</p>
        <p style={{ lineHeight: 1.5, fontSize: 14, color: C.sub }}>If this keeps happening, check your connection, or that the Supabase project isn't paused.</p>
        <p style={{ fontSize: 12, color: C.sub, wordBreak: "break-word" }}>Details: {loadError}</p>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button onClick={() => { setLoadTick((t) => t + 1); refreshHouseholds(); }} style={{ padding: "11px 20px", background: C.cta, color: C.ctaInk, border: "none", borderRadius: 999, fontSize: 15, fontWeight: 800, cursor: "pointer" }}>Try again</button>
          {supabase && session && <button onClick={() => { setHouseholdState(""); refreshHouseholds(); }} style={{ padding: "11px 18px", background: "transparent", color: C.ink, border: `1.5px solid ${C.ink}`, borderRadius: 999, fontSize: 14, fontWeight: 700, cursor: "pointer" }}>Choose another kitchen</button>}
          {supabase && session && <button onClick={signOutNow} style={{ padding: "11px 12px", background: "none", color: C.ink, border: "none", fontSize: 14, textDecoration: "underline", cursor: "pointer" }}>Sign out</button>}
        </div>
      </div>
    );
    if (!loaded) return loading;

    return (
      <div style={{ background: C.bg, minHeight: "100vh", color: C.ink, fontFamily: uiFont }}>
        <TopBar />
        <div style={{ maxWidth: isWide ? "none" : 960, margin: "0 auto", padding: isMobile ? "16px 16px calc(96px + env(safe-area-inset-bottom))" : isWide ? "32px 40px 72px" : "28px 24px 64px" }}>
          {/* Low-stock notice (tap to open the pantry) */}
          {lowStock.length > 0 && (
            <button onClick={() => setTab("inventory")} style={{ width: "100%", display: "flex", alignItems: "center", gap: 10, background: C.warnBg, border: "none", borderRadius: 12, padding: "11px 14px", marginBottom: isMobile ? 16 : 22, fontSize: 14, color: C.ink, cursor: "pointer", textAlign: "left" }}>
              <AlertTriangle size={17} color={C.warn} style={{ flexShrink: 0 }} />
              <span style={{ flex: 1, minWidth: 0 }}><span style={{ color: C.warn, fontWeight: 700 }}>Running low</span> · {lowStock.map((l) => l.item).join(", ")}</span>
              <ChevronRight size={16} color={C.warn} />
            </button>
          )}
          {tab === "plan" && <PlanTab />}
          {tab === "recipes" && <RecipesTab />}
          {tab === "grocery" && <GroceryTab />}
          {tab === "inventory" && <PantryTab />}
        </div>
        {isMobile && <BottomNav />}
        <RecipeModal />
        <CookedNote />
        <CookModeHost />
        <ShoppingMode />
      </div>
    );
  }
}

const RETURNING_KEY = "wf_signed_in_before";
function hasSignedInHere() {
  try { return !!localStorage.getItem(RETURNING_KEY); } catch { return false; }
}
function isInstalledApp() {
  try { return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true; } catch { return false; }
}
