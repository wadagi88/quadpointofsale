// Receives survey answers and saves them as one row in Airtable.
// Set these in Netlify > Site configuration > Environment variables:
//   AIRTABLE_TOKEN  (personal access token, scope data.records:write, access to your base)
//   AIRTABLE_BASE_ID (starts with "app")
//   AIRTABLE_TABLE   (table name or id, e.g. "Responses")
const FIELDS = require("./fields.json");

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") return { statusCode: 405, body: "Method not allowed" };
  if ((event.body || "").length > 100000) return { statusCode: 413, body: "Too large" };

  const { AIRTABLE_TOKEN, AIRTABLE_BASE_ID, AIRTABLE_TABLE } = process.env;
  if (!AIRTABLE_TOKEN || !AIRTABLE_BASE_ID || !AIRTABLE_TABLE) {
    return { statusCode: 500, body: JSON.stringify({ error: "Airtable is not configured" }) };
  }

  let data;
  try { data = JSON.parse(event.body || "{}"); } catch { return { statusCode: 400, body: "Bad JSON" }; }
  if (data["bot-field"]) return { statusCode: 200, body: JSON.stringify({ ok: true }) }; // spam trap

  const fields = { "Submitted at": new Date().toISOString() };
  for (const [key, column] of Object.entries(FIELDS)) {
    let v = data[key];
    if (v == null || v === "") continue;
    if (Array.isArray(v)) v = v.join(", ");
    fields[column] = String(v).slice(0, 10000);
  }

  const res = await fetch(
    `https://api.airtable.com/v0/${AIRTABLE_BASE_ID}/${encodeURIComponent(AIRTABLE_TABLE)}`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${AIRTABLE_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({ records: [{ fields }], typecast: true }),
    }
  );
  if (!res.ok) {
    console.error("Airtable error", res.status, await res.text());
    return { statusCode: 502, body: JSON.stringify({ error: "Could not save" }) };
  }
  return { statusCode: 200, body: JSON.stringify({ ok: true }) };
};
