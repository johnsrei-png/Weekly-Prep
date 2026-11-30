import React, { useState } from "react";
import { C } from "../theme.js";
import { useKitchen } from "../state/KitchenContext.js";
import AuthLayout, { field, primaryBtn } from "./AuthLayout.jsx";

// Shown after opening a password-reset link: choose a new password.
export default function NewPassword() {
  const { setNewPassword, setRecovering } = useKitchen();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const ready = password.length >= 8 && !busy;
  async function save() {
    if (!ready) return;
    setBusy(true); setError("");
    try {
      await setNewPassword(password);
      setRecovering(false);
    } catch (e) {
      setError(e?.message || "Couldn't save your new password.");
      setBusy(false);
    }
  }
  return (
    <AuthLayout title="Set a new password" subtitle="Choose a new password (at least 8 characters).">
      <form onSubmit={(e) => { e.preventDefault(); save(); }}>
        <input type="password" autoComplete="new-password" autoFocus value={password} onChange={(e) => setPassword(e.target.value)}
          placeholder="New password" aria-label="New password" style={field} />
        {error && <div role="alert" style={{ color: C.danger, fontSize: 14, margin: "2px 4px 10px" }}>{error}</div>}
        <button type="submit" disabled={!ready} style={primaryBtn(ready)}>{busy ? "Saving…" : "Save password"}</button>
      </form>
    </AuthLayout>
  );
}
