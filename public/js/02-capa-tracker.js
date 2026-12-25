// ── CAPA TRACKER ──────────────────────────────────
// SQL to create table in Supabase (optional — uses localStorage by default):
//   CREATE TABLE capa_records (
//     id              bigint generated always as identity primary key,
//     record_date     date not null,
//     created_by      text,
//     firm_name       text,
//     business_unit   text,
//     denial_category text,
//     denied_amount   numeric,
//     reason          text,
//     payer           text,
//     findings        text,
//     root_cause      text,
//     corrective_action text,
//     preventive_action text,
//     avoidable       text default 'Avoidable',
//     created_at      timestamptz default now(),
//     updated_at      timestamptz default now()
//   );

const CAPA_CATEGORIES = [
  "Timely Filing","Authorization / Pre-auth Required","Medical Necessity",
  "Eligibility / Coverage","Coordination of Benefits","Duplicate Claim",
  "Coding Error","Missing / Invalid Information","Non-Covered Service",
  "Modifier Issue","Bundling / Unbundling","Provider Not Enrolled",
  "Claim Submission Error","Demographic Error","Other"
];

function blankCAPAForm() {
  return {
    record_date: todayStr(),
    record_date_display: formatMMDDYYYY(todayStr()),
    created_by: currentEmp || "",
    firm_name: "",
    business_unit: "",
    denial_category: "Timely Filing",
    denied_amount: "",
    reason: "",
    payer: "",
    findings: "",
    root_cause: "",
    corrective_action: "",
    preventive_action: "",
    avoidable: "Avoidable"
  };
}
function resetCAPAForm() { capaEditId = ""; capaForm = blankCAPAForm(); }

// localStorage-based persistence for CAPA
function getCAPAKey() { return "teamego_capa_v1"; }
function loadCAPALocal() {
  try { return JSON.parse(localStorage.getItem(getCAPAKey()) || "[]"); } catch(e) { return []; }
}
function saveCAPALocal(recs) {
  localStorage.setItem(getCAPAKey(), JSON.stringify(recs));
}

function getFilteredCAPA() {
  return capaRecords.filter(r => {
    if(capaFilter.emp !== "all" && r.created_by !== capaFilter.emp) return false;
    if(capaFilter.category !== "all" && r.denial_category !== capaFilter.category) return false;
    if(capaFilter.avoidable !== "all" && r.avoidable !== capaFilter.avoidable) return false;
    if(capaFilter.from && r.record_date < capaFilter.from) return false;
    if(capaFilter.to   && r.record_date > capaFilter.to)   return false;
    if(capaFilter.search) {
      const q = capaFilter.search.toLowerCase();
      return (r.firm_name||"").toLowerCase().includes(q)
        || (r.payer||"").toLowerCase().includes(q)
        || (r.reason||"").toLowerCase().includes(q)
        || (r.findings||"").toLowerCase().includes(q)
        || (r.root_cause||"").toLowerCase().includes(q)
        || (r.corrective_action||"").toLowerCase().includes(q)
        || (r.denial_category||"").toLowerCase().includes(q);
    }
    return true;
  }).sort((a,b) => b.record_date.localeCompare(a.record_date) || b.id - a.id);
}

function editCAPARec(id) {
  const rec = capaRecords.find(r => r.id === id); if(!rec) return;
  capaEditId = id;
  capaForm = {
    record_date:          rec.record_date,
    record_date_display:  formatMMDDYYYY(rec.record_date),
    created_by:           rec.created_by || "",
    firm_name:            rec.firm_name || "",
    business_unit:        rec.business_unit || "",
    denial_category:      rec.denial_category || "Timely Filing",
    denied_amount:        rec.denied_amount || "",
    reason:               rec.reason || "",
    payer:                rec.payer || "",
    findings:             rec.findings || "",
    root_cause:           rec.root_cause || "",
    corrective_action:    rec.corrective_action || "",
    preventive_action:    rec.preventive_action || "",
    avoidable:            rec.avoidable || "Avoidable"
  };
  renderMain();
}

async function deleteCAPARec(id) {
  if(!confirm("Remove this CAPA record?")) return;
  try {
    await sbDelete("capa_records","id=eq."+id);
    if(capaEditId === id) resetCAPAForm();
    await loadAll(); renderMain();
    notify("CAPA record removed","info");
  } catch(e) { notify("Error: "+e.message,"err"); }
}

async function saveCAPARec() {
  const wasEditing = !!capaEditId;
  const parsedDate = parseMMDDYYYY(capaForm.record_date_display);
  if(parsedDate) { capaForm.record_date = parsedDate; }

  if(!capaForm.record_date || !capaForm.firm_name.trim())
    return notify("Record date and Firm Name are required","err");

  const row = {
    record_date:        capaForm.record_date,
    created_by:         capaForm.created_by,
    firm_name:          capaForm.firm_name.trim(),
    business_unit:      capaForm.business_unit.trim(),
    denial_category:    capaForm.denial_category,
    denied_amount:      capaForm.denied_amount ? parseFloat(capaForm.denied_amount) : null,
    reason:             capaForm.reason.trim(),
    payer:              capaForm.payer.trim(),
    findings:           capaForm.findings.trim(),
    root_cause:         capaForm.root_cause.trim(),
    corrective_action:  capaForm.corrective_action.trim(),
    preventive_action:  capaForm.preventive_action.trim(),
    avoidable:          capaForm.avoidable,
    updated_at:         new Date().toISOString()
  };

  try {
    if(wasEditing) await sbPatch("capa_records","id=eq."+capaEditId, row);
    else await sbPost("capa_records", row);
    resetCAPAForm();
    await loadAll(); renderMain();
    notify(wasEditing ? "CAPA record updated ✓" : "CAPA record saved ✓");
  } catch(e) { notify("Error: "+e.message,"err"); }
}

function setCAPAQuickRange(range) {
  const today = todayStr();
  if(range === "today")    { capaFilter.from = today; capaFilter.to = today; }
  else if(range === "week") { const d=new Date(); const day=d.getDay()||7; d.setDate(d.getDate()-day+1); capaFilter.from=d.toISOString().split("T")[0]; capaFilter.to=today; }
  else if(range === "mtd")  { capaFilter.from = firstDayOfMonth(); capaFilter.to = today; }
  else if(range === "all")  { const allD = capaRecords.map(r=>r.record_date).sort(); capaFilter.from = allD[0]||firstDayOfMonth(); capaFilter.to = today; }
  capaFilter.from_display = formatMMDDYYYY(capaFilter.from);
  capaFilter.to_display   = formatMMDDYYYY(capaFilter.to);
  renderMain();
}

function downloadCAPAExcel() {
  const XL = window.XLSX || window.XLS;
  if(!XL) return notify("Excel library not loaded","err");
  const data = capaRecords;
  if(!data.length) return notify("No CAPA records to export","err");

  // Header style helpers matching the Excel format
  const BLUE_FILL   = { patternType:"solid", fgColor:{ rgb:"0070C0" } };
  const YELLOW_FILL = { patternType:"solid", fgColor:{ rgb:"FFFF00" } };
  const WHITE_FONT  = { bold:true, color:{ rgb:"FFFFFF" }, sz:11, name:"Calibri" };
  const BLACK_FONT  = { bold:true, color:{ rgb:"000000" }, sz:11, name:"Calibri" };
  const BORDER = { top:{style:"thin",color:{rgb:"CCCCCC"}}, bottom:{style:"thin",color:{rgb:"CCCCCC"}}, left:{style:"thin",color:{rgb:"CCCCCC"}}, right:{style:"thin",color:{rgb:"CCCCCC"}} };
  const CELL_FONT   = { sz:10, name:"Calibri" };
  const ALIGN_C     = { horizontal:"center", vertical:"center", wrapText:true };
  const ALIGN_L     = { horizontal:"left",   vertical:"center", wrapText:true };

  function bHdr(label) { return { v:label, t:"s", s:{ fill:BLUE_FILL, font:WHITE_FONT, alignment:ALIGN_C, border:BORDER } }; }
  function yHdr(label) { return { v:label, t:"s", s:{ fill:YELLOW_FILL, font:BLACK_FONT, alignment:ALIGN_C, border:BORDER } }; }
  function cell(v, i)  {
    const alt = { patternType:"solid", fgColor:{ rgb: i%2===0 ? "F7FBFF":"FFFFFF" } };
    return { v: v||"", t:"s", s:{ fill:alt, font:CELL_FONT, alignment:ALIGN_L, border:BORDER } };
  }
  function numCell(v, i) {
    const alt = { patternType:"solid", fgColor:{ rgb: i%2===0 ? "F7FBFF":"FFFFFF" } };
    const val = v ? parseFloat(v) : null;
    return val != null
      ? { v:val, t:"n", s:{ fill:alt, font:CELL_FONT, numFmt:'"$"#,##0.00', alignment:{horizontal:"right",vertical:"center"}, border:BORDER } }
      : cell("",i);
  }

  const headers = [
    bHdr("Firm Name"), bHdr("Business Unit"), bHdr("DENIAL CATEGORY"),
    bHdr("DENIED $"), bHdr("REASON"), bHdr("PAYER"), bHdr("FINDINGS"),
    yHdr("ROOT CAUSE"), yHdr("CORRECTIVE ACTION"), yHdr("PREVENTIVE ACTION"),
    bHdr("AVOIDABLE/UNAVOIDABLE")
  ];

  const rows = data.map((r, i) => [
    cell(r.firm_name, i),
    cell(r.business_unit, i),
    cell(r.denial_category, i),
    numCell(r.denied_amount, i),
    cell(r.reason, i),
    cell(r.payer, i),
    cell(r.findings, i),
    cell(r.root_cause, i),
    cell(r.corrective_action, i),
    cell(r.preventive_action, i),
    cell(r.avoidable, i)
  ]);

  const sheetData = [headers, ...rows];
  const ws = XL.utils.aoa_to_sheet(sheetData);
  ws["!cols"] = [
    {wch:22},{wch:18},{wch:22},{wch:12},{wch:28},{wch:20},{wch:32},
    {wch:36},{wch:36},{wch:36},{wch:20}
  ];
  ws["!rows"] = [{ hpt:36 }];

  const wb = XL.utils.book_new();
  XL.utils.book_append_sheet(wb, ws, "Denial RCA & CAPA");
  const from = capaFilter.from || todayStr();
  const to   = capaFilter.to   || todayStr();
  XL.writeFile(wb, "TeamEGO_CAPA_"+from+"_to_"+to+".xlsx");
  notify("✅ CAPA Excel downloaded");
}

// ── BUILD CAPA VIEW ────────────────────────────────
