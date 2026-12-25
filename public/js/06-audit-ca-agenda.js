// ── CSV MODAL ──────────────────────────────────────
function setAuditQuickRange(range) {
  const today = todayStr();
  if(range==="today") {
    auditFilter.from = today;
    auditFilter.to = today;
  } else if(range==="week") {
    const d = new Date();
    const day = d.getDay() || 7;
    d.setDate(d.getDate()-day+1);
    auditFilter.from = d.toISOString().split("T")[0];
    auditFilter.to = today;
  } else if(range==="mtd") {
    auditFilter.from = firstDayOfMonth();
    auditFilter.to = today;
  } else if(range==="all") {
    const allDates = auditRecords.map(a=>a.audit_date).sort();
    auditFilter.from = allDates[0] || firstDayOfMonth();
    auditFilter.to = today;
  }
  auditFilter.from_display = formatMMDDYYYY(auditFilter.from);
  auditFilter.to_display = formatMMDDYYYY(auditFilter.to);
  renderMain();
}

function editAudit(id) {
  const audit = auditRecords.find(a=>a.id===id); if(!audit) return;
  currentAuditEditId = id;
  auditForm = {
    audit_date: audit.audit_date,
    audit_date_display: formatMMDDYYYY(audit.audit_date),
    employee: audit.employee,
    practice_name: audit.practice_name || "",
    audits_performed: audit.audits_performed,
    errors_marked: audit.errors_marked,
    rebuttal: auditYes(audit.rebuttal) ? "Yes" : "No",
    rebuttal_accepted: auditYes(audit.rebuttal_accepted) ? "Yes" : "No",
    duplicate_audit: auditYes(audit.duplicate_audit) ? "Yes" : "No",
    duplicate_audit_id: audit.duplicate_audit_id || "",
    request_sent_quality: auditYes(audit.request_sent_quality) ? "Yes" : "No",
    duplicate_removed: auditYes(audit.duplicate_removed) ? "Yes" : "No",
    notes: audit.notes || ""
  };
  renderMain();
}

async function deleteAudit(id) {
  try {
    await sbDelete("audit_tracker","id=eq."+id);
    if(currentAuditEditId===id) resetAuditForm();
    await loadAll();
    renderMain();
    notify("Audit record removed","info");
  } catch(e){ notify("Error: "+e.message,"err"); }
}

async function saveAuditRecord() {
  const wasEditing = !!currentAuditEditId;
  commitAuditFormDate();
  const performed = parseInt(auditForm.audits_performed||0);
  const errors = parseInt(auditForm.errors_marked||0);
  if(!auditForm.audit_date || !auditForm.employee || !auditForm.practice_name.trim()) return notify("Complete the audit date, employee and practice","err");
  if(!performed || performed < 1) return notify("Enter audits performed","err");
  if(errors < 0 || errors > performed) return notify("Errors marked must be between 0 and audits performed","err");
  if(auditForm.duplicate_audit==="Yes" && !auditForm.duplicate_audit_id.trim()) return notify("Enter the duplicate audit ID","err");

  const row = {
    audit_date: auditForm.audit_date,
    employee: auditForm.employee,
    practice_name: auditForm.practice_name.trim(),
    audits_performed: performed,
    errors_marked: errors,
    rebuttal: auditForm.rebuttal==="Yes",
    rebuttal_accepted: auditForm.rebuttal==="Yes" ? auditForm.rebuttal_accepted==="Yes" : false,
    duplicate_audit: auditForm.duplicate_audit==="Yes",
    duplicate_audit_id: auditForm.duplicate_audit==="Yes" ? auditForm.duplicate_audit_id.trim() : "",
    request_sent_quality: auditForm.duplicate_audit==="Yes" ? auditForm.request_sent_quality==="Yes" : false,
    duplicate_removed: auditForm.duplicate_audit==="Yes" ? auditForm.duplicate_removed==="Yes" : false,
    notes: auditForm.notes.trim(),
    updated_at: new Date().toISOString()
  };
  if(!currentAuditEditId) row.created_at = new Date().toISOString();

  try {
    if(currentAuditEditId) await sbPatch("audit_tracker","id=eq."+currentAuditEditId,row);
    else await sbPost("audit_tracker",row);
    resetAuditForm();
    await loadAll();
    renderMain();
    notify(wasEditing ? "Audit record updated" : "Audit record added");
  } catch(e){ notify("Error: "+e.message,"err"); }
}

function buildAuditTracker() {
  if(!auditFilter.from) auditFilter.from = firstDayOfMonth();
  if(!auditFilter.to) auditFilter.to = todayStr();
  if(!auditForm.employee) auditForm.employee = currentEmp;
  if(!auditFilter.from_display) auditFilter.from_display = formatMMDDYYYY(auditFilter.from);
  if(!auditFilter.to_display) auditFilter.to_display = formatMMDDYYYY(auditFilter.to);
  if(!auditForm.audit_date_display) auditForm.audit_date_display = formatMMDDYYYY(auditForm.audit_date);

  const filtered = getFilteredAudits();
  const summary = getAuditSummary(filtered);
  const practices = getPracticeAuditSummary(filtered);
  const formEff = calcAuditEfficiency({
    audits_performed:auditForm.audits_performed||0,
    errors_marked:auditForm.errors_marked||0,
    rebuttal:auditForm.rebuttal,
    rebuttal_accepted:auditForm.rebuttal_accepted,
    duplicate_audit:auditForm.duplicate_audit,
    duplicate_removed:auditForm.duplicate_removed
  });

  const tableRows = filtered.length ? filtered.map(a => {
    const eff = calcAuditEfficiency(a);
    return '<tr>'
      +'<td>'+formatMMDDYYYY(a.audit_date)+'</td>'
      +'<td>'+a.employee+'</td>'
      +'<td><div style="font-weight:700;color:#F8FAFC;">'+a.practice_name+'</div><div style="font-size:10px;color:#64748B;">'+(a.notes||"No notes")+'</div></td>'
      +'<td>'+a.audits_performed+'</td>'
      +'<td>'+a.errors_marked+'</td>'
      +'<td>'+yesNoChip(auditYes(a.rebuttal) ? "Yes" : "No")+'</td>'
      +'<td>'+(auditYes(a.rebuttal) ? yesNoChip(auditYes(a.rebuttal_accepted) ? "Yes" : "No") : '<span style="color:#475569;">N/A</span>')+'</td>'
      +'<td><span style="font-weight:800;color:'+uCol(eff)+';">'+eff.toFixed(1)+'%</span></td>'
      +'<td>'+(auditYes(a.duplicate_audit)
        ? '<div>'+yesNoChip("Yes")+'</div><div style="font-size:10px;color:#94A3B8;margin-top:4px;">ID: '+a.duplicate_audit_id+'</div><div style="font-size:10px;color:#64748B;">Quality: '+(auditYes(a.request_sent_quality) ? "Yes" : "No")+' / Removed: '+(auditYes(a.duplicate_removed) ? "Yes" : "No")+'</div>'
        : yesNoChip("No"))+'</td>'
      +'<td><div style="display:flex;gap:6px;">'
        +'<button class="qbtn" onclick="editAudit('+a.id+')">Edit</button>'
        +'<button class="qbtn" onclick="deleteAudit('+a.id+')">Delete</button>'
      +'</div></td>'
    +'</tr>';
  }).join("") : '<tr><td colspan="10" class="empty">No audit records for the selected date range</td></tr>';

  const practiceCards = practices.length ? practices.map(p => {
    const col = uCol(p.stats.efficiency);
    return '<div style="background:#0F172A;border:1px solid #334155;border-radius:10px;padding:12px;">'
      +'<div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start;margin-bottom:8px;">'
        +'<div><div style="font-size:13px;font-weight:700;color:#F8FAFC;">'+p.name+'</div><div style="font-size:10px;color:#64748B;">'+p.count+' audit log'+(p.count!==1?'s':'')+'</div></div>'
        +'<div style="font-size:22px;font-weight:800;color:'+col+';">'+p.stats.efficiency.toFixed(1)+'%</div>'
      +'</div>'
      +'<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;font-size:10px;">'
        +'<div><div style="color:#64748B;">Audits</div><div style="color:#E2E8F0;font-weight:700;">'+p.stats.totalAudits+'</div></div>'
        +'<div><div style="color:#64748B;">Errors</div><div style="color:#EF4444;font-weight:700;">'+p.stats.totalErrors+'</div></div>'
        +'<div><div style="color:#64748B;">Accepted Rebuttals</div><div style="color:#10B981;font-weight:700;">'+p.stats.totalAcceptedRebuttals+'</div></div>'
        +'<div><div style="color:#64748B;">Duplicates Removed</div><div style="color:#A78BFA;font-weight:700;">'+p.stats.duplicatesRemoved+'</div></div>'
      +'</div><div style="margin-top:10px;">'+h(p.stats.efficiency, col)+'</div>'
    +'</div>';
  }).join("") : '<div class="empty">No practice summary available yet</div>';

  return '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px;">'
    +'<div style="font-size:20px;font-weight:800;color:#F8FAFC;">🛡 Audit Tracker</div>'
    +'<div style="font-size:11px;color:#64748B;">Track audits, errors, rebuttals and duplicate requests</div>'
  +'</div>'
  +'<div style="display:grid;grid-template-columns:repeat(5,1fr);gap:10px;margin-bottom:18px;">'
    +'<div class="scard"><div class="sl">Audits</div><div class="sv" style="color:#C084FC;">'+summary.totalAudits+'</div><div class="ss">selected range</div></div>'
    +'<div class="scard"><div class="sl">Errors Marked</div><div class="sv" style="color:#EF4444;">'+summary.totalErrors+'</div><div class="ss">logged issues</div></div>'
    +'<div class="scard"><div class="sl">Accepted Rebuttals</div><div class="sv" style="color:#10B981;">'+summary.totalAcceptedRebuttals+'</div><div class="ss">quality accepted</div></div>'
    +'<div class="scard"><div class="sl">Duplicates</div><div class="sv" style="color:#A78BFA;">'+summary.duplicates+'</div><div class="ss">'+summary.duplicatesRemoved+' removed</div></div>'
    +'<div class="scard"><div class="sl">Efficiency</div><div class="sv" style="color:'+uCol(summary.efficiency)+';">'+summary.efficiency.toFixed(1)+'%</div><div class="ss">practice adjusted</div></div>'
  +'</div>'
  +'<div class="card" style="padding:12px 16px;margin-bottom:12px;">'
    +'<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">'
      +'<input type="text" value="'+auditFilter.search+'" placeholder="Search practice, employee or duplicate ID" oninput="auditFilter.search=this.value;renderMain()" style="flex:1;min-width:220px;background:#0F172A;border:1px solid #334155;border-radius:7px;padding:7px 11px;color:#E2E8F0;font-size:12px;outline:none;"/>'
      +'<select onchange="auditFilter.emp=this.value;renderMain()" style="background:#0F172A;border:1px solid #334155;border-radius:7px;padding:7px 10px;color:#E2E8F0;font-size:12px;outline:none;cursor:pointer;">'
        +'<option value="all"'+(auditFilter.emp==="all"?' selected':'')+'>All Employees</option>'
        +employees.map(e=>'<option value="'+e+'"'+(auditFilter.emp===e?' selected':'')+'>'+e+'</option>').join("")
      +'</select>'
      +buildDateControl(auditFilter.from_display, "updateAuditFilterDisplay('from', this.value)", "commitAuditFilterDate('from')", "audit-filter-from-picker", auditFilter.from, "auditFilter.from=this.value;auditFilter.from_display=formatMMDDYYYY(this.value);renderMain()", todayStr(), "finp")
      +buildDateControl(auditFilter.to_display, "updateAuditFilterDisplay('to', this.value)", "commitAuditFilterDate('to')", "audit-filter-to-picker", auditFilter.to, "auditFilter.to=this.value;auditFilter.to_display=formatMMDDYYYY(this.value);renderMain()", todayStr(), "finp")
      +'<button class="qbtn" onclick="setAuditQuickRange(\'today\')">Today</button>'
      +'<button class="qbtn" onclick="setAuditQuickRange(\'week\')">Week</button>'
      +'<button class="qbtn" onclick="setAuditQuickRange(\'mtd\')">MTD</button>'
      +'<button class="qbtn" onclick="setAuditQuickRange(\'all\')">All</button>'
      +'<button class="qbtn" onclick="openCSVModal(\'audit\')" style="border-color:#10B981;color:#10B981;">Download</button>'
    +'</div>'
  +'</div>'
  +'<div class="two-col">'
    +'<div class="card"><div class="ctitle">'+(currentAuditEditId ? 'Edit Audit Record' : 'Log Audit Record')+'</div>'
      +'<div class="g2">'
        +'<div><label class="flbl" style="margin-top:0">Audit Date</label>'+buildDateControl(auditForm.audit_date_display, "updateAuditFormDateDisplay(this.value)", "commitAuditFormDate()", "audit-form-date-picker", auditForm.audit_date, "auditForm.audit_date=this.value;auditForm.audit_date_display=formatMMDDYYYY(this.value)", todayStr(), "finp")+'</div>'
        +'<div><label class="flbl" style="margin-top:0">Employee</label><select class="fsel" onchange="auditForm.employee=this.value">'+employees.map(e=>'<option value="'+e+'"'+(auditForm.employee===e?' selected':'')+'>'+e+'</option>').join("")+'</select></div>'
      +'</div>'
      +'<label class="flbl">Practice Name</label><input class="finp" value="'+auditForm.practice_name+'" placeholder="Practice / account name" oninput="auditForm.practice_name=this.value"/>'
      +'<div class="g2">'
        +'<div><label class="flbl">No. of Audits Performed</label><input class="finp" type="number" min="1" value="'+auditForm.audits_performed+'" oninput="auditForm.audits_performed=this.value"/></div>'
        +'<div><label class="flbl">No. of Errors Marked</label><input class="finp" type="number" min="0" value="'+auditForm.errors_marked+'" oninput="auditForm.errors_marked=this.value"/></div>'
      +'</div>'
      +'<div class="g2">'
        +'<div><label class="flbl">Any Rebuttal?</label><select class="fsel" onchange="auditForm.rebuttal=this.value; if(this.value===\'No\') auditForm.rebuttal_accepted=\'No\'; renderMain();"><option value="No"'+(auditForm.rebuttal==="No"?' selected':'')+'>No</option><option value="Yes"'+(auditForm.rebuttal==="Yes"?' selected':'')+'>Yes</option></select></div>'
        +'<div><label class="flbl">Rebuttal Accepted?</label><select class="fsel" '+(auditForm.rebuttal==="No"?'disabled ':'')+'onchange="auditForm.rebuttal_accepted=this.value"><option value="No"'+(auditForm.rebuttal_accepted==="No"?' selected':'')+'>No</option><option value="Yes"'+(auditForm.rebuttal_accepted==="Yes"?' selected':'')+'>Yes</option></select></div>'
      +'</div>'
      +'<div class="g2">'
        +'<div><label class="flbl">Duplicate Audit?</label><select class="fsel" onchange="auditForm.duplicate_audit=this.value; if(this.value===\'No\'){auditForm.duplicate_audit_id=\'\';auditForm.request_sent_quality=\'No\';auditForm.duplicate_removed=\'No\';} renderMain();"><option value="No"'+(auditForm.duplicate_audit==="No"?' selected':'')+'>No</option><option value="Yes"'+(auditForm.duplicate_audit==="Yes"?' selected':'')+'>Yes</option></select></div>'
        +'<div><label class="flbl">Efficiency</label><div class="finp" style="display:flex;align-items:center;color:'+uCol(formEff)+';font-weight:800;">'+formEff.toFixed(1)+'%</div></div>'
      +'</div>'
      +(auditForm.duplicate_audit==="Yes"
        ? '<div><label class="flbl">Duplicate Audit ID</label><input class="finp" value="'+auditForm.duplicate_audit_id+'" placeholder="Enter duplicate audit ID" oninput="auditForm.duplicate_audit_id=this.value"/>'
          +'<div class="g2">'
            +'<div><label class="flbl">Request Sent To Quality Team?</label><select class="fsel" onchange="auditForm.request_sent_quality=this.value"><option value="No"'+(auditForm.request_sent_quality==="No"?' selected':'')+'>No</option><option value="Yes"'+(auditForm.request_sent_quality==="Yes"?' selected':'')+'>Yes</option></select></div>'
            +'<div><label class="flbl">Removed By Quality?</label><select class="fsel" onchange="auditForm.duplicate_removed=this.value;renderMain();"><option value="No"'+(auditForm.duplicate_removed==="No"?' selected':'')+'>No</option><option value="Yes"'+(auditForm.duplicate_removed==="Yes"?' selected':'')+'>Yes</option></select></div>'
          +'</div></div>'
        : '')
      +'<label class="flbl">Notes</label><textarea class="finp" rows="3" style="resize:vertical;min-height:70px;" placeholder="Optional notes for the audit, rebuttal or duplicate handling" oninput="auditForm.notes=this.value">'+auditForm.notes+'</textarea>'
      +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px;">'
        +'<button class="modal-cancel" onclick="resetAuditForm();renderMain()">Reset</button>'
        +'<button class="sub-btn" style="margin-top:0;" onclick="saveAuditRecord()">'+(currentAuditEditId ? 'Update Audit Record' : 'Save Audit Record')+'</button>'
      +'</div>'
    +'</div>'
    +'<div class="card"><div class="ctitle">Practice Efficiency</div><div style="display:grid;gap:10px;">'+practiceCards+'</div></div>'
  +'</div>'
  +'<div class="card"><div class="ctitle">Audit Log</div><div style="overflow:auto;">'
    +'<table class="audit-table"><thead><tr><th>Date</th><th>Employee</th><th>Practice</th><th>Audits</th><th>Errors</th><th>Rebuttal</th><th>Accepted</th><th>Efficiency</th><th>Duplicate Tracking</th><th>Actions</th></tr></thead><tbody>'+tableRows+'</tbody></table>'
  +'</div></div>';
}

function setAgendaQuickRange(range) {
  const today = todayStr();
  const latestAgendaDate = (agendaRecords.map(a=>a.meeting_date).sort().slice(-1)[0]) || todayStr();
  if(range==="today") {
    agendaFilter.from = today;
    agendaFilter.to = today;
  } else if(range==="week") {
    const d = new Date();
    const day = d.getDay() || 7;
    d.setDate(d.getDate()-day+1);
    agendaFilter.from = d.toISOString().split("T")[0];
    agendaFilter.to = today;
  } else if(range==="mtd") {
    agendaFilter.from = firstDayOfMonth();
    agendaFilter.to = latestAgendaDate;
  } else if(range==="all") {
    const allDates = agendaRecords.map(a=>a.meeting_date).sort();
    agendaFilter.from = allDates[0] || firstDayOfMonth();
    agendaFilter.to = latestAgendaDate;
  }
  agendaFilter.from_display = formatMMDDYYYY(agendaFilter.from);
  agendaFilter.to_display = formatMMDDYYYY(agendaFilter.to);
  renderMain();
}

function editAgenda(id) {
  const rec = agendaRecords.find(a=>a.id===id); if(!rec) return;
  currentAgendaEditId = id;
  agendaForm = {
    meeting_date: rec.meeting_date,
    meeting_date_display: formatMMDDYYYY(rec.meeting_date),
    employee: rec.employee,
    ca_name: rec.ca_name || "",
    practice_name: rec.practice_name || "",
    agenda_title: rec.agenda_title || "",
    agenda_points: rec.agenda_points || "",
    action_items: rec.action_items || "",
    meeting_status: rec.meeting_status || "Planned",
    screenshots: Array.isArray(rec.screenshots) ? rec.screenshots.slice() : []
  };
  renderMain();
}

async function deleteAgenda(id) {
  if (typeof isAgendaRestricted === "function" && isAgendaRestricted()) {
    return notify("Only Team Lead can modify CA Meeting Agenda.", "warn");
  }
  try {
    await sbDelete("ca_agenda","id=eq."+id);
    if(currentAgendaEditId===id) resetAgendaForm();
    await loadAll();
    renderMain();
    notify("Agenda removed","info");
  } catch(e){ notify("Error: "+e.message,"err"); }
}

async function saveAgendaRecord() {
  if (typeof isAgendaRestricted === "function" && isAgendaRestricted()) {
    return notify("Only Team Lead can modify CA Meeting Agenda.", "warn");
  }
  const wasEditing = !!currentAgendaEditId;
  commitAgendaFormDate();
  if(!agendaForm.meeting_date || !agendaForm.employee || !agendaForm.ca_name.trim() || !agendaForm.agenda_title.trim())
    return notify("Complete meeting date, employee, CA name and agenda title","err");
  if(typeof getEmpRole === "function" && getEmpRole(agendaForm.employee) !== "Team Lead")
    return notify("Only Team Lead members can be assigned to CA Meeting Agenda.","err");

  const row = {
    meeting_date:   agendaForm.meeting_date,
    employee:       agendaForm.employee,
    ca_name:        agendaForm.ca_name.trim(),
    practice_name:  agendaForm.practice_name.trim(),
    agenda_title:   agendaForm.agenda_title.trim(),
    agenda_points:  agendaForm.agenda_points.trim(),
    action_items:   agendaForm.action_items.trim(),
    meeting_status: agendaForm.meeting_status,
    screenshots:    Array.isArray(agendaForm.screenshots) ? agendaForm.screenshots : [],
    updated_at:     new Date().toISOString()
  };

  try {
    if(currentAgendaEditId) await sbPatch("ca_agenda","id=eq."+currentAgendaEditId, row);
    else await sbPost("ca_agenda", row);

    if (wasEditing) {
      // Editing a specific issue — full reset.
      resetAgendaForm();
    } else {
      // Adding a new issue — keep meeting context (date / CA / practice /
      // employee) so the next issue for the same CA is one click away.
      const keep = {
        meeting_date: agendaForm.meeting_date,
        meeting_date_display: agendaForm.meeting_date_display,
        employee: agendaForm.employee,
        ca_name: agendaForm.ca_name.trim(),
        practice_name: agendaForm.practice_name.trim()
      };
      currentAgendaEditId = "";
      agendaForm = Object.assign(blankAgendaForm(), keep);
    }

    await loadAll();
    renderMain();
    notify(wasEditing ? "Agenda updated" : "Issue saved — CA & date kept for next issue");
  } catch(e){ notify("Error: "+e.message,"err"); }
}

async function runAgendaWordDownload() {
  const filtered = getFilteredAgendas();
  if (!filtered.length) return notify("No agenda records in selected range", "err");

  if (typeof JSZip === "undefined") {
    return notify("Document library not loaded yet — refresh and retry", "err");
  }

  const label = (agendaFilter.emp !== "all" ? agendaFilter.emp + "_" : "")
    + ((agendaFilter.from || "all") + "_" + (agendaFilter.to || "all")).replace(/[^\w-]/g, "_");

  notify("Building Word document…");

  // ── XML helpers ────────────────────────────────────────────────────────
  function xmlEsc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&apos;");
  }

  function getImageDims(dataUrl) {
    return new Promise(function(resolve, reject) {
      const im = new Image();
      im.onload = function() { resolve({ w: im.naturalWidth, h: im.naturalHeight }); };
      im.onerror = function() { reject(new Error("Image decode failed")); };
      im.src = dataUrl;
    });
  }

  // Build a paragraph with optional run + paragraph properties.
  // opts: { bold, italic, size (pt), color (hex without #), caps,
  //         before, after (twentieths of a point),
  //         shading (fill hex), borderLeft (hex) }
  function para(text, opts) {
    opts = opts || {};
    let rPr = "";
    if (opts.bold || opts.italic || opts.size || opts.color || opts.caps) {
      rPr = "<w:rPr>"
        + (opts.bold ? "<w:b/>" : "")
        + (opts.italic ? "<w:i/>" : "")
        + (opts.size ? '<w:sz w:val="' + (opts.size * 2) + '"/>' : "")
        + (opts.color ? '<w:color w:val="' + opts.color + '"/>' : "")
        + (opts.caps ? "<w:caps/>" : "")
        + "</w:rPr>";
    }
    let pPr = "";
    const pParts = [];
    if (opts.before != null || opts.after != null) {
      pParts.push('<w:spacing w:before="' + (opts.before || 0) + '" w:after="' + (opts.after || 0) + '"/>');
    }
    if (opts.shading) {
      pParts.push('<w:shd w:val="clear" w:color="auto" w:fill="' + opts.shading + '"/>');
    }
    if (opts.borderLeft) {
      pParts.push('<w:pBdr><w:left w:val="single" w:sz="24" w:space="6" w:color="' + opts.borderLeft + '"/></w:pBdr>');
    }
    if (pParts.length) pPr = "<w:pPr>" + pParts.join("") + "</w:pPr>";

    // Multi-line: split on newlines and emit <w:br/> between segments.
    const lines = String(text || "").split(/\r?\n/);
    let content = "";
    for (let i = 0; i < lines.length; i++) {
      if (i > 0) content += "<w:br/>";
      content += '<w:t xml:space="preserve">' + xmlEsc(lines[i]) + "</w:t>";
    }
    return "<w:p>" + pPr + "<w:r>" + rPr + content + "</w:r></w:p>";
  }

  // Inline drawing paragraph for an embedded image.
  function imagePara(rId, picId, emuW, emuH) {
    return '<w:p><w:pPr><w:spacing w:before="120" w:after="60"/></w:pPr><w:r><w:drawing>'
      + '<wp:inline distT="0" distB="0" distL="0" distR="0">'
        + '<wp:extent cx="' + emuW + '" cy="' + emuH + '"/>'
        + '<wp:effectExtent l="0" t="0" r="0" b="0"/>'
        + '<wp:docPr id="' + picId + '" name="Picture ' + picId + '"/>'
        + '<wp:cNvGraphicFramePr>'
          + '<a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1"/>'
        + '</wp:cNvGraphicFramePr>'
        + '<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">'
          + '<a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">'
            + '<pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">'
              + '<pic:nvPicPr><pic:cNvPr id="' + picId + '" name="Picture ' + picId + '"/><pic:cNvPicPr/></pic:nvPicPr>'
              + '<pic:blipFill><a:blip r:embed="' + rId + '"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>'
              + '<pic:spPr>'
                + '<a:xfrm><a:off x="0" y="0"/><a:ext cx="' + emuW + '" cy="' + emuH + '"/></a:xfrm>'
                + '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>'
              + '</pic:spPr>'
            + '</pic:pic>'
          + '</a:graphicData>'
        + '</a:graphic>'
      + '</wp:inline>'
      + '</w:drawing></w:r></w:p>';
  }

  // ── Group filtered agendas by date, preserving filtered-array index ──
  // Group by (date, CA name) so each meeting block in the document shows
  // one CA heading with all of that CA's issues for that date inside it.
  const caKey = function(a) { return (a.ca_name || "(Unknown CA)").trim(); };
  const filteredWithIdx = filtered.map(function(a, idx) { return { a: a, idx: idx }; });
  const byDateCA = {};
  filteredWithIdx.forEach(function(f) {
    const d = f.a.meeting_date;
    const k = caKey(f.a);
    if (!byDateCA[d]) byDateCA[d] = {};
    if (!byDateCA[d][k]) byDateCA[d][k] = [];
    byDateCA[d][k].push(f);
  });
  const dates = Object.keys(byDateCA).sort();

  // ── Pre-process all screenshots: decode dimensions, prepare manifest ──
  // Each item: { rId, picId, ext, base64, emuW, emuH, caption, key }
  // Max display width ~5.7 inches (fits inside 6.5" content area on Letter w/ 1" margins).
  const MAX_EMU_W = 5500000;
  const MAX_EMU_H = 6400000; // ~7 inches — leaves room for caption on same page
  const PX_TO_EMU = 9525; // 96 DPI assumption for display sizing
  const imageManifest = [];
  let imgCounter = 0;

  try {
    for (let i = 0; i < filtered.length; i++) {
      const a = filtered[i];
      if (!Array.isArray(a.screenshots) || !a.screenshots.length) continue;
      for (let j = 0; j < a.screenshots.length; j++) {
        const s = a.screenshots[j];
        if (!s || !s.data) continue;
        const m = /^data:image\/([\w+\-.]+);base64,(.+)$/i.exec(String(s.data).trim());
        if (!m) continue;
        let ext = m[1].toLowerCase();
        if (ext === "jpg") ext = "jpeg";
        const dims = await getImageDims(s.data);
        let emuW = dims.w * PX_TO_EMU;
        let emuH = dims.h * PX_TO_EMU;
        // Scale down to fit within both width AND height caps, preserving aspect.
        const scaleW = emuW > MAX_EMU_W ? MAX_EMU_W / emuW : 1;
        const scaleH = emuH > MAX_EMU_H ? MAX_EMU_H / emuH : 1;
        const scale = Math.min(scaleW, scaleH);
        emuW = Math.round(emuW * scale);
        emuH = Math.round(emuH * scale);
        imgCounter++;
        imageManifest.push({
          rId: "rId" + (100 + imgCounter),
          picId: imgCounter,
          ext: ext,
          base64: m[2],
          emuW: Math.round(emuW),
          emuH: Math.round(emuH),
          caption: s.caption || "",
          key: i + ":" + j
        });
      }
    }
  } catch (err) {
    return notify("Image processing failed: " + err.message, "err");
  }

  const imgByKey = {};
  imageManifest.forEach(function(im) { imgByKey[im.key] = im; });

  // ── Build the document body ───────────────────────────────────────────
  let body = "";

  body += para("CA Meeting Agenda", { bold: true, size: 22, color: "0F172A", after: 120 });
  body += para(
    "Generated for " + (agendaFilter.emp === "all" ? "All Employees" : agendaFilter.emp)
      + "  |  Date range: " + (formatMMDDYYYY(agendaFilter.from || "") || "All")
      + " to " + (formatMMDDYYYY(agendaFilter.to || "") || "All"),
    { size: 10, color: "64748B", italic: true, after: 240 }
  );

  const statusColors = { Planned: "C2410C", Completed: "047857", Rescheduled: "7C3AED" };

  dates.forEach(function(date) {
    body += para(formatMMDDYYYY(date), {
      bold: true, size: 14, color: "0F766E",
      before: 240, after: 120,
      shading: "ECFEFF", borderLeft: "14B8A6"
    });

    const caNames = Object.keys(byDateCA[date]).sort();
    caNames.forEach(function(caName) {
      const issues = byDateCA[date][caName].slice().sort(function(x, y) {
        return (x.a.id || 0) - (y.a.id || 0);
      });
      const firstA = issues[0].a;
      // Collect distinct practices and owners in this group.
      const practices = [];
      const owners = [];
      issues.forEach(function(it) {
        const pn = (it.a.practice_name || "").trim();
        if (pn && practices.indexOf(pn) === -1) practices.push(pn);
        if (it.a.employee && owners.indexOf(it.a.employee) === -1) owners.push(it.a.employee);
      });
      const singlePractice = practices.length === 1 ? practices[0] : "";

      // CA meeting header (one per CA per date).
      // If all issues share one practice, show it here. If multiple, label as such
      // and each issue below prints its own practice name.
      const headerPractice = singlePractice
        ? "    —    " + singlePractice
        : (practices.length > 1 ? "    —    Multiple practices" : "");
      body += para(caName + headerPractice, {
        bold: true, size: 13, color: "0F172A", before: 180, after: 40
      });
      body += para("Owner: " + owners.join(", ") + (issues.length > 1 ? "    |    " + issues.length + " issues to discuss" : ""), {
        size: 10, color: "475569", after: 100
      });

      issues.forEach(function(it, iIdx) {
        const a = it.a;
        const fIdx = it.idx;

        // Issue label header — always shown so the document is self-explanatory.
        body += para("ISSUE " + (iIdx + 1) + " of " + issues.length, {
          bold: true, size: 9, color: "64748B", caps: true, before: (iIdx > 0 ? 120 : 60), after: 30
        });

        // Per-issue practice name — always show when this group spans multiple
        // practices, so no practice gets lost under a shared CA header.
        if (!singlePractice && a.practice_name && a.practice_name.trim()) {
          body += para("Practice: " + a.practice_name.trim(), {
            bold: true, size: 10, color: "0F766E", after: 40
          });
        }

        // Issue title
        body += para(a.agenda_title || "(Untitled)", {
          bold: true, size: 12, color: "0F172A", after: 30
        });

        // Status (per issue, since each issue can have its own status)
        const status = a.meeting_status || "Planned";
        body += para("Status: " + status, {
          bold: true, size: 9, caps: true,
          color: statusColors[status] || "475569",
          after: 80
        });

        if (a.agenda_points && a.agenda_points.trim()) {
          body += para("AGENDA POINTS", { bold: true, size: 9, color: "64748B", caps: true, after: 30 });
          body += para(a.agenda_points, { size: 11, color: "1F2937", after: 100 });
        }

        if (a.action_items && a.action_items.trim()) {
          body += para("ACTION ITEMS", { bold: true, size: 9, color: "64748B", caps: true, after: 30 });
          body += para(a.action_items, { size: 11, color: "1F2937", after: 100 });
        }

        if (Array.isArray(a.screenshots) && a.screenshots.length) {
          body += para("ATTACHED SCREENSHOTS", { bold: true, size: 9, color: "64748B", caps: true, after: 30 });
          for (let sIdx = 0; sIdx < a.screenshots.length; sIdx++) {
            const im = imgByKey[fIdx + ":" + sIdx];
            if (!im) continue;
            body += imagePara(im.rId, im.picId, im.emuW, im.emuH);
            if (im.caption) {
              body += para(im.caption, { italic: true, size: 9, color: "64748B", after: 100 });
            }
          }
        }
      });

      body += para("", { after: 160 });  // spacing between CA meeting blocks
    });
  });

  // ── Build the XML parts ───────────────────────────────────────────────
  const documentXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
    + '<w:document '
      + 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" '
      + 'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" '
      + 'xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" '
      + 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" '
      + 'xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">'
    + '<w:body>' + body
    + '<w:sectPr>'
      + '<w:pgSz w:w="12240" w:h="15840"/>'
      + '<w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="720" w:footer="720" w:gutter="0"/>'
    + '</w:sectPr>'
    + '</w:body></w:document>';

  let docRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
    + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">';
  imageManifest.forEach(function(im) {
    docRels += '<Relationship Id="' + im.rId + '" '
      + 'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" '
      + 'Target="media/image' + im.picId + '.' + im.ext + '"/>';
  });
  docRels += '</Relationships>';

  const exts = {};
  imageManifest.forEach(function(im) { exts[im.ext] = true; });
  let contentTypes = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
    + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
    + '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
    + '<Default Extension="xml" ContentType="application/xml"/>';
  Object.keys(exts).forEach(function(ext) {
    let ct = "image/" + ext;
    if (ext === "jpg" || ext === "jpeg") ct = "image/jpeg";
    else if (ext === "png") ct = "image/png";
    else if (ext === "gif") ct = "image/gif";
    else if (ext === "bmp") ct = "image/bmp";
    contentTypes += '<Default Extension="' + ext + '" ContentType="' + ct + '"/>';
  });
  contentTypes += '<Override PartName="/word/document.xml" '
    + 'ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>'
    + '</Types>';

  const rootRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
    + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
    + '<Relationship Id="rId1" '
      + 'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" '
      + 'Target="word/document.xml"/>'
    + '</Relationships>';

  // ── Assemble ZIP package ──────────────────────────────────────────────
  try {
    const zip = new JSZip();
    zip.file("[Content_Types].xml", contentTypes);
    zip.folder("_rels").file(".rels", rootRels);
    const wordFolder = zip.folder("word");
    wordFolder.file("document.xml", documentXml);
    wordFolder.folder("_rels").file("document.xml.rels", docRels);
    if (imageManifest.length) {
      const media = wordFolder.folder("media");
      imageManifest.forEach(function(im) {
        media.file("image" + im.picId + "." + im.ext, im.base64, { base64: true });
      });
    }
    const blob = await zip.generateAsync({
      type: "blob",
      mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    });
    const url = URL.createObjectURL(blob);
    const aEl = document.createElement("a");
    aEl.href = url;
    aEl.download = "TeamEGO_CA_Agenda_" + label + ".docx";
    document.body.appendChild(aEl);
    aEl.click();
    document.body.removeChild(aEl);
    setTimeout(function() { URL.revokeObjectURL(url); }, 2000);
    notify("CA agenda document downloaded — Google Drive ready");
  } catch (err) {
    notify("Document build failed: " + err.message, "err");
  }
}

function getAgendaTeamLeads() {
  return employees.filter(e => typeof getEmpRole === "function" && getEmpRole(e) === "Team Lead");
}
function isAgendaRestricted() {
  if (!currentEmp) return false;
  return typeof getEmpRole === "function" && getEmpRole(currentEmp) === "Associate";
}
function buildAgendaRestrictedCard() {
  return '<div class="card" style="text-align:center;padding:48px 24px;border:1px solid #EF444444;background:#1E293B;">'
    + '<div style="font-size:38px;margin-bottom:10px;">🔒</div>'
    + '<div style="font-size:16px;font-weight:800;color:#F8FAFC;margin-bottom:6px;">CA Meeting Agenda — Restricted Access</div>'
    + '<div style="font-size:12px;color:#94A3B8;max-width:420px;margin:0 auto 14px;line-height:1.5;">'
      + 'Only <strong style="color:#60A5FA;">Team Lead</strong> (or Manager) can access and manage CA Meeting Agenda items. '
      + 'You are currently viewing as <strong style="color:#F59E0B;">' + htmlSafe(currentEmp || "Associate") + ' (Associate)</strong>.'
    + '</div>'
    + '<button class="qbtn" onclick="switchTeamLeadSubView(\'pf\')" style="padding:8px 16px;">Go to Practice Finding Tracker →</button>'
  + '</div>';
}
function buildAgendaTracker() {
  if (isAgendaRestricted()) return buildAgendaRestrictedCard();
  const teamLeads = getAgendaTeamLeads();
  if(!agendaFilter.from) agendaFilter.from = firstDayOfMonth();
  if(!agendaFilter.to) agendaFilter.to = todayStr();
  if(!agendaForm.employee || !teamLeads.includes(agendaForm.employee)) {
    agendaForm.employee = teamLeads[0] || "";
  }
  if(agendaFilter.emp !== "all" && !teamLeads.includes(agendaFilter.emp)) {
    agendaFilter.emp = "all";
  }
  if(!agendaFilter.from_display) agendaFilter.from_display = formatMMDDYYYY(agendaFilter.from);
  if(!agendaFilter.to_display) agendaFilter.to_display = formatMMDDYYYY(agendaFilter.to);
  if(!agendaForm.meeting_date_display) agendaForm.meeting_date_display = formatMMDDYYYY(agendaForm.meeting_date);

  const filtered = getFilteredAgendas();
  const planned = filtered.filter(a=>a.meeting_status==="Planned").length;
  const completed = filtered.filter(a=>a.meeting_status==="Completed").length;
  const total = filtered.length;
  // Group by (date, CA name) so multiple issues for the same CA on the same
  // date appear together as one meeting block with stacked issues inside.
  const caKey = a => (a.ca_name || "(Unknown CA)").trim();
  const byDate = {};
  filtered.forEach(a => {
    if (!byDate[a.meeting_date]) byDate[a.meeting_date] = {};
    const k = caKey(a);
    if (!byDate[a.meeting_date][k]) byDate[a.meeting_date][k] = [];
    byDate[a.meeting_date][k].push(a);
  });

  const calendarCards = Object.keys(byDate).sort().map(date => {
    const caNames = Object.keys(byDate[date]).sort();
    const caBlocks = caNames.map(ca => {
      const issues = byDate[date][ca].slice().sort((x, y) => (x.id || 0) - (y.id || 0));
      const practiceList = Array.from(new Set(issues.map(i => (i.practice_name || "").trim()).filter(Boolean)));
      const singlePractice = practiceList.length === 1 ? practiceList[0] : "";
      const ownerSet = Array.from(new Set(issues.map(i => i.employee).filter(Boolean)));

      const issueRows = issues.map((a, idx) =>
        '<div style="background:#0F172A;border:1px solid #1F2D3D;border-radius:8px;padding:9px 11px;margin-top:'+(idx===0?'0':'6px')+';">'
          +'<div style="display:flex;align-items:flex-start;gap:8px;">'
            +'<div style="flex:1;min-width:0;">'
              +'<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">'
                +'<span style="font-size:9px;font-weight:700;color:#64748B;letter-spacing:.06em;">ISSUE '+(idx+1)+' / '+issues.length+'</span>'
                +'<span class="cbadge" style="background:'+(a.meeting_status==="Completed"?'#10B98122;color:#10B981':(a.meeting_status==="Rescheduled"?'#A78BFA22;color:#A78BFA':'#F59E0B22;color:#F59E0B'))+';font-size:9px;">'+(a.meeting_status||"Planned")+'</span>'
                +((!singlePractice && (a.practice_name||"").trim())?'<span class="jbadge" style="background:#0F766E22;color:#5EEAD4;">'+htmlSafe(a.practice_name.trim())+'</span>':"")
              +'</div>'
              +'<div style="font-size:12px;color:#E2E8F0;margin-top:5px;font-weight:700;">'+htmlSafe(a.agenda_title||"(Untitled)")+'</div>'
              +(a.agenda_points?'<div style="font-size:10px;color:#94A3B8;margin-top:4px;line-height:1.5;white-space:pre-wrap;">'+htmlSafe(a.agenda_points)+'</div>':"")
              +(a.action_items?'<div style="font-size:10px;color:#64748B;margin-top:4px;"><strong style=\"color:#94A3B8;\">Action:</strong> '+htmlSafe(a.action_items)+'</div>':"")
              +((Array.isArray(a.screenshots)&&a.screenshots.length)?'<div style="font-size:9px;color:#5EEAD4;margin-top:4px;">📎 '+a.screenshots.length+' screenshot'+(a.screenshots.length>1?'s':'')+' attached</div>':"")
            +'</div>'
            +'<div style="display:flex;gap:6px;flex-shrink:0;">'
              +'<button class="qbtn" onclick="editAgenda('+a.id+')">Edit</button>'
              +'<button class="qbtn" onclick="deleteAgenda('+a.id+')">Delete</button>'
            +'</div>'
          +'</div>'
        +'</div>'
      ).join("");

      const headerPracticeBadge = singlePractice
        ? '<span class="jbadge">'+htmlSafe(singlePractice)+'</span>'
        : (practiceList.length > 1 ? '<span class="jbadge" style="background:#33415555;color:#94A3B8;">Multiple practices</span>' : "");

      return '<div style="background:#0C1422;border:1px solid #1E293B;border-radius:10px;padding:11px 13px;margin-bottom:10px;">'
        +'<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">'
          +'<span style="font-size:13px;font-weight:800;color:#5EEAD4;">'+htmlSafe(ca)+'</span>'
          +headerPracticeBadge
          +'<span style="font-size:10px;color:#64748B;">· '+issues.length+' issue'+(issues.length>1?'s':'')+'</span>'
          +(ownerSet.length?'<span style="font-size:9px;color:#475569;margin-left:auto;">Owner: '+htmlSafe(ownerSet.join(", "))+'</span>':"")
        +'</div>'
        +issueRows
      +'</div>';
    }).join("");

    return '<div class="card"><div class="ctitle" style="margin-bottom:10px;">'+formatMMDDYYYY(date)+'</div>'+caBlocks+'</div>';
  }).join("") || '<div class="card"><div class="empty">No CA agendas in the selected range</div></div>';

  return '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px;">'
    +'<div style="font-size:20px;font-weight:800;color:#F8FAFC;">🗓 CA Meeting Agenda</div>'
    +'<div style="font-size:11px;color:#64748B;">Plan meetings, agenda points and action items calendar wise</div>'
  +'</div>'
  +'<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:18px;">'
    +'<div class="scard"><div class="sl">Meetings</div><div class="sv" style="color:#14B8A6;">'+total+'</div><div class="ss">selected range</div></div>'
    +'<div class="scard"><div class="sl">Planned</div><div class="sv" style="color:#F59E0B;">'+planned+'</div><div class="ss">upcoming discussions</div></div>'
    +'<div class="scard"><div class="sl">Completed</div><div class="sv" style="color:#10B981;">'+completed+'</div><div class="ss">closed meetings</div></div>'
  +'</div>'
  +'<div class="card" style="padding:12px 16px;margin-bottom:12px;">'
    +'<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">'
      +'<input type="text" value="'+agendaFilter.search+'" placeholder="Search CA, practice or agenda topic" oninput="agendaFilter.search=this.value;renderMain()" style="flex:1;min-width:220px;background:#0F172A;border:1px solid #334155;border-radius:7px;padding:7px 11px;color:#E2E8F0;font-size:12px;outline:none;"/>'
      +'<select onchange="agendaFilter.emp=this.value;renderMain()" style="background:#0F172A;border:1px solid #334155;border-radius:7px;padding:7px 10px;color:#E2E8F0;font-size:12px;outline:none;cursor:pointer;">'
        +'<option value="all"'+(agendaFilter.emp==="all"?' selected':'')+'>All Team Leads</option>'
        +teamLeads.map(e=>'<option value="'+htmlSafe(e)+'"'+(agendaFilter.emp===e?' selected':'')+'>'+htmlSafe(e)+'</option>').join("")
      +'</select>'
      +'<div style="display:flex;align-items:center;gap:6px;background:#0F172A;border:1px solid #334155;border-radius:7px;padding:0 8px;">'
        +'<span style="font-size:12px;color:#94A3B8;">📅</span>'
        +'<input type="date" value="'+agendaFilter.from+'" onchange="agendaFilter.from=this.value;agendaFilter.from_display=formatMMDDYYYY(this.value);renderMain()" style="background:transparent;border:none;padding:7px 0;color:#E2E8F0;font-size:12px;outline:none;min-width:130px;"/>'
      +'</div>'
      +'<div style="display:flex;align-items:center;gap:6px;background:#0F172A;border:1px solid #334155;border-radius:7px;padding:0 8px;">'
        +'<span style="font-size:12px;color:#94A3B8;">📅</span>'
        +'<input type="date" value="'+agendaFilter.to+'" onchange="agendaFilter.to=this.value;agendaFilter.to_display=formatMMDDYYYY(this.value);renderMain()" style="background:transparent;border:none;padding:7px 0;color:#E2E8F0;font-size:12px;outline:none;min-width:130px;"/>'
      +'</div>'
      +'<button class="qbtn" onclick="setAgendaQuickRange(\'today\')">Today</button>'
      +'<button class="qbtn" onclick="setAgendaQuickRange(\'week\')">Week</button>'
      +'<button class="qbtn" onclick="setAgendaQuickRange(\'mtd\')">MTD</button>'
      +'<button class="qbtn" onclick="setAgendaQuickRange(\'all\')">All</button>'
      +'<button class="qbtn" onclick="openCSVModal(\'agenda\')" style="border-color:#10B981;color:#10B981;">CSV</button>'
      +'<button class="qbtn" onclick="runAgendaWordDownload()" style="border-color:#14B8A6;color:#5EEAD4;">Word</button>'
    +'</div>'
  +'</div>'
  +'<div class="two-col">'
    +'<div class="card"><div class="ctitle">'+(currentAgendaEditId ? 'Edit CA Agenda' : 'Log CA Agenda')+'</div>'
      +((!currentAgendaEditId && agendaForm.meeting_date && agendaForm.ca_name.trim() && agendaRecords.some(function(r){
        return r.meeting_date === agendaForm.meeting_date
          && (r.ca_name||"").trim().toLowerCase() === agendaForm.ca_name.trim().toLowerCase();
      }))
        ? '<div style="background:#0F172A;border:1px dashed #14B8A6;border-radius:8px;padding:8px 12px;margin-bottom:12px;font-size:11px;color:#5EEAD4;line-height:1.5;">Adding another issue for <strong>'+htmlSafe(agendaForm.ca_name)+'</strong> on '+htmlSafe(formatMMDDYYYY(agendaForm.meeting_date))+'. It will be grouped under the same agenda. Click <em style="color:#94A3B8;">Reset</em> below to start fresh.</div>'
        : '')
      +'<div class="g2">'
        +'<div><label class="flbl" style="margin-top:0">Meeting Date</label><div style="display:flex;align-items:center;gap:10px;background:linear-gradient(180deg,#101926 0%,#0C1520 100%);border:1px solid #334155;border-radius:10px;padding:0 12px;min-height:44px;"><span style="font-size:14px;color:#5EEAD4;">📅</span><input class="finp" type="date" value="'+agendaForm.meeting_date+'" onchange="agendaForm.meeting_date=this.value;agendaForm.meeting_date_display=formatMMDDYYYY(this.value)" style="background:transparent;border:none;padding:10px 0;color:#E2E8F0;font-size:13px;outline:none;min-width:170px;"/><span style="margin-left:auto;font-size:10px;color:#64748B;white-space:nowrap;">Use calendar to select</span></div></div>'
        +'<div><label class="flbl" style="margin-top:0">Team Lead</label><select class="fsel" onchange="agendaForm.employee=this.value">'+(teamLeads.length ? teamLeads.map(e=>'<option value="'+htmlSafe(e)+'"'+(agendaForm.employee===e?' selected':'')+'>'+htmlSafe(e)+'</option>').join("") : '<option value="">No Team Leads added</option>')+'</select></div>'
      +'</div>'
      +'<div class="g2">'
        +'<div><label class="flbl">CA Name</label><input class="finp" value="'+agendaForm.ca_name+'" placeholder="Client advisor name" oninput="agendaForm.ca_name=this.value"/></div>'
        +'<div><label class="flbl">Practice Name</label><input class="finp" value="'+agendaForm.practice_name+'" placeholder="Practice or account" oninput="agendaForm.practice_name=this.value"/></div>'
      +'</div>'
      +'<label class="flbl">Agenda Title</label><input class="finp" value="'+agendaForm.agenda_title+'" placeholder="Main subject for the CA meeting" oninput="agendaForm.agenda_title=this.value"/>'
      +'<label class="flbl">Agenda Points</label><textarea class="finp" rows="4" style="resize:vertical;min-height:90px;" placeholder="Bullet-style discussion points for the meeting" oninput="agendaForm.agenda_points=this.value">'+agendaForm.agenda_points+'</textarea>'
      +'<label class="flbl">Action Items</label><textarea class="finp" rows="3" style="resize:vertical;min-height:70px;" placeholder="Follow-ups, ownership, due notes" oninput="agendaForm.action_items=this.value">'+agendaForm.action_items+'</textarea>'
      +'<label class="flbl">Screenshots / Snippets</label>'
      +'<div style="background:#0F172A;border:1px dashed #334155;border-radius:10px;padding:12px;">'
        +'<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:'+((Array.isArray(agendaForm.screenshots)&&agendaForm.screenshots.length)?"10px":"0")+';">'
          +'<input type="file" id="agenda-image-picker" accept="image/*" multiple style="display:none;" onchange="handleAgendaImageFiles(this.files); this.value=\'\';"/>'
          +'<button class="qbtn" style="border-color:#14B8A6;color:#5EEAD4;" onclick="triggerAgendaImagePicker()">\ud83d\udcce Attach image</button>'
          +'<span style="font-size:11px;color:#94A3B8;">or press <strong style=\"color:#5EEAD4;\">Ctrl + V</strong> to paste a screenshot (Win + Shift + S \u2192 Ctrl + V)</span>'
          +'<span style="font-size:10px;color:#64748B;margin-left:auto;">'+(Array.isArray(agendaForm.screenshots)?agendaForm.screenshots.length:0)+' / 8</span>'
        +'</div>'
        +((Array.isArray(agendaForm.screenshots)&&agendaForm.screenshots.length)
          ? '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;">'
            +agendaForm.screenshots.map(function(s,idx){return '<div style="background:#101926;border:1px solid #334155;border-radius:8px;padding:6px;position:relative;"><img src="'+s.data+'" alt="screenshot" style="width:100%;height:90px;object-fit:cover;border-radius:5px;display:block;background:#fff;"/><button onclick="removeAgendaScreenshot('+idx+')" title="Remove" style="position:absolute;top:4px;right:4px;background:#0F172AEE;border:1px solid #475569;color:#FCA5A5;font-size:11px;line-height:1;width:22px;height:22px;border-radius:50%;cursor:pointer;font-weight:700;">\u00d7</button><input value="'+htmlSafe(s.caption||"")+'" placeholder="Caption (optional)" oninput="updateAgendaScreenshotCaption('+idx+', this.value)" style="width:100%;margin-top:6px;background:#0F172A;border:1px solid #334155;border-radius:5px;padding:5px 7px;color:#E2E8F0;font-size:10px;outline:none;box-sizing:border-box;"/></div>';}).join("")
            +'</div>'
          : '<div style="font-size:11px;color:#64748B;text-align:center;padding:6px 0;">No screenshots attached yet</div>')
      +'</div>'
      +'<label class="flbl">Meeting Status</label><select class="fsel" onchange="agendaForm.meeting_status=this.value"><option value="Planned"'+(agendaForm.meeting_status==="Planned"?' selected':'')+'>Planned</option><option value="Completed"'+(agendaForm.meeting_status==="Completed"?' selected':'')+'>Completed</option><option value="Rescheduled"'+(agendaForm.meeting_status==="Rescheduled"?' selected':'')+'>Rescheduled</option></select>'
      +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px;">'
        +'<button class="modal-cancel" onclick="resetAgendaForm();renderMain()">Reset</button>'
        +'<button class="sub-btn" style="margin-top:0;" onclick="saveAgendaRecord()">'+(currentAgendaEditId ? 'Update Agenda' : 'Save Agenda')+'</button>'
      +'</div>'
    +'</div>'
    +'<div>'+calendarCards+'</div>'
  +'</div>';
}


