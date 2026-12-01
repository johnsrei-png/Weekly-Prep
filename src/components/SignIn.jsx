import React, { useState } from "react";
import { C } from "../theme.js";
import { useKitchen } from "../state/KitchenContext.js";
import AuthLayout, { field, primaryBtn, linkBtn } from "./AuthLayout.jsx";

// Sign in, create an account, or ask for a password-reset email.
export default function SignIn({ initialMode = "signin", onBack }) {
  const { signInWithPassword, createAccount, sendPasswordReset, pendingJoin } = useKitchen();
  const [mode, setMode] = useState(initialMode);   // "signin" | "create" | "forgot"
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const validPassword = password.length >= (mode === "create" ? 8 : 1);
  const ready = validEmail && (mode === "forgot" || validPassword) && !busy;

  const switchTo = (m) => { setMode(m); setError(""); setNotice(""); };
  async function submit() {
    if (!ready) return;
    setBusy(true); setError(""); setNotice("");
    try {
      if (mode === "signin") await signInWithPassword(email, password);   // the app moves on once signed in
      else if (mode === "create") {
        const session = await createAccount(email, password);
        if (!session) { setNotice("Account created. Check your email to confirm it, then sign in."); switchTo("signin"); }
      } else {
        await sendPasswordReset(email);
        setNotice("If there's an account for that email, a reset link is on its way. Open it on this device.");
      }
    } catch (e) {
      setError(e?.message || "Something went wrong.");
    }
    setBusy(false);
  }

  const titles = { signin: "Sign in", create: "Create your account", forgot: "Reset your password" };
  const subtitle = mode === "forgot" ? "Enter your email and we'll send you a link to set a new password."
    : pendingJoin ? `${mode === "create" ? "Create an account" : "Sign in"} to join the household you were invited to.`
    : mode === "create" ? "Use your email and a password (at least 8 characters)." : "Welcome back.";
  const tabs = mode !== "forgot" && (
    <div role="tablist" style={{ display: "flex", background: C.chip, padding: 3, borderRadius: 999, marginBottom: 16 }}>
      {[["signin", "Sign in"], ["create", "Create account"]].map(([m, label]) => (
        <button key={m} role="tab" aria-selected={mode === m} onClick={() => switchTo(m)} style={{
          flex: 1, padding: "9px 10px", border: "none", borderRadius: 999, fontSize: 14.5, fontWeight: 700, cursor: "pointer",
          background: mode === m ? C.cream : "transparent", color: mode === m ? C.ink : C.sub, boxShadow: mode === m ? "0 1px 3px rgba(24,20,31,.12)" : "none",
        }}>{label}</button>
      ))}
    </div>
  );

  return (
    <AuthLayout title={titles[mode]} subtitle={subtitle}
      footer={<>
        {mode === "forgot" ? <button onClick={() => switchTo("signin")} style={linkBtn}>Back to sign in</button>
          : mode === "signin" ? <button onClick={() => switchTo("forgot")} style={linkBtn}>Forgot password?</button> : null}
        {onBack && mode !== "forgot" && <div style={{ marginTop: 6 }}><button onClick={onBack} style={{ ...linkBtn, color: C.sub }}>About WeeklyForkast</button></div>}
      </>}>
      {tabs}
      <form onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <input type="email" autoComplete="email" inputMode="email" autoFocus value={email} onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com" aria-label="Email" style={field} />
        {mode !== "forgot" && (
          <div style={{ position: "relative" }}>
            <input type={show ? "text" : "password"} autoComplete={mode === "create" ? "new-password" : "current-password"} value={password}
              onChange={(e) => setPassword(e.target.value)} placeholder={mode === "create" ? "Choose a password (8+ characters)" : "Password"}
              aria-label="Password" style={{ ...field, paddingRight: 70 }} />
            <button type="button" onClick={() => setShow((v) => !v)} style={{ position: "absolute", right: 14, top: 12, background: "none", border: "none", color: C.sub, fontSize: 13, fontWeight: 600, cursor: "pointer" }}>{show ? "Hide" : "Show"}</button>
          </div>
        )}
        {error && <div role="alert" style={{ color: C.danger, fontSize: 14, margin: "2px 4px 10px" }}>{error}</div>}
        {notice && <div role="status" style={{ color: C.sageD, background: C.tint, borderRadius: 12, fontSize: 14, padding: "10px 14px", margin: "2px 0 10px" }}>{notice}</div>}
        {mode === "create" && (
          <p style={{ fontSize: 13, color: C.sub, margin: "2px 4px 12px", lineHeight: 1.45 }}>
            By creating an account you agree to the <a href="/terms" target="_blank" rel="noopener" style={{ color: C.ink }}>terms of use</a> and <a href="/privacy" target="_blank" rel="noopener" style={{ color: C.ink }}>privacy policy</a>.
          </p>
        )}
        <button type="submit" disabled={!ready} style={primaryBtn(ready)}>
          {busy ? "One moment…" : mode === "signin" ? "Sign in" : mode === "create" ? "Create account" : "Send reset link"}
        </button>
      </form>
    </AuthLayout>
  );
}
