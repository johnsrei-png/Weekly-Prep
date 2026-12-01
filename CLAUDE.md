# WeeklyForkast

A weekly meal planner PWA for one household. Repo: `johnsrei-png/Weekly-Prep`, branch `main`.
Netlify auto-deploys from `main`. Live at https://weeklyforkast.com (bought through Netlify; the old `weeklyforkast.netlify.app`
address forwards there via `netlify.toml`). Supabase Site URL / Redirect URLs point at weeklyforkast.com.

## Working with the owner (Reid)
- Reid isn't a developer and doesn't use a terminal. Explain changes in plain language, not code.
- **Commit and push straight to `main`** when a change is done and the build passes. No pull requests or branches unless asked.
- Before pushing: run `npm run build` **and `npm run test:all`**; push only when everything passes. For UI changes,
  also look at the screen (screenshots via Playwright). Add or update tests along with any change in behavior.
- After a deploy, remind Reid to tap **"Update app to latest"** once (the PWA caches the old version).
- Anything that calls Claude can only be tested with mocked responses here; say so, and ask Reid to try it for real.

## Stack
- React 18 + Vite 5 + `vite-plugin-pwa`. Icons from `lucide-react`. Inline styles only, with colors from the `C` theme object.
- **Design system** (modeled on CookUnity's site): headings in DM Serif Display (`h1`/`h2` get it from `src/main.jsx`;
  elsewhere use `displayFont`), body in Figtree (`uiFont`). Colors in `C`: deep green `sage` (#00693E) for brand and
  "done" states, yellow `cta` (#FFC84E) with dark `ctaInk` text for the one main button per screen, near-black `ink`,
  gray `bg` page with white cards (radius 18, soft shadow, no borders). Buttons are pills (`borderRadius: 999`):
  yellow = primary, 1.5px dark outline = secondary, plain icons for row actions. Phones get a bottom tab bar (`navBtn`);
  desktop gets underline tabs in the top bar (`tabBtn`). Keep page copy short; no uppercase letter-spaced labels.
- **Recipe pictures** are illustrated tiles, not photos (stock photos rarely matched home recipes): `recipeArt(r)`
  picks an icon + colors from `ART` by dish words in the name (`ART_RULES`, dish type beats protein), then the
  main protein in the ingredients, then the meal type. `recipePhoto(r, {h, w, radius})` renders the tile.
- **Code layout:**
  - `src/MealPlanner.jsx`: the app shell (loading, top bar, current tab, pop-ups).
  - `src/state/useKitchenState.jsx`: **all data and actions** (saved state, Mark cooked, Plan my week, chat,
    receipts...). It returns one big object that `MealPlanner` shares through `src/state/KitchenContext.js`;
    screens read what they need with `const { plan, cookMeal, ... } = useKitchen()`.
  - `src/tabs/`: `PlanTab`, `GroceryTab`, `RecipesTab`, `PantryTab`. `src/components/`: `TopBar`, `BottomNav`,
    `RecipeModal`, `CookedNote`, `CookModeHost`, `ShoppingMode`, `Empty`, and the account screens `SignIn`,
    `NewPassword`, `Onboarding`, `HouseholdMenu`, `AuthLayout`.
  - `src/lib/`: pure helpers: `units.js` (conversion, formatting, `nameKey`), `art.js` (dish illustrations),
    `constants.js`, `seedRecipes.js`, `images.js`. `src/theme.js`: colors `C`, fonts, small style helpers.
  - `src/supabase.js`: Supabase client, sign-in and household helpers. `src/staples.js`: common pantry items for autocomplete.
  - New data or actions go in `useKitchenState` and must be added to its returned object.
- `src/CookMode.jsx`: full-screen step-by-step view (keeps the screen awake, timer buttons for times found in steps,
  beep/vibrate). Used by the recipe popup's Cook mode button and by the saved prep plan.
- `netlify/functions/*.js`: serverless functions that call the Anthropic API (`ANTHROPIC_API_KEY` env var, model
  `claude-sonnet-5`). **Every new function needs a `timeout = 26` entry in `netlify.toml`** (Netlify's limit).
  **Every AI function must call `guard(req)` from `netlify/lib/guard.js` first** (same-site check, real household code
  from the `x-household` header, daily limit `AI_DAILY_LIMIT`, default 150). The app sends that header via `fnHeaders()`.
  - `chat.js`: the assistant on the Meal Plan tab
  - `plan-week.js`: "Plan my week", in two steps: `mode: "outline"`, then one `mode: "recipe"` call per new recipe, run in parallel
  - `parse-recipe.js`: recipe photo to recipe
  - `parse-receipt.js`: receipt photo to pantry items, plus a suggested `match` to an existing pantry name
  - `pantry-duplicates.js`: groups pantry rows that are the same item under different names
  - `estimate-cost.js`: rough grocery cost estimate
  - `prep-plan.js`: turns the week's chosen recipes into one ordered prep-day schedule plus storage tips
- Install with `npm ci`. If you add or change a dependency, commit the updated `package-lock.json` with it.

## Tests
- `npm run lint`: catches names used but never defined (e.g. a missing import). Part of `test:all`.
- `npm test`: unit tests (Vitest) in `tests/unit/`: helper logic and the Netlify functions with Claude/Supabase faked.
- `npm run test:e2e`: browser tests (Playwright) in `tests/e2e/`, on a phone and a desktop screen. The config builds
  the app twice: local mode on :4173, and household mode on :4174 against a fake Supabase (requests intercepted).
  Seed a kitchen with `openWithState(page, state)`, read it back with `savedState(page)`, fake AI functions with
  `fakeFunction(page, name, handler)` (see `tests/e2e/helpers.js`). Use exact button names: many share words.
  Account tests (`household.spec.js`) use `fakeSupabase(page, {...})` + `signIn(page)` from `tests/e2e/fakeSupabase.js`,
  an in-memory stand-in for Supabase auth, the `wf_*` functions and the `wf_households` table.
- `@playwright/test` is pinned to the preinstalled browser's version (1.63.0); don't bump it casually.

## Data
- **Email:** Supabase sends auth emails through Brevo SMTP (`smtp-relay.brevo.com:587`, sender `noreply@weeklyforkast.com`,
  domain authenticated with DKIM/DMARC records in Netlify DNS). ImprovMX forwards all `*@weeklyforkast.com` mail to Reid's
  Gmail (MX + SPF records in Netlify DNS). Supabase email templates are now editable.
- **Accounts (Supabase Auth, email + password).** Supabase's "Confirm email" is turned off, so sign-up needs no email. Forgot-password emails a reset link; the app spots
  `type=recovery` in the link (`openedFromPasswordReset`) and shows `NewPassword`. A 6-digit email code could now be added
  (the Brevo sender is set up). Households belong to their members (`supabase-accounts.sql`):
  tables `wf_households` (`state` jsonb, `name`, `invite_code`) and `wf_household_members` (`role` owner/member), with Row
  Level Security so people only see households they're in. Everything else goes through `wf_*` functions
  (`wf_my_households`, `wf_create_household`, `wf_claim_code` (brings a kitchen over from the old household-code table
  and deletes the old row), `wf_join`, `wf_invite_code`, `wf_new_invite`, `wf_members`, `wf_leave`, `wf_remove_member`,
  `wf_delete_account`, `wf_use_ai_member`). Client wrappers are in `src/supabase.js`.
- `/privacy` and `/terms` render `Legal.jsx` for anyone (checked first in `MealPlanner`), linked from the front page footer,
  the Create account form and the kitchen menu. `Welcome.jsx`: getting-started guide on the Meal Plan tab for new kitchens
  (hidden once a meal is planned and the pantry has items, after archiving, or when dismissed: `prefs.welcomeDone`).
- Screens: `Landing` (public front page shown to anyone signed out, with Sign in / Get started; only `?join=` invite
  links skip it) -> `SignIn` (sign in / create account / forgot) -> `Onboarding` (bring over / join / start) -> the app; `HouseholdMenu` in the top bar. A
  `?join=CODE` link is remembered through sign-in and joins automatically. The current household id is `household`;
  `fnHeaders()` sends `Authorization: Bearer <session token>` + `x-household: <id>` to the Netlify functions, and
  `guard()` checks membership with `wf_use_ai_member` as that person.
- **Syncing between devices** (`supabase-sync.sql`): `wf_households.version` goes up on every state change (trigger).
  The app saves through `wf_save_kitchen(id, state, version)`, which returns -1 if someone saved first; then
  `pullAndMerge` fetches theirs and `merge3` (`src/lib/merge.js`: three-way merge, lists matched by `id` / pantry `item`,
  this device wins on a true clash) combines both, and it saves again. `flushSave` serializes saves (300 ms debounce).
  Every 8 s while visible (and on focus) the app checks `kitchenVersion` and pulls others' changes; `activeWeek` stays
  per device. Without the SQL (no version column) it falls back to plain updates. Shopping mode uses the saved `checked`
  (and extras' `done`), so checks show on every phone. Two-phone tests: `tests/e2e/sync.spec.js` (`fakeSupabase(page2, { db })`).
- Local mode (no Supabase env vars) skips all of this and keeps data in `localStorage["wt_state"]`.
- The old household-code table `meal_planner` (`supabase-security.sql`) is only used to bring kitchens over.
- Saving only happens when `loadedFor.current === household`, so switching households can't overwrite another kitchen;
  the app stays on "Loading your kitchen" until the household's data has arrived.
- **When adding a saved field**, update all three places: `applyState`, the persist `useEffect` (state object
  and dependency list), and `forceUpdate`.
- **Meal Plan day tiles** (`PlanTab`): closed days show each meal as its `recipePhoto` tile (cooked check, out/takeout icon,
  dashed + when empty); one day opens at a time (`openDay`, today by default). Every day is forced open while moving a
  meal (`moving`/`dragDay`). Big screens use two columns plus a "Week at a glance" tile as the 8th. Tests open a day
  with `openDay(page, "Monday")` from `tests/e2e/helpers.js`.
- Plans: `weeks.this` / `weeks.next`, shaped `plan[day][breakfast|lunch|dinner] = { recipeId, servings, cooked?, used? }`,
  plus `plan[day].snacks`. A slot can instead be `{ out: "out" | "takeout", note }` (eating out / takeout, `OUT_KINDS`):
  no recipeId, so the grocery list, Mark cooked and the prep plan skip it; Plan my week never fills it; chat is told.
  Batch-cooking model: the grocery list counts each recipe once per week, skips cooked meals,
  subtracts the pantry with unit conversion, and groups items by aisle.
- **Mark cooked** (`cookMeal`) takes one batch out of the pantry (matching names via `findPantryRow`: exact, then
  `nameKey`, then grocery merges), marks every slot of that recipe, and stores `used` (what was removed, in the pantry
  row's unit) on each slot. Unmarking (`uncookRecipe`) puts `used` back.
- `prefs.pantryOnList` (Pantry tab switch, default on): when false, the grocery list ignores the pantry entirely.
- Pantry rows: `{ item, qty, unit, lowAt }` (qty is stored as a string). Unit helpers: `toBase`, `addIntoPantryRow`,
  `unitsCompatible`, `nameKey` (loose name match: plurals, word order, filler words).
- **Clear list** (Grocery tab) saves `groceryCleared[this|next] = { "item|unit": qty }`: those items stay hidden unless a
  later plan needs more than the cleared amount; it also drops one-time extras. "Bring them back" deletes that week's entry;
  archiving a week rolls it forward with the plan.
- Also saved: recipes, ratings (1–5★), recipe categories, archives, extras, `groceryMerges`, `notDupes`,
  `prepPlan` (`{week, names, summary, total_minutes, equipment, steps:[{at,title,text,recipes,timer}], storage, done}`).

## Ideas not built yet
- Busy-night tags (15 minutes or less / crockpot), "add purchased to pantry" from the checked grocery list, natural-language quick pantry entry.
- Weekly budget mode, live shared grocery list (Supabase realtime), pantry expiration dates.
