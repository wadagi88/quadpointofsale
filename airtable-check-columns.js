// Airtable Scripting extension: checks that every survey column exists, and creates any that are missing.
// How to use: in your base, open Extensions > Add an extension > Scripting, paste this whole script, click Run.
// It asks which table to check (pick your responses table, e.g. "Table 1").

const COLUMNS = [
 "Status",
 "Started at",
 "Last saved",
 "Submitted at",
 "Part reached",
 "Session",
 "IP address",
 "Town",
 "Q01 Typical day",
 "Q02 Sells",
 "Q02 Sells (detail)",
 "Q03 Sales channels",
 "Q03 Sales channels (other)",
 "Q04 Jobs done by owner",
 "Q05 Record software",
 "Q05 Record software (other)",
 "Q05 Record software (detail)",
 "Q06 Payment methods",
 "Q06 Payment methods (detail)",
 "Q07 Credit",
 "Q07 Credit (detail)",
 "Q08 Advance deposits",
 "Q08 Advance deposits (detail)",
 "Q09 Stock transfers",
 "Q10 Staff pay",
 "Q11 Commission method",
 "Q11 Commission method (other)",
 "Q11 Commission method (detail)",
 "Q12 Reconciliation",
 "Q12 Reconciliation (detail)",
 "Q13 Accounting handler",
 "Q14 Accounting records",
 "Q14 Accounting records (detail)",
 "Q15 Customer sources: Walk-ins",
 "Q15 Customer sources: Referrals",
 "Q15 Customer sources: TikTok",
 "Q15 Customer sources: Instagram",
 "Q15 Customer sources: Facebook",
 "Q15 Customer sources: WhatsApp status or groups",
 "Q15 Customer sources: Marketplaces like Jiji or Jumia",
 "Q15 Customer sources: Google",
 "Q15 Customer sources: Flyers or door to door",
 "Q16 Social selling blockers: Stock doesn't match what I posted",
 "Q16 Social selling blockers: Mixed-up orders",
 "Q16 Social selling blockers: Confirming payment",
 "Q16 Social selling blockers: Delivery",
 "Q16 Social selling blockers: Fake buyers",
 "Q16 Social selling blockers: Time to post",
 "Q17 Promotions and events",
 "Q18 Numbers watched",
 "Q18 Numbers watched (detail)",
 "Q19 Who sees numbers",
 "Q20 Compliance obligations",
 "Q21 Peer software",
 "Q22 Switch trigger",
 "Q23 Choice criteria",
 "Q24 Payment preference",
 "Q25 Max monthly price",
 "Q26 12-month plans",
 "Q27 Own online shop",
 "Q27 Own online shop (detail)",
 "Q28 Brand",
 "Q29 Brand help",
 "Q29 Brand help (other)",
 "Q30 Automation",
 "Q30 Automation (other)",
 "Q30 Automation (detail)",
 "Q31 AI help",
 "Q31 AI help (other)",
 "Q32 AI where",
 "Q32 AI where (detail)",
 "Q33 Last thing that went wrong",
 "Q34 Burden: Counting stock",
 "Q34 Burden: Counting stock (why)",
 "Q34 Burden: Recording sales",
 "Q34 Burden: Recording sales (why)",
 "Q34 Burden: Matching M-Pesa and bank",
 "Q34 Burden: Matching M-Pesa and bank (why)",
 "Q34 Burden: Tracking expenses",
 "Q34 Burden: Tracking expenses (why)",
 "Q34 Burden: Chasing money owed",
 "Q34 Burden: Chasing money owed (why)",
 "Q34 Burden: Paying staff",
 "Q34 Burden: Paying staff (why)",
 "Q34 Burden: Ordering stock",
 "Q34 Burden: Ordering stock (why)",
 "Q34 Burden: Filing tax",
 "Q34 Burden: Filing tax (why)",
 "Q35 Records confidence",
 "Q36 Compliance worry: KRA PIN and filing returns",
 "Q36 Compliance worry: KRA PIN and filing returns (why)",
 "Q36 Compliance worry: eTIMS invoices",
 "Q36 Compliance worry: eTIMS invoices (why)",
 "Q36 Compliance worry: VAT",
 "Q36 Compliance worry: VAT (why)",
 "Q36 Compliance worry: PAYE",
 "Q36 Compliance worry: PAYE (why)",
 "Q36 Compliance worry: NSSF",
 "Q36 Compliance worry: NSSF (why)",
 "Q36 Compliance worry: SHIF",
 "Q36 Compliance worry: SHIF (why)",
 "Q36 Compliance worry: County permit",
 "Q36 Compliance worry: County permit (why)",
 "Q36 Compliance worry: Data protection",
 "Q36 Compliance worry: Data protection (why)",
 "Q37 Adoption blockers",
 "Q37 Adoption blockers (other)",
 "Q38 Made for you",
 "Q39 Years running",
 "Q40 Team size",
 "Q41 Stock locations",
 "Q42 Monthly sales",
 "Q43 Devices",
 "Q44 Internet reliability",
 "Q45 Language",
 "Q46 Interest",
 "Q46 Interest (detail)"
];

const table = await input.tableAsync("Which table holds the survey responses?");
const existing = new Set(table.fields.map(f => f.name));
const missing = COLUMNS.filter(c => !existing.has(c));

output.markdown(`**${table.name}**: ${COLUMNS.length} columns expected, ${COLUMNS.length - missing.length} found, ${missing.length} missing.`);

if (missing.length) {
  output.markdown("Missing columns:\n" + missing.map(m => "- " + m).join("\n"));
  const go = await input.buttonsAsync(`Create the ${missing.length} missing columns now?`, ["Create them", "Cancel"]);
  if (go === "Create them") {
    let made = 0;
    for (const name of missing) {
      try { await table.createFieldAsync(name, "multilineText"); made++; }
      catch (e) { output.text(`Could not create "${name}": ${e.message}`); }
    }
    output.markdown(`Created ${made} of ${missing.length} columns.`);
  }
} else {
  output.markdown("All survey columns are present.");
}

const extra = table.fields.map(f => f.name).filter(n => !COLUMNS.includes(n));
if (extra.length) output.markdown("Columns the survey does not use (safe to keep or delete):\n" + extra.map(m => "- " + m).join("\n"));
