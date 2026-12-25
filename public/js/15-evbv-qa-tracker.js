// ── EB & AUTH QA TRACKER ───────────────────────────
// Supabase SQL — run once:
//   CREATE TABLE evbv_records (
//     id                bigint generated always as identity primary key,
//     audit_date        date not null,
//     auditor           text not null,
//     vendor            text,
//     username          text,
//     url               text,
//     business_unit     text,
//     specialty         text,
//     mrn               text,
//     date_of_service   date,
//     q1_appt_scheduled text,
//     q2_elig_checked   text,
//     q3_elig_tasked    text,
//     q4_auth_required  text,
//     q5_records_sent   text,
//     q6_auth_10_days   text,
//     q7_auth_tasked    text,
//     q8_auth_linked    text,
//     q9_be_note        text,
//     q10_auth_note     text,
//     q11_auth_status   text,
//     qa_score          integer default 0,
//     comments          text,
//     created_at        timestamptz default now(),
//     updated_at        timestamptz default now()
//   );
//   GRANT ALL ON TABLE evbv_records TO anon, authenticated;
//   GRANT USAGE, SELECT ON SEQUENCE evbv_records_id_seq TO anon, authenticated;
//   ALTER TABLE evbv_records DISABLE ROW LEVEL SECURITY;

const EVBV_YNA    = ["Yes","No","N/A"];
const EVBV_SCHED  = ["0 - 3 days","3 - 5 days","5 - 7 days","7+"];
const EVBV_STATUS = ["Approved","Pending","Denied","N/A"];
const EVBV_SCORED_QS = ["q2_elig_checked","q3_elig_tasked","q4_auth_required",
  "q5_records_sent","q6_auth_10_days","q7_auth_tasked","q8_auth_linked","q9_be_note","q10_auth_note"];

const EVBV_QUESTIONS = [
  { key:"q1_appt_scheduled", label:"Q1. When was the appointment scheduled?",   opts: EVBV_SCHED,  scored:false, info:false },
  { key:"q2_elig_checked",   label:"Q2. Was eligibility checked within 10 days prior to the appointment?", opts: EVBV_YNA, scored:true,  info:false },
  { key:"q3_elig_tasked",    label:"Q3. If eligibility was Inactive, Failed, or Unknown — was it tasked to the practice with a note explaining the status?", opts: EVBV_YNA, scored:true, info:false },
  { key:"q4_auth_required",  label:"Q4. Was an Authorization required?",         opts: EVBV_YNA,   scored:true,  info:false },
  { key:"q5_records_sent",   label:"Q5. If Yes — were complete Medical Records sent to initiate the Authorization?", opts: EVBV_YNA, scored:true, info:false },
  { key:"q6_auth_10_days",   label:"Q6. If Yes — was the Authorization obtained 10 days prior to the appointment?",  opts: EVBV_YNA, scored:true, info:false },
  { key:"q7_auth_tasked",    label:"Q7. If No Authorization was obtained 10 days prior — was it tasked to the practice with notes stating why?", opts: EVBV_YNA, scored:true, info:false },
  { key:"q8_auth_linked",    label:"Q8. Was the Authorization number added to the authorization field in the Appointment screen and linked to the appointment?", opts: EVBV_YNA, scored:true, info:false },
  { key:"q9_be_note",        label:"Q9. Was the B/E note added to the claim?",  opts: EVBV_YNA,   scored:true,  info:false },
  { key:"q10_auth_note",     label:"Q10. Was the Authorization note added to the claim (Policy dates, Copay, Coinsurance, Deductible, Auth #, Auth effective/expiration date)?", opts: EVBV_YNA, scored:true, info:false },
  { key:"q11_auth_status",   label:"Q11. (Informational) What status was the Authorization?", opts: EVBV_STATUS, scored:false, info:true }
];

let evbvRecords   = [];
let evbvFilter    = { emp:"all", score:"all", search:"", from:"", to:"", from_display:"", to_display:"" };
let evbvEditId    = "";
let evbvDlFrom    = "";
let evbvDlTo      = "";

function blankEvbvForm() {
  const f = {
    audit_date: todayStr(), audit_date_display: formatMMDDYYYY(todayStr()),
    auditor: currentEmp||"", vendor:"Cognizant", username:"", url:"",
    business_unit:"", specialty:"", mrn:"", date_of_service:"", dos_display:"",
    comments:""
  };
  EVBV_QUESTIONS.forEach(q => { f[q.key] = q.opts[0]; });
  return f;
}
let evbvForm = blankEvbvForm();

function calcEvbvScore(form) {
  return EVBV_SCORED_QS.some(k => form[k] === "No") ? 0 : 1;
}

function evbvScoreChip(score) {
  return score === 1
    ? '<span class="chip" style="background:#10B98122;color:#10B981;font-size:11px;padding:3px 10px;">✅ Pass</span>'
    : '<span class="chip" style="background:#EF444422;color:#EF4444;font-size:11px;padding:3px 10px;">❌ Fail</span>';
}

function getFilteredEVBV() {
  return evbvRecords.filter(r => {
    if(evbvFilter.emp  !== "all" && r.auditor !== evbvFilter.emp)         return false;
    if(evbvFilter.score !== "all" && String(r.qa_score) !== evbvFilter.score) return false;
    if(evbvFilter.from && r.audit_date < evbvFilter.from)                 return false;
    if(evbvFilter.to   && r.audit_date > evbvFilter.to)                   return false;
    if(evbvFilter.search) {
      const q = evbvFilter.search.toLowerCase();
      return (r.mrn||"").toLowerCase().includes(q)
        || (r.vendor||"").toLowerCase().includes(q)
        || (r.username||"").toLowerCase().includes(q)
        || (r.specialty||"").toLowerCase().includes(q)
        || (r.business_unit||"").toLowerCase().includes(q)
        || (r.comments||"").toLowerCase().includes(q);
    }
    return true;
  }).sort((a,b) => b.audit_date.localeCompare(a.audit_date)||(b.created_at||"").localeCompare(a.created_at||""));
}

function setEvbvQuickRange(range) {
  const today = todayStr();
  if(range==="today")    { evbvFilter.from=today; evbvFilter.to=today; }
  else if(range==="week"){ const d=new Date(); const day=d.getDay()||7; d.setDate(d.getDate()-day+1); evbvFilter.from=d.toISOString().split("T")[0]; evbvFilter.to=today; }
  else if(range==="mtd") { evbvFilter.from=firstDayOfMonth(); evbvFilter.to=today; }
  else if(range==="all") { const allD=evbvRecords.map(r=>r.audit_date).sort(); evbvFilter.from=allD[0]||firstDayOfMonth(); evbvFilter.to=today; }
  evbvFilter.from_display = formatMMDDYYYY(evbvFilter.from);
  evbvFilter.to_display   = formatMMDDYYYY(evbvFilter.to);
  renderMain();
}

function editEvbv(id) {
  const rec = evbvRecords.find(r=>r.id===id); if(!rec) return;
  evbvEditId = id;
  evbvForm = {
    audit_date: rec.audit_date, audit_date_display: formatMMDDYYYY(rec.audit_date),
    auditor: rec.auditor, vendor: rec.vendor||"", username: rec.username||"",
    url: rec.url||"", business_unit: rec.business_unit||"", specialty: rec.specialty||"",
    mrn: rec.mrn||"", date_of_service: rec.date_of_service||"",
    dos_display: rec.date_of_service ? formatMMDDYYYY(rec.date_of_service) : "",
    comments: rec.comments||""
  };
  EVBV_QUESTIONS.forEach(q => { evbvForm[q.key] = rec[q.key] || q.opts[0]; });
  renderMain();
}

async function deleteEvbv(id) {
  if(!confirm("Remove this QA record?")) return;
  try {
    await sbDelete("evbv_records","id=eq."+id);
    if(evbvEditId===id){ evbvEditId=""; evbvForm=blankEvbvForm(); }
    await loadAll(); renderMain(); notify("QA record removed","info");
  } catch(e){ notify("Error: "+e.message,"err"); }
}

async function saveEvbvRecord() {
  const wasEditing = !!evbvEditId;
  // commit dates
  const pd = parseMMDDYYYY(evbvForm.audit_date_display);
  if(pd){ evbvForm.audit_date = pd; evbvForm.audit_date_display = formatMMDDYYYY(pd); }
  const pd2 = parseMMDDYYYY(evbvForm.dos_display);
  if(pd2) evbvForm.date_of_service = pd2;

  if(!evbvForm.audit_date || !evbvForm.auditor || !evbvForm.mrn.trim())
    return notify("Audit date, auditor and MRN are required","err");

  const score = calcEvbvScore(evbvForm);
  const row = {
    audit_date: evbvForm.audit_date, auditor: evbvForm.auditor,
    vendor: evbvForm.vendor.trim(), username: evbvForm.username.trim(),
    url: evbvForm.url.trim(), business_unit: evbvForm.business_unit.trim(),
    specialty: evbvForm.specialty.trim(), mrn: evbvForm.mrn.trim(),
    date_of_service: evbvForm.date_of_service || null,
    comments: evbvForm.comments.trim(), qa_score: score,
    updated_at: new Date().toISOString()
  };
  EVBV_QUESTIONS.forEach(q => { row[q.key] = evbvForm[q.key]; });

  try {
    if(evbvEditId) await sbPatch("evbv_records","id=eq."+evbvEditId, row);
    else           await sbPost("evbv_records", row);
    evbvEditId = ""; evbvForm = blankEvbvForm();
    await loadAll(); renderMain();
    notify(wasEditing ? "QA record updated" : (score===1 ? "✅ QA Record saved — PASS!" : "❌ QA Record saved — FAIL"));
  } catch(e){ notify("Error: "+e.message,"err"); }
}

function openEvbvDownload() {
  evbvDlFrom = evbvFilter.from || firstDayOfMonth();
  evbvDlTo   = evbvFilter.to   || todayStr();
  document.getElementById("evbv-dl-from").value = evbvDlFrom;
  document.getElementById("evbv-dl-to").value   = evbvDlTo;
  const sel = document.getElementById("evbv-dl-emp");
  if(sel) sel.innerHTML = '<option value="all">All Auditors</option>'
    + employees.map(e=>'<option value="'+e+'">'+e+'</option>').join("");
  document.getElementById("evbv-dl-modal").style.display = "flex";
}
function closeEvbvDownload() {
  document.getElementById("evbv-dl-modal").style.display = "none";
}
function runEvbvDownload() {
  const from     = document.getElementById("evbv-dl-from").value;
  const to       = document.getElementById("evbv-dl-to").value;
  const empF     = document.getElementById("evbv-dl-emp").value;
  const scoreF   = document.getElementById("evbv-dl-score").value;
  closeEvbvDownload();

  let filtered = evbvRecords.filter(r =>
    (!from || r.audit_date >= from) && (!to || r.audit_date <= to)
  );
  if(empF   !== "all") filtered = filtered.filter(r => r.auditor    === empF);
  if(scoreF !== "all") filtered = filtered.filter(r => String(r.qa_score) === scoreF);
  if(!filtered.length) return notify("No records in selected range","err");

  const NL    = "\r\n";
  const label = (empF!=="all"?empF+"_":"")+(from&&to?from+"_to_"+to:"all");
  const total = filtered.length;
  const pass  = filtered.filter(r=>r.qa_score===1).length;
  const fail  = filtered.filter(r=>r.qa_score===0).length;
  const rate  = total ? ((pass/total)*100).toFixed(1)+"%" : "N/A";

  const hdr = [
    "Audit Date","Auditor","Vendor","Username","URL","Business Unit","Specialty",
    "MRN/Patient #","Date of Service",
    "Q1 Appt Scheduled","Q2 Elig Checked","Q3 Elig Tasked","Q4 Auth Required",
    "Q5 Records Sent","Q6 Auth 10 Days","Q7 Auth Tasked","Q8 Auth Linked",
    "Q9 B/E Note","Q10 Auth Note","Q11 Auth Status",
    "QA Score","Comments","Created At"
  ];

  const rows = filtered
    .sort((a,b) => a.audit_date.localeCompare(b.audit_date))
    .map(r => [
      formatMMDDYYYY(r.audit_date), csvSafe(r.auditor), csvSafe(r.vendor||""),
      csvSafe(r.username||""), csvSafe(r.url||""),
      csvSafe(r.business_unit||""), csvSafe(r.specialty||""), csvSafe(r.mrn||""),
      r.date_of_service ? formatMMDDYYYY(r.date_of_service) : "",
      r.q1_appt_scheduled||"", r.q2_elig_checked||"", r.q3_elig_tasked||"",
      r.q4_auth_required||"", r.q5_records_sent||"", r.q6_auth_10_days||"",
      r.q7_auth_tasked||"", r.q8_auth_linked||"", r.q9_be_note||"",
      r.q10_auth_note||"", r.q11_auth_status||"",
      r.qa_score===1?"Pass":"Fail", csvSafe(r.comments||""),
      formatDateTimeUS(r.created_at)
    ]);

  const csv = [
    "Team EGO — EB & Auth QA Report ("+label+")",
    "",
    "=== SUMMARY ===",
    "Total Audits,"+total,
    "Pass,"+pass,
    "Fail,"+fail,
    "Pass Rate,"+rate,
    "",
    "=== AUDIT DETAILS ===",
    [hdr,...rows].map(r => r.map(csvSafe).join(",")).join(NL)
  ].join(NL);

  download(csv, "TeamEGO_EB_Auth_QA_"+label+".csv");
  notify("EB & Auth QA report downloaded");
}

function buildEVBV() {
  if(!evbvFilter.from) evbvFilter.from = firstDayOfMonth();
  if(!evbvFilter.to)   evbvFilter.to   = todayStr();
  if(!evbvFilter.from_display) evbvFilter.from_display = formatMMDDYYYY(evbvFilter.from);
  if(!evbvFilter.to_display)   evbvFilter.to_display   = formatMMDDYYYY(evbvFilter.to);
  if(!evbvForm.auditor && currentEmp) evbvForm.auditor = currentEmp;
  if(!evbvForm.audit_date_display) evbvForm.audit_date_display = formatMMDDYYYY(evbvForm.audit_date);

  const filtered = getFilteredEVBV();
  const total    = evbvRecords.length;
  const passAll  = evbvRecords.filter(r=>r.qa_score===1).length;
  const failAll  = evbvRecords.filter(r=>r.qa_score===0).length;
  const passRate = total ? ((passAll/total)*100).toFixed(0) : 0;
  const liveScore = calcEvbvScore(evbvForm);

  // ── Build form questions HTML ──────────────────────
  const qHTML = EVBV_QUESTIONS.map(q => {
    const val = evbvForm[q.key];
    const selStyle = "width:100%;background:#0F172A;border:1px solid "+(q.scored && val==="No"?"#EF4444":"#334155")+";border-radius:7px;padding:8px 11px;color:"+(q.scored&&val==="No"?"#EF4444":"#E2E8F0")+";font-size:12px;outline:none;cursor:pointer;";
    const opts = q.opts.map(o => '<option value="'+o+'"'+(val===o?" selected":"")+'>'+o+'</option>').join("");
    return '<div style="margin-bottom:12px;">'
      +'<label style="display:block;font-size:10px;color:'+(q.info?"#06B6D4":q.scored?"#94A3B8":"#64748B")+';margin-bottom:5px;line-height:1.4;">'
        +(q.info?'<span style="font-size:9px;background:#06B6D422;color:#06B6D4;border-radius:3px;padding:1px 5px;font-weight:700;margin-right:5px;">INFO</span>':"")
        +q.label
      +'</label>'
      +'<select style="'+selStyle+'" onchange="evbvUpdateQ(\''+q.key+'\', this.value, this)">'+opts+'</select>'
      +'<div id="evbv-warn-'+q.key+'" style="font-size:9px;color:#EF4444;margin-top:3px;display:'+(q.scored && val==="No"?"block":"none")+';">⚠️ This will result in a FAIL score</div>'
    +'</div>';
  }).join("");

  // ── Records table ──────────────────────────────────
  const tableRows = filtered.length ? filtered.map(r => {
    const failQs = EVBV_SCORED_QS.filter(k => r[k] === "No");
    return '<tr>'
      +'<td>'+formatMMDDYYYY(r.audit_date)+'</td>'
      +'<td>'+htmlSafe(r.auditor)+'</td>'
      +'<td><div style="font-weight:600;color:#F8FAFC;">'+htmlSafe(r.mrn||"—")+'</div>'
        +(r.date_of_service?'<div style="font-size:9px;color:#64748B;">DOS: '+formatMMDDYYYY(r.date_of_service)+'</div>':'')
      +'</td>'
      +'<td>'+(r.vendor?htmlSafe(r.vendor):'—')+'</td>'
      +'<td>'+(r.specialty?htmlSafe(r.specialty):'—')+'</td>'
      +'<td>'+(r.business_unit?htmlSafe(r.business_unit):'—')+'</td>'
      +'<td>'+evbvScoreChip(r.qa_score)+'</td>'
      +'<td>'+(failQs.length
        ? '<div style="font-size:9px;color:#EF4444;">'+failQs.map(k=>EVBV_QUESTIONS.find(q=>q.key===k)?.label.split(".")[0]||k).join(", ")+'</div>'
        : '<span style="font-size:9px;color:#10B981;">All passed</span>')
      +'</td>'
      +'<td>'+(r.comments?'<div style="font-size:10px;color:#94A3B8;max-width:120px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="'+htmlSafe(r.comments)+'">'+htmlSafe(r.comments)+'</div>':'—')+'</td>'
      +'<td><div style="display:flex;gap:4px;">'
        +'<button class="qbtn" onclick="editEvbv('+r.id+')">Edit</button>'
        +'<button class="qbtn" onclick="deleteEvbv('+r.id+')">Del</button>'
      +'</div></td>'
    +'</tr>';
  }).join("") : '<tr><td colspan="10" class="empty" style="padding:28px 0;">No QA records in selected range</td></tr>';

  return '<div style="max-width:1400px;">'

    // Header
    +'<div style="display:flex;align-items:flex-start;justify-content:space-between;margin-bottom:18px;flex-wrap:wrap;gap:10px;">'
      +'<div>'
        +'<div style="font-size:22px;font-weight:800;color:#F8FAFC;">✅ EB &amp; Auth QA Tracker</div>'
        +'<div style="font-size:12px;color:#64748B;margin-top:3px;">Eligibility, Benefits &amp; Authorization Quality Assurance</div>'
      +'</div>'
      +'<div style="display:flex;gap:8px;">'
        +'<button onclick="openEvbvDownload()" style="background:#064E3B;border:1px solid #065F46;border-radius:8px;padding:9px 14px;color:#6EE7B7;font-size:12px;font-weight:700;cursor:pointer;">⬇ Download CSV</button>'
      +'</div>'
    +'</div>'

    // Summary cards
    +'<div style="display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin-bottom:18px;">'
      +'<div class="scard"><div class="sl">Total Audits</div><div class="sv" style="color:#E2E8F0;">'+total+'</div><div class="ss">all time</div></div>'
      +'<div class="scard"><div class="sl">Pass</div><div class="sv" style="color:#10B981;">'+passAll+'</div><div class="ss">QA score = 1</div></div>'
      +'<div class="scard"><div class="sl">Fail</div><div class="sv" style="color:#EF4444;">'+failAll+'</div><div class="ss">has a "No" answer</div></div>'
      +'<div class="scard"><div class="sl">Pass Rate</div><div class="sv" style="color:'+(parseInt(passRate)>=80?"#10B981":parseInt(passRate)>=60?"#F59E0B":"#EF4444")+';">'+passRate+'%</div><div class="ss">overall QA score</div></div>'
      +'<div class="scard" style="border-color:'+(liveScore===1?"#10B98144":"#EF444444")+';"><div class="sl">Live Score</div><div class="sv" style="color:'+(liveScore===1?"#10B981":"#EF4444")+';">'+(liveScore===1?"PASS":"FAIL")+'</div><div class="ss">current form</div></div>'
    +'</div>'

    // Filter bar
    +'<div class="card" style="padding:12px 16px;margin-bottom:12px;">'
      +'<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">'
        +'<input type="text" value="'+htmlSafe(evbvFilter.search)+'" placeholder="🔍 Search MRN, vendor, specialty..." oninput="evbvFilter.search=this.value;renderMain()" style="flex:1;min-width:180px;background:#0F172A;border:1px solid #334155;border-radius:7px;padding:7px 11px;color:#E2E8F0;font-size:12px;outline:none;"/>'
        +'<select onchange="evbvFilter.emp=this.value;renderMain()" style="background:#0F172A;border:1px solid #334155;border-radius:7px;padding:7px 10px;color:#E2E8F0;font-size:12px;outline:none;cursor:pointer;">'
          +'<option value="all">All Auditors</option>'
          +employees.map(e=>'<option value="'+e+'"'+(evbvFilter.emp===e?" selected":"")+'>'+e+'</option>').join("")
        +'</select>'
        +'<select onchange="evbvFilter.score=this.value;renderMain()" style="background:#0F172A;border:1px solid #334155;border-radius:7px;padding:7px 10px;color:#E2E8F0;font-size:12px;outline:none;cursor:pointer;">'
          +'<option value="all">All Scores</option>'
          +'<option value="1"'+(evbvFilter.score==="1"?" selected":"")+'>✅ Pass Only</option>'
          +'<option value="0"'+(evbvFilter.score==="0"?" selected":"")+'>❌ Fail Only</option>'
        +'</select>'
        +buildDateControl(evbvFilter.from_display,"evbvFilter.from_display=this.value","if(parseMMDDYYYY(evbvFilter.from_display)){evbvFilter.from=parseMMDDYYYY(evbvFilter.from_display);renderMain();}","evbv-filter-from",evbvFilter.from,"evbvFilter.from=this.value;evbvFilter.from_display=formatMMDDYYYY(this.value);renderMain()",todayStr(),"finp")
        +buildDateControl(evbvFilter.to_display,"evbvFilter.to_display=this.value","if(parseMMDDYYYY(evbvFilter.to_display)){evbvFilter.to=parseMMDDYYYY(evbvFilter.to_display);renderMain();}","evbv-filter-to",evbvFilter.to,"evbvFilter.to=this.value;evbvFilter.to_display=formatMMDDYYYY(this.value);renderMain()",todayStr(),"finp")
        +'<button class="qbtn" onclick="setEvbvQuickRange(\'today\')">Today</button>'
        +'<button class="qbtn" onclick="setEvbvQuickRange(\'week\')">Week</button>'
        +'<button class="qbtn" onclick="setEvbvQuickRange(\'mtd\')">MTD</button>'
        +'<button class="qbtn" onclick="setEvbvQuickRange(\'all\')">All</button>'
      +'</div>'
    +'</div>'

    // Two-col: Form + Table
    +'<div style="display:grid;grid-template-columns:400px 1fr;gap:12px;">'

      // LEFT: QA Form
      +'<div class="card" style="overflow-y:auto;max-height:78vh;">'
        +'<div class="ctitle">'+(evbvEditId?"✏️ Edit QA Record":"📋 New QA Record")+'</div>'

        // Header fields
        +'<div class="g2">'
          +'<div><label class="flbl" style="margin-top:0;">Audit Date *</label>'
            +buildDateControl(evbvForm.audit_date_display,"evbvForm.audit_date_display=this.value","","evbv-audit-date",evbvForm.audit_date,"evbvForm.audit_date=this.value;evbvForm.audit_date_display=formatMMDDYYYY(this.value)",todayStr(),"finp")
          +'</div>'
          +'<div><label class="flbl" style="margin-top:0;">Auditor *</label>'
            +'<select class="fsel" onchange="evbvForm.auditor=this.value">'+employees.map(e=>'<option value="'+e+'"'+(evbvForm.auditor===e?" selected":"")+'>'+e+'</option>').join("")+'</select>'
          +'</div>'
        +'</div>'
        +'<div class="g2">'
          +'<div><label class="flbl">Vendor</label><input class="finp" value="'+htmlSafe(evbvForm.vendor)+'" placeholder="Cognizant" oninput="evbvForm.vendor=this.value"/></div>'
          +'<div><label class="flbl">Username</label><input class="finp" value="'+htmlSafe(evbvForm.username)+'" placeholder="System username" oninput="evbvForm.username=this.value"/></div>'
        +'</div>'
        +'<div class="g2">'
          +'<div><label class="flbl">MRN / Patient # *</label><input class="finp" value="'+htmlSafe(evbvForm.mrn)+'" placeholder="MRN or Patient Number" oninput="evbvForm.mrn=this.value"/></div>'
          +'<div><label class="flbl">Date of Service</label>'
            +buildDateControl(evbvForm.dos_display,"evbvForm.dos_display=this.value","","evbv-dos",evbvForm.date_of_service,"evbvForm.date_of_service=this.value;evbvForm.dos_display=formatMMDDYYYY(this.value)","","finp")
          +'</div>'
        +'</div>'
        +'<div class="g2">'
          +'<div><label class="flbl">Business Unit</label><input class="finp" value="'+htmlSafe(evbvForm.business_unit)+'" placeholder="Business unit" oninput="evbvForm.business_unit=this.value"/></div>'
          +'<div><label class="flbl">Specialty</label><input class="finp" value="'+htmlSafe(evbvForm.specialty)+'" placeholder="e.g. Gastroenterology" oninput="evbvForm.specialty=this.value"/></div>'
        +'</div>'
        +'<div><label class="flbl">URL</label><input class="finp" value="'+htmlSafe(evbvForm.url)+'" placeholder="System URL" oninput="evbvForm.url=this.value"/></div>'

        // Divider
        +'<div style="border-top:1px solid #334155;margin:14px 0 14px;"></div>'
        +'<div style="font-size:10px;font-weight:700;color:#64748B;text-transform:uppercase;letter-spacing:1px;margin-bottom:12px;">QA Questions</div>'

        // Questions
        +qHTML

        // Comments
        +'<label class="flbl">Comments</label>'
        +'<textarea class="finp" rows="3" style="resize:vertical;min-height:60px;" placeholder="Optional comments..." oninput="evbvForm.comments=this.value">'+htmlSafe(evbvForm.comments)+'</textarea>'

        // Score preview
        +'<div style="background:#0F172A;border-radius:8px;padding:10px 12px;margin:12px 0;display:flex;align-items:center;justify-content:space-between;">'
          +'<span style="font-size:11px;color:#64748B;">QA Score (auto-calculated)</span>'
          +'<div id="evbv-live-score">'+evbvScoreChip(liveScore)+'</div>'
        +'</div>'

        // Buttons
        +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">'
          +'<button class="modal-cancel" onclick="evbvEditId=\'\';evbvForm=blankEvbvForm();renderMain()">Reset</button>'
          +'<button class="sub-btn" style="margin-top:0;background:#10B981;" onclick="saveEvbvRecord()">'+(evbvEditId?"Update Record":"Save QA Record")+'</button>'
        +'</div>'
      +'</div>'

      // RIGHT: Records table
      +'<div class="card" style="overflow:hidden;">'
        +'<div class="ctitle">QA Log ('+filtered.length+' record'+(filtered.length!==1?"s":"")+')</div>'
        +'<div style="overflow:auto;max-height:72vh;">'
          +'<table class="audit-table"><thead><tr>'
            +'<th>Audit Date</th><th>Auditor</th><th>MRN / DOS</th>'
            +'<th>Vendor</th><th>Specialty</th><th>Business Unit</th>'
            +'<th>Score</th><th>Failed Questions</th><th>Comments</th><th>Actions</th>'
          +'</tr></thead><tbody>'+tableRows+'</tbody></table>'
        +'</div>'
      +'</div>'
    +'</div>'
  +'</div>';
}



function setEvbvDlRange(range) {
  const today = todayStr();
  let from = today, to = today;
  if(range==="week"){ const d=new Date(); const day=d.getDay()||7; d.setDate(d.getDate()-day+1); from=d.toISOString().split("T")[0]; }
  else if(range==="mtd"){ from=firstDayOfMonth(); }
  else if(range==="all"){ const allD=evbvRecords.map(r=>r.audit_date).sort(); from=allD[0]||firstDayOfMonth(); to=today; }
  document.getElementById("evbv-dl-from").value = from;
  document.getElementById("evbv-dl-to").value   = to;
}
// ── EVBV LIGHTWEIGHT UPDATE (no scroll reset) ──────
function evbvUpdateQ(key, value, selectEl) {
  evbvForm[key] = value;

  // Update select border color inline without re-render
  const q = EVBV_QUESTIONS.find(x => x.key === key);
  if(q && q.scored) {
    selectEl.style.borderColor = value === "No" ? "#EF4444" : "#334155";
    selectEl.style.color       = value === "No" ? "#EF4444" : "#E2E8F0";
    const warn = document.getElementById("evbv-warn-" + key);
    if(warn) warn.style.display = value === "No" ? "block" : "none";
  }

  // Update live score chip only
  const chip = document.getElementById("evbv-live-score");
  if(chip) {
    const s = calcEvbvScore(evbvForm);
    chip.innerHTML = s === 1
      ? '<span class="chip" style="background:#10B98122;color:#10B981;font-size:11px;padding:3px 10px;">✅ Pass</span>'
      : '<span class="chip" style="background:#EF444422;color:#EF4444;font-size:11px;padding:3px 10px;">❌ Fail</span>';
  }
}

// ── EVBV XLSX DOWNLOAD ─────────────────────────────
function runEvbvDownloadXLSX() {
  const from   = document.getElementById("evbv-dl-from").value;
  const to     = document.getElementById("evbv-dl-to").value;
  const empF   = document.getElementById("evbv-dl-emp").value;
  const scoreF = document.getElementById("evbv-dl-score").value;
  closeEvbvDownload();

  let rows = evbvRecords.filter(r =>
    (!from || r.audit_date >= from) && (!to || r.audit_date <= to)
  );
  if(empF   !== "all") rows = rows.filter(r => r.auditor    === empF);
  if(scoreF !== "all") rows = rows.filter(r => String(r.qa_score) === scoreF);
  if(!rows.length) return notify("No records in selected range","err");
  rows.sort((a,b) => a.audit_date.localeCompare(b.audit_date));

  if(typeof XLSXStyle === "undefined" && typeof XLSX === "undefined") {
    notify("Excel library not loaded — downloading CSV instead","info");
    runEvbvDownload(); return;
  }
  const XL = typeof XLSXStyle !== "undefined" ? XLSXStyle : XLSX;

  // ── Styles ──────────────────────────────────────
  const HDR_FILL = { fgColor: { rgb: "1E3A5F" } };
  const HDR_FONT = { bold: true, color: { rgb: "FFFFFF" }, name: "Calibri", sz: 10 };
  const HDR_ALIGN = { horizontal: "center", vertical: "center", wrapText: true };
  const HDR_BORDER = {
    top: {style:"thin",color:{rgb:"334155"}}, bottom: {style:"thin",color:{rgb:"334155"}},
    left:{style:"thin",color:{rgb:"334155"}}, right:{style:"thin",color:{rgb:"334155"}}
  };
  const PASS_FILL = { fgColor: { rgb: "E6F9F1" } };
  const FAIL_FILL = { fgColor: { rgb: "FEE2E2" } };
  const INFO_FILL = { fgColor: { rgb: "EFF6FF" } };
  const CELL_FONT = { name: "Calibri", sz: 10 };
  const CELL_BORDER = {
    top: {style:"thin",color:{rgb:"E2E8F0"}}, bottom: {style:"thin",color:{rgb:"E2E8F0"}},
    left:{style:"thin",color:{rgb:"E2E8F0"}}, right:{style:"thin",color:{rgb:"E2E8F0"}}
  };
  const PASS_FONT = { name:"Calibri", sz:10, bold:true, color:{rgb:"065F46"} };
  const FAIL_FONT = { name:"Calibri", sz:10, bold:true, color:{rgb:"991B1B"} };

  function hdrCell(v) {
    return { v, t:"s", s:{ fill:{patternType:"solid",...HDR_FILL}, font:HDR_FONT, alignment:HDR_ALIGN, border:HDR_BORDER } };
  }
  function infoHdrCell(v) {
    return { v, t:"s", s:{ fill:{patternType:"solid",fgColor:{rgb:"1D4ED8"}}, font:HDR_FONT, alignment:HDR_ALIGN, border:HDR_BORDER } };
  }
  function dataCell(v, pass, isScore) {
    const fill = { patternType:"solid", ...(pass ? PASS_FILL : FAIL_FILL) };
    const font = isScore ? (pass ? PASS_FONT : FAIL_FONT) : { ...CELL_FONT };
    return { v: v === null || v === undefined ? "" : v, t:"s", s:{ fill, font, alignment:{horizontal:"center",vertical:"center",wrapText:true}, border:CELL_BORDER } };
  }
  function dateCell(v, pass) {
    return { v: v||"", t:"s", s:{ fill:{patternType:"solid",...(pass ? PASS_FILL : FAIL_FILL)}, font:CELL_FONT, alignment:{horizontal:"left",vertical:"center"}, border:CELL_BORDER } };
  }

  // ── Build worksheet data ──────────────────────────
  const headers = [
    hdrCell("Date Audited"), hdrCell("Auditor"), hdrCell("Vendor"),
    hdrCell("Username"), hdrCell("URL"), hdrCell("Business Unit"), hdrCell("Specialty"),
    hdrCell("MRN / Patient Number"), hdrCell("Date of Service"), hdrCell("QA Score"),
    hdrCell("Q1. When was the appointment scheduled?"),
    hdrCell("Q2. Was eligibility checked within 10 days prior?"),
    hdrCell("Q3. If Inactive/Failed/Unknown — was it tasked?"),
    hdrCell("Q4. Was an Authorization required?"),
    hdrCell("Q5. Were complete Medical Records sent?"),
    hdrCell("Q6. Was Authorization obtained 10 days prior?"),
    hdrCell("Q7. If no Auth 10 days prior — was it tasked?"),
    hdrCell("Q8. Was Auth number added and linked to appointment?"),
    hdrCell("Q9. Was the B/E note added to the claim?"),
    hdrCell("Q10. Was the Auth note added with all required info?"),
    infoHdrCell("Q11. (Info) What status was the Authorization?"),
    hdrCell("Comments")
  ];

  const wsData = [headers];

  rows.forEach((r, ri) => {
    const pass = r.qa_score === 1;
    const rowNum = ri + 2; // Excel row (1=header)
    wsData.push([
      dateCell(formatMMDDYYYY(r.audit_date), pass),
      dateCell(r.auditor||"", pass),
      dateCell(r.vendor||"", pass),
      dateCell(r.username||"", pass),
      dateCell(r.url||"", pass),
      dateCell(r.business_unit||"", pass),
      dateCell(r.specialty||"", pass),
      dateCell(r.mrn||"", pass),
      dateCell(r.date_of_service ? formatMMDDYYYY(r.date_of_service) : "", pass),
      dataCell(pass ? "Pass" : "Fail", pass, true),
      dataCell(r.q1_appt_scheduled||"", pass, false),
      dataCell(r.q2_elig_checked||"", pass, false),
      dataCell(r.q3_elig_tasked||"", pass, false),
      dataCell(r.q4_auth_required||"", pass, false),
      dataCell(r.q5_records_sent||"", pass, false),
      dataCell(r.q6_auth_10_days||"", pass, false),
      dataCell(r.q7_auth_tasked||"", pass, false),
      dataCell(r.q8_auth_linked||"", pass, false),
      dataCell(r.q9_be_note||"", pass, false),
      dataCell(r.q10_auth_note||"", pass, false),
      { v: r.q11_auth_status||"", t:"s", s:{ fill:{patternType:"solid",...INFO_FILL}, font:CELL_FONT, alignment:{horizontal:"center",vertical:"center"}, border:CELL_BORDER } },
      dateCell(r.comments||"", pass)
    ]);
  });

  // ── Summary sheet ──────────────────────────────
  const total  = rows.length;
  const passC  = rows.filter(r=>r.qa_score===1).length;
  const failC  = rows.filter(r=>r.qa_score===0).length;
  const rate   = total ? ((passC/total)*100).toFixed(1)+"%" : "N/A";
  const label  = (empF!=="all"?empF+" — ":"")+(from&&to?formatMMDDYYYY(from)+" to "+formatMMDDYYYY(to):"All Time");

  const Q_KEYS = ["q2_elig_checked","q3_elig_tasked","q4_auth_required","q5_records_sent",
    "q6_auth_10_days","q7_auth_tasked","q8_auth_linked","q9_be_note","q10_auth_note"];
  const Q_LABELS = ["Q2 Elig Checked","Q3 Elig Tasked","Q4 Auth Required","Q5 Records Sent",
    "Q6 Auth 10 Days","Q7 Auth Tasked","Q8 Auth Linked","Q9 B/E Note","Q10 Auth Note"];

  const summaryData = [
    [hdrCell("EB & Auth QA — Summary Report"), hdrCell(label), {v:"",t:"s",s:{}}, {v:"",t:"s",s:{}}],
    [{v:"",t:"s",s:{}}],
    [hdrCell("Metric"), hdrCell("Value"), {v:"",t:"s",s:{}}, {v:"",t:"s",s:{}}],
    [dateCell("Total Audits",true), dataCell(String(total),true,false)],
    [dateCell("Pass",true), dataCell(String(passC),true,true)],
    [dateCell("Fail",false), dataCell(String(failC),false,true)],
    [dateCell("Pass Rate",passC>=failC), dataCell(rate,passC>=failC,true)],
    [{v:"",t:"s",s:{}}],
    [hdrCell("Failure Analysis by Question"), hdrCell("Fail Count"), hdrCell("Fail Rate"), {v:"",t:"s",s:{}}],
    ...Q_KEYS.map((k,i) => {
      const fc = rows.filter(r=>r[k]==="No").length;
      const fr = total ? ((fc/total)*100).toFixed(1)+"%" : "0%";
      return [dateCell(Q_LABELS[i],fc===0), dataCell(String(fc),fc===0,true), dataCell(fr,fc===0,false)];
    })
  ];

  // ── Create workbook ────────────────────────────
  const wb = XL.utils.book_new();

  const ws = XL.utils.aoa_to_sheet(wsData);
  ws["!cols"] = [
    {wch:12},{wch:16},{wch:14},{wch:14},{wch:22},{wch:16},{wch:16},
    {wch:16},{wch:12},{wch:8},
    {wch:18},{wch:18},{wch:20},{wch:18},{wch:18},{wch:20},{wch:20},{wch:22},{wch:16},{wch:24},{wch:14},{wch:24}
  ];
  ws["!rows"] = [{ hpt: 50 }]; // tall header row
  XL.utils.book_append_sheet(wb, ws, "EB & Auth QA Template");

  const ws2 = XL.utils.aoa_to_sheet(summaryData);
  ws2["!cols"] = [{wch:28},{wch:14},{wch:12},{wch:12}];
  XL.utils.book_append_sheet(wb, ws2, "Summary");

  // ── Download ──────────────────────────────────
  const fname = "TeamEGO_EB_Auth_QA_"+(empF!=="all"?empF+"_":"")+(from&&to?from+"_to_"+to:"all")+".xlsx";
  XL.writeFile(wb, fname);
  notify("✅ EB & Auth QA Excel report downloaded");
}



