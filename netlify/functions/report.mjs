// /api/report
//   POST { where, reason, note, content }  → saves a report about an AI answer (a scan result, a build guide reply,
//                                            or a 3D garage version) so it can be reviewed.
//   Required by Google Play's AI-generated content policy: people must be able to report offensive AI output
//   without leaving the app. Reports go to the table public.ai_reports (see supabase/schema.sql).
//   Works signed in or out; when signed in, the report is linked to the account.
import { accountsOn, getUser, SB_URL, json } from "../lib/accounts.mjs";

const SERVICE = () => (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
const WHERE = ["scan", "guide", "garage"], REASONS = ["offensive", "wrong", "unsafe", "other"];
const clip = (s, n) => String(s ?? "").slice(0, n);

export default async (req) => {
  if (req.method !== "POST") return json(405, { code: "method" });
  if (!accountsOn()) return json(503, { code: "reports_off" });
  let b; try { b = await req.json(); } catch { return json(400, { code: "bad_request" }); }
  const where = WHERE.includes(b.where) ? b.where : "other", reason = REASONS.includes(b.reason) ? b.reason : "other";
  const user = await getUser(req).catch(() => null);
  const row = { user_id: user?.id || null, where_in_app: where, reason, note: clip(b.note, 1000),
    content: clip(typeof b.content === "string" ? b.content : JSON.stringify(b.content ?? ""), 8000),
    app: clip(b.app, 20), user_agent: clip(req.headers.get("user-agent"), 300) };
  const r = await fetch(`${SB_URL()}/rest/v1/ai_reports`, {
    method: "POST",
    headers: { apikey: SERVICE(), authorization: `Bearer ${SERVICE()}`, "content-type": "application/json", prefer: "return=minimal" },
    body: JSON.stringify(row),
  });
  if (!r.ok) { console.error("ai report", r.status, (await r.text()).slice(0, 300)); return json(500, { code: "report_failed" }); }
  console.log("AI report", where, reason, user?.id || "signed out");
  return json(200, { ok: true });
};

export const config = { path: "/api/report" };
