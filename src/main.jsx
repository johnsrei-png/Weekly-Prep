import React from "react";
import ReactDOM from "react-dom/client";
import MealPlanner from "./MealPlanner.jsx";

const style = document.createElement("style");
style.textContent = `
  * { box-sizing: border-box; }
  html, body { margin: 0; max-width: 100%; overflow-x: hidden; background: #F3F2F4; }
  body { font-family: Figtree, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; -webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale; -webkit-tap-highlight-color: transparent; }
  #root { max-width: 100%; overflow-x: hidden; }
  input, select, button, textarea { font-family: inherit; max-width: 100%; }
  input:focus, select:focus, button:focus-visible, textarea:focus-visible { outline: 2px solid #00693E; outline-offset: 1px; }
  input::placeholder, textarea::placeholder { color: #9692A0; }
  button { -webkit-appearance: none; }
  h1, h2, .wf-display { font-family: "DM Serif Display", Georgia, serif; font-weight: 400 !important; letter-spacing: -0.01em !important; }
  @media (prefers-reduced-motion: reduce) { * { transition: none !important; animation: none !important; } }
`;
document.head.appendChild(style);

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <MealPlanner />
  </React.StrictMode>
);
