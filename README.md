# JTBD business survey

Static survey site for Netlify. Answers save to Airtable as people go: the first save creates one row, later saves update it, and the final send marks it Complete. Each response is one row in Airtable by the function in `netlify/functions/submit.js`. The Airtable key lives only in Netlify's environment variables, never in the page.

## Set up Airtable
1. Create a base, then a table from `airtable-columns.csv` (Add or import > CSV file). Every column comes in as text; one row per response.
2. Delete the empty example row if Airtable adds one. Keep the column names exactly as they are.
3. Create a personal access token at https://airtable.com/create/tokens with scopes `data.records:read`, `data.records:write`, `schema.bases:read` and `schema.bases:write`, and give it access to that base only. The schema scopes let the function add any missing columns by itself.

## Set up Netlify
In Site configuration > Environment variables, add:
- `AIRTABLE_TOKEN`: the token from step 3
- `AIRTABLE_BASE_ID`: from the base URL, starts with `app`
- `AIRTABLE_TABLE`: the table name, e.g. `Responses`

Then redeploy. Column names are mapped in `netlify/functions/fields.json`.

## Check the setup
Open `https://<your-site>/.netlify/functions/submit` in a browser. It reports whether the variables are set, whether Airtable accepts the token, and which columns are missing.
