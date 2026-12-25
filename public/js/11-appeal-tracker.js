// ── APPEAL TRACKER ─────────────────────────────────
// SQL to create table in Supabase:
//   CREATE TABLE appeals (
//     id              bigint generated always as identity primary key,
//     appeal_date     date not null,
//     employee        text not null,
//     practice_name   text,
//     ca_name         text,
//     claim_id        text,
//     payer           text,
//     denial_code     text,
//     denial_reason   text,
//     appeal_type     text default 'First Level',
//     appeal_method   text default 'Portal',
//     appeal_deadline date,
//     appeal_amount   numeric,
//     jira_created    boolean default false,
//     jira_number     text,
//     status          text default 'Pending',
//     outcome_notes   text,
//     created_at      timestamptz default now(),
//     updated_at      timestamptz default now()
//   );
//   GRANT ALL ON TABLE appeals TO anon, authenticated;
//   GRANT USAGE, SELECT ON SEQUENCE appeals_id_seq TO anon, authenticated;
//   ALTER TABLE appeals DISABLE ROW LEVEL SECURITY;

const APPEAL_STATUSES = [
  { id:"Pending",           color:"#F59E0B", bg:"#F59E0B22" },
  { id:"Approved",          color:"#10B981", bg:"#10B98122" },
  { id:"Partially Approved",color:"#06B6D4", bg:"#06B6D422" },
  { id:"Denied",            color:"#EF4444", bg:"#EF444422" },
  { id:"Withdrawn",         color:"#6B7280", bg:"#6B728022" }
];
const APPEAL_TYPES   = ["First Level","Second Level","External/IRO","Peer-to-Peer","Re-determination","Reconsideration"];
const APPEAL_METHODS = ["Portal","Fax","Mail","Phone","Online"];

function appealStatusChip(status) {
  const s = APPEAL_STATUSES.find(x=>x.id===status)||{color:"#64748B",bg:"#64748B22"};
  return '<span class="chip" style="background:'+s.bg+';color:'+s.color+';">'+status+'</span>';
}

function getFilteredAppeals() {
  return appealRecords.filter(a => {
    if(appealFilter.emp!=="all"    && a.employee!==appealFilter.emp)   return false;
    if(appealFilter.status!=="all" && a.status!==appealFilter.status)  return false;
    if(appealFilter.from && a.appeal_date < appealFilter.from)         return false;
    if(appealFilter.to   && a.appeal_date > appealFilter.to)           return false;
    if(appealFilter.search) {
      const q = appealFilter.search.toLowerCase();
      return (a.practice_name||"").toLowerCase().includes(q)
        || (a.ca_name||"").toLowerCase().includes(q)
        || (a.claim_id||"").toLowerCase().includes(q)
        || (a.payer||"").toLowerCase().includes(q)
        || (a.denial_code||"").toLowerCase().includes(q)
        || (a.denial_reason||"").toLowerCase().includes(q)
        || (a.outcome_notes||"").toLowerCase().includes(q);
    }
    return true;
  }).sort((a,b)=>b.appeal_date.localeCompare(a.appeal_date)||(b.created_at||"").localeCompare(a.created_at||""));
}

function setAppealQuickRange(range) {
  const today = todayStr();
  if(range==="today")     { appealFilter.from=today; appealFilter.to=today; }
  else if(range==="week") { const d=new Date(); const day=d.getDay()||7; d.setDate(d.getDate()-day+1); appealFilter.from=d.toISOString().split("T")[0]; appealFilter.to=today; }
  else if(range==="mtd")  { appealFilter.from=firstDayOfMonth(); appealFilter.to=today; }
  else if(range==="all")  { const allD=appealRecords.map(a=>a.appeal_date).sort(); appealFilter.from=allD[0]||firstDayOfMonth(); appealFilter.to=today; }
  appealFilter.from_display = formatMMDDYYYY(appealFilter.from);
  appealFilter.to_display   = formatMMDDYYYY(appealFilter.to);
  renderMain();
}

function editAppeal(id) {
  const rec = appealRecords.find(a=>a.id===id); if(!rec) return;
  currentAppealEditId = id;
  appealForm = {
    appeal_date:          rec.appeal_date,
    appeal_date_display:  formatMMDDYYYY(rec.appeal_date),
    employee:             rec.employee,
    practice_name:        rec.practice_name||"",
    ca_name:              rec.ca_name||"",
    claim_id:             rec.claim_id||"",
    payer:                rec.payer||"",
    denial_code:          rec.denial_code||"",
    denial_reason:        rec.denial_reason||"",
    appeal_type:          rec.appeal_type||"First Level",
    appeal_method:        rec.appeal_method||"Portal",
    appeal_deadline:      rec.appeal_deadline||"",
    appeal_deadline_display: rec.appeal_deadline ? formatMMDDYYYY(rec.appeal_deadline) : "",
    appeal_amount:        rec.appeal_amount||"",
    jira_created:         rec.jira_created?"Yes":"No",
    jira_number:          rec.jira_number||"",
    status:               rec.status||"Pending",
    outcome_notes:        rec.outcome_notes||""
  };
  renderMain();
}

async function deleteAppeal(id) {
  if(!confirm("Remove this appeal record?")) return;
  try {
    await sbDelete("appeals","id=eq."+id);
    if(currentAppealEditId===id) resetAppealForm();
    await loadAll(); renderMain();
    notify("Appeal removed","info");
  } catch(e){ notify("Error: "+e.message,"err"); }
}

async function saveAppealRecord() {
  const wasEditing = !!currentAppealEditId;
  // commit date fields
  const parsedDate = parseMMDDYYYY(appealForm.appeal_date_display);
  if(parsedDate) { appealForm.appeal_date = parsedDate; appealForm.appeal_date_display = formatMMDDYYYY(parsedDate); }
  const parsedDeadline = parseMMDDYYYY(appealForm.appeal_deadline_display);
  if(parsedDeadline) { appealForm.appeal_deadline = parsedDeadline; }

  if(!appealForm.appeal_date || !appealForm.employee || !appealForm.practice_name.trim() || !appealForm.claim_id.trim())
    return notify("Appeal date, employee, practice and claim ID are required","err");

  const row = {
    appeal_date:     appealForm.appeal_date,
    employee:        appealForm.employee,
    practice_name:   appealForm.practice_name.trim(),
    ca_name:         appealForm.ca_name.trim(),
    claim_id:        appealForm.claim_id.trim(),
    payer:           appealForm.payer.trim(),
    denial_code:     appealForm.denial_code.trim(),
    denial_reason:   appealForm.denial_reason.trim(),
    appeal_type:     appealForm.appeal_type,
    appeal_method:   appealForm.appeal_method,
    appeal_deadline: appealForm.appeal_deadline||null,
    appeal_amount:   appealForm.appeal_amount ? parseFloat(appealForm.appeal_amount) : null,
    jira_created:    appealForm.jira_created==="Yes",
    jira_number:     appealForm.jira_number.trim(),
    status:          appealForm.status,
    outcome_notes:   appealForm.outcome_notes.trim(),
    updated_at:      new Date().toISOString()
  };

  try {
    if(currentAppealEditId) await sbPatch("appeals","id=eq."+currentAppealEditId, row);
    else await sbPost("appeals", row);
    resetAppealForm();
    await loadAll(); renderMain();
    notify(wasEditing ? "Appeal updated" : "Appeal logged ✓");
  } catch(e){ notify("Error: "+e.message,"err"); }
}

async function updateAppealStatus(id, newStatus) {
  try {
    await sbPatch("appeals","id=eq."+id,{ status:newStatus, updated_at:new Date().toISOString() });
    await loadAll(); renderMain();
    notify("Status updated to "+newStatus, newStatus==="Approved"?"":"info");
  } catch(e){ notify("Error: "+e.message,"err"); }
}

function buildAppealTracker() {
  if(!appealFilter.from) appealFilter.from = firstDayOfMonth();
  if(!appealFilter.to)   appealFilter.to   = todayStr();
  if(!appealForm.employee) appealForm.employee = currentEmp;
  if(!appealFilter.from_display) appealFilter.from_display = formatMMDDYYYY(appealFilter.from);
  if(!appealFilter.to_display)   appealFilter.to_display   = formatMMDDYYYY(appealFilter.to);
  if(!appealForm.appeal_date_display) appealForm.appeal_date_display = formatMMDDYYYY(appealForm.appeal_date);

  const filtered  = getFilteredAppeals();
  const total     = filtered.length;
  const pending   = filtered.filter(a=>a.status==="Pending").length;
  const approved  = filtered.filter(a=>a.status==="Approved"||a.status==="Partially Approved").length;
  const denied    = filtered.filter(a=>a.status==="Denied").length;
  const totalAmt  = filtered.reduce((s,a)=>s+(parseFloat(a.appeal_amount)||0),0);
  const wonAmt    = filtered.filter(a=>a.status==="Approved"||a.status==="Partially Approved").reduce((s,a)=>s+(parseFloat(a.appeal_amount)||0),0);
  const winRate   = total>0 ? ((approved/total)*100).toFixed(0) : 0;

  // ── form fields
  const formJiraShow = appealForm.jira_created==="Yes";
  const formHTML =
    '<div class="g2">'
      +'<div><label class="flbl" style="margin-top:0">Appeal Date *</label>'
        +buildDateControl(appealForm.appeal_date_display,"appealForm.appeal_date_display=this.value","","appeal-form-date",appealForm.appeal_date,"appealForm.appeal_date=this.value;appealForm.appeal_date_display=formatMMDDYYYY(this.value)",todayStr(),"finp")
      +'</div>'
      +'<div><label class="flbl" style="margin-top:0">Employee *</label>'
        +'<select class="fsel" onchange="appealForm.employee=this.value">'+employees.map(e=>'<option value="'+e+'"'+(appealForm.employee===e?" selected":"")+'>'+e+'</option>').join("")+'</select>'
      +'</div>'
    +'</div>'
    +'<div class="g2">'
      +'<div><label class="flbl">Practice Name *</label><input class="finp" value="'+htmlSafe(appealForm.practice_name)+'" placeholder="e.g. GI Specialists" oninput="appealForm.practice_name=this.value"/></div>'
      +'<div><label class="flbl">CA Name</label><input class="finp" value="'+htmlSafe(appealForm.ca_name)+'" placeholder="Client advisor" oninput="appealForm.ca_name=this.value"/></div>'
    +'</div>'
    +'<div class="g2">'
      +'<div><label class="flbl">Claim ID *</label><input class="finp" value="'+htmlSafe(appealForm.claim_id)+'" placeholder="CLM-00123" oninput="appealForm.claim_id=this.value"/></div>'
      +'<div><label class="flbl">Payer</label><input class="finp" value="'+htmlSafe(appealForm.payer)+'" placeholder="UnitedHealth, Aetna..." oninput="appealForm.payer=this.value"/></div>'
    +'</div>'
    +'<div class="g2">'
      +'<div><label class="flbl">Denial Code (CARC)</label><input class="finp" value="'+htmlSafe(appealForm.denial_code)+'" placeholder="e.g. CO-4, CO-97" oninput="appealForm.denial_code=this.value"/></div>'
      +'<div><label class="flbl">Denial Reason</label><input class="finp" value="'+htmlSafe(appealForm.denial_reason)+'" placeholder="Brief denial reason" oninput="appealForm.denial_reason=this.value"/></div>'
    +'</div>'
    +'<div class="g2">'
      +'<div><label class="flbl">Appeal Type</label><select class="fsel" onchange="appealForm.appeal_type=this.value">'+APPEAL_TYPES.map(t=>'<option value="'+t+'"'+(appealForm.appeal_type===t?" selected":"")+'>'+t+'</option>').join("")+'</select></div>'
      +'<div><label class="flbl">Appeal Method</label><select class="fsel" onchange="appealForm.appeal_method=this.value">'+APPEAL_METHODS.map(m=>'<option value="'+m+'"'+(appealForm.appeal_method===m?" selected":"")+'>'+m+'</option>').join("")+'</select></div>'
    +'</div>'
    +'<div class="g2">'
      +'<div><label class="flbl">Appeal Deadline</label>'
        +buildDateControl(appealForm.appeal_deadline_display,"appealForm.appeal_deadline_display=this.value","","appeal-deadline-picker",appealForm.appeal_deadline,"appealForm.appeal_deadline=this.value;appealForm.appeal_deadline_display=formatMMDDYYYY(this.value)","","finp")
      +'</div>'
      +'<div><label class="flbl">Appeal Amount ($)</label><input class="finp" type="number" min="0" step="0.01" value="'+htmlSafe(String(appealForm.appeal_amount||""))+'" placeholder="e.g. 1500.00" oninput="appealForm.appeal_amount=this.value"/></div>'
    +'</div>'
    +'<div class="g2">'
      +'<div><label class="flbl">Jira Created?</label><select class="fsel" onchange="appealForm.jira_created=this.value;renderMain()"><option value="No"'+(appealForm.jira_created==="No"?" selected":"")+'>No</option><option value="Yes"'+(appealForm.jira_created==="Yes"?" selected":"")+'>Yes</option></select></div>'
      +(formJiraShow ? '<div><label class="flbl">Jira Number</label><input class="finp" value="'+htmlSafe(appealForm.jira_number)+'" placeholder="PROJ-1234" oninput="appealForm.jira_number=this.value"/></div>' : '<div></div>')
    +'</div>'
    +'<div class="g2">'
      +'<div><label class="flbl">Status</label><select class="fsel" onchange="appealForm.status=this.value">'+APPEAL_STATUSES.map(s=>'<option value="'+s.id+'"'+(appealForm.status===s.id?" selected":"")+'>'+s.id+'</option>').join("")+'</select></div>'
    +'</div>'
    +'<label class="flbl">Outcome / Notes</label>'
    +'<textarea class="finp" rows="3" style="resize:vertical;min-height:64px;" placeholder="Latest update, outcome details, or notes..." oninput="appealForm.outcome_notes=this.value">'+htmlSafe(appealForm.outcome_notes)+'</textarea>'
    +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px;">'
      +'<button class="modal-cancel" onclick="resetAppealForm();renderMain()">Reset</button>'
      +'<button class="sub-btn" style="margin-top:0;background:#F97316;" onclick="saveAppealRecord()">'+(currentAppealEditId?"Update Appeal":"Log Appeal")+'</button>'
    +'</div>';

  // ── records table
  const tableRows = filtered.length ? filtered.map(a => {
    const sc  = (APPEAL_STATUSES.find(x=>x.id===a.status)||{color:"#64748B"}).color;
    const isOverdue = a.appeal_deadline && a.status==="Pending" && a.appeal_deadline < todayStr();
    return '<tr>'
      +'<td>'+formatMMDDYYYY(a.appeal_date)+'</td>'
      +'<td>'+htmlSafe(a.employee)+'</td>'
      +'<td><div style="font-weight:700;color:#F8FAFC;">'+htmlSafe(a.practice_name)+'</div>'
        +(a.ca_name?'<div style="font-size:9px;color:#64748B;">CA: '+htmlSafe(a.ca_name)+'</div>':'')
      +'</td>'
      +'<td><span style="font-size:10px;background:rgba(6,182,212,0.15);color:#06B6D4;border-radius:3px;padding:1px 6px;font-weight:700;">'+htmlSafe(a.claim_id)+'</span>'
        +(a.payer?'<div style="font-size:9px;color:#64748B;margin-top:2px;">'+htmlSafe(a.payer)+'</div>':'')
      +'</td>'
      +'<td>'+(a.denial_code?'<span style="font-size:10px;background:#EF444422;color:#EF4444;border-radius:3px;padding:1px 5px;font-weight:700;">'+htmlSafe(a.denial_code)+'</span>':'—')
        +(a.denial_reason?'<div style="font-size:9px;color:#64748B;margin-top:2px;">'+htmlSafe(a.denial_reason)+'</div>':'')
      +'</td>'
      +'<td><div style="font-size:10px;color:#94A3B8;">'+htmlSafe(a.appeal_type)+'</div><div style="font-size:9px;color:#475569;">'+htmlSafe(a.appeal_method)+'</div></td>'
      +'<td>'+(a.appeal_deadline?'<span style="font-size:10px;'+(isOverdue?"color:#EF4444;font-weight:700;":"color:#94A3B8;")+'">'+formatMMDDYYYY(a.appeal_deadline)+(isOverdue?' ⚠️':'')+'</span>':'—')+'</td>'
      +'<td>'+(a.appeal_amount?'<span style="color:#10B981;font-weight:700;">$'+parseFloat(a.appeal_amount).toLocaleString()+'</span>':'—')+'</td>'
      +'<td>'+appealStatusChip(a.status)+'</td>'
      +'<td>'+(a.outcome_notes?'<div style="font-size:10px;color:#94A3B8;max-width:160px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="'+htmlSafe(a.outcome_notes)+'">'+htmlSafe(a.outcome_notes)+'</div>':'—')+'</td>'
      +'<td><div style="display:flex;gap:4px;flex-wrap:wrap;">'
        +'<button class="qbtn" onclick="editAppeal('+a.id+')">Edit</button>'
        +'<button class="qbtn" onclick="deleteAppeal('+a.id+')">Delete</button>'
      +'</div></td>'
    +'</tr>';
  }).join("") : '<tr><td colspan="11" class="empty" style="padding:28px 0;">No appeals in the selected range</td></tr>';

  return '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px;">'
    +'<div style="font-size:20px;font-weight:800;color:#F8FAFC;">⚖️ Appeal Tracker</div>'
    +'<div style="font-size:11px;color:#64748B;">Log, track and manage claim appeals</div>'
  +'</div>'

  // Summary cards
  +'<div style="display:grid;grid-template-columns:repeat(6,1fr);gap:8px;margin-bottom:18px;">'
    +'<div class="scard"><div class="sl">Total</div><div class="sv" style="color:#E2E8F0;">'+total+'</div><div class="ss">selected range</div></div>'
    +'<div class="scard"><div class="sl">Pending</div><div class="sv" style="color:#F59E0B;">'+pending+'</div><div class="ss">awaiting decision</div></div>'
    +'<div class="scard"><div class="sl">Approved</div><div class="sv" style="color:#10B981;">'+approved+'</div><div class="ss">full or partial</div></div>'
    +'<div class="scard"><div class="sl">Denied</div><div class="sv" style="color:#EF4444;">'+denied+'</div><div class="ss">not overturned</div></div>'
    +'<div class="scard"><div class="sl">Win Rate</div><div class="sv" style="color:'+(parseInt(winRate)>=50?"#10B981":"#F59E0B")+';">'+winRate+'%</div><div class="ss">appeals won</div></div>'
    +'<div class="scard"><div class="sl">$ Recovered</div><div class="sv" style="color:#10B981;font-size:14px;">$'+wonAmt.toLocaleString()+'</div><div class="ss">of $'+totalAmt.toLocaleString()+'</div></div>'
  +'</div>'

  // Filter bar
  +'<div class="card" style="padding:12px 16px;margin-bottom:12px;">'
    +'<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">'
      +'<input type="text" value="'+htmlSafe(appealFilter.search)+'" placeholder="🔍 Search claims, payer, practice..." oninput="appealFilter.search=this.value;renderMain()" style="flex:1;min-width:200px;background:#0F172A;border:1px solid #334155;border-radius:7px;padding:7px 11px;color:#E2E8F0;font-size:12px;outline:none;"/>'
      +'<select onchange="appealFilter.emp=this.value;renderMain()" style="background:#0F172A;border:1px solid #334155;border-radius:7px;padding:7px 10px;color:#E2E8F0;font-size:12px;outline:none;cursor:pointer;">'
        +'<option value="all"'+(appealFilter.emp==="all"?" selected":"")+'>All Employees</option>'
        +employees.map(e=>'<option value="'+e+'"'+(appealFilter.emp===e?" selected":"")+'>'+e+'</option>').join("")
      +'</select>'
      +'<select onchange="appealFilter.status=this.value;renderMain()" style="background:#0F172A;border:1px solid #334155;border-radius:7px;padding:7px 10px;color:#E2E8F0;font-size:12px;outline:none;cursor:pointer;">'
        +'<option value="all">All Statuses</option>'
        +APPEAL_STATUSES.map(s=>'<option value="'+s.id+'"'+(appealFilter.status===s.id?" selected":"")+'>'+s.id+'</option>').join("")
      +'</select>'
      +buildDateControl(appealFilter.from_display,"appealFilter.from_display=this.value","if(parseMMDDYYYY(appealFilter.from_display)){appealFilter.from=parseMMDDYYYY(appealFilter.from_display);renderMain();}","appeal-filter-from",appealFilter.from,"appealFilter.from=this.value;appealFilter.from_display=formatMMDDYYYY(this.value);renderMain()",todayStr(),"finp")
      +buildDateControl(appealFilter.to_display,"appealFilter.to_display=this.value","if(parseMMDDYYYY(appealFilter.to_display)){appealFilter.to=parseMMDDYYYY(appealFilter.to_display);renderMain();}","appeal-filter-to",appealFilter.to,"appealFilter.to=this.value;appealFilter.to_display=formatMMDDYYYY(this.value);renderMain()",todayStr(),"finp")
      +'<button class="qbtn" onclick="setAppealQuickRange(\'today\')">Today</button>'
      +'<button class="qbtn" onclick="setAppealQuickRange(\'week\')">Week</button>'
      +'<button class="qbtn" onclick="setAppealQuickRange(\'mtd\')">MTD</button>'
      +'<button class="qbtn" onclick="setAppealQuickRange(\'all\')">All</button>'
      +'<button class="qbtn" onclick="openCSVModal(\'appeal\')" style="border-color:#F97316;color:#F97316;">CSV</button>'
    +'</div>'
  +'</div>'

  // Two-col: form + table
  +'<div class="two-col">'
    +'<div class="card"><div class="ctitle">'+(currentAppealEditId?"Edit Appeal":"Log New Appeal")+'</div>'+formHTML+'</div>'
    +'<div class="card"><div class="ctitle">Appeal Log</div>'
      +'<div style="overflow:auto;">'
        +'<table class="audit-table"><thead><tr>'
          +'<th>Date</th><th>Employee</th><th>Practice</th><th>Claim ID</th>'
          +'<th>Denial</th><th>Type / Method</th><th>Deadline</th>'
          +'<th>Amount</th><th>Status</th><th>Outcome</th><th>Actions</th>'
        +'</tr></thead><tbody>'+tableRows+'</tbody></table>'
      +'</div>'
    +'</div>'
  +'</div>';
}


