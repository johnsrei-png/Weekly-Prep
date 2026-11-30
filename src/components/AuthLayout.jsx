import React from "react";
import { Utensils } from "lucide-react";
import { C, uiFont, displayFont } from "../theme.js";

// Centered card with the logo, used by the sign-in and first-run screens.
export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div style={{ minHeight: "100vh", background: C.bg, color: C.ink, fontFamily: uiFont, display: "flex", alignItems: "center", justifyContent: "center", padding: "24px 16px" }}>
      <div style={{ width: "100%", maxWidth: 440 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 10, marginBottom: 22 }}>
          <div style={{ background: C.cta, borderRadius: 999, width: 38, height: 38, display: "flex", alignItems: "center", justifyContent: "center" }}><Utensils size={20} color={C.ctaInk} strokeWidth={2.5} /></div>
          <span style={{ fontFamily: displayFont, fontSize: 30, lineHeight: 1 }}>Weekly<span style={{ color: C.sage }}>Forkast</span></span>
        </div>
        <div style={{ background: C.cream, borderRadius: 22, boxShadow: "0 2px 16px rgba(24,20,31,.08)", padding: "28px 24px" }}>
          <h1 style={{ margin: 0, fontSize: 32, lineHeight: 1.1 }}>{title}</h1>
          {subtitle && <p style={{ margin: "10px 0 0", fontSize: 15, color: C.sub, lineHeight: 1.5 }}>{subtitle}</p>}
          <div style={{ marginTop: 22 }}>{children}</div>
        </div>
        {footer && <div style={{ textAlign: "center", marginTop: 16, fontSize: 14, color: C.sub }}>{footer}</div>}
      </div>
    </div>
  );
}

export const field = { width: "100%", padding: "13px 18px", borderRadius: 999, border: `1px solid ${C.line}`, fontSize: 16, background: C.cream, color: C.ink, marginBottom: 10 };
export const primaryBtn = (enabled = true) => ({ width: "100%", padding: "13px", borderRadius: 999, border: "none", background: enabled ? C.cta : C.line, color: enabled ? C.ctaInk : C.sub, fontSize: 16, fontWeight: 800, cursor: enabled ? "pointer" : "default" });
export const linkBtn = { background: "none", border: "none", color: C.ink, fontSize: 14, fontWeight: 600, textDecoration: "underline", cursor: "pointer", padding: 4 };
