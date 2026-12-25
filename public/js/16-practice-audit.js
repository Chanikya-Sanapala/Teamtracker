// ── PRACTICE AUDIT TRACKER ─────────────────────────────────────────
// Supabase SQL — run once:
//   CREATE TABLE practice_audits (
//     id              bigint generated always as identity primary key,
//     audit_date      date not null,
//     auditor         text not null,
//     practice_name   text,
//     provider_name   text,
//     claim_id        text,
//     date_of_service date,
//     payer           text,
//     bucket_type     text,
//     reason          text,
//     dollar_amount   numeric(10,2),
//     notes           text,
//     created_at      timestamptz default now(),
//     updated_at      timestamptz default now()
//   );
//   GRANT ALL ON TABLE practice_audits TO anon, authenticated;
//   GRANT USAGE, SELECT ON SEQUENCE practice_audits_id_seq TO anon, authenticated;
//   ALTER TABLE practice_audits DISABLE ROW LEVEL SECURITY;

const PA_BUCKET_COLORS = {
  "Practice Provider":    "#EF4444",
  "Practice Coding":      "#F97316",
  "Practice Enrollment":  "#8B5CF6",
  "Practice Credentialing":"#06B6D4",
  "Practice Auth":        "#F59E0B",
  "Other Practice":       "#64748B"
};

function resetPAuditForm() {
  pAuditForm = { audit_date:todayStr(), audit_date_display:formatMMDDYYYY(todayStr()), auditor:currentEmp||"", practice_name:"", provider_name:"", claim_id:"", dos:"", dos_display:"", payer:"", bucket_type:"Practice Provider", reason:"", dollar_amount:"", notes:"" };
  pAuditEditId = null;
}

function getFilteredPA() {
  return practiceAudits.filter(r => {
    if(pAuditFilter.emp !== "all" && r.auditor !== pAuditFilter.emp) return false;
    if(pAuditFilter.bucket !== "all" && r.bucket_type !== pAuditFilter.bucket) return false;
    if(pAuditFilter.from && r.audit_date < pAuditFilter.from) return false;
    if(pAuditFilter.to   && r.audit_date > pAuditFilter.to)   return false;
    if(pAuditFilter.search) {
      const s = pAuditFilter.search.toLowerCase();
      if(!(r.practice_name||"").toLowerCase().includes(s) &&
         !(r.provider_name||"").toLowerCase().includes(s) &&
         !(r.claim_id||"").toLowerCase().includes(s) &&
         !(r.payer||"").toLowerCase().includes(s) &&
         !(r.reason||"").toLowerCase().includes(s)) return false;
    }
    return true;
  });
}

function buildPracticeAudit() {
  if(!pAuditFilter.from) pAuditFilter.from = firstDayOfMonth();
  if(!pAuditFilter.to)   pAuditFilter.to   = todayStr();
  if(!pAuditFilter.from_display) pAuditFilter.from_display = formatMMDDYYYY(pAuditFilter.from);
  if(!pAuditFilter.to_display)   pAuditFilter.to_display   = formatMMDDYYYY(pAuditFilter.to);
  if(!pAuditForm.audit_date) { pAuditForm.audit_date = todayStr(); pAuditForm.audit_date_display = formatMMDDYYYY(todayStr()); }
  if(!pAuditForm.auditor && currentEmp) pAuditForm.auditor = currentEmp;

  const filtered = getFilteredPA();
  const total    = practiceAudits.length;
  const fTotal   = filtered.length;
  const totalAmt = filtered.reduce((s,r) => s + (parseFloat(r.dollar_amount)||0), 0);

  // Bucket breakdown
  const bucketCounts = {};
  PA_BUCKETS.forEach(b => bucketCounts[b] = 0);
  filtered.forEach(r => { if(bucketCounts[r.bucket_type]!==undefined) bucketCounts[r.bucket_type]++; else bucketCounts["Other Practice"]++; });
  const topBucket = PA_BUCKETS.reduce((a,b) => bucketCounts[a]>=bucketCounts[b]?a:b, PA_BUCKETS[0]);

  // Form HTML
  const bucketOpts = PA_BUCKETS.map(b => '<option value="'+b+'"'+(pAuditForm.bucket_type===b?" selected":"")+'>'+b+'</option>').join("");
  const empOpts    = employees.map(e => '<option value="'+e+'"'+(pAuditForm.auditor===e?" selected":"")+'>'+e+'</option>').join("");

  // Table rows
  const tableRows = filtered.length ? filtered.map(r => {
    const col = PA_BUCKET_COLORS[r.bucket_type]||"#64748B";
    const amt = r.dollar_amount ? "$"+parseFloat(r.dollar_amount).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2}) : "—";
    return '<tr>'
      +'<td>'+formatMMDDYYYY(r.audit_date)+'</td>'
      +'<td>'+htmlSafe(r.auditor||"—")+'</td>'
      +'<td style="font-weight:600;color:#F8FAFC;">'+htmlSafe(r.practice_name||"—")+'</td>'
      +'<td>'+htmlSafe(r.provider_name||"—")+'</td>'
      +'<td style="font-family:monospace;font-size:11px;">'+htmlSafe(r.claim_id||"—")+'</td>'
      +'<td>'+htmlSafe(r.payer||"—")+'</td>'
      +'<td><span style="background:'+col+'22;color:'+col+';border-radius:4px;padding:2px 7px;font-size:10px;font-weight:700;">'+htmlSafe(r.bucket_type)+'</span></td>'
      +'<td style="font-size:11px;color:#94A3B8;max-width:160px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="'+htmlSafe(r.reason||"")+'">'+htmlSafe(r.reason||"—")+'</td>'
      +'<td style="color:#10B981;font-weight:700;">'+amt+'</td>'
      +'<td><div style="display:flex;gap:4px;">'
        +'<button class="qbtn" onclick="editPA('+r.id+')">Edit</button>'
        +'<button class="qbtn" onclick="deletePA('+r.id+')">Del</button>'
      +'</div></td>'
    +'</tr>';
  }).join("") : '<tr><td colspan="10" class="empty" style="padding:28px 0;">No records in selected range</td></tr>';

  // AI Panel
  const aiPanel = '<div class="card" style="margin-bottom:12px;">'
    +'<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">'
      +'<div class="ctitle" style="margin-bottom:0;">🧠 AI Practice Dependency Analysis</div>'
      +'<div style="display:flex;gap:8px;">'
        +(pAuditAI.response ? '<button onclick="copyPAuditAI()" style="background:#0F172A;border:1px solid #334155;border-radius:6px;padding:5px 10px;color:#94A3B8;font-size:10px;font-weight:700;cursor:pointer;" id="pa-copy-btn">📋 Copy</button>' : "")
        +'<button onclick="runPAuditAI()" id="pa-ai-btn" style="background:'+(pAuditAI.loading?"#1E293B":"#3B82F6")+';border:none;border-radius:7px;padding:7px 14px;color:#fff;font-size:12px;font-weight:700;cursor:pointer;">'+(pAuditAI.loading?"⏳ Analyzing...":"🧠 Analyze Trends")+'</button>'
      +'</div>'
    +'</div>'
    +(pAuditAI.loading
      ? '<div style="display:flex;align-items:center;gap:12px;color:#64748B;padding:16px 0;"><div class="spinner"></div><div>Analyzing practice dependency trends...</div></div>'
      : pAuditAI.response
        ? '<div id="pa-ai-output" style="font-size:12px;line-height:1.7;color:#E2E8F0;white-space:pre-wrap;max-height:300px;overflow-y:auto;">'+pAuditAI.response+'</div>'
        : '<div style="text-align:center;color:#475569;font-size:12px;padding:20px 0;">Click <strong style="color:#3B82F6;">Analyze Trends</strong> to get AI-powered insights on why claims are going to practice buckets and how to reduce dependency.</div>')
  +'</div>';

  return '<div style="max-width:1400px;">'

    // Header
    +'<div style="display:flex;align-items:flex-start;justify-content:space-between;margin-bottom:18px;flex-wrap:wrap;gap:10px;">'
      +'<div>'
        +'<div style="font-size:22px;font-weight:800;color:#F8FAFC;">🏥 Practice Audit Tracker</div>'
        +'<div style="font-size:12px;color:#64748B;margin-top:3px;">Track and analyze claims routed to Practice buckets — reduce practice dependency</div>'
      +'</div>'
      +'<div style="display:flex;gap:8px;">'
        +'<button onclick="openPAuditDownload()" style="background:#064E3B;border:1px solid #065F46;border-radius:8px;padding:9px 14px;color:#6EE7B7;font-size:12px;font-weight:700;cursor:pointer;">⬇ Download Excel</button>'
      +'</div>'
    +'</div>'

    // Stat cards
    +'<div style="display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin-bottom:18px;">'
      +'<div class="scard"><div class="sl">Total Records</div><div class="sv" style="color:#E2E8F0;">'+fTotal+'</div><div class="ss">in selected range</div></div>'
      +'<div class="scard"><div class="sl">Total Amount</div><div class="sv" style="color:#EF4444;font-size:15px;">$'+totalAmt.toLocaleString("en-US",{minimumFractionDigits:0,maximumFractionDigits:0})+'</div><div class="ss">practice impact</div></div>'
      +'<div class="scard"><div class="sl">Top Bucket</div><div class="sv" style="color:'+(PA_BUCKET_COLORS[topBucket]||"#64748B")+';font-size:13px;">'+topBucket.replace("Practice ","")+'</div><div class="ss">'+bucketCounts[topBucket]+' claims</div></div>'
      +'<div class="scard"><div class="sl">Unique Practices</div><div class="sv" style="color:#8B5CF6;">'+new Set(filtered.map(r=>r.practice_name).filter(Boolean)).size+'</div><div class="ss">distinct practices</div></div>'
      +'<div class="scard"><div class="sl">All Time</div><div class="sv" style="color:#64748B;">'+total+'</div><div class="ss">total logged</div></div>'
    +'</div>'

    // Bucket breakdown bar
    +'<div class="card" style="margin-bottom:12px;">'
      +'<div class="ctitle">Bucket Distribution</div>'
      +'<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;">'
      +PA_BUCKETS.map(b => {
        const cnt = bucketCounts[b]||0;
        const pct = fTotal ? ((cnt/fTotal)*100).toFixed(0) : 0;
        const col = PA_BUCKET_COLORS[b]||"#64748B";
        return '<div style="background:#0F172A;border-radius:8px;padding:10px 12px;">'
          +'<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">'
            +'<span style="font-size:11px;font-weight:700;color:'+col+';">'+b+'</span>'
            +'<span style="font-size:13px;font-weight:800;color:'+col+';">'+cnt+'</span>'
          +'</div>'
          +'<div style="background:#1E293B;border-radius:3px;height:5px;overflow:hidden;">'
            +'<div style="width:'+pct+'%;height:100%;background:'+col+';border-radius:3px;transition:width 0.4s;"></div>'
          +'</div>'
          +'<div style="font-size:9px;color:#475569;margin-top:4px;">'+pct+'% of total</div>'
        +'</div>';
      }).join("")
      +'</div>'
    +'</div>'

    // Filter bar
    +'<div class="card" style="padding:12px 16px;margin-bottom:12px;">'
      +'<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">'
        +'<input type="text" value="'+htmlSafe(pAuditFilter.search||"")+'" placeholder="🔍 Search practice, provider, claim, payer..." oninput="pAuditFilter.search=this.value;renderMain()" style="flex:1;min-width:180px;background:#0F172A;border:1px solid #334155;border-radius:7px;padding:7px 11px;color:#E2E8F0;font-size:12px;outline:none;"/>'
        +'<select onchange="pAuditFilter.emp=this.value;renderMain()" style="background:#0F172A;border:1px solid #334155;border-radius:7px;padding:7px 10px;color:#E2E8F0;font-size:12px;outline:none;cursor:pointer;">'
          +'<option value="all">All Auditors</option>'
          +employees.map(e=>'<option value="'+e+'"'+(pAuditFilter.emp===e?" selected":"")+'>'+e+'</option>').join("")
        +'</select>'
        +'<select onchange="pAuditFilter.bucket=this.value;renderMain()" style="background:#0F172A;border:1px solid #334155;border-radius:7px;padding:7px 10px;color:#E2E8F0;font-size:12px;outline:none;cursor:pointer;">'
          +'<option value="all">All Buckets</option>'
          +PA_BUCKETS.map(b=>'<option value="'+b+'"'+(pAuditFilter.bucket===b?" selected":"")+'>'+b+'</option>').join("")
        +'</select>'
        +buildDateControl(pAuditFilter.from_display,"pAuditFilter.from_display=this.value","if(parseMMDDYYYY(pAuditFilter.from_display)){pAuditFilter.from=parseMMDDYYYY(pAuditFilter.from_display);renderMain();}","pa-filter-from",pAuditFilter.from,"pAuditFilter.from=this.value;pAuditFilter.from_display=formatMMDDYYYY(this.value);renderMain()",todayStr(),"finp")
        +buildDateControl(pAuditFilter.to_display,"pAuditFilter.to_display=this.value","if(parseMMDDYYYY(pAuditFilter.to_display)){pAuditFilter.to=parseMMDDYYYY(pAuditFilter.to_display);renderMain();}","pa-filter-to",pAuditFilter.to,"pAuditFilter.to=this.value;pAuditFilter.to_display=formatMMDDYYYY(this.value);renderMain()",todayStr(),"finp")
        +'<button class="qbtn" onclick="pAuditFilter.from=todayStr();pAuditFilter.to=todayStr();pAuditFilter.from_display=formatMMDDYYYY(todayStr());pAuditFilter.to_display=formatMMDDYYYY(todayStr());renderMain()">Today</button>'
        +'<button class="qbtn" onclick="pAuditFilter.from=firstDayOfMonth();pAuditFilter.to=todayStr();pAuditFilter.from_display=formatMMDDYYYY(firstDayOfMonth());pAuditFilter.to_display=formatMMDDYYYY(todayStr());renderMain()">MTD</button>'
        +'<button class="qbtn" onclick="pAuditFilter.from=\"\";pAuditFilter.to=\"\";pAuditFilter.from_display=\"\";pAuditFilter.to_display=\"\";renderMain()">All</button>'
      +'</div>'
    +'</div>'

    // AI Analysis Panel
    +aiPanel

    // Two-col: Form + Table
    +'<div style="display:grid;grid-template-columns:360px 1fr;gap:12px;">'

      // LEFT: Form
      +'<div class="card" style="overflow-y:auto;max-height:70vh;">'
        +'<div class="ctitle">'+(pAuditEditId?"✏️ Edit Record":"📋 Log Practice Audit")+'</div>'
        +'<div class="g2">'
          +'<div><label class="flbl" style="margin-top:0;">Audit Date *</label>'
            +buildDateControl(pAuditForm.audit_date_display,"pAuditForm.audit_date_display=this.value","","pa-audit-date",pAuditForm.audit_date,"pAuditForm.audit_date=this.value;pAuditForm.audit_date_display=formatMMDDYYYY(this.value)",todayStr(),"finp")
          +'</div>'
          +'<div><label class="flbl" style="margin-top:0;">Auditor *</label>'
            +'<select class="fsel" onchange="pAuditForm.auditor=this.value">'+empOpts+'</select>'
          +'</div>'
        +'</div>'
        +'<div class="g2">'
          +'<div><label class="flbl">Practice Name</label><input class="finp" value="'+htmlSafe(pAuditForm.practice_name)+'" placeholder="Practice name" oninput="pAuditForm.practice_name=this.value" tabindex="0"/></div>'
          +'<div><label class="flbl">Provider Name</label><input class="finp" value="'+htmlSafe(pAuditForm.provider_name)+'" placeholder="Provider" oninput="pAuditForm.provider_name=this.value" tabindex="0"/></div>'
        +'</div>'
        +'<div class="g2">'
          +'<div><label class="flbl">Claim ID</label><input class="finp" value="'+htmlSafe(pAuditForm.claim_id)+'" placeholder="Claim ID" oninput="pAuditForm.claim_id=this.value" tabindex="0"/></div>'
          +'<div><label class="flbl">Date of Service</label>'
            +buildDateControl(pAuditForm.dos_display,"pAuditForm.dos_display=this.value","","pa-dos",pAuditForm.dos,"pAuditForm.dos=this.value;pAuditForm.dos_display=formatMMDDYYYY(this.value)","","finp")
          +'</div>'
        +'</div>'
        +'<div class="g2">'
          +'<div><label class="flbl">Payer</label><input class="finp" value="'+htmlSafe(pAuditForm.payer)+'" placeholder="Insurance payer" oninput="pAuditForm.payer=this.value" tabindex="0"/></div>'
          +'<div><label class="flbl">Dollar Amount</label><input class="finp" type="number" value="'+htmlSafe(pAuditForm.dollar_amount||"")+'" placeholder="0.00" oninput="pAuditForm.dollar_amount=this.value" tabindex="0"/></div>'
        +'</div>'
        +'<div><label class="flbl">Practice Bucket *</label>'
          +'<select class="fsel" onchange="pAuditForm.bucket_type=this.value">'+bucketOpts+'</select>'
        +'</div>'
        +'<div><label class="flbl">Reason / Issue *</label>'
          +'<textarea class="finp" rows="3" style="resize:vertical;min-height:70px;" placeholder="Why was this claim moved to a practice bucket? Describe the root cause..." oninput="pAuditForm.reason=this.value" tabindex="0">'+htmlSafe(pAuditForm.reason)+'</textarea>'
        +'</div>'
        +'<div><label class="flbl">Notes</label>'
          +'<textarea class="finp" rows="2" style="resize:vertical;min-height:50px;" placeholder="Additional notes..." oninput="pAuditForm.notes=this.value" tabindex="0">'+htmlSafe(pAuditForm.notes)+'</textarea>'
        +'</div>'
        +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px;">'
          +(pAuditEditId
            ? '<button onclick="cancelPAuditEdit()" style="background:#0F172A;border:1px solid #334155;border-radius:8px;padding:10px;color:#94A3B8;font-size:12px;font-weight:700;cursor:pointer;">Cancel</button>'
            : '<button onclick="resetPAuditForm();renderMain()" style="background:#0F172A;border:1px solid #334155;border-radius:8px;padding:10px;color:#94A3B8;font-size:12px;font-weight:700;cursor:pointer;">Clear</button>')
          +'<button onclick="savePA()" style="background:#3B82F6;border:none;border-radius:8px;padding:10px;color:#fff;font-size:13px;font-weight:700;cursor:pointer;">'+(pAuditEditId?"💾 Update":"➕ Save Record")+'</button>'
        +'</div>'
      +'</div>'

      // RIGHT: Table
      +'<div class="card" style="overflow:auto;max-height:70vh;">'
        +'<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">'
          +'<div class="ctitle" style="margin-bottom:0;">Records ('+fTotal+')</div>'
        +'</div>'
        +'<table class="audit-table" style="min-width:900px;">'
          +'<thead><tr>'
            +'<th>Audit Date</th><th>Auditor</th><th>Practice</th><th>Provider</th>'
            +'<th>Claim ID</th><th>Payer</th><th>Bucket</th><th>Reason</th>'
            +'<th>Amount</th><th>Actions</th>'
          +'</tr></thead>'
          +'<tbody>'+tableRows+'</tbody>'
        +'</table>'
      +'</div>'

    +'</div>'
  +'</div>';
}

async function savePA() {
  const f = pAuditForm;
  if(!f.audit_date) return notify("Audit Date is required","err");
  if(!f.auditor)    return notify("Auditor is required","err");
  if(!f.bucket_type)return notify("Bucket Type is required","err");
  if(!f.reason.trim()) return notify("Reason / Issue is required","err");

  const payload = {
    audit_date: f.audit_date, auditor: f.auditor,
    practice_name: f.practice_name, provider_name: f.provider_name,
    claim_id: f.claim_id, date_of_service: f.dos||null,
    payer: f.payer, bucket_type: f.bucket_type,
    reason: f.reason.trim(), dollar_amount: f.dollar_amount ? parseFloat(f.dollar_amount) : null,
    notes: f.notes.trim(), updated_at: new Date().toISOString()
  };

  const url  = SB_URL+"/rest/v1/practice_audits"+(pAuditEditId?"?id=eq."+pAuditEditId:"");
  const meth = pAuditEditId?"PATCH":"POST";
  const resp = await fetch(url, { method:meth, headers:{"apikey":SB_KEY,"Authorization":"Bearer "+SB_KEY,"Content-Type":"application/json","Prefer":"return=representation"}, body:JSON.stringify(payload) });
  if(!resp.ok){ const e=await resp.json(); return notify(e.message||"Save failed","err"); }

  notify(pAuditEditId?"✅ Record updated":"✅ Record saved");
  pAuditAI.response = "";
  resetPAuditForm();
  await loadAll();
  renderAll();
}

function editPA(id) {
  const r = practiceAudits.find(x=>x.id===id); if(!r) return;
  pAuditEditId = id;
  pAuditForm = {
    audit_date: r.audit_date, audit_date_display: formatMMDDYYYY(r.audit_date),
    auditor: r.auditor, practice_name: r.practice_name||"", provider_name: r.provider_name||"",
    claim_id: r.claim_id||"", dos: r.date_of_service||"", dos_display: r.date_of_service?formatMMDDYYYY(r.date_of_service):"",
    payer: r.payer||"", bucket_type: r.bucket_type||"Practice Provider",
    reason: r.reason||"", dollar_amount: r.dollar_amount||"", notes: r.notes||""
  };
  renderMain();
}

async function deletePA(id) {
  if(!confirm("Delete this practice audit record?")) return;
  const resp = await fetch(SB_URL+"/rest/v1/practice_audits?id=eq."+id, { method:"DELETE", headers:{"apikey":SB_KEY,"Authorization":"Bearer "+SB_KEY} });
  if(!resp.ok) return notify("Delete failed","err");
  notify("🗑 Record deleted");
  await loadAll(); renderAll();
}

function cancelPAuditEdit() { resetPAuditForm(); renderMain(); }

async function runPAuditAI() {
  const filtered = getFilteredPA();
  if(!filtered.length) return notify("No records in selected range to analyze","err");

  // Build summary for AI
  const bucketSummary = {};
  PA_BUCKETS.forEach(b => { bucketSummary[b] = { count:0, amount:0, reasons:[] }; });
  filtered.forEach(r => {
    const b = r.bucket_type||"Other Practice";
    if(!bucketSummary[b]) bucketSummary[b] = { count:0, amount:0, reasons:[] };
    bucketSummary[b].count++;
    bucketSummary[b].amount += parseFloat(r.dollar_amount)||0;
    if(r.reason && bucketSummary[b].reasons.length < 5) bucketSummary[b].reasons.push(r.reason);
  });

  const totalAmt = filtered.reduce((s,r) => s+(parseFloat(r.dollar_amount)||0), 0);
  const uniquePractices = [...new Set(filtered.map(r=>r.practice_name).filter(Boolean))];
  const uniquePayers    = [...new Set(filtered.map(r=>r.payer).filter(Boolean))];

  let summaryText = "PRACTICE AUDIT ANALYSIS REQUEST\n\n";
  summaryText += "Date Range: "+pAuditFilter.from_display+" to "+pAuditFilter.to_display+"\n";
  summaryText += "Total Claims: "+filtered.length+"\n";
  summaryText += "Total Dollar Impact: $"+totalAmt.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2})+"\n";
  summaryText += "Practices Involved: "+uniquePractices.slice(0,10).join(", ")+(uniquePractices.length>10?" and "+(uniquePractices.length-10)+" more":"")+"\n";
  summaryText += "Payers: "+uniquePayers.slice(0,8).join(", ")+"\n\n";
  summaryText += "BUCKET BREAKDOWN:\n";
  PA_BUCKETS.forEach(b => {
    const d = bucketSummary[b];
    if(d.count > 0) {
      summaryText += "\n"+b+": "+d.count+" claims, $"+d.amount.toFixed(2)+" impact\n";
      summaryText += "Sample Reasons:\n";
      d.reasons.forEach((r,i) => { summaryText += "  "+(i+1)+". "+r+"\n"; });
    }
  });

  pAuditAI.loading = true;
  pAuditAI.response = "";
  pAuditAI.input = summaryText;
  renderMain();

  try {
    const resp = await fetch("/api/aranalyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system: "You are a senior Revenue Cycle Management specialist with deep expertise in practice management workflows. Analyze the practice audit data provided and deliver a comprehensive report covering: 1. ROOT CAUSE ANALYSIS — For each practice bucket (Provider, Coding, Enrollment, Credentialing, Auth, Other), explain exactly WHY claims are being routed there. 2. PATTERN RECOGNITION — Identify recurring themes, problematic payers, and high-risk practice types. 3. FINANCIAL IMPACT — Assess the dollar impact and prioritize buckets by cost. 4. PRACTICE ACCOUNTABILITY — What should each practice be doing differently? 5. REDUCTION STRATEGIES — Give specific, actionable steps to reduce claims going to each bucket. 6. QUICK WINS — What can be fixed immediately (this week)? 7. 30-DAY ACTION PLAN — Step-by-step priorities to reduce practice dependency. Use RCM terminology and be direct and specific.",
        message: summaryText
      })
    });
    const data = await resp.json();
    if(!resp.ok || data.error) throw new Error(data.error||"API error");
    pAuditAI.response = data.text||"";
    if(!pAuditAI.response) throw new Error("No response received");
  } catch(e) {
    pAuditAI.response = "⚠️ Error: "+e.message+"\n\nPlease try again.";
  }

  pAuditAI.loading = false;
  renderMain();
}

function initPAuditAI() {
  // nothing to init for now
}

function copyPAuditAI() {
  if(!pAuditAI.response) return;
  navigator.clipboard.writeText(pAuditAI.response).then(() => {
    const btn = document.getElementById("pa-copy-btn");
    if(btn){ btn.textContent = "✓ Copied!"; btn.style.color = "#10B981"; }
    setTimeout(() => { const b = document.getElementById("pa-copy-btn"); if(b){ b.textContent = "📋 Copy"; b.style.color = ""; }}, 2000);
  }).catch(() => notify("Copy failed","err"));
}

function openPAuditDownload() {
  // Show a simple modal for date range selection, then download
  const from = pAuditFilter.from || firstDayOfMonth();
  const to   = pAuditFilter.to   || todayStr();
  downloadPAuditExcel(from, to);
}

function downloadPAuditExcel(from, to) {
  const XL = window.XLSX;
  if(!XL) return notify("Excel library not loaded","err");

  const rows = practiceAudits.filter(r => (!from||r.audit_date>=from) && (!to||r.audit_date<=to));
  if(!rows.length) return notify("No records in selected range","err");

  // ── Color helpers ─────────────────────────────────
  const BUCKET_HEX = {
    "Practice Provider":    "EF4444",
    "Practice Coding":      "F97316",
    "Practice Enrollment":  "8B5CF6",
    "Practice Credentialing":"06B6D4",
    "Practice Auth":        "F59E0B",
    "Other Practice":       "64748B"
  };

  const HEADER_FILL = { patternType:"solid", fgColor:{ rgb:"1E293B" } };
  const ALT_FILL    = { patternType:"solid", fgColor:{ rgb:"0F1B2D" } };
  const WHITE_FILL  = { patternType:"solid", fgColor:{ rgb:"162032" } };
  const CELL_FONT   = { name:"Calibri", sz:10, color:{ rgb:"E2E8F0" } };
  const HDR_FONT    = { name:"Calibri", sz:10, bold:true, color:{ rgb:"F8FAFC" } };
  const BORDER      = { top:{style:"thin",color:{rgb:"334155"}}, bottom:{style:"thin",color:{rgb:"334155"}}, left:{style:"thin",color:{rgb:"334155"}}, right:{style:"thin",color:{rgb:"334155"}} };

  function hdr(v) { return { v, t:"s", s:{ fill:HEADER_FILL, font:HDR_FONT, alignment:{horizontal:"center",vertical:"center",wrapText:true}, border:BORDER } }; }
  function cell(v, rowIdx, bucket) {
    const bg = bucket ? { patternType:"solid", fgColor:{ rgb:(BUCKET_HEX[bucket]||"64748B")+"33" } } : (rowIdx%2===0 ? WHITE_FILL : ALT_FILL);
    return { v:v||"", t:"s", s:{ fill:bg, font:CELL_FONT, alignment:{horizontal:"left",vertical:"center",wrapText:true}, border:BORDER } };
  }
  function numCell(v, rowIdx) {
    return { v:v||0, t:"n", s:{ fill:(rowIdx%2===0?WHITE_FILL:ALT_FILL), font:CELL_FONT, numFmt:'"$"#,##0.00', alignment:{horizontal:"right",vertical:"center"}, border:BORDER } };
  }
  function boldCell(v, color) {
    return { v, t:"s", s:{ fill:HEADER_FILL, font:{...HDR_FONT,color:{rgb:color||"F8FAFC"}}, alignment:{horizontal:"left",vertical:"center"}, border:BORDER } };
  }

  // ── DETAIL SHEET ──────────────────────────────────
  const detailHeaders = [
    hdr("Audit Date"), hdr("Auditor"), hdr("Practice Name"), hdr("Provider Name"),
    hdr("Claim ID"), hdr("Date of Service"), hdr("Payer"), hdr("Practice Bucket"),
    hdr("Reason / Issue"), hdr("Dollar Amount"), hdr("Notes")
  ];
  const detailData = [detailHeaders];
  rows.forEach((r,i) => {
    detailData.push([
      cell(formatMMDDYYYY(r.audit_date),i), cell(r.auditor||"",i),
      cell(r.practice_name||"",i), cell(r.provider_name||"",i),
      cell(r.claim_id||"",i), cell(r.date_of_service?formatMMDDYYYY(r.date_of_service):"",i),
      cell(r.payer||"",i), cell(r.bucket_type||"",i, r.bucket_type),
      cell(r.reason||"",i), numCell(parseFloat(r.dollar_amount)||0,i),
      cell(r.notes||"",i)
    ]);
  });

  // ── SUMMARY SHEET ─────────────────────────────────
  const totalAmt = rows.reduce((s,r)=>s+(parseFloat(r.dollar_amount)||0),0);
  const bucketBreak = {};
  PA_BUCKETS.forEach(b => { bucketBreak[b] = { count:0, amount:0 }; });
  rows.forEach(r => {
    const b = r.bucket_type||"Other Practice";
    if(!bucketBreak[b]) bucketBreak[b] = { count:0, amount:0 };
    bucketBreak[b].count++;
    bucketBreak[b].amount += parseFloat(r.dollar_amount)||0;
  });

  const uniquePractices = [...new Set(rows.map(r=>r.practice_name).filter(Boolean))];
  const uniquePayers    = [...new Set(rows.map(r=>r.payer).filter(Boolean))];

  // Monthly trend
  const monthlyMap = {};
  rows.forEach(r => {
    const m = r.audit_date ? r.audit_date.slice(0,7) : "Unknown";
    if(!monthlyMap[m]) monthlyMap[m] = { count:0, amount:0 };
    monthlyMap[m].count++;
    monthlyMap[m].amount += parseFloat(r.dollar_amount)||0;
  });
  const months = Object.keys(monthlyMap).sort();

  // Payer analysis
  const payerMap = {};
  rows.forEach(r => {
    if(!r.payer) return;
    if(!payerMap[r.payer]) payerMap[r.payer] = { count:0, amount:0 };
    payerMap[r.payer].count++;
    payerMap[r.payer].amount += parseFloat(r.dollar_amount)||0;
  });
  const topPayers = Object.entries(payerMap).sort((a,b)=>b[1].count-a[1].count).slice(0,10);

  const sumData = [
    [boldCell("🏥 PRACTICE AUDIT TRACKER — MANAGEMENT REPORT","F8FAFC"), {v:"",t:"s",s:{}}, {v:"",t:"s",s:{}}, {v:"",t:"s",s:{}}],
    [boldCell("Date Range: "+formatMMDDYYYY(from)+" to "+formatMMDDYYYY(to),"94A3B8"), {v:"",t:"s",s:{}}, {v:"",t:"s",s:{}}, {v:"",t:"s",s:{}}],
    [{v:"",t:"s",s:{}}],
    [hdr("EXECUTIVE SUMMARY"), hdr("Count"), hdr("Amount ($)"), hdr("% of Total")],
    [boldCell("Total Practice Claims","F8FAFC"), {v:rows.length,t:"n",s:{fill:HEADER_FILL,font:CELL_FONT,alignment:{horizontal:"center"},border:BORDER}}, {v:totalAmt,t:"n",s:{fill:HEADER_FILL,font:CELL_FONT,numFmt:'"$"#,##0.00',alignment:{horizontal:"right"},border:BORDER}}, {v:"100%",t:"s",s:{fill:HEADER_FILL,font:CELL_FONT,alignment:{horizontal:"center"},border:BORDER}}],
    ...PA_BUCKETS.map((b,i) => {
      const d = bucketBreak[b]||{count:0,amount:0};
      const pct = rows.length ? ((d.count/rows.length)*100).toFixed(1)+"%" : "0%";
      const col = BUCKET_HEX[b]||"64748B";
      return [
        {v:b,t:"s",s:{fill:{patternType:"solid",fgColor:{rgb:col+"22"}},font:{...CELL_FONT,bold:true,color:{rgb:col}},alignment:{horizontal:"left",vertical:"center"},border:BORDER}},
        {v:d.count,t:"n",s:{fill:{patternType:"solid",fgColor:{rgb:col+"11"}},font:CELL_FONT,alignment:{horizontal:"center"},border:BORDER}},
        {v:d.amount,t:"n",s:{fill:{patternType:"solid",fgColor:{rgb:col+"11"}},font:CELL_FONT,numFmt:'"$"#,##0.00',alignment:{horizontal:"right"},border:BORDER}},
        {v:pct,t:"s",s:{fill:{patternType:"solid",fgColor:{rgb:col+"11"}},font:CELL_FONT,alignment:{horizontal:"center"},border:BORDER}}
      ];
    }),
    [{v:"",t:"s",s:{}}],
    [hdr("MONTHLY TREND"), hdr("Claims"), hdr("Amount"), hdr("")],
    ...months.map((m,i) => {
      const d = monthlyMap[m];
      return [
        cell(m,i), {v:d.count,t:"n",s:{fill:(i%2===0?WHITE_FILL:ALT_FILL),font:CELL_FONT,alignment:{horizontal:"center"},border:BORDER}},
        {v:d.amount,t:"n",s:{fill:(i%2===0?WHITE_FILL:ALT_FILL),font:CELL_FONT,numFmt:'"$"#,##0.00',alignment:{horizontal:"right"},border:BORDER}},
        {v:"",t:"s",s:{}}
      ];
    }),
    [{v:"",t:"s",s:{}}],
    [hdr("TOP PAYERS BY CLAIM COUNT"), hdr("Claims"), hdr("Amount"), hdr("")],
    ...topPayers.map(([payer,d],i) => [
      cell(payer,i), {v:d.count,t:"n",s:{fill:(i%2===0?WHITE_FILL:ALT_FILL),font:CELL_FONT,alignment:{horizontal:"center"},border:BORDER}},
      {v:d.amount,t:"n",s:{fill:(i%2===0?WHITE_FILL:ALT_FILL),font:CELL_FONT,numFmt:'"$"#,##0.00',alignment:{horizontal:"right"},border:BORDER}},
      {v:"",t:"s",s:{}}
    ]),
    [{v:"",t:"s",s:{}}],
    [boldCell("PRACTICES INVOLVED ("+uniquePractices.length+")","94A3B8"), {v:"",t:"s",s:{}}, {v:"",t:"s",s:{}}, {v:"",t:"s",s:{}}],
    ...uniquePractices.slice(0,20).map((p,i) => [cell(p,i),{v:"",t:"s",s:{}},{v:"",t:"s",s:{}},{v:"",t:"s",s:{}}]),
    [{v:"",t:"s",s:{}}],
    [boldCell("AI ANALYSIS NOTE","64748B"), {v:"",t:"s",s:{}}, {v:"",t:"s",s:{}}, {v:"",t:"s",s:{}}],
    [cell("Use the AI Analyze Trends button in the Practice Audit Tracker for detailed root cause analysis and reduction strategies.",0),{v:"",t:"s",s:{}},{v:"",t:"s",s:{}},{v:"",t:"s",s:{}}]
  ];

  // ── Build workbook ─────────────────────────────────
  const wb = XL.utils.book_new();

  const ws1 = XL.utils.aoa_to_sheet(detailData);
  ws1["!cols"] = [{wch:12},{wch:16},{wch:22},{wch:18},{wch:14},{wch:12},{wch:20},{wch:22},{wch:40},{wch:14},{wch:24}];
  ws1["!rows"] = [{hpt:45},{hpt:18}];
  XL.utils.book_append_sheet(wb, ws1, "Practice Audit Detail");

  const ws2 = XL.utils.aoa_to_sheet(sumData);
  ws2["!cols"] = [{wch:30},{wch:12},{wch:16},{wch:12}];
  XL.utils.book_append_sheet(wb, ws2, "Summary & Trends");

  const fname = "TeamEGO_PracticeAudit_"+from+"_to_"+to+".xlsx";
  XL.writeFile(wb, fname);
  notify("✅ Practice Audit Excel downloaded");
}


