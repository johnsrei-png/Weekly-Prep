// Browser tests: drive the real built app the way a person would.
// Run with `npm run test:e2e`. AI features are tested with faked function
// responses (there's no API key here), so they check the app's side only.
import { defineConfig, devices } from "@playwright/test";

const preview = (outDir, port) => `npx vite preview --outDir ${outDir} --port ${port} --strictPort`;

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  fullyParallel: true,
  retries: 0,
  reporter: [["list"]],
  use: { baseURL: "http://localhost:4173", trace: "off" },
  projects: [
    { name: "phone", use: { ...devices["iPhone 13"], browserName: "chromium" } },
    { name: "desktop", use: { viewport: { width: 1280, height: 900 } } },
  ],
  webServer: [
    // Local mode (no Supabase): data lives in localStorage.
    { command: `npx vite build --outDir dist-e2e && ${preview("dist-e2e", 4173)}`, port: 4173, reuseExistingServer: false, timeout: 120_000 },
    // Household mode against a fake Supabase (requests are intercepted in the tests).
    {
      command: `npx vite build --outDir dist-e2e-sb && ${preview("dist-e2e-sb", 4174)}`,
      port: 4174, reuseExistingServer: false, timeout: 120_000,
      env: { VITE_SUPABASE_URL: "https://fake.supabase.co", VITE_SUPABASE_ANON_KEY: "test-anon-key" },
    },
  ],
});
