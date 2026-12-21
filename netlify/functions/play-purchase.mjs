// /api/play-purchase  POST { product: "p20", token: "<purchaseToken from Google Play>" }
// Called by the Android app right after a Play purchase, and again on launch for any purchase that wasn't finished.
// Checks the purchase with Google, adds the pack's scans once (keyed on Google's order id), then marks it used.
import { accountsOn, getUser, packs, addPaid, balance, shape, json } from "../lib/accounts.mjs";
import { playOn, getPurchase, consume } from "../lib/play.mjs";

export default async (req) => {
  if (req.method !== "POST") return json(405, { code: "api", message: "Method not allowed" });
  if (!accountsOn() || !playOn()) return json(404, { code: "payments_off" });
  const user = await getUser(req);
  if (!user) return json(401, { code: "signin" });
  const b = await req.json().catch(() => ({}));
  const pack = packs().find(p => p.id === b.product);
  const token = String(b.token || "");
  if (!pack || !token || token.length > 4096) return json(400, { code: "api", message: "Unknown purchase." });
  try {
    const p = await getPurchase(pack.id, token);
    if (!p) return json(400, { code: "api", message: "Google Play doesn't recognise this purchase." });
    if (p.purchaseState === 2) return json(202, { pending: true, credits: shape(await balance(user.id)) });
    if (p.purchaseState !== 0) return json(400, { code: "api", message: "This purchase was cancelled." });
    const ref = `play:${p.orderId || token.slice(0, 120)}`;
    let added = 0;
    if (p.consumptionState === 0) {
      const r = await addPaid(user.id, pack.credits, ref);       // a ref is only ever paid once
      added = r?.added || 0;
      await consume(pack.id, token);                              // if this fails, the next launch retries; the ref stops a double credit
    }
    return json(200, { added, credits: shape(await balance(user.id)) });
  } catch (e) {
    return json(e.status || 500, { code: e.code || "payments_down" });
  }
};

export const config = { path: "/api/play-purchase" };
