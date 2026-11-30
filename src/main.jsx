import React from "react";
import ReactDOM from "react-dom/client";
import MealPlanner from "./MealPlanner.jsx";

const style = document.createElement("style");
style.textContent = `
  * { box-sizing: border-box; }
  html, body { margin: 0; max-width: 100%; overflow-x: hidden; background: #F4F5F2; }
  body { font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; -webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale; -webkit-tap-highlight-color: transparent; }
  #root { max-width: 100%; overflow-x: hidden; }
  input, select, button, textarea { font-family: inherit; max-width: 100%; }
  input:focus, select:focus, button:focus-visible, textarea:focus-visible { outline: 2px solid #17804A; outline-offset: 1px; }
  input::placeholder, textarea::placeholder { color: #8A948E; }
  button { -webkit-appearance: none; }
  @media (prefers-reduced-motion: reduce) { * { transition: none !important; animation: none !important; } }
`;
document.head.appendChild(style);

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <MealPlanner />
  </React.StrictMode>
);
