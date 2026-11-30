# WeeklyForkast

A weekly meal planner PWA for one household. Repo: `johnsrei-png/Weekly-Prep`, branch `main`.
Netlify auto-deploys from `main`.

## Working with the owner (Reid)
- Reid isn't a developer and doesn't use a terminal. Explain changes in plain language, not code.
- **Commit and push straight to `main`** when a change is done and the build passes. No pull requests or branches unless asked.
- Before pushing: run `npm run build` and make sure it succeeds. For UI changes, check the screen in a browser
  (`npx vite preview`, Playwright), mocking `/.netlify/functions/*` responses since there's no API key locally.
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
- **Recipe photos** come from Unsplash (or Pexels) via `netlify/functions/recipe-photo.js`: set `UNSPLASH_ACCESS_KEY`
  (free, unsplash.com/developers) or `PEXELS_API_KEY` in Netlify; Unsplash wins if both are set. Claude turns each recipe
  into a short search phrase ("Fajita Turkey Egg Bites" -> "egg bites"); recipes with the same phrase get different
  photos. Saved on the recipe as `photoSrc: "stock"`, `photo`, `photoThumb`, `photoBy`, `photoLink`, `photoSite`
  (`photo: ""` = looked, nothing found). Recipes without `photoSrc: "stock"` get looked up (10 per request); without a
  key the function returns `{configured: false}` and the app shows placeholders. Unsplash rules: hotlink its URLs,
  ping `download_location` when a photo is used (the function does), and show the photographer credit.
  `recipePhoto(r, {h, w, radius})` renders photo or placeholder.
- `src/MealPlanner.jsx`: almost the whole app (~2,900 lines, one component holding all state and UI). `src/supabase.js`: the
  Supabase client and household code. `src/staples.js`: the common pantry items used for autocomplete.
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
  - `recipe-photo.js`: finds Unsplash/Pexels photos for recipes (Claude picks the search phrase)
- Install with `npm ci`. If you add or change a dependency, commit the updated `package-lock.json` with it.

## Data
- Saved as one `state` object: in Supabase table `meal_planner` (row keyed by the shared **household code**), or in
  `localStorage["wt_state"]` when the Supabase env vars are absent.
- **Security:** the table is closed to the public key (`supabase-security.sql`). The app only reads/writes via the
  `wf_load` / `wf_save` / `wf_move` database functions, wrapped in `src/supabase.js` (`loadHousehold`, `saveHousehold`,
  `moveHousehold`). Never query `meal_planner` directly from the app.
- Saving only happens when `loadedFor.current === household`, so switching codes can't overwrite another kitchen.
- **When adding a saved field**, update all three places: `applyState`, the persist `useEffect` (state object
  and dependency list), and `forceUpdate`.
- Plans: `weeks.this` / `weeks.next`, shaped `plan[day][breakfast|lunch|dinner] = { recipeId, servings, cooked?, used? }`,
  plus `plan[day].snacks`. Batch-cooking model: the grocery list counts each recipe once per week, skips cooked meals,
  subtracts the pantry with unit conversion, and groups items by aisle.
- **Mark cooked** (`cookMeal`) takes one batch out of the pantry (matching names via `findPantryRow`: exact, then
  `nameKey`, then grocery merges), marks every slot of that recipe, and stores `used` (what was removed, in the pantry
  row's unit) on each slot. Unmarking (`uncookRecipe`) puts `used` back.
- Pantry rows: `{ item, qty, unit, lowAt }` (qty is stored as a string). Unit helpers: `toBase`, `addIntoPantryRow`,
  `unitsCompatible`, `nameKey` (loose name match: plurals, word order, filler words).
- Also saved: recipes, ratings (1–5★), recipe categories, archives, extras, `groceryMerges`, `notDupes`,
  `prepPlan` (`{week, names, summary, total_minutes, equipment, steps:[{at,title,text,recipes,timer}], storage, done}`).

## Ideas not built yet
- Busy-night tags (15 minutes or less / crockpot), "add purchased to pantry" from the checked grocery list, natural-language quick pantry entry.
- Weekly budget mode, live shared grocery list (Supabase realtime), pantry expiration dates.
