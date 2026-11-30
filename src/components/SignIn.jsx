import React, { useState, useEffect } from "react";
import { C } from "../theme.js";
import { useKitchen } from "../state/KitchenContext.js";
import AuthLayout, { field, primaryBtn, linkBtn } from "./AuthLayout.jsx";

// Sign in with email + a 6-digit code (no passwords).
export default function SignIn() {
  const { sendSignInCode, verifySignInCode, pendingJoin } = useKitchen();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState("email");      // "email" -> "code"
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [resendIn, setResendIn] = useState(0);

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  async function send() {
    if (!validEmail || busy) return;
    setBusy(true); setError("");
    try {
      await sendSignInCode(email);
      setStep("code"); setCode(""); setResendIn(30);
    } catch (e) {
      setError(/rate|too many|seconds/i.test(e?.message || "") ? "Too many codes requested. Wait a minute and try again." : (e?.message || "Couldn't send the code."));
    } finally { setBusy(false); }
  }
  async function verify() {
    const c = code.replace(/\D/g, "");
    if (c.length < 6 || busy) return;
    setBusy(true); setError("");
    try {
      await verifySignInCode(email, c);   // the app switches screens once the session arrives
    } catch (e) {
      setError(/expired|invalid/i.test(e?.message || "") ? "That code is wrong or has expired. Check it, or send a new one." : (e?.message || "Couldn't sign in."));
      setBusy(false);
    }
  }

  if (step === "email") {
    return (
      <AuthLayout title="Sign in" subtitle={pendingJoin ? "Sign in to join the household you were invited to. New here? This creates your account." : "Enter your email and we'll send you a 6-digit code. New here? This creates your account."}>
        <input type="email" autoComplete="email" inputMode="email" autoFocus value={email} onChange={(e) => setEmail(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()} placeholder="you@example.com" aria-label="Email" style={field} />
        {error && <div role="alert" style={{ color: C.danger, fontSize: 14, margin: "2px 4px 10px" }}>{error}</div>}
        <button onClick={send} disabled={!validEmail || busy} style={primaryBtn(validEmail && !busy)}>{busy ? "Sending…" : "Send my code"}</button>
      </AuthLayout>
    );
  }
  return (
    <AuthLayout title="Check your email" subtitle={<>We sent a 6-digit code to <strong style={{ color: C.ink }}>{email.trim()}</strong>. It can take a minute to arrive.</>}
      footer={<button onClick={() => { setStep("email"); setError(""); }} style={linkBtn}>Use a different email</button>}>
      <input autoComplete="one-time-code" inputMode="numeric" autoFocus value={code} maxLength={8}
        onChange={(e) => { const v = e.target.value.replace(/\D/g, ""); setCode(v); }}
        onKeyDown={(e) => e.key === "Enter" && verify()} placeholder="123456" aria-label="6-digit code"
        style={{ ...field, textAlign: "center", fontSize: 26, letterSpacing: "0.4em", fontWeight: 700 }} />
      {error && <div role="alert" style={{ color: C.danger, fontSize: 14, margin: "2px 4px 10px" }}>{error}</div>}
      <button onClick={verify} disabled={code.length < 6 || busy} style={primaryBtn(code.length >= 6 && !busy)}>{busy ? "Signing in…" : "Sign in"}</button>
      <div style={{ textAlign: "center", marginTop: 12, fontSize: 14, color: C.sub }}>
        {resendIn > 0 ? `Send a new code in ${resendIn}s` : <button onClick={send} style={linkBtn}>Send a new code</button>}
      </div>
    </AuthLayout>
  );
}
