/* ---- Supabase glue: storage through the REST interface with the service role key ---- */
const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const TABLE = SUPABASE_URL + "/rest/v1/museum_line_rooms";
const AUTH = { apikey: SERVICE_KEY, Authorization: "Bearer " + SERVICE_KEY, "Content-Type": "application/json" };

const store = {
  async load(code) {
    const r = await fetch(TABLE + "?code=eq." + encodeURIComponent(code) + "&select=*", { headers: AUTH });
    if (!r.ok) throw new Error("load failed " + r.status);
    const rows = await r.json();
    return rows[0] || null;
  },
  // Just the version number: the cheap answer to "has anything changed?".
  async version(code) {
    const r = await fetch(TABLE + "?code=eq." + encodeURIComponent(code) + "&select=version", { headers: AUTH });
    if (!r.ok) throw new Error("version failed " + r.status);
    const rows = await r.json();
    return rows[0] ? rows[0].version : null;
  },
  async insert(row) {
    const r = await fetch(TABLE, { method: "POST", headers: { ...AUTH, Prefer: "return=minimal" }, body: JSON.stringify(row) });
    if (r.status === 409) return false;
    if (!r.ok) throw new Error("insert failed " + r.status);
    return true;
  },
  // Only succeeds if nobody else has saved since we loaded (the version still matches).
  async update(row, expected) {
    const r = await fetch(TABLE + "?code=eq." + encodeURIComponent(row.code) + "&version=eq." + expected, {
      method: "PATCH", headers: { ...AUTH, Prefer: "return=representation" },
      body: JSON.stringify({ version: row.version, room: row.room, seats: row.seats, updated_at: row.updated_at })
    });
    if (!r.ok) throw new Error("update failed " + r.status);
    const rows = await r.json();
    return rows.length === 1;
  },
  async count() {
    const r = await fetch(TABLE + "?select=code", { method: "HEAD", headers: { ...AUTH, Prefer: "count=exact", Range: "0-0" } });
    const total = Number((r.headers.get("content-range") || "").split("/")[1]);
    return total >= 0 ? total : 0;
  },
  async cleanup(before) {
    await fetch(TABLE + "?updated_at=lt." + encodeURIComponent(before), { method: "DELETE", headers: AUTH });
  }
};

const handle = createReferee({ Engine: globalThis.Engine, DATA, store });

const ALLOWED = ["https://apps.dannybarnett.com"];
function cors(req) {
  const origin = req.headers.get("origin") || "";
  const ok = ALLOWED.includes(origin) || /^https:\/\/apps-[a-z0-9-]+\.vercel\.app$/.test(origin) || /^http:\/\/localhost(:\d+)?$/.test(origin);
  return {
    "Access-Control-Allow-Origin": ok ? origin : ALLOWED[0],
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "content-type, authorization, apikey, x-client-info",
    "Vary": "Origin"
  };
}

Deno.serve(async (req) => {
  const headers = { ...cors(req), "Content-Type": "application/json", "Cache-Control": "no-store" };
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return new Response(JSON.stringify({ ok: false, error: "Use POST." }), { status: 405, headers });
  // Requests are tiny; anything large is refused before it is read as JSON.
  let body = null;
  try {
    const raw = await req.text();
    if (raw.length > 4000) return new Response(JSON.stringify({ ok: false, error: "Request too large." }), { status: 413, headers });
    body = JSON.parse(raw);
  } catch (_e) { body = null; }
  const out = await handle(body);
  return new Response(JSON.stringify(out.body), { status: out.status, headers });
});
