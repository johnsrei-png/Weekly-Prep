import React, { useEffect, useState } from "react";
import { RefreshCw, Share2, Copy, X, LogOut, UserPlus, Check, Pencil } from "lucide-react";
import { C } from "../theme.js";
import { inviteLink } from "../supabase.js";
import { useKitchen } from "../state/KitchenContext.js";

// The household menu (top right): name, members, invite, switch, leave, account.
export default function HouseholdMenu() {
  const {
    household, householdName, households, members, invite, userId, userEmail, loadMembersAndInvite, makeNewInvite,
    removePerson, renameKitchen, openHousehold, leaveKitchen, signOutNow, deleteAccountNow, forceUpdate, updating,
    setHouseholdState, setShowHousehold,
  } = useKitchen();
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);
  const [nameDraft, setNameDraft] = useState(householdName);
  useEffect(() => { loadMembersAndInvite(); }, [household]);
  // Close on Escape or a tap outside the menu.
  const ref = React.useRef(null);
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") setShowHousehold(false); };
    const onDown = (e) => { if (ref.current && !ref.current.contains(e.target) && !e.target.closest?.('[aria-label="Household settings"]')) setShowHousehold(false); };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => { document.removeEventListener("keydown", onKey); document.removeEventListener("pointerdown", onDown); };
  }, []);

  const me = (members || []).find((m) => m.user_id === userId);
  const isOwner = me?.role === "owner";
  async function share() {
    const link = inviteLink(invite);
    const text = `Join our kitchen on WeeklyForkast: ${link}  (invite code ${invite})`;
    try {
      if (navigator.share) { await navigator.share({ title: "WeeklyForkast invite", text, url: link }); return; }
    } catch { return; }
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { window.prompt("Copy this invite:", text); }
  }
  const section = { borderTop: `1px solid ${C.line}`, paddingTop: 12, marginTop: 12 };
  const label = { fontSize: 12.5, fontWeight: 700, color: C.sub, marginBottom: 8 };
  const rowBtn = { width: "100%", display: "flex", alignItems: "center", gap: 8, padding: "9px 4px", background: "none", border: "none", color: C.ink, fontSize: 14, cursor: "pointer", textAlign: "left" };

  return (
    <div ref={ref} role="dialog" aria-label="Household" style={{ position: "absolute", right: 0, top: "calc(100% + 8px)", background: C.cream, borderRadius: 18, padding: 16, width: "min(320px, calc(100vw - 32px))", zIndex: 30, boxShadow: "0 12px 32px rgba(24,20,31,.16)", maxHeight: "calc(100vh - 90px)", overflowY: "auto" }}>
      {editing ? (
        <div style={{ display: "flex", gap: 6 }}>
          <input value={nameDraft} onChange={(e) => setNameDraft(e.target.value)} autoFocus aria-label="Kitchen name"
            onKeyDown={(e) => { if (e.key === "Enter") { renameKitchen(nameDraft); setEditing(false); } if (e.key === "Escape") setEditing(false); }}
            style={{ flex: 1, minWidth: 0, padding: "8px 12px", borderRadius: 999, border: `1px solid ${C.line}`, fontSize: 15 }} />
          <button onClick={() => { renameKitchen(nameDraft); setEditing(false); }} aria-label="Save name" style={{ width: 36, height: 36, borderRadius: 999, border: "none", background: C.cta, color: C.ctaInk, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><Check size={16} /></button>
        </div>
      ) : (
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <div style={{ flex: 1, minWidth: 0, fontFamily: "'DM Serif Display', Georgia, serif", fontSize: 24, lineHeight: 1.1 }}>{householdName}</div>
          <button onClick={() => { setNameDraft(householdName); setEditing(true); }} aria-label="Rename kitchen" style={{ background: "none", border: "none", color: C.sub, cursor: "pointer", display: "flex", padding: 6 }}><Pencil size={15} /></button>
        </div>
      )}
      <div style={{ fontSize: 13, color: C.sub, marginTop: 4 }}>Signed in as {userEmail}</div>

      <div style={section}>
        <div style={label}>People</div>
        {members === null ? <div style={{ fontSize: 14, color: C.sub }}>Loading…</div> : members.map((m) => (
          <div key={m.user_id} style={{ display: "flex", alignItems: "center", gap: 8, padding: "5px 0", fontSize: 14 }}>
            <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}>{m.email}{m.user_id === userId ? " (you)" : ""}</span>
            {m.role === "owner" && <span style={{ fontSize: 11.5, fontWeight: 700, color: C.sageD, background: C.tint, borderRadius: 999, padding: "2px 8px" }}>Owner</span>}
            {isOwner && m.user_id !== userId && <button onClick={() => removePerson(m)} aria-label={`Remove ${m.email}`} style={{ background: "none", border: "none", color: C.sub, cursor: "pointer", display: "flex", padding: 2 }}><X size={15} /></button>}
          </div>
        ))}
      </div>

      <div style={section}>
        <div style={label}>Invite someone</div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <code style={{ flex: 1, fontSize: 18, fontWeight: 700, letterSpacing: ".08em", background: C.chip, borderRadius: 10, padding: "8px 12px", textAlign: "center" }}>{invite || "…"}</code>
          <button onClick={share} disabled={!invite} style={{ display: "flex", alignItems: "center", gap: 6, padding: "9px 14px", borderRadius: 999, border: "none", background: C.cta, color: C.ctaInk, fontSize: 14, fontWeight: 800, cursor: "pointer" }}>
            {copied ? <><Check size={15} /> Copied</> : <>{navigator.share ? <Share2 size={15} /> : <Copy size={15} />} Share</>}
          </button>
        </div>
        <div style={{ fontSize: 12.5, color: C.sub, marginTop: 6 }}>They sign in, then join with this code or link. <button onClick={makeNewInvite} style={{ background: "none", border: "none", padding: 0, color: C.ink, textDecoration: "underline", cursor: "pointer", fontSize: 12.5 }}>New code</button></div>
      </div>

      <div style={section}>
        {(households || []).filter((h) => h.id !== household).map((h) => (
          <button key={h.id} onClick={() => openHousehold(h.id)} style={rowBtn}>Switch to <strong>{h.name}</strong></button>
        ))}
        <button onClick={() => { setShowHousehold(false); setHouseholdState(""); }} style={rowBtn}><UserPlus size={16} /> Join or start another kitchen</button>
        <button onClick={leaveKitchen} style={rowBtn}><LogOut size={16} /> Leave {householdName}</button>
      </div>

      <div style={section}>
        <button onClick={forceUpdate} disabled={updating} style={{ width: "100%", padding: "10px", background: C.ink, color: "#fff", border: "none", borderRadius: 999, fontSize: 14, fontWeight: 700, cursor: updating ? "wait" : "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
          <RefreshCw size={15} /> {updating ? "Updating…" : "Update app to latest"}
        </button>
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 10 }}>
          <button onClick={signOutNow} style={{ ...rowBtn, width: "auto", padding: 4, fontWeight: 600 }}>Sign out</button>
          <button onClick={deleteAccountNow} style={{ ...rowBtn, width: "auto", padding: 4, color: C.danger }}>Delete account</button>
        </div>
        <div style={{ textAlign: "center", fontSize: 12.5, color: C.sub, marginTop: 8 }}>
          <a href="/privacy" style={{ color: C.sub }}>Privacy</a> · <a href="/terms" style={{ color: C.sub }}>Terms</a> · <a href="mailto:hello@weeklyforkast.com" style={{ color: C.sub }}>Contact</a>
        </div>
      </div>
    </div>
  );
}
