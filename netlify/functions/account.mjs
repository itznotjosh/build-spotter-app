// /api/account
//   DELETE  → deletes the signed-in user's account: their 3D garage files, then the account itself.
//             Credits, credit history, guide sessions and garage rows go with it (they cascade from auth.users).
//             Required by Google Play: people must be able to delete their account from inside the app.
//             Stripe keeps its own payment records (needed for tax and refunds); nothing else is kept.
import { accountsOn, getUser, SB_URL, json } from "../lib/accounts.mjs";

const SERVICE = () => (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
const sb = (method, path, body) => fetch(`${SB_URL()}${path}`, {
  method,
  headers: { apikey: SERVICE(), authorization: `Bearer ${SERVICE()}`, "content-type": "application/json" },
  body: body ? JSON.stringify(body) : undefined,
});

async function removeGarageFiles(uid) {
  // the bucket keeps each user's views and models under garage/<user id>/
  for (let round = 0; round < 20; round++) {
    const r = await sb("POST", "/storage/v1/object/list/garage", { prefix: `${uid}/`, limit: 1000, offset: 0 });
    if (!r.ok) return;                                   // no bucket (3D garage never set up): nothing to remove
    const items = (await r.json().catch(() => [])).filter(x => x?.name);
    if (!items.length) return;
    const d = await sb("DELETE", "/storage/v1/object/garage", { prefixes: items.map(x => `${uid}/${x.name}`) });
    if (!d.ok) throw { status: 500, code: "delete_failed" };
  }
}

export default async (req) => {
  if (!accountsOn()) return json(404, { code: "accounts_off" });
  if (req.method !== "DELETE") return json(405, { code: "method" });
  const user = await getUser(req);
  if (!user) return json(401, { code: "signin" });
  try {
    await removeGarageFiles(user.id);
    const r = await sb("DELETE", `/auth/v1/admin/users/${encodeURIComponent(user.id)}`);
    if (!r.ok && r.status !== 404) { console.error("delete user", r.status, (await r.text()).slice(0, 300)); throw { status: 500, code: "delete_failed" }; }
    console.log("account deleted", user.id);
    return json(200, { deleted: true });
  } catch (e) {
    return json(e.status || 500, { code: e.code || "delete_failed" });
  }
};

export const config = { path: "/api/account" };
