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
- `src/MealPlanner.jsx`: almost the whole app (~2,900 lines, one component holding all state and UI). `src/supabase.js`: the
  Supabase client and household code. `src/staples.js`: the common pantry items used for autocomplete.
- `netlify/functions/*.js`: serverless functions that call the Anthropic API (`ANTHROPIC_API_KEY` env var, model
  `claude-sonnet-5`). **Every new function needs a `timeout = 26` entry in `netlify.toml`** (Netlify's limit).
  - `chat.js`: the assistant on the Meal Plan tab
  - `plan-week.js`: "Plan my week", in two steps: `mode: "outline"`, then one `mode: "recipe"` call per new recipe, run in parallel
  - `parse-recipe.js`: recipe photo to recipe
  - `parse-receipt.js`: receipt photo to pantry items, plus a suggested `match` to an existing pantry name
  - `pantry-duplicates.js`: groups pantry rows that are the same item under different names
  - `estimate-cost.js`: rough grocery cost estimate
  - `generate-recipe.js`: no longer called by the UI
- `package-lock.json` is out of sync (missing `vite-plugin-pwa`), so `npm ci` fails. Use `npm install`.

## Data
- Saved as one `state` object: in Supabase table `meal_planner` (row keyed by the shared **household code**), or in
  `localStorage["wt_state"]` when the Supabase env vars are absent.
- **When adding a saved field**, update all three places: `applyState`, the persist `useEffect` (state object
  and dependency list), and `forceUpdate`.
- Plans: `weeks.this` / `weeks.next`, shaped `plan[day][breakfast|lunch|dinner] = { recipeId, servings, cooked? }`,
  plus `plan[day].snacks`. Batch-cooking model: the grocery list counts each recipe once per week, skips cooked meals,
  subtracts the pantry with unit conversion, and groups items by aisle.
- Pantry rows: `{ item, qty, unit, lowAt }` (qty is stored as a string). Unit helpers: `toBase`, `addIntoPantryRow`,
  `unitsCompatible`, `nameKey` (loose name match: plurals, word order, filler words).
- Also saved: recipes, ratings (1–5★), recipe categories, archives, extras, `groceryMerges`, `notDupes`.

## Ideas not built yet
- Busy-night tags (15 minutes or less / crockpot), "add purchased to pantry" from the checked grocery list, natural-language quick pantry entry.
- Weekly budget mode, live shared grocery list (Supabase realtime), pantry expiration dates.
- Cleanup: `generateRecipes` / `generateFromExisting` in `MealPlanner.jsx` are dead code (and use the old plan shape).
