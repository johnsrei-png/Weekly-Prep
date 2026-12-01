import React, { useEffect } from "react";
import { Utensils, ArrowLeft } from "lucide-react";
import { C, uiFont, displayFont } from "../theme.js";

// Privacy policy (/privacy) and terms of use (/terms). Shown to anyone, signed in or not.
const UPDATED = "December 1, 2026";
const CONTACT = "hello@weeklyforkast.com";

const PRIVACY = [
  ["The short version", [
    "WeeklyForkast keeps the meal plans, recipes, pantry and grocery lists you put into it so you and your household can use them. We don't sell your information, show ads, or use tracking cookies.",
  ]],
  ["What we collect", [
    "Your account: your email address and password. Passwords are stored by our sign-in provider in scrambled (hashed) form; we never see them.",
    "Your kitchen: recipes, meal plans, pantry items, grocery lists, ratings, preferences (such as diet and foods to avoid) and the name you give your kitchen.",
    "Photos you choose to scan, such as a receipt or a recipe. These are used only to read the text in them and are not kept afterward.",
    "Messages you type to the recipe assistant.",
    "Basic technical records our hosting provider keeps automatically, such as the time of a request and the device's IP address, used to keep the service running and secure.",
  ]],
  ["How we use it", [
    "To run WeeklyForkast: showing your kitchen, building grocery lists, and keeping your household's devices in sync.",
    "For the AI features (Plan my week, the recipe assistant, scanning receipts and recipes, finding duplicates, cost estimates and prep plans), the relevant parts of your kitchen and your photo or message are sent to Anthropic, the company that provides the AI model, to produce the result. Under Anthropic's commercial terms this data isn't used to train its models.",
    "To send account emails, such as password-reset links.",
    "To count AI requests so each household stays within a daily limit.",
  ]],
  ["Who else sees it", [
    "People in your household: everyone you invite to a kitchen can see and change everything in it, and can see the email addresses of the other members.",
    "Service providers that run parts of WeeklyForkast for us, and only for that purpose: Supabase (database and sign-in), Netlify (website hosting), Anthropic (AI features), Brevo (sending account emails) and ImprovMX (forwarding mail sent to our address).",
    "We'd share information if required by law, or to protect the safety of our users or the service.",
  ]],
  ["Storage on your device", [
    "WeeklyForkast uses your browser's storage to keep you signed in and to remember things like which kitchen you last opened. It doesn't use advertising or tracking cookies.",
  ]],
  ["Keeping or deleting your information", [
    "Your kitchen is kept until it's deleted. When the last person leaves a kitchen, it's deleted.",
    "You can delete your account at any time from the kitchen menu (Delete account). This removes your sign-in and any kitchens where you were the only member. Kitchens shared with others stay with them. Copies in our providers' backups are removed on their normal schedule.",
    `You can also email ${CONTACT} to ask for a copy of your information or to have it deleted.`,
  ]],
  ["Security", [
    "Your data is sent over encrypted connections, and our database only lets people see kitchens they belong to. No service is perfectly secure, so please use a password you don't use elsewhere.",
  ]],
  ["Children", [
    "WeeklyForkast isn't meant for children under 13, and we don't knowingly collect information from them. If you think a child has created an account, contact us and we'll delete it.",
  ]],
  ["Changes", [
    "If we change this policy, we'll update the date at the top. If a change is significant, we'll let you know in the app or by email.",
  ]],
];

const TERMS = [
  ["Using WeeklyForkast", [
    "WeeklyForkast is a meal-planning app. By creating an account or using it, you agree to these terms. If you don't agree, please don't use it.",
    "You need to be at least 13 years old to use WeeklyForkast.",
  ]],
  ["Your account", [
    "Keep your password private. You're responsible for what happens in your account.",
    "Each kitchen is shared with the people in it: anyone you invite can see and change everything in that kitchen. The person who started a kitchen can remove members.",
  ]],
  ["Your content", [
    "The recipes, plans and other things you add stay yours. You give us permission to store, process and display them only as needed to run WeeklyForkast for you and your household, including sending them to our AI provider when you use an AI feature.",
    "Only add content you have the right to use.",
  ]],
  ["AI suggestions and estimates", [
    "Meal plans, recipes, prep plans, receipt and recipe scans, duplicate suggestions and cost estimates are created automatically and can be wrong. Check them before relying on them.",
    "Always check ingredients yourself for allergies and dietary needs, and follow safe food handling and cooking temperatures. WeeklyForkast doesn't give medical, nutritional or dietary advice.",
    "Cost estimates are rough averages, not prices at your store.",
  ]],
  ["Fair use", [
    "Don't misuse WeeklyForkast: no trying to get into other people's kitchens or accounts, overloading or disrupting the service, automated scraping, or using it for anything illegal.",
    "AI features have a daily limit per household to keep the service running for everyone.",
  ]],
  ["Changes and availability", [
    "WeeklyForkast is provided free of charge for now. We may add, change or remove features, introduce paid plans (we'll tell you before anything you use starts costing money), or stop the service. If we stop it, we'll give notice where we reasonably can so you can save what you need.",
    "We may suspend or close accounts that break these terms.",
  ]],
  ["No warranty", [
    "WeeklyForkast is provided \"as is\" and \"as available\", without warranties of any kind, including that it will be error-free, always available, or that its suggestions are accurate.",
  ]],
  ["Limitation of liability", [
    "To the fullest extent the law allows, WeeklyForkast and the people who run it aren't liable for indirect, incidental or consequential damages, or for any loss arising from your use of the service, including reliance on its suggestions. Our total liability for any claim is limited to the amount you paid us in the 12 months before it (currently nothing).",
  ]],
  ["Changes to these terms", [
    "If we update these terms, we'll change the date at the top and, for significant changes, tell you in the app or by email. Continuing to use WeeklyForkast after that means you accept the updated terms.",
  ]],
];

export const LEGAL_PATHS = { "/privacy": "privacy", "/terms": "terms" };

export default function Legal({ page }) {
  const isPrivacy = page === "privacy";
  const title = isPrivacy ? "Privacy policy" : "Terms of use";
  const sections = isPrivacy ? PRIVACY : TERMS;
  useEffect(() => { document.title = `${title} · WeeklyForkast`; window.scrollTo(0, 0); }, [title]);
  return (
    <div style={{ minHeight: "100vh", background: C.bg, color: C.ink, fontFamily: uiFont }}>
      <header style={{ background: C.cream, borderBottom: `1px solid ${C.line}` }}>
        <div style={{ maxWidth: 760, margin: "0 auto", padding: "0 16px", height: 60, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <a href="/" style={{ display: "flex", alignItems: "center", gap: 8, color: C.ink, textDecoration: "none" }}>
            <span style={{ background: C.cta, borderRadius: 999, width: 30, height: 30, display: "flex", alignItems: "center", justifyContent: "center" }}><Utensils size={16} color={C.ctaInk} strokeWidth={2.5} /></span>
            <span style={{ fontFamily: displayFont, fontSize: 23 }}>Weekly<span style={{ color: C.sage }}>Forkast</span></span>
          </a>
          <a href="/" style={{ display: "flex", alignItems: "center", gap: 6, color: C.ink, fontSize: 14, fontWeight: 700, textDecoration: "none" }}><ArrowLeft size={16} /> Back to the app</a>
        </div>
      </header>
      <main style={{ maxWidth: 760, margin: "0 auto", padding: "32px 16px 64px" }}>
        <h1 style={{ margin: 0, fontSize: 44, lineHeight: 1.05, fontWeight: 400 }}>{title}</h1>
        <p style={{ margin: "10px 0 0", color: C.sub, fontSize: 15 }}>Last updated {UPDATED}</p>
        <div style={{ background: C.cream, borderRadius: 18, boxShadow: "0 2px 12px rgba(24,20,31,.06)", padding: "8px 24px 24px", marginTop: 24 }}>
          {sections.map(([heading, paras]) => (
            <section key={heading}>
              <h2 style={{ fontSize: 24, margin: "24px 0 8px", fontWeight: 400 }}>{heading}</h2>
              {paras.map((p, i) => <p key={i} style={{ margin: "0 0 10px", fontSize: 15.5, lineHeight: 1.6, color: "#3A3644" }}>{p}</p>)}
            </section>
          ))}
          <h2 style={{ fontSize: 24, margin: "24px 0 8px", fontWeight: 400 }}>Contact</h2>
          <p style={{ margin: 0, fontSize: 15.5, lineHeight: 1.6 }}>Questions? Email <a href={`mailto:${CONTACT}`} style={{ color: C.sage, fontWeight: 700 }}>{CONTACT}</a>.</p>
        </div>
        <p style={{ marginTop: 20, fontSize: 14, color: C.sub }}>
          {isPrivacy ? <>See also our <a href="/terms" style={{ color: C.ink }}>terms of use</a>.</> : <>See also our <a href="/privacy" style={{ color: C.ink }}>privacy policy</a>.</>}
        </p>
      </main>
    </div>
  );
}
