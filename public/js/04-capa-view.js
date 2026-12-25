function buildCAPATracker() {
  if(!capaFilter.from) { capaFilter.from = firstDayOfMonth(); capaFilter.from_display = formatMMDDYYYY(capaFilter.from); }
  if(!capaFilter.to)   { capaFilter.to   = todayStr();        capaFilter.to_display   = formatMMDDYYYY(capaFilter.to); }
  if(!capaForm.created_by && currentEmp) capaForm.created_by = currentEmp;

  const filtered   = getFilteredCAPA();
  const total      = filtered.length;
  const avoidable  = filtered.filter(r => r.avoidable === "Avoidable").length;
  const unavoidable= filtered.filter(r => r.avoidable === "Unavoidable").length;
  const totalAmt   = filtered.reduce((s,r) => s + (parseFloat(r.denied_amount)||0), 0);
  const avoidAmt   = filtered.filter(r => r.avoidable==="Avoidable").reduce((s,r) => s+(parseFloat(r.denied_amount)||0),0);
  const caCategories = {};
  filtered.forEach(r => { caCategories[r.denial_category] = (caCategories[r.denial_category]||0)+1; });
  const topCat = Object.entries(caCategories).sort((a,b)=>b[1]-a[1])[0];
  const avoidPct = total > 0 ? ((avoidable/total)*100).toFixed(0) : 0;

  // Form
  const formHTML =
    '<div class="g2">'
      +'<div><label class="flbl" style="margin-top:0">Record Date *</label>'
        +buildDateControl(capaForm.record_date_display,"capaForm.record_date_display=this.value","","capa-form-date",capaForm.record_date,"capaForm.record_date=this.value;capaForm.record_date_display=formatMMDDYYYY(this.value)",todayStr(),"finp")
      +'</div>'
      +'<div><label class="flbl" style="margin-top:0">Logged By</label>'
        +'<select class="fsel" onchange="capaForm.created_by=this.value">'+employees.map(e=>'<option value="'+e+'"'+(capaForm.created_by===e?" selected":"")+'>'+e+'</option>').join("")+'</select>'
      +'</div>'
    +'</div>'
    +'<div class="g2">'
      +'<div><label class="flbl">Firm Name *</label><input class="finp" value="'+htmlSafe(capaForm.firm_name)+'" placeholder="e.g. GI Specialists of TX" oninput="capaForm.firm_name=this.value"/></div>'
      +'<div><label class="flbl">Business Unit</label><input class="finp" value="'+htmlSafe(capaForm.business_unit)+'" placeholder="e.g. Billing Dept" oninput="capaForm.business_unit=this.value"/></div>'
    +'</div>'
    +'<div class="g2">'
      +'<div><label class="flbl">Denial Category</label>'
        +'<select class="fsel" onchange="capaForm.denial_category=this.value">'
          +CAPA_CATEGORIES.map(c=>'<option value="'+c+'"'+(capaForm.denial_category===c?" selected":"")+'>'+c+'</option>').join("")
        +'</select>'
      +'</div>'
      +'<div><label class="flbl">Denied Amount ($)</label><input class="finp" type="number" min="0" step="0.01" value="'+htmlSafe(String(capaForm.denied_amount||""))+'" placeholder="e.g. 1200.00" oninput="capaForm.denied_amount=this.value"/></div>'
    +'</div>'
    +'<div class="g2">'
      +'<div><label class="flbl">Payer</label><input class="finp" value="'+htmlSafe(capaForm.payer)+'" placeholder="UnitedHealth, Aetna…" oninput="capaForm.payer=this.value"/></div>'
      +'<div><label class="flbl">Avoidable / Unavoidable</label>'
        +'<select class="fsel" onchange="capaForm.avoidable=this.value">'
          +'<option value="Avoidable"'+(capaForm.avoidable==="Avoidable"?" selected":"")+'>Avoidable</option>'
          +'<option value="Unavoidable"'+(capaForm.avoidable==="Unavoidable"?" selected":"")+'>Unavoidable</option>'
        +'</select>'
      +'</div>'
    +'</div>'
    +'<label class="flbl">Reason</label>'
    +'<input class="finp" value="'+htmlSafe(capaForm.reason)+'" placeholder="Brief denial reason…" oninput="capaForm.reason=this.value"/>'
    +'<label class="flbl">Findings</label>'
    +'<textarea class="finp" rows="2" style="resize:vertical;min-height:52px;" placeholder="What was found during review…" oninput="capaForm.findings=this.value">'+htmlSafe(capaForm.findings)+'</textarea>'
    // CAPA section - highlighted yellow
    +'<div style="margin-top:12px;padding:12px;background:rgba(255,255,0,0.06);border:1px solid rgba(255,220,0,0.25);border-radius:8px;">'
      +'<div style="font-size:9px;letter-spacing:2px;color:#F59E0B;text-transform:uppercase;font-weight:700;margin-bottom:10px;">⚠️ Root Cause Analysis & Corrective / Preventive Action</div>'
      +'<label class="flbl" style="color:#FBBF24;">Root Cause</label>'
      +'<textarea class="finp" rows="2" style="resize:vertical;min-height:52px;border-color:#F59E0B44;" placeholder="Identify the root cause of the denial…" oninput="capaForm.root_cause=this.value">'+htmlSafe(capaForm.root_cause)+'</textarea>'
      +'<label class="flbl" style="color:#FBBF24;">Corrective Action</label>'
      +'<textarea class="finp" rows="2" style="resize:vertical;min-height:52px;border-color:#F59E0B44;" placeholder="Steps taken to correct this denial…" oninput="capaForm.corrective_action=this.value">'+htmlSafe(capaForm.corrective_action)+'</textarea>'
      +'<label class="flbl" style="color:#FBBF24;">Preventive Action</label>'
      +'<textarea class="finp" rows="2" style="resize:vertical;min-height:52px;border-color:#F59E0B44;" placeholder="Steps to prevent recurrence…" oninput="capaForm.preventive_action=this.value">'+htmlSafe(capaForm.preventive_action)+'</textarea>'
    +'</div>'
    +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px;">'
      +'<button class="modal-cancel" onclick="resetCAPAForm();renderMain()">Reset</button>'
      +'<button class="sub-btn" style="margin-top:0;background:#F59E0B;" onclick="saveCAPARec()">'+(capaEditId?"Update Record":"Save CAPA Record")+'</button>'
    +'</div>';

  // Table rows
  const tableRows = filtered.length ? filtered.map((r,i) => {
    const avColor = r.avoidable==="Avoidable" ? "#EF4444":"#10B981";
    const avBg    = r.avoidable==="Avoidable" ? "#EF444422":"#10B98122";
    return '<tr>'
      +'<td style="white-space:nowrap;">'+formatMMDDYYYY(r.record_date)+'</td>'
      +'<td><div style="font-weight:700;color:#F8FAFC;font-size:11px;">'+htmlSafe(r.firm_name)+'</div>'
        +(r.business_unit?'<div style="font-size:9px;color:#64748B;">'+htmlSafe(r.business_unit)+'</div>':'')
      +'</td>'
      +'<td><span style="font-size:10px;background:rgba(139,92,246,0.15);color:#A78BFA;border-radius:3px;padding:1px 6px;font-weight:700;">'+htmlSafe(r.denial_category)+'</span></td>'
      +'<td>'+(r.denied_amount?'<span style="color:#EF4444;font-weight:700;">$'+parseFloat(r.denied_amount).toLocaleString()+'</span>':'—')+'</td>'
      +'<td style="font-size:10px;color:#94A3B8;max-width:120px;">'+htmlSafe(r.payer||"—")+'</td>'
      +'<td style="font-size:10px;color:#94A3B8;max-width:140px;white-space:normal;">'+htmlSafe(r.reason||"—")+'</td>'
      +'<td style="font-size:10px;color:#94A3B8;max-width:140px;white-space:normal;">'+htmlSafe(r.findings||"—")+'</td>'
      +'<td style="font-size:10px;color:#FBBF24;max-width:140px;white-space:normal;">'+htmlSafe(r.root_cause||"—")+'</td>'
      +'<td style="font-size:10px;color:#34D399;max-width:140px;white-space:normal;">'+htmlSafe(r.corrective_action||"—")+'</td>'
      +'<td style="font-size:10px;color:#60A5FA;max-width:140px;white-space:normal;">'+htmlSafe(r.preventive_action||"—")+'</td>'
      +'<td><span style="font-size:10px;background:'+avBg+';color:'+avColor+';border-radius:3px;padding:1px 6px;font-weight:700;">'+r.avoidable+'</span></td>'
      +'<td><div style="display:flex;gap:4px;">'
        +'<button class="qbtn" onclick="editCAPARec('+r.id+')">Edit</button>'
        +'<button class="qbtn" onclick="deleteCAPARec('+r.id+')" style="color:#EF4444;border-color:#EF444444;">Del</button>'
      +'</div></td>'
    +'</tr>';
  }).join("") : '<tr><td colspan="12" class="empty" style="padding:28px 0;">No CAPA records in the selected range. Use the form to add one.</td></tr>';

  return '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px;">'
    +'<div style="font-size:20px;font-weight:800;color:#F8FAFC;">🔬 CAPA Tracker</div>'
    +'<div style="font-size:11px;color:#64748B;">Denial Root Cause Analysis · Corrective & Preventive Action</div>'
  +'</div>'

  // Summary cards
  +'<div style="display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin-bottom:18px;">'
    +'<div class="scard"><div class="sl">Total Records</div><div class="sv" style="color:#E2E8F0;">'+total+'</div><div class="ss">selected range</div></div>'
    +'<div class="scard"><div class="sl">Avoidable</div><div class="sv" style="color:#EF4444;">'+avoidable+'</div><div class="ss">'+avoidPct+'% of total</div></div>'
    +'<div class="scard"><div class="sl">Unavoidable</div><div class="sv" style="color:#10B981;">'+unavoidable+'</div><div class="ss">external factors</div></div>'
    +'<div class="scard"><div class="sl">Denied $</div><div class="sv" style="color:#EF4444;font-size:14px;">$'+totalAmt.toLocaleString()+'</div><div class="ss">$'+avoidAmt.toLocaleString()+' avoidable</div></div>'
    +'<div class="scard"><div class="sl">Top Category</div><div class="sv" style="color:#A78BFA;font-size:12px;">'+(topCat?topCat[0]:"—")+'</div><div class="ss">'+(topCat?topCat[1]+' records':"")+'</div></div>'
  +'</div>'

  // Filter bar
  +'<div class="card" style="padding:12px 16px;margin-bottom:12px;">'
    +'<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">'
      +'<input type="text" value="'+htmlSafe(capaFilter.search)+'" placeholder="🔍 Search firm, payer, reason, findings…" oninput="capaFilter.search=this.value;renderMain()" style="flex:1;min-width:180px;background:#0F172A;border:1px solid #334155;border-radius:7px;padding:7px 11px;color:#E2E8F0;font-size:12px;outline:none;"/>'
      +'<select onchange="capaFilter.emp=this.value;renderMain()" style="background:#0F172A;border:1px solid #334155;border-radius:7px;padding:7px 10px;color:#E2E8F0;font-size:12px;outline:none;cursor:pointer;">'
        +'<option value="all"'+(capaFilter.emp==="all"?" selected":"")+'>All Users</option>'
        +employees.map(e=>'<option value="'+e+'"'+(capaFilter.emp===e?" selected":"")+'>'+e+'</option>').join("")
      +'</select>'
      +'<select onchange="capaFilter.category=this.value;renderMain()" style="background:#0F172A;border:1px solid #334155;border-radius:7px;padding:7px 10px;color:#E2E8F0;font-size:12px;outline:none;cursor:pointer;">'
        +'<option value="all">All Categories</option>'
        +CAPA_CATEGORIES.map(c=>'<option value="'+c+'"'+(capaFilter.category===c?" selected":"")+'>'+c+'</option>').join("")
      +'</select>'
      +'<select onchange="capaFilter.avoidable=this.value;renderMain()" style="background:#0F172A;border:1px solid #334155;border-radius:7px;padding:7px 10px;color:#E2E8F0;font-size:12px;outline:none;cursor:pointer;">'
        +'<option value="all">Avoidable / Unavoidable</option>'
        +'<option value="Avoidable"'+(capaFilter.avoidable==="Avoidable"?" selected":"")+'>Avoidable</option>'
        +'<option value="Unavoidable"'+(capaFilter.avoidable==="Unavoidable"?" selected":"")+'>Unavoidable</option>'
      +'</select>'
      +buildDateControl(capaFilter.from_display,"capaFilter.from_display=this.value","if(parseMMDDYYYY(capaFilter.from_display)){capaFilter.from=parseMMDDYYYY(capaFilter.from_display);renderMain();}","capa-filter-from",capaFilter.from,"capaFilter.from=this.value;capaFilter.from_display=formatMMDDYYYY(this.value);renderMain()",todayStr(),"finp")
      +buildDateControl(capaFilter.to_display,"capaFilter.to_display=this.value","if(parseMMDDYYYY(capaFilter.to_display)){capaFilter.to=parseMMDDYYYY(capaFilter.to_display);renderMain();}","capa-filter-to",capaFilter.to,"capaFilter.to=this.value;capaFilter.to_display=formatMMDDYYYY(this.value);renderMain()",todayStr(),"finp")
      +'<button class="qbtn" onclick="setCAPAQuickRange(\'today\')">Today</button>'
      +'<button class="qbtn" onclick="setCAPAQuickRange(\'week\')">Week</button>'
      +'<button class="qbtn" onclick="setCAPAQuickRange(\'mtd\')">MTD</button>'
      +'<button class="qbtn" onclick="setCAPAQuickRange(\'all\')">All</button>'
      +'<button class="qbtn" onclick="downloadCAPAExcel()" style="border-color:#10B981;color:#10B981;font-weight:700;">⬇ Excel</button>'
    +'</div>'
  +'</div>'

  // Two-col layout
  +'<div class="two-col">'
    +'<div class="card"><div class="ctitle">'+(capaEditId?"✏️ Edit CAPA Record":"➕ New CAPA Record")+'</div>'+formHTML+'</div>'
    +'<div class="card"><div class="ctitle" style="display:flex;align-items:center;justify-content:space-between;">'
      +'<span>CAPA Log</span>'
      +'<span style="font-size:9px;color:#64748B;">'+filtered.length+' record'+(filtered.length===1?"":"s")+'</span>'
    +'</div>'
    +'<div style="overflow:auto;">'
      +'<table class="audit-table"><thead><tr>'
        +'<th style="white-space:nowrap;">Date</th>'
        +'<th>Firm / BU</th>'
        +'<th>Category</th>'
        +'<th>Denied $</th>'
        +'<th>Payer</th>'
        +'<th>Reason</th>'
        +'<th>Findings</th>'
        +'<th style="color:#FBBF24;">Root Cause</th>'
        +'<th style="color:#34D399;">Corrective Action</th>'
        +'<th style="color:#60A5FA;">Preventive Action</th>'
        +'<th>Avoidable?</th>'
        +'<th>Actions</th>'
      +'</tr></thead><tbody>'+tableRows+'</tbody></table>'
    +'</div>'
  +'</div></div>';
}


function updateAgendaFormDateDisplay(value) {
  agendaForm.meeting_date_display = value;
}
function commitAgendaFormDate() {
  const parsed = parseMMDDYYYY(agendaForm.meeting_date_display);
  if(parsed) {
    agendaForm.meeting_date = parsed;
    agendaForm.meeting_date_display = formatMMDDYYYY(parsed);
  }
}
function updateAgendaFilterDisplay(which, value) {
  agendaFilter[which+"_display"] = value;
}
function commitAgendaFilterDate(which) {
  const parsed = parseMMDDYYYY(agendaFilter[which+"_display"]);
  if(parsed) {
    agendaFilter[which] = parsed;
    agendaFilter[which+"_display"] = formatMMDDYYYY(parsed);
    renderMain();
  }
}
function auditYes(value) {
  return value===true || value==="Yes";
}
function auditValidTotal(record) {
  return Math.max(0, parseInt(record.audits_performed||0) - (auditYes(record.duplicate_audit) && auditYes(record.duplicate_removed) ? 1 : 0));
}
function auditNetErrors(record) {
  const errors = parseInt(record.errors_marked||0);
  const accepted = auditYes(record.rebuttal) && auditYes(record.rebuttal_accepted) ? 1 : 0;
  return Math.max(0, errors - accepted);
}
function calcAuditEfficiency(record) {
  const validAudits = auditValidTotal(record);
  if(!validAudits) return 0;
  return ((validAudits - auditNetErrors(record)) / validAudits) * 100;
}
function getFilteredAudits() {
  return auditRecords.filter(a => {
    if(auditFilter.emp!=="all" && a.employee!==auditFilter.emp) return false;
    if(auditFilter.from && a.audit_date < auditFilter.from) return false;
    if(auditFilter.to && a.audit_date > auditFilter.to) return false;
    if(auditFilter.search) {
      const q = auditFilter.search.toLowerCase();
      return (a.practice_name||"").toLowerCase().includes(q)
        || (a.employee||"").toLowerCase().includes(q)
        || (a.duplicate_audit_id||"").toLowerCase().includes(q)
        || (a.notes||"").toLowerCase().includes(q);
    }
    return true;
  }).sort((a,b)=>b.audit_date.localeCompare(a.audit_date) || (b.created_at||"").localeCompare(a.created_at||""));
}
function getAuditSummary(records) {
  const totalAudits = records.reduce((s,a)=>s+parseInt(a.audits_performed||0),0);
  const totalErrors = records.reduce((s,a)=>s+parseInt(a.errors_marked||0),0);
  const totalAcceptedRebuttals = records.filter(a=>auditYes(a.rebuttal) && auditYes(a.rebuttal_accepted)).length;
  const duplicates = records.filter(a=>auditYes(a.duplicate_audit)).length;
  const duplicatesRemoved = records.filter(a=>auditYes(a.duplicate_audit) && auditYes(a.duplicate_removed)).length;
  const validAudits = records.reduce((s,a)=>s+auditValidTotal(a),0);
  const netErrors = records.reduce((s,a)=>s+auditNetErrors(a),0);
  const efficiency = validAudits ? ((validAudits-netErrors)/validAudits)*100 : 0;
  return { totalAudits, totalErrors, totalAcceptedRebuttals, duplicates, duplicatesRemoved, validAudits, netErrors, efficiency };
}
function getPracticeAuditSummary(records) {
  const grouped = {};
  records.forEach(a => {
    const key = a.practice_name || "Unspecified";
    if(!grouped[key]) grouped[key] = [];
    grouped[key].push(a);
  });
  return Object.keys(grouped).sort().map(name => {
    const stats = getAuditSummary(grouped[name]);
    return { name, count: grouped[name].length, stats };
  });
}
function getFilteredAgendas() {
  return agendaRecords.filter(a => {
    if(agendaFilter.emp!=="all" && a.employee!==agendaFilter.emp) return false;
    if(agendaFilter.from && a.meeting_date < agendaFilter.from) return false;
    if(agendaFilter.to && a.meeting_date > agendaFilter.to) return false;
    if(agendaFilter.search) {
      const q = agendaFilter.search.toLowerCase();
      return (a.ca_name||"").toLowerCase().includes(q)
        || (a.practice_name||"").toLowerCase().includes(q)
        || (a.agenda_title||"").toLowerCase().includes(q)
        || (a.agenda_points||"").toLowerCase().includes(q)
        || (a.action_items||"").toLowerCase().includes(q);
    }
    return true;
  }).sort((a,b)=>a.meeting_date.localeCompare(b.meeting_date) || (a.ca_name||"").localeCompare(b.ca_name||""));
}

