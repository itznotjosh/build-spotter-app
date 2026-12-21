// Google Play Billing for the Android app (scan packs bought inside the Play Store app).
// The app buys through Play; this file checks each purchase with Google before adding scans.
//
// Environment variables (Netlify → Site configuration → Environment variables):
//   PLAY_SERVICE_ACCOUNT   the whole JSON key of a Google Cloud service account that has access to the app
//                          in Play Console (Users and permissions → invite the service account's email →
//                          "View financial data" + "Manage orders and subscriptions"). Paste the JSON as-is,
//                          or base64-encoded.
//   PLAY_PACKAGE           optional, default com.buildspotter.app
//
// Product IDs in Play Console (Monetize → Products → One-time products) must match the pack ids
// in netlify/lib/accounts.mjs: p20, p50, p120. Scans per pack always come from the server, never from Play or the app.
import crypto from "node:crypto";

const env = k => (process.env[k] || "").trim();
export const PACKAGE = () => env("PLAY_PACKAGE") || "com.buildspotter.app";

function serviceAccount() {
  let raw = env("PLAY_SERVICE_ACCOUNT");
  if (!raw) return null;
  if (!raw.startsWith("{")) { try { raw = Buffer.from(raw, "base64").toString("utf8"); } catch { return null; } }
  try { const j = JSON.parse(raw); return j.client_email && j.private_key ? j : null; } catch { return null; }
}
export const playOn = () => !!serviceAccount();

let cached = null;   // { token, exp }
async function accessToken() {
  if (cached && cached.exp > Date.now() + 60_000) return cached.token;
  const sa = serviceAccount();
  const now = Math.floor(Date.now() / 1000);
  const b64 = o => Buffer.from(JSON.stringify(o)).toString("base64url");
  const head = b64({ alg: "RS256", typ: "JWT" });
  const claim = b64({ iss: sa.client_email, scope: "https://www.googleapis.com/auth/androidpublisher",
    aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 });
  const sig = crypto.createSign("RSA-SHA256").update(`${head}.${claim}`).sign(sa.private_key).toString("base64url");
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${head}.${claim}.${sig}` }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) { console.error("play token", r.status, JSON.stringify(j).slice(0, 300)); throw { status: 502, code: "payments_down" }; }
  cached = { token: j.access_token, exp: Date.now() + (j.expires_in || 3600) * 1000 };
  return cached.token;
}

const base = (product, token) =>
  `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${encodeURIComponent(PACKAGE())}` +
  `/purchases/products/${encodeURIComponent(product)}/tokens/${encodeURIComponent(token)}`;

// Google's record of one purchase. purchaseState: 0 bought, 1 cancelled, 2 pending. consumptionState: 0 not yet used, 1 used.
export async function getPurchase(product, token) {
  const r = await fetch(base(product, token), { headers: { authorization: `Bearer ${await accessToken()}` } });
  const j = await r.json().catch(() => ({}));
  if (r.status === 400 || r.status === 404 || r.status === 410) return null;   // not a real token for this product
  if (!r.ok) { console.error("play get", r.status, JSON.stringify(j).slice(0, 300)); throw { status: 502, code: "payments_down" }; }
  return j;
}

// Marks the purchase used, so the same pack can be bought again. Play refunds anything not used or acknowledged within 3 days.
export async function consume(product, token) {
  const r = await fetch(`${base(product, token)}:consume`, { method: "POST", headers: { authorization: `Bearer ${await accessToken()}` } });
  if (!r.ok) { const t = await r.text(); console.error("play consume", r.status, t.slice(0, 300)); return false; }
  return true;
}
