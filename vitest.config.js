// Unit tests: fast checks of the app's helper logic (no browser). `npm test`.
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: { include: ["tests/unit/**/*.test.{js,jsx}"], environment: "node" },
});
