// Safety checks only (not style): catch names that are used but never defined,
// e.g. a screen using a helper it forgot to import. Run with `npm run lint`.
module.exports = {
  root: true,
  env: { browser: true, es2022: true, node: true },
  parserOptions: { ecmaVersion: 2022, sourceType: "module", ecmaFeatures: { jsx: true } },
  plugins: ["react"],
  rules: {
    "no-undef": "error",
    "react/jsx-no-undef": "error",
    "no-redeclare": "error",
    "no-dupe-keys": "error",
  },
};
