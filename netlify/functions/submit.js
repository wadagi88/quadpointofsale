// Saves survey answers to Airtable as people go. The first save creates a row;
// later saves update that same row. The final send marks it "Complete".
// Netlify environment variables: AIRTABLE_TOKEN, AIRTABLE_BASE_ID, AIRTABLE_TABLE
const FIELDS = require("./fields.json");
const API = "https://api.airtable.com/v0";

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") return json(405, { error: "Method not allowed" });
  if ((event.body || "").length > 200000) return json(413, { error: "Too large" });
  const { AIRTABLE_TOKEN, AIRTABLE_BASE_ID, AIRTABLE_TABLE } = process.env;
  if (!AIRTABLE_TOKEN || !AIRTABLE_BASE_ID || !AIRTABLE_TABLE) return json(500, { error: "Airtable is not configured" });

  let body;
  try { body = JSON.parse(event.body || "{}"); } catch { return json(400, { error: "Bad JSON" }); }
  const answers = body.answers || {};
  if (answers["bot-field"]) return json(200, { ok: true });
  const session = String(body.session || "");
  if (!/^[A-Za-z0-9-]{16,64}$/.test(session)) return json(400, { error: "Bad session" });
  const final = body.final === true;
  const now = new Date().toISOString();
  const h = event.headers || {};
  const ip = h["x-nf-client-connection-ip"] || (h["x-forwarded-for"] || "").split(",")[0].trim() || "";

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

  const base = `${API}/${AIRTABLE_BASE_ID}/${encodeURIComponent(AIRTABLE_TABLE)}`;
  const headers = { Authorization: `Bearer ${AIRTABLE_TOKEN}`, "Content-Type": "application/json" };

  // Update the row this browser started, but only if its session matches.
  const recordId = String(body.recordId || "");
  if (/^rec[A-Za-z0-9]{14}$/.test(recordId)) {
    const got = await fetch(`${base}/${recordId}`, { headers });
    if (got.ok) {
      const rec = await got.json();
      if (rec.fields && rec.fields["Session"] === session) {
        const res = await fetch(`${base}/${recordId}`, { method: "PATCH", headers, body: JSON.stringify({ fields, typecast: true }) });
        if (res.ok) return json(200, { ok: true, recordId });
        console.error("Airtable update error", res.status, await res.text());
        return json(502, { error: "Could not save" });
      }
    }
  }

  fields["Session"] = session;
  fields["Started at"] = now;
  const res = await fetch(base, { method: "POST", headers, body: JSON.stringify({ records: [{ fields }], typecast: true }) });
  if (!res.ok) {
    console.error("Airtable create error", res.status, await res.text());
    return json(502, { error: "Could not save" });
  }
  const out = await res.json();
  return json(200, { ok: true, recordId: out.records[0].id });
};

function json(statusCode, obj) {
  return { statusCode, headers: { "Content-Type": "application/json" }, body: JSON.stringify(obj) };
}
