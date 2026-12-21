// Saves survey answers to Airtable as people go. The first save creates a row;
// later saves update that same row. The final send marks it "Complete".
// Netlify environment variables: AIRTABLE_TOKEN, AIRTABLE_BASE_ID, AIRTABLE_TABLE
// Token scopes: data.records:read, data.records:write (required);
//               schema.bases:read, schema.bases:write (recommended: lets this function
//               add any missing columns to the table by itself).
// Open /.netlify/functions/submit in a browser to check the setup.
const FIELDS = require("./fields.json");
const META = ["Status", "Started at", "Last saved", "Submitted at", "Part reached", "Session", "IP address"];
const ALL_COLUMNS = META.concat(Object.values(FIELDS));
const API = "https://api.airtable.com/v0";
let known = null; // column names that exist in the table (cached while the function is warm)

exports.handler = async (event) => {
  const env = process.env;
  const cfg = clean(env);
  if (event.httpMethod === "GET") return json(200, await check(cfg));
  if (event.httpMethod !== "POST") return json(405, { error: "Method not allowed" });
  if (!cfg.token || !cfg.base || !cfg.table) return json(500, { error: "Airtable is not configured: set AIRTABLE_TOKEN, AIRTABLE_BASE_ID and AIRTABLE_TABLE in Netlify, then redeploy" });
  if ((event.body || "").length > 200000) return json(413, { error: "Too large" });

  let body;
  try { body = JSON.parse(event.body || "{}"); } catch { return json(400, { error: "Bad JSON" }); }
  const answers = body.answers || {};
  if (answers["bot-field"]) return json(200, { ok: true });
  const session = String(body.session || "");
  if (!/^[A-Za-z0-9-]{16,64}$/.test(session)) return json(400, { error: "Bad session" });
  const final = body.final === true;
  const now = new Date().toISOString();
  const h = event.headers || {};
  const ip = h["x-nf-client-connection-ip"] || (h["x-forwarded-for"] || "").split(",")[0].trim();

  const fields = {
    "Status": final ? "Complete" : "In progress",
    "Last saved": now,
    "Part reached": String(Math.max(1, Math.min(3, parseInt(body.part, 10) || 1))),
  };
  if (ip) fields["IP address"] = ip;
  if (final) fields["Submitted at"] = now;
  for (const [key, column] of Object.entries(FIELDS)) {
    let v = answers[key];
    if (Array.isArray(v)) v = v.join(", ");
    fields[column] = v == null ? "" : String(v).slice(0, 10000);
  }

  const tableUrl = `${API}/${cfg.base}/${encodeURIComponent(cfg.table)}`;
  const headers = { Authorization: `Bearer ${cfg.token}`, "Content-Type": "application/json" };
  await ensureColumns(cfg, headers);

  // A readable label for the primary "Name" column, if the table has one.
  const town = String(answers.town || "").trim();
  fields["Name"] = (town ? town + " · " : "") + session.slice(0, 8);

  // One row per person: find this person's row by the id we gave them, or by their session.
  let rowId = null;
  const recordId = String(body.recordId || "");
  if (/^rec[A-Za-z0-9]{14}$/.test(recordId)) {
    const got = await fetch(`${tableUrl}/${recordId}`, { headers });
    if (got.ok) {
      const rec = await got.json();
      if (rec.fields && String(rec.fields["Session"] || "").trim() === session) rowId = recordId;
    }
  }
  if (!rowId) {
    const formula = encodeURIComponent(`TRIM({Session})='${session}'`);
    const found = await fetch(`${tableUrl}?maxRecords=1&filterByFormula=${formula}`, { headers });
    if (found.ok) { const j = await found.json(); if (j.records && j.records[0]) rowId = j.records[0].id; }
  }
  if (rowId) {
    const r = await write(`${tableUrl}/${rowId}`, "PATCH", fields, headers, (f) => ({ fields: f, typecast: true }));
    return r.ok ? json(200, { ok: true, recordId: rowId, skipped: r.skipped }) : json(502, { error: r.error });
  }
  fields["Session"] = session;
  fields["Started at"] = now;
  const r = await write(tableUrl, "POST", fields, headers, (f) => ({ records: [{ fields: f }], typecast: true }));
  if (!r.ok) return json(502, { error: r.error });
  return json(200, { ok: true, recordId: r.data.records[0].id, skipped: r.skipped });
};

// Write, and if Airtable rejects a column it doesn't have, drop that column and try again.
async function write(url, method, fields, headers, wrap) {
  let f = { ...fields };
  if (known) for (const k of Object.keys(f)) if (!known.has(k)) delete f[k];
  const skipped = Object.keys(fields).filter((k) => !(k in f) && k !== "Name");
  for (let i = 0; i < 30; i++) {
    const res = await fetch(url, { method, headers, body: JSON.stringify(wrap(f)) });
    if (res.ok) return { ok: true, data: await res.json().catch(() => ({})), skipped };
    const text = await res.text();
    let err = {};
    try { err = JSON.parse(text).error || {}; } catch {}
    const m = /Unknown field name: "(.+)"/.exec(err.message || "");
    if (res.status === 422 && m && m[1] in f) { delete f[m[1]]; if (m[1] !== "Name") skipped.push(m[1]); continue; }
    console.error("Airtable error", res.status, text);
    return { ok: false, error: `Airtable ${res.status}: ${err.type || ""} ${err.message || text}`.trim() };
  }
  return { ok: false, error: "Too many columns missing in Airtable. Re-import airtable-columns.csv.", skipped };
}

// Find the table's columns; add missing ones if the token is allowed to.
async function ensureColumns(cfg, headers) {
  if (known) return;
  try {
    const res = await fetch(`${API}/meta/bases/${cfg.base}/tables`, { headers });
    if (!res.ok) return; // token has no schema scope: fall back to retry-and-skip
    const { tables } = await res.json();
    const t = tables.find((x) => x.id === cfg.table || x.name === cfg.table);
    if (!t) return;
    const have = new Set(t.fields.map((x) => x.name));
    for (const name of ALL_COLUMNS) {
      if (have.has(name)) continue;
      const r = await fetch(`${API}/meta/bases/${cfg.base}/tables/${t.id}/fields`, {
        method: "POST", headers, body: JSON.stringify({ name, type: "multilineText" }),
      });
      if (r.ok) have.add(name); else { console.error("Could not add column", name, r.status); break; }
    }
    known = have;
  } catch (e) { console.error("Schema check failed", e.message); }
}

// Trim stray spaces, and accept a pasted Airtable link in place of the IDs.
function clean(env) {
  const t = (env.AIRTABLE_TOKEN || "").trim();
  let b = (env.AIRTABLE_BASE_ID || "").trim();
  let tb = (env.AIRTABLE_TABLE || "").trim();
  const ba = /(app[A-Za-z0-9]{14})/.exec(b); if (ba) b = ba[1];
  const tt = /(tbl[A-Za-z0-9]{14})/.exec(tb) || (!tb && /(tbl[A-Za-z0-9]{14})/.exec(env.AIRTABLE_BASE_ID || ""));
  if (tt) tb = tt[1];
  return { token: t, base: b, table: tb };
}

async function check(cfg) {
  const out = { token_set: !!cfg.token, token_looks_right: /^pat[A-Za-z0-9.]{20,}$/.test(cfg.token),
    base_id_set: !!cfg.base, base_id_looks_right: /^app[A-Za-z0-9]{14}$/.test(cfg.base),
    base_id_starts: cfg.base ? cfg.base.slice(0, 6) + "…" : null, table_set: !!cfg.table, table: cfg.table || null };
  try {
    const lb = await fetch(`${API}/meta/bases`, { headers: { Authorization: `Bearer ${cfg.token}` } });
    if (lb.ok) out.bases_this_token_can_see = (await lb.json()).bases.map((x) => `${x.name} (${x.id})`);
  } catch {}
  if (!cfg.token || !cfg.base || !cfg.table) return { ...out, ok: false, problem: "Missing environment variables. Add them in Netlify, then redeploy." };
  const headers = { Authorization: `Bearer ${cfg.token}` };
  const r = await fetch(`${API}/${cfg.base}/${encodeURIComponent(cfg.table)}?maxRecords=1`, { headers });
  if (!r.ok) {
    const t = await r.text();
    return { ...out, ok: false, problem: `Airtable said ${r.status}: ${t.slice(0, 300)}`,
      hint: r.status === 404 ? "Check AIRTABLE_BASE_ID and that AIRTABLE_TABLE matches the table name exactly" :
            r.status === 401 || r.status === 403 ? "Check the token, its scopes, and that the base is added to the token" : undefined };
  }
  // Count rows per session so duplicates are easy to spot (no answers are shown).
  try {
    const seen = {}; let offset = "", rows = 0;
    do {
      const q = `${API}/${cfg.base}/${encodeURIComponent(cfg.table)}?pageSize=100&fields%5B%5D=Session&fields%5B%5D=Status&fields%5B%5D=Last%20saved${offset ? "&offset=" + offset : ""}`;
      const pr = await fetch(q, { headers }); if (!pr.ok) break;
      const pj = await pr.json(); offset = pj.offset || "";
      for (const r of pj.records) { rows++; const k = String(r.fields.Session || "").trim(); if (k) (seen[k] = seen[k] || []).push(r.fields.Status || "?"); }
    } while (offset);
    const dup = Object.entries(seen).filter(([, v]) => v.length > 1);
    out.rows = rows; out.sessions = Object.keys(seen).length;
    out.duplicate_sessions = dup.map(([k, v]) => `${k.slice(0, 8)}… x${v.length}`);
  } catch {}
  const m = await fetch(`${API}/meta/bases/${cfg.base}/tables`, { headers });
  if (!m.ok) return { ...out, ok: true, note: "Can read the table. Add schema.bases:read and schema.bases:write scopes so missing columns are added automatically." };
  const { tables } = await m.json();
  const t = tables.find((x) => x.id === cfg.table || x.name === cfg.table);
  const have = new Set((t ? t.fields : []).map((x) => x.name));
  const missing = ALL_COLUMNS.filter((c) => !have.has(c));
  return { ...out, ok: true, columns_expected: ALL_COLUMNS.length, columns_missing: missing.length, missing: missing.slice(0, 20),
    note: missing.length ? "Missing columns are added automatically on the next save if the token has schema.bases:write." : "All columns present." };
}

function json(statusCode, obj) {
  return { statusCode, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }, body: JSON.stringify(obj, null, 1) };
}
