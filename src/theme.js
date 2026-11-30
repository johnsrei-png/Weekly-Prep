// Colors, fonts and small shared styles (see the design notes in CLAUDE.md).

// Design tokens. "sage" is the accent green (name kept from the old palette);
// "clay" used to be orange and now maps to the same green for primary buttons.
export const C = {
  bg: "#F3F2F4", ink: "#18141F", sub: "#6E6A78", line: "#E6E4EA",
  sage: "#00693E", sageD: "#00532F", clay: "#00693E", cream: "#FFFFFF", chip: "#F0EFF2", amber: "#B45309",
  tint: "#E5F2EB", warnBg: "#FFF4DB", warn: "#9A5B00", danger: "#B42318",
  cta: "#FFC84E", ctaD: "#F5B82E", ctaInk: "#18141F",   // yellow pill buttons with dark text
};
export const uiFont = "Figtree, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
export const displayFont = "'DM Serif Display', Georgia, serif";

export function stepBtn(C) {
  return { width: 26, height: 26, borderRadius: 7, border: `1px solid ${C.line}`, background: C.cream, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: C.ink };
}
export function inp(C, flex) {
  return { flex, padding: "12px 16px", borderRadius: 999, border: `1px solid ${C.line}`, fontSize: 15, background: C.cream, color: C.ink, minWidth: 0 };
}
export function prefLabel(C) {
  return { display: "block", fontSize: 12, fontWeight: 700, color: C.sageD, marginBottom: 6 };
}
