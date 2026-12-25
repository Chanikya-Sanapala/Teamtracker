// ── REST API ───────────────────────────────────────
async function sbGet(table, params) {
  const r = await fetch(SB_URL+"/rest/v1/"+table+"?"+(params||""), {
    headers:{ "apikey":SB_KEY, "Authorization":"Bearer "+SB_KEY }
  });
  if(!r.ok){ const e=await r.json(); throw new Error(e.message||r.statusText); }
  return r.json();
}
async function sbPost(table, body) {
  const r = await fetch(SB_URL+"/rest/v1/"+table, {
    method:"POST",
    headers:{ "apikey":SB_KEY, "Authorization":"Bearer "+SB_KEY, "Content-Type":"application/json", "Prefer":"return=representation" },
    body: JSON.stringify(body)
  });
  if(!r.ok){ const e=await r.json(); throw new Error(e.message||r.statusText); }
  return r.json();
}
async function sbDelete(table, filter) {
  const r = await fetch(SB_URL+"/rest/v1/"+table+"?"+filter, {
    method:"DELETE",
    headers:{ "apikey":SB_KEY, "Authorization":"Bearer "+SB_KEY }
  });
  if(!r.ok){ const e=await r.json(); throw new Error(e.message||r.statusText); }
}
async function sbPatch(table, filter, body) {
  const r = await fetch(SB_URL+"/rest/v1/"+table+"?"+filter, {
    method:"PATCH",
    headers:{ "apikey":SB_KEY, "Authorization":"Bearer "+SB_KEY, "Content-Type":"application/json", "Prefer":"return=representation" },
    body: JSON.stringify(body)
  });
  if(!r.ok){ const e=await r.json(); throw new Error(e.message||r.statusText); }
  return r.json();
}

// ── DATA ───────────────────────────────────────────
async function loadAll() {
  gmedLoadError = ""; gscLoadError = ""; todoLoadError = ""; practiseFindingLoadError = "";
  const [emps, ents, iss, auds, ags, apps, evbvs, pauds, capas, mets, gmeds, gscs, tds, pfs] = await Promise.all([
    sbGet("employees","order=name"),
    sbGet("entries","order=logged_at.desc"),
    sbGet("issues","order=created_at.desc"),
    sbGet("audit_tracker","order=audit_date.desc,created_at.desc"),
    sbGet("ca_agenda","order=meeting_date.desc,created_at.desc"),
    sbGet("appeals","order=appeal_date.desc,created_at.desc"),
    sbGet("evbv_records","order=audit_date.desc,created_at.desc"),
    sbGet("practice_audits","order=audit_date.desc,created_at.desc"),
    sbGet("capa_records","order=record_date.desc,created_at.desc"),
    sbGet("kpi_metrics","order=week_ending.desc"),
    sbGet("gmed_agenda","order=meeting_date.desc,created_at.desc").catch(function(e){ gmedLoadError = e.message; return []; }),
    sbGet("gmed_scorecards","order=meeting_date.desc,practice_name.asc").catch(function(e){ gscLoadError = e.message; return []; }),
    sbGet("todos","owner=eq."+encodeURIComponent(typeof todoOwner==="function"?todoOwner():"guest")+"&order=deadline.asc,deadline_time.asc").catch(function(e){ todoLoadError = e.message; return []; }),
    sbGet("practise_findings","order=created_at.desc").catch(function(e){ practiseFindingLoadError = e.message; return null; })
  ]);
  employees      = emps.map(r => r.name);
  const localRoles = _loadLocalEmpRoles();
  const localEmails = _loadLocalEmpEmails();
  employeeRoles  = {};
  employeeEmails = {};
  emps.forEach(r => {
    const valid = TEAM_ROLES.some(t => t.id === r.role);
    employeeRoles[r.name] = valid ? r.role : (localRoles[r.name] || "Associate");
    employeeEmails[r.name] = (r.email || localEmails[r.name] || "").toLowerCase();
  });
  entries        = ents;
  issues         = iss;
  auditRecords   = auds;
  agendaRecords  = ags;
  appealRecords  = apps;
  evbvRecords    = evbvs;
  practiceAudits = pauds;
  capaRecords    = capas;
  metricsRecords = mets;
  gmedRecords    = gmeds;
  gscRecords     = gscs;
  todoItems      = tds;
  practiseFindings = Array.isArray(pfs) ? pfs : _loadLocalPf();
  if(!gmedFilter.from) gmedFilter.from = firstDayOfMonth();
  if(!gmedFilter.to)   gmedFilter.to   = todayStr();
  gmedFilter.from_display = formatMMDDYYYY(gmedFilter.from);
  gmedFilter.to_display   = formatMMDDYYYY(gmedFilter.to);
  if(!auditFilter.from) auditFilter.from = firstDayOfMonth();
  if(!auditFilter.to)   auditFilter.to   = todayStr();
  auditFilter.from_display = formatMMDDYYYY(auditFilter.from);
  auditFilter.to_display   = formatMMDDYYYY(auditFilter.to);
  if(!agendaFilter.from) agendaFilter.from = firstDayOfMonth();
  if(!agendaFilter.to)   agendaFilter.to   = todayStr();
  agendaFilter.from_display = formatMMDDYYYY(agendaFilter.from);
  agendaFilter.to_display   = formatMMDDYYYY(agendaFilter.to);
  if(!appealFilter.from) appealFilter.from = firstDayOfMonth();
  if(!appealFilter.to)   appealFilter.to   = todayStr();
  appealFilter.from_display = formatMMDDYYYY(appealFilter.from);
  appealFilter.to_display   = formatMMDDYYYY(appealFilter.to);
  if(!currentEmp && employees.length) currentEmp = employees[0];
  if(!auditForm.employee && currentEmp)  auditForm.employee  = currentEmp;
  if(!agendaForm.employee && currentEmp) agendaForm.employee = currentEmp;
  if(!appealForm.employee && currentEmp) appealForm.employee = currentEmp;
}

// ── STATS ──────────────────────────────────────────
function calcUtil(emp, date) {
  const de = entries.filter(e => e.employee===emp && e.date===date);
  let u = 0;
  TASKS.forEach(t => {
    if(t.mode==="count") u += (de.filter(e=>e.task_type===t.id).reduce((s,e)=>s+(e.count||0),0)/t.target)*100;
    else if(t.mode==="hours") u += (de.filter(e=>e.task_type===t.id).reduce((s,e)=>s+(parseFloat(e.hours)||0),0)/t.target)*100;
  });
  return u;
}
function getStats(emp, date) {
  const de = entries.filter(e => e.employee===emp && e.date===date);
  const util = calcUtil(emp, date);
  const byType = {};
  TASKS.forEach(t => {
    byType[t.id] = t.mode==="count"
      ? de.filter(e=>e.task_type===t.id).reduce((s,e)=>s+(e.count||0),0)
      : de.filter(e=>e.task_type===t.id).reduce((s,e)=>s+(parseFloat(e.hours)||0),0);
  });
  return { de, util, byType };
}
function getRangeStats(emp, from, to) {
  const de = entries.filter(e => e.employee===emp && e.date>=from && e.date<=to);
  const days = [...new Set(de.map(e=>e.date))].length;
  const byType = {};
  TASKS.forEach(t => {
    byType[t.id] = t.mode==="count"
      ? de.filter(e=>e.task_type===t.id).reduce((s,e)=>s+(e.count||0),0)
      : de.filter(e=>e.task_type===t.id).reduce((s,e)=>s+(parseFloat(e.hours)||0),0);
  });
  const totalUtil = ((byType.mcs/30)+(byType.audit/30)+
    ((byType.payer+byType.jira+byType.research+byType.others+byType.downtime)/8))*100;
  const avgUtil = days > 0 ? totalUtil/days : 0;
  return { de, days, byType, avgUtil };
}

// ── TOAST ──────────────────────────────────────────
let toastT;
function notify(msg, type) {
  clearTimeout(toastT);
  const el = document.getElementById("toast");
  el.textContent = msg; el.style.display = "block";
  el.style.background = type==="err" ? "#EF4444" : type==="warn" ? "#F59E0B" : type==="info" ? "#334155" : "#10B981";
  toastT = setTimeout(()=>el.style.display="none", type==="warn"||type==="err" ? 4500 : 2800);
}

// ── EMPLOYEES ──────────────────────────────────────
const EMP_ROLES_KEY = "teamego_emp_roles_v1";
const EMP_EMAILS_KEY = "teamego_emp_emails_v1";
function _loadLocalEmpRoles() {
  try { return JSON.parse(localStorage.getItem(EMP_ROLES_KEY) || "{}") || {}; } catch(e) { return {}; }
}
function _saveLocalEmpRoles(map) {
  try { localStorage.setItem(EMP_ROLES_KEY, JSON.stringify(map)); } catch(e) {}
}
function _loadLocalEmpEmails() {
  try { return JSON.parse(localStorage.getItem(EMP_EMAILS_KEY) || "{}") || {}; } catch(e) { return {}; }
}
function _saveLocalEmpEmails(map) {
  try { localStorage.setItem(EMP_EMAILS_KEY, JSON.stringify(map)); } catch(e) {}
}
function getEmpEmail(name) {
  return (employeeEmails[name] || "").trim().toLowerCase();
}
function isCurrentActorAssociate() {
  const sess = typeof getSession === "function" ? getSession() : null;
  // Google SSO: enforce strictly against the signed-in user's own account role,
  // NOT whichever employee profile they clicked to inspect.
  if (sess && sess.authProvider === "google") {
    return (sess.role || "Associate") === "Associate";
  }
  // Admin / username-password login: always retains full Team Lead/Manager access
  // even when clicking an Associate profile to inspect their work.
  if (sess && (sess.role === "admin" || sess.role === "Team Lead" || sess.role === "Manager")) {
    return false;
  }
  return !!(currentEmp && getEmpRole(currentEmp) === "Associate");
}
function getEmpRole(name) {
  const r = employeeRoles[name];
  return TEAM_ROLES.some(t => t.id === r) ? r : "Associate";
}
function getRoleMeta(roleId) {
  return TEAM_ROLES.find(t => t.id === roleId) || TEAM_ROLES[2];
}
async function setEmpRole(name, role) {
  if (isCurrentActorAssociate()) {
    return notify("Only Team Lead or Manager can change roles.", "warn");
  }
  if(!TEAM_ROLES.some(t => t.id === role)) return;
  employeeRoles[name] = role;
  const local = _loadLocalEmpRoles();
  local[name] = role;
  _saveLocalEmpRoles(local);
  try {
    await sbPatch("employees", "name=eq." + encodeURIComponent(name), { role });
    notify(name + " moved to " + role);
  } catch(e) {
    // Graceful fallback if the `role` column hasn't been added in Supabase yet
    notify(name + " set to " + role + " (saved locally — run ALTER TABLE for DB sync)", "warn");
  }
  renderAll();
}
async function addEmp() {
  if (isCurrentActorAssociate()) {
    return notify("Only Team Lead can add new employees.", "warn");
  }
  const n = document.getElementById("new-emp").value.trim();
  const emailEl = document.getElementById("new-emp-email");
  const email = emailEl ? emailEl.value.trim().toLowerCase() : "";
  const roleEl = document.getElementById("new-emp-role");
  const role = roleEl && TEAM_ROLES.some(t => t.id === roleEl.value) ? roleEl.value : "Associate";
  if(!n) return notify("Enter employee name","err");
  if(employees.includes(n)) return notify("Already exists","err");
  if(role === "Associate" && !email) {
    return notify("Email ID is required when adding an Associate","err");
  }
  if(email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return notify("Enter a valid email address","err");
  }
  if(email) {
    const dupEmail = Object.keys(employeeEmails).find(k => (employeeEmails[k] || "").toLowerCase() === email);
    if(dupEmail) return notify("Email already assigned to " + dupEmail,"err");
  }
  try {
    const payload = email ? { name:n, role, email } : { name:n, role };
    try {
      await sbPost("employees", payload);
    } catch(colErr) {
      if(/role|email/i.test(colErr.message || "")) await sbPost("employees",{name:n});
      else throw colErr;
    }
    const localRoles = _loadLocalEmpRoles();
    localRoles[n] = role;
    _saveLocalEmpRoles(localRoles);
    if(email) {
      const localEmails = _loadLocalEmpEmails();
      localEmails[n] = email;
      _saveLocalEmpEmails(localEmails);
    }
    await loadAll();
    document.getElementById("new-emp").value="";
    if(emailEl) emailEl.value="";
    renderAll(); notify(n+" added as "+role+(email ? " ("+email+")" : ""));
  } catch(e){ notify("Error: "+e.message,"err"); }
}
async function removeEmp(name) {
  if(!confirm("Remove "+name+" and all their entries?")) return;
  try {
    await sbDelete("entries","employee=eq."+encodeURIComponent(name));
    await sbDelete("employees","name=eq."+encodeURIComponent(name));
    if(currentEmp===name) currentEmp=employees.filter(e=>e!==name)[0]||"";
    await loadAll(); renderAll(); notify(name+" removed","info");
  } catch(e){ notify("Error: "+e.message,"err"); }
}
function selectEmp(name){ currentEmp=name; renderAll(); }

// ── LOG ENTRY ──────────────────────────────────────
function setType(id) {
  appState = { type:id, count:"", hours:"0", minutes:"30", jira:"", desc:"" };
  renderMain();
}
async function logEntry() {
  if(!currentEmp) return notify("Select an employee","err");
  const task = TASKS.find(t=>t.id===appState.type);
  const row  = { employee:currentEmp, date:selectedDate, task_type:appState.type, description:appState.desc.trim(), logged_at:new Date().toISOString() };
  if(task.mode==="count") {
    const c = parseInt(appState.count||0);
    if(!c||c<=0) return notify("Enter a valid count","err");
    row.count = c;
  } else {
    const hrs = parseFloat(appState.hours||0)+parseFloat(appState.minutes||0)/60;
    if(hrs<=0) return notify("Enter a valid duration","err");
    if(appState.type==="jira"&&!appState.jira.trim()) return notify("Jira number required","err");
    row.hours = hrs; row.jira_number = appState.jira.trim();
  }
  try {
    await sbPost("entries",row);
    await loadAll();
    appState = { type:appState.type, count:"", hours:"0", minutes:"30", jira:"", desc:"" };
    renderAll(); notify("Entry logged");
  } catch(e){ notify("Error: "+e.message,"err"); }
}
async function delEntry(id) {
  try {
    await sbDelete("entries","id=eq."+id);
    await loadAll(); renderAll(); notify("Removed","info");
  } catch(e){ notify("Error: "+e.message,"err"); }
}

// ── NAVIGATION ─────────────────────────────────────
function switchHomeRole(role) {
  homeRoleFilter = role || "all";
  selectedPfPracticeIssues = "";
  switchView("home");
}
function toggleTeamLeadDropdown() {
  if (isCurrentActorAssociate()) {
    return notify("Access restricted: Associates cannot view the Team Lead section.", "warn");
  }
  tlDropdownOpen = !tlDropdownOpen;
  const menu  = document.getElementById("tl-dropdown-menu");
  const arrow = document.getElementById("tl-dropdown-arrow");
  if (menu)  menu.style.display = tlDropdownOpen ? "flex" : "none";
  if (arrow) arrow.textContent  = tlDropdownOpen ? "▾" : "▸";
  if (tlDropdownOpen && !(currentView === "home" && homeRoleFilter === "Team Lead")) {
    switchTeamLeadSubView(tlSubView || "dashboard");
  }
}
function switchTeamLeadSubView(sub) {
  if (isCurrentActorAssociate()) {
    homeRoleFilter = "Associate";
    notify("Access restricted: Associates cannot view the Team Lead section.", "warn");
    switchView("home");
    return;
  }
  homeRoleFilter = "Team Lead";
  tlSubView = (sub === "pf" || sub === "agenda" || sub === "perf") ? sub : "dashboard";
  tlDropdownOpen = true;
  const menu  = document.getElementById("tl-dropdown-menu");
  const arrow = document.getElementById("tl-dropdown-arrow");
  if (menu)  menu.style.display = "flex";
  if (arrow) arrow.textContent  = "▾";
  if (tlSubView !== "pf") selectedPfPracticeIssues = "";
  switchView("home");
}
function _updateHomeNavHighlights(isHome) {
  const isTL = isHome && homeRoleFilter === "Team Lead";
  const map = {
    "nav-home":           isHome && homeRoleFilter === "all",
    "nav-home-manager":   isHome && homeRoleFilter === "Manager",
    "nav-home-teamlead":  isTL,
    "nav-home-tl-dash":   isTL && tlSubView === "dashboard",
    "nav-home-tl-pf":     isTL && tlSubView === "pf",
    "nav-home-tl-agenda": isTL && tlSubView === "agenda",
    "nav-home-tl-perf":   isTL && tlSubView === "perf",
    "nav-home-associate": isHome && homeRoleFilter === "Associate",
  };
  Object.keys(map).forEach(id => {
    const b = document.getElementById(id); if(!b) return;
    const active = map[id];
    const isSub = id !== "nav-home";
    b.style.background = active ? (isSub ? "#3B82F622" : "#3B82F6") : "transparent";
    b.style.color      = active ? (isSub ? "#60A5FA" : "#fff")    : "#94A3B8";
    b.style.fontWeight = active ? "700" : "400";
    b.style.borderLeft = isSub ? (active ? "2px solid #3B82F6" : "2px solid transparent") : "none";
  });
}
function switchView(v) {
  // Route legacy switchView('agenda') calls into Team Lead → CA Agenda (blocked for Associates)
  if (v === "agenda") {
    if (isCurrentActorAssociate()) {
      notify("Access restricted: Associates cannot view CA Meeting Agenda.", "warn");
      return;
    }
    homeRoleFilter = "Team Lead";
    tlSubView = "agenda";
    tlDropdownOpen = true;
    v = "home";
  }
  currentView = v;
  ["log","dashboard","history","issues","audits","agenda","gmed","appeals","artools","consolidation","evbv","paudit","todo","capa","goals"].forEach(x => {
    const b = document.getElementById("nav-"+x); if(!b) return;
    b.style.background = x===v ? "#3B82F6" : "transparent";
    b.style.color      = x===v ? "#fff"    : "#94A3B8";
    b.style.fontWeight = x===v ? "700"     : "400";
  });
  _updateHomeNavHighlights(v === "home");
  renderMain();
  if(typeof updateTodoNagBar === "function") updateTodoNagBar();
}

// ── RENDER SIDEBAR ─────────────────────────────────
function renderSidebar() {
  const isAssoc = isCurrentActorAssociate();
  const addBox = document.getElementById("add-emp-box");
  const addLock = document.getElementById("add-emp-locked");
  if (addBox)  addBox.style.display  = isAssoc ? "none" : "block";
  if (addLock) addLock.style.display = isAssoc ? "block" : "none";

  const tlBtn       = document.getElementById("nav-home-teamlead");
  const tlMenu      = document.getElementById("tl-dropdown-menu");
  const tlDashBtn   = document.getElementById("nav-home-tl-dash");
  const tlPfBtn     = document.getElementById("nav-home-tl-pf");
  const tlAgendaBtn = document.getElementById("nav-home-tl-agenda");
  const tlPerfBtn   = document.getElementById("nav-home-tl-perf");
  if (tlBtn)       tlBtn.style.display       = isAssoc ? "none" : "flex";
  if (tlMenu)      tlMenu.style.display      = isAssoc ? "none" : (tlDropdownOpen ? "flex" : "none");
  if (tlDashBtn)   tlDashBtn.style.display   = isAssoc ? "none" : "block";
  if (tlPfBtn)     tlPfBtn.style.display     = isAssoc ? "none" : "block";
  if (tlAgendaBtn) tlAgendaBtn.style.display = isAssoc ? "none" : "block";
  if (tlPerfBtn)   tlPerfBtn.style.display   = isAssoc ? "none" : "block";

  const el = document.getElementById("emp-list"); if(!el) return;
  if(!employees.length){ el.innerHTML='<div class="empty">No employees yet</div>'; return; }
  // Associates cannot see Team Lead members in the sidebar list
  const visibleSidebarEmps = isAssoc
    ? employees.filter(e => getEmpRole(e) !== "Team Lead")
    : employees;
  el.innerHTML = visibleSidebarEmps.map(e => {
    const u=calcUtil(e,todayStr()); const uc=uCol(u); const ac=e===currentEmp;
    const rm=getRoleMeta(getEmpRole(e));
    return '<div class="emp-item'+(ac?" active":"")+'" onclick="selectEmp(\''+esc(e)+'\')">'
      +'<div class="emp-av" style="background:'+uc+'22;border:1px solid '+uc+';color:'+uc+'">'+e[0].toUpperCase()+'</div>'
      +'<div style="flex:1;min-width:0">'
        +'<div class="emp-nm">'+e+'</div>'
        +'<div class="emp-st" style="color:'+(u>0?uc:"#475569")+'">'+(u>0?u.toFixed(0)+"% today":"No entries")+' · <span style="color:'+rm.color+';">'+rm.label+'</span></div>'
      +'</div>'
      +(isAssoc ? '' : '<button class="xbtn" onclick="event.stopPropagation();removeEmp(\''+esc(e)+'\')">&#215;</button>')
    +'</div>';
  }).join("");
}

// ── RENDER MAIN ────────────────────────────────────
function renderMain() {
  const el = document.getElementById("main"); if(!el) return;
  if(!currentEmp && currentView !== "todo" && currentView !== "capa" && currentView !== "consolidation" && currentView !== "goals" && currentView !== "metrics" && !(currentView === "home" && homeRoleFilter === "Team Lead")){
    el.innerHTML='<div style="display:flex;align-items:center;justify-content:center;height:60%;flex-direction:column;gap:12px;color:#475569"><div style="font-size:44px">👥</div><div>Add an employee to get started</div></div>';
    return;
  }
  if(currentView === "todo") { el.innerHTML = buildTodoView(); return; }
  if(currentView === "consolidation") { el.innerHTML = buildConsolidationView(); return; }
  if(currentView === "goals") { el.innerHTML = buildGoalsView(); setTimeout(initGoals, 0); return; }
  const s       = getStats(currentEmp, selectedDate);
  const uc      = uCol(s.util);
  const isToday = selectedDate===todayStr();
  const dateStr = isToday
    ? "Today — "+formatMMDDYYYY(todayStr())
    : formatMMDDYYYY(selectedDate);

  let html = "";

  // Header + quote + stat cards only on log / history
  if(currentView==="log" || currentView==="history") {
    html += '<div class="page-hdr">'
      +'<div><div class="page-name">'+currentEmp+'</div><div class="page-date">'+dateStr+'</div></div>'
      +(s.de.length ? '<div><div style="font-size:36px;font-weight:800;color:'+uc+';line-height:1;text-align:right">'+s.util.toFixed(0)+'%</div><div style="font-size:10px;color:#64748B;text-align:right;margin-top:2px">'+(isToday?"Today":"Selected day")+' utilization</div></div>' : "")
      +'</div>';
    const qc = !s.de.length?"#64748B":s.util>=100?"#F59E0B":s.util>=60?"#10B981":"#3B82F6";
    html += '<div style="background:#1E293B;border:1px solid '+qc+'33;border-left:3px solid '+qc+';border-radius:10px;padding:12px 16px;margin-bottom:18px;font-size:13px;color:'+qc+';font-style:italic">'+getQuote(s.util,s.de.length>0)+'</div>';
    if(s.de.length){
      const mcs=s.byType.mcs||0, aud=s.byType.audit||0;
      const oth=(s.byType.payer||0)+(s.byType.jira||0)+(s.byType.research||0)+(s.byType.others||0);
      const dwn=s.byType.downtime||0;
      html += '<div class="stat-row">'
        +'<div class="scard"><div class="sl">MCS Done</div><div class="sv" style="color:#3B82F6">'+mcs+'<span style="font-size:11px;color:#475569"> /30</span></div><div class="ss">'+((mcs/30)*100).toFixed(0)+'% of target</div></div>'
        +'<div class="scard"><div class="sl">Audits Done</div><div class="sv" style="color:#8B5CF6">'+aud+'<span style="font-size:11px;color:#475569"> /30</span></div><div class="ss">'+((aud/30)*100).toFixed(0)+'% of target</div></div>'
        +'<div class="scard"><div class="sl">Other Work</div><div class="sv" style="color:#10B981">'+fmtH(oth)+'</div><div class="ss">'+((oth/8)*100).toFixed(0)+'% of 8h</div></div>'
        +'<div class="scard"><div class="sl">Downtime</div><div class="sv" style="color:#6B7280">'+fmtH(dwn)+'</div><div class="ss">'+((dwn/8)*100).toFixed(0)+'% counted</div></div>'
      +'</div>';
    }
  }

  if(currentView==="home")      html += buildHome();
  if(currentView==="log")       html += buildLog(s);
  if(currentView==="dashboard") html += buildDashboard();
  if(currentView==="history")   html += buildHistory();
  if(currentView==="issues")    html += buildIssues();
  if(currentView==="audits")    html += buildAuditTracker();
  if(currentView==="agenda")    html += buildAgendaTracker();
  if(currentView==="gmed")      html += buildGmedAgenda();
  if(currentView==="appeals")   html += buildAppealTracker();
  if(currentView==="artools")    html += buildARTools();
  if(currentView==="evbv")        html += buildEVBV();
  if(currentView==="paudit")      html += buildPracticeAudit();
  if(currentView==="capa")        html += buildCAPATracker();
  if(currentView==="metrics")     html += buildMetrics();
  el.innerHTML = html;
  if(currentView==="artools")    setTimeout(initARTools, 0);
  if(currentView==="paudit")      setTimeout(initPAuditAI, 0);
  if(currentView==="dashboard") setTimeout(drawDashboardCharts, 0);
  if(currentView==="issues" && issueView==="wins") setTimeout(drawIssueWinsChart, 0);
  if(currentView==="metrics" && metricsView==="trend") setTimeout(drawMetricsChart, 0);
}

// ── LOG ────────────────────────────────────────────
function buildLog(s) {
  const task    = TASKS.find(t=>t.id===appState.type);
  const today   = todayStr();
  const isToday = selectedDate===today;
  const uc      = uCol(s.util);
  if(!selectedDateDisplay) selectedDateDisplay = formatMMDDYYYY(selectedDate);

  let out = '<div class="card" style="padding:12px 16px;margin-bottom:12px;">'
    +'<div style="display:flex;align-items:center;gap:14px;">'
    +'<div style="flex:1"><label class="flbl" style="margin-top:0">Logging Date</label>'
    +buildDateControl(selectedDateDisplay, "syncSelectedDateFromText(this.value)", "commitSelectedDate()", "log-date-picker", selectedDate, "setSelectedDateFromPicker(this.value)", today, "finp")
    +'</div>'
    +'<div style="padding-top:14px">'+(isToday
      ?'<span style="font-size:10px;background:#10B98122;color:#10B981;border-radius:4px;padding:3px 8px;font-weight:600">✅ Today</span>'
      :'<span style="font-size:10px;background:#F59E0B22;color:#F59E0B;border-radius:4px;padding:3px 8px;font-weight:600">📅 Past date</span>')
    +'</div></div></div>';

  const taskBtns = TASKS.map(t =>
    '<button class="tbtn" onclick="setType(\''+t.id+'\')" style="'+(appState.type===t.id?"background:"+t.color+";border-color:"+t.color+";color:#fff;font-weight:700":"")+'">'+t.icon+" "+t.label+'</button>'
  ).join("");

  let fields = "";
  if(task.mode==="count"){
    fields = '<label class="flbl">Number Completed <span style="color:#475569">(target: '+task.target+'/day)</span></label>'
      +'<input class="finp" type="number" min="1" placeholder="e.g. 15" value="'+appState.count+'" oninput="appState.count=this.value"/>';
  } else {
    fields = '<div class="g2">'
      +'<div><label class="flbl">Hours</label><select class="fsel" onchange="appState.hours=this.value">'
      +[0,1,2,3,4,5,6,7,8,9].map(n=>'<option value="'+n+'"'+(appState.hours==n?" selected":"")+'>'+n+'h</option>').join("")
      +'</select></div>'
      +'<div><label class="flbl">Minutes</label><select class="fsel" onchange="appState.minutes=this.value">'
      +[0,15,30,45].map(n=>'<option value="'+n+'"'+(appState.minutes==n?" selected":"")+'>'+n+'m</option>').join("")
      +'</select></div></div>';
    if(appState.type==="jira")
      fields += '<label class="flbl">Jira Number <span style="color:#EF4444">*</span></label>'
        +'<input class="finp" placeholder="e.g. PROJ-1234" value="'+appState.jira+'" style="border-color:#F59E0B" oninput="appState.jira=this.value"/>';
  }

  const ph = task.mode==="count"?"Notes about this batch..."
    :appState.type==="research"?"What did you research?..."
    :appState.type==="jira"?"Describe the Jira request..."
    :appState.type==="downtime"?"Team activity, meeting..."
    :"Brief description...";

  const logEnts = entries.filter(e=>e.employee===currentEmp&&e.date===selectedDate).sort((a,b)=>b.logged_at.localeCompare(a.logged_at));

  const entHTML = logEnts.length ? logEnts.map(e=>{
    const t = TASKS.find(x=>x.id===e.task_type)||{color:"#334155",icon:"?",label:e.task_type,mode:""};
    return '<div class="entry" style="border-left-color:'+t.color+'">'
      +'<div style="flex:1">'
        +'<div style="display:flex;align-items:center;flex-wrap:wrap;gap:4px">'
          +'<span style="font-size:11px;font-weight:700;color:'+t.color+'">'+t.icon+" "+t.label+'</span>'
          +(e.jira_number?'<span class="jbadge">'+e.jira_number+'</span>':"")
          +(t.mode==="count"
            ?'<span class="cbadge" style="background:'+t.color+'22;color:'+t.color+';margin-left:auto">'+e.count+' items</span>'
            :'<span style="font-size:12px;font-weight:700;color:#E2E8F0;margin-left:auto">'+fmtH(parseFloat(e.hours)||0)+'</span>')
        +'</div>'
        +(e.description?'<div style="font-size:10px;color:#64748B;margin-top:3px">'+e.description+'</div>':"")
        +'<div style="font-size:9px;color:#475569;margin-top:2px">'+new Date(e.logged_at).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})+'</div>'
      +'</div>'
      +'<button class="xbtn" onclick="delEntry('+e.id+')">&#215;</button>'
    +'</div>';
  }).join("") : '<div class="empty">No entries yet for this date</div>';

  out += '<div class="two-col">'
    +'<div class="card"><div class="ctitle">Log Entry</div>'
      +'<label class="flbl" style="margin-top:0">Task Type</label>'
      +'<div class="task-grid">'+taskBtns+'</div>'
      +fields
      +'<label class="flbl">Description / Notes</label>'
      +'<textarea class="finp" rows="3" style="resize:vertical;min-height:58px" placeholder="'+ph+'" oninput="appState.desc=this.value">'+appState.desc+'</textarea>'
      +'<button class="sub-btn" onclick="logEntry()">Log Entry</button>'
    +'</div>'
    +'<div class="card">'
      +'<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px">'
        +'<div class="ctitle" style="margin-bottom:0">'+(isToday?"Today":"Selected Date")+' Log</div>'
        +(s.de.length?'<span style="font-size:11px;font-weight:700;color:'+uc+'">'+s.util.toFixed(0)+'%</span>':"")
      +'</div>'
      +(s.de.length?'<div style="margin-bottom:10px">'+h(s.util,uc)+'</div>':"")
      +'<div style="max-height:380px;overflow-y:auto">'+entHTML+'</div>'
    +'</div>'
  +'</div>';
  return out;
}

// ── DASHBOARD ──────────────────────────────────────
function switchDashLevel(level) { dashLevel = level; renderMain(); }

function buildDashboard() {
  const today = todayStr();
  if(!dashFromDate) dashFromDate = firstDayOfMonth();
  if(!dashToDate)   dashToDate   = today;
  if(!dashFromDateDisplay) dashFromDateDisplay = formatMMDDYYYY(dashFromDate);
  if(!dashToDateDisplay)   dashToDateDisplay   = formatMMDDYYYY(dashToDate);
  const rangeLabel = dashFromDate===dashToDate ? formatMMDDYYYY(dashFromDate)
    : dashFromDate===firstDayOfMonth()&&dashToDate===today ? "MTD"
    : formatMMDDYYYY(dashFromDate)+" to "+formatMMDDYYYY(dashToDate);

  const isEmp  = dashLevel === "employee";
  const isTeam = dashLevel === "team";

  // ── Filter bar + Level Tabs ───────────────────────
  let out = '<div class="card" style="padding:12px 16px;margin-bottom:12px;">'
    +'<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px;">'
      +'<div style="font-size:10px;font-weight:700;color:#64748B;text-transform:uppercase;letter-spacing:1px;flex-shrink:0;">📅 Filter</div>'
      +buildDateControl(dashFromDateDisplay, "syncDashDateText('from', this.value)", "commitDashDate('from')", "dash-from-picker", dashFromDate, "setDashDateFromPicker('from', this.value)", today, "finp")
      +'<span style="color:#475569;font-size:12px;">to</span>'
      +buildDateControl(dashToDateDisplay, "syncDashDateText('to', this.value)", "commitDashDate('to')", "dash-to-picker", dashToDate, "setDashDateFromPicker('to', this.value)", today, "finp")
      +'<div style="display:flex;gap:4px;flex-wrap:wrap;">'
        +'<button class="qbtn" onclick="setDashRange(\'today\')">Today</button>'
        +'<button class="qbtn" onclick="setDashRange(\'week\')">Week</button>'
        +'<button class="qbtn" onclick="setDashRange(\'mtd\')" style="border-color:#3B82F6;color:#3B82F6;font-weight:700">MTD</button>'
        +'<button class="qbtn" onclick="setDashRange(\'all\')">All Time</button>'
      +'</div>'
    +'</div>'
    +'<div style="display:flex;gap:6px;">'
      +'<button onclick="switchDashLevel(\'employee\')" style="flex:1;padding:9px;border-radius:8px;font-size:12px;font-weight:700;cursor:pointer;transition:all 0.15s;'
        +(isEmp ? 'background:#3B82F6;border:1px solid #3B82F6;color:#fff;' : 'background:#0F172A;border:1px solid #334155;color:#64748B;')
      +'">👤 Employee View</button>'
      +'<button onclick="switchDashLevel(\'team\')" style="flex:1;padding:9px;border-radius:8px;font-size:12px;font-weight:700;cursor:pointer;transition:all 0.15s;'
        +(isTeam ? 'background:#8B5CF6;border:1px solid #8B5CF6;color:#fff;' : 'background:#0F172A;border:1px solid #334155;color:#64748B;')
      +'">👥 Team View</button>'
    +'</div>'
  +'</div>';

  // ════════════════════════════════════════════════
  // EMPLOYEE VIEW
  // ════════════════════════════════════════════════
  if(isEmp) {
    const rs  = getRangeStats(currentEmp, dashFromDate, dashToDate);
    const ruc = uCol(rs.avgUtil);

    // Summary card
    out += '<div class="card" style="margin-bottom:12px;border-color:#3B82F633;">'
      +'<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;">'
        +'<div>'
          +'<div style="font-size:13px;font-weight:800;color:#F8FAFC;">'+currentEmp+'</div>'
          +'<div style="font-size:10px;color:#475569;margin-top:2px;">'+rangeLabel+' &middot; '+rs.days+' day'+(rs.days!==1?"s":"")+" with entries</div>"
        +'</div>'
        +'<div style="text-align:right;">'
          +'<div style="font-size:32px;font-weight:800;color:'+ruc+';line-height:1;">'+rs.avgUtil.toFixed(0)+'%</div>'
          +'<div style="font-size:9px;color:#64748B;margin-top:2px;">avg daily utilization</div>'
        +'</div>'
      +'</div>'
      +'<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:12px;">'
        +'<div style="background:#0F172A;border-radius:8px;padding:10px;text-align:center;"><div style="font-size:9px;color:#3B82F6;text-transform:uppercase;letter-spacing:1px;">MCS</div><div style="font-size:20px;font-weight:800;color:#3B82F6;margin-top:2px;">'+(rs.byType.mcs||0)+'</div></div>'
        +'<div style="background:#0F172A;border-radius:8px;padding:10px;text-align:center;"><div style="font-size:9px;color:#8B5CF6;text-transform:uppercase;letter-spacing:1px;">Audits</div><div style="font-size:20px;font-weight:800;color:#8B5CF6;margin-top:2px;">'+(rs.byType.audit||0)+'</div></div>'
        +'<div style="background:#0F172A;border-radius:8px;padding:10px;text-align:center;"><div style="font-size:9px;color:#10B981;text-transform:uppercase;letter-spacing:1px;">Other Hrs</div><div style="font-size:20px;font-weight:800;color:#10B981;margin-top:2px;">'+fmtH((rs.byType.payer||0)+(rs.byType.jira||0)+(rs.byType.research||0)+(rs.byType.others||0))+'</div></div>'
        +'<div style="background:#0F172A;border-radius:8px;padding:10px;text-align:center;"><div style="font-size:9px;color:#6B7280;text-transform:uppercase;letter-spacing:1px;">Downtime</div><div style="font-size:20px;font-weight:800;color:#6B7280;margin-top:2px;">'+fmtH(rs.byType.downtime||0)+'</div></div>'
      +'</div>'
      +'<div style="display:flex;justify-content:space-between;margin-bottom:4px;"><span style="font-size:10px;color:#64748B;">Avg Daily Utilization</span><span style="font-size:10px;color:'+ruc+';font-weight:700;">'+rs.avgUtil.toFixed(1)+'%</span></div>'
      +h(rs.avgUtil, ruc)
    +'</div>';

    // Task breakdown
    const breakdown = TASKS.map(t => {
      const val = rs.byType[t.id]||0;
      const pct = (t.mode==="count") ? (val/t.target)*100 : (val/t.target)*100;
      const display = t.mode==="count" ? val+" items" : fmtH(val);
      const sub = t.mode==="count" ? pct.toFixed(0)+"% equiv ("+rs.days+" days)" : pct.toFixed(0)+"% of "+t.target+"h";
      return '<div style="margin-bottom:13px;">'
        +'<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">'
          +'<span style="font-size:12px;color:#94A3B8;">'+t.icon+" "+t.label+'</span>'
          +'<span style="font-size:12px;color:'+t.color+';font-weight:700;">'+display+' <span style="font-size:9px;color:#475569;font-weight:400;">'+sub+'</span></span>'
        +'</div>'+h(pct,t.color)+'</div>';
    }).join("");
    out += '<div class="card" style="margin-bottom:12px;"><div class="ctitle">Task Breakdown</div>'+breakdown+'</div>';

    // Charts — employee level
    out += '<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:12px;">'
      +'<div class="card"><div class="ctitle">📈 Daily Utilization Trend</div>'
        +'<div style="position:relative;height:210px;"><canvas id="chart-util-trend"></canvas></div>'
      +'</div>'
      +'<div class="card"><div class="ctitle">🥧 Task Mix</div>'
        +'<div style="position:relative;height:210px;"><canvas id="chart-task-mix"></canvas></div>'
      +'</div>'
    +'</div>';
    out += '<div class="card" style="margin-bottom:12px;"><div class="ctitle">📊 MCS vs Audit — Daily</div>'
      +'<div style="position:relative;height:210px;"><canvas id="chart-mcs-audit"></canvas></div>'
    +'</div>';
  }

  // ════════════════════════════════════════════════
  // TEAM VIEW
  // ════════════════════════════════════════════════
  if(isTeam) {
    const allStats = employees.map(e => {
      const s = getRangeStats(e, dashFromDate, dashToDate);
      return { name:e, ...s };
    });
    const activeCount   = allStats.filter(s=>s.days>0).length;
    const teamAvg       = activeCount ? allStats.filter(s=>s.days>0).reduce((sum,s)=>sum+s.avgUtil,0)/activeCount : 0;
    const totalMCS      = allStats.reduce((sum,s)=>sum+(s.byType.mcs||0),0);
    const totalAudit    = allStats.reduce((sum,s)=>sum+(s.byType.audit||0),0);
    const totalDowntime = allStats.reduce((sum,s)=>sum+(s.byType.downtime||0),0);
    const teamUc        = uCol(teamAvg);

    // Team summary bar
    out += '<div class="card" style="margin-bottom:12px;border-color:#8B5CF633;">'
      +'<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;">'
        +'<div>'
          +'<div style="font-size:13px;font-weight:800;color:#F8FAFC;">Team EGO</div>'
          +'<div style="font-size:10px;color:#475569;margin-top:2px;">'+rangeLabel+' &middot; '+activeCount+' of '+employees.length+' member'+(employees.length!==1?"s":"")+" active</div>"
        +'</div>'
        +'<div style="text-align:right;">'
          +'<div style="font-size:32px;font-weight:800;color:'+teamUc+';line-height:1;">'+teamAvg.toFixed(0)+'%</div>'
          +'<div style="font-size:9px;color:#64748B;margin-top:2px;">team avg utilization</div>'
        +'</div>'
      +'</div>'
      +'<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:12px;">'
        +'<div style="background:#0F172A;border-radius:8px;padding:10px;text-align:center;"><div style="font-size:9px;color:#8B5CF6;text-transform:uppercase;letter-spacing:1px;">Active Members</div><div style="font-size:20px;font-weight:800;color:#8B5CF6;margin-top:2px;">'+activeCount+'</div></div>'
        +'<div style="background:#0F172A;border-radius:8px;padding:10px;text-align:center;"><div style="font-size:9px;color:#3B82F6;text-transform:uppercase;letter-spacing:1px;">Total MCS</div><div style="font-size:20px;font-weight:800;color:#3B82F6;margin-top:2px;">'+totalMCS+'</div></div>'
        +'<div style="background:#0F172A;border-radius:8px;padding:10px;text-align:center;"><div style="font-size:9px;color:#A78BFA;text-transform:uppercase;letter-spacing:1px;">Total Audits</div><div style="font-size:20px;font-weight:800;color:#A78BFA;margin-top:2px;">'+totalAudit+'</div></div>'
        +'<div style="background:#0F172A;border-radius:8px;padding:10px;text-align:center;"><div style="font-size:9px;color:#6B7280;text-transform:uppercase;letter-spacing:1px;">Total Downtime</div><div style="font-size:20px;font-weight:800;color:#6B7280;margin-top:2px;">'+fmtH(totalDowntime)+'</div></div>'
      +'</div>'
      +'<div style="display:flex;justify-content:space-between;margin-bottom:4px;"><span style="font-size:10px;color:#64748B;">Team Avg Utilization</span><span style="font-size:10px;color:'+teamUc+';font-weight:700;">'+teamAvg.toFixed(1)+'%</span></div>'
      +h(teamAvg, teamUc)
    +'</div>';

    // Team comparison chart
    out += '<div class="card" style="margin-bottom:12px;"><div class="ctitle">🏅 Team Utilization Comparison</div>'
      +'<div style="position:relative;height:'+Math.max(employees.length*52+40,180)+'px;">'
        +'<canvas id="chart-team-bar"></canvas>'
      +'</div>'
    +'</div>';

    // Per-member breakdown rows (with mini task breakdown each)
    const teamRows = allStats.map(s => {
      const eu = uCol(s.avgUtil);
      const otherHrs = (s.byType.payer||0)+(s.byType.jira||0)+(s.byType.research||0)+(s.byType.others||0);
      return '<div style="padding:14px 0;border-bottom:1px solid #1E293B;">'
        +'<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">'
          +'<div style="display:flex;align-items:center;gap:10px;">'
            +'<div style="width:34px;height:34px;border-radius:50%;background:'+eu+'22;border:1px solid '+eu+';display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:800;color:'+eu+';">'+s.name[0].toUpperCase()+'</div>'
            +'<div>'
              +'<div style="font-size:13px;font-weight:700;color:#F1F5F9;">'+s.name+'</div>'
              +'<div style="font-size:10px;color:#475569;margin-top:1px;">'+s.days+' day'+(s.days!==1?"s":"")+" logged</div>"
            +'</div>'
          +'</div>'
          +'<div style="text-align:right;">'
            +'<div style="font-size:20px;font-weight:800;color:'+(s.days?eu:"#475569")+'">'+(s.days?s.avgUtil.toFixed(0)+"%":"—")+'</div>'
            +'<div style="font-size:9px;color:#475569;">avg util</div>'
          +'</div>'
        +'</div>'
        +(s.days ? '<div style="margin-bottom:8px;">'+h(s.avgUtil,eu)+'</div>' : '')
        +(s.days ? '<div style="display:flex;gap:12px;flex-wrap:wrap;">'
          +'<span style="font-size:10px;color:#64748B;">📋 MCS: <b style="color:#3B82F6;">'+(s.byType.mcs||0)+'</b></span>'
          +'<span style="font-size:10px;color:#64748B;">🔍 Audit: <b style="color:#8B5CF6;">'+(s.byType.audit||0)+'</b></span>'
          +'<span style="font-size:10px;color:#64748B;">📊 Other: <b style="color:#10B981;">'+fmtH(otherHrs)+'</b></span>'
          +'<span style="font-size:10px;color:#64748B;">☕ Downtime: <b style="color:#6B7280;">'+fmtH(s.byType.downtime||0)+'</b></span>'
        +'</div>' : '')
      +'</div>';
    }).join("");
    out += '<div class="card"><div class="ctitle">Member Breakdown — '+rangeLabel+'</div>'+teamRows+'</div>';
  }

  return out;
}

function setDashRange(range) {
  const today=todayStr();
  if(range==="today"){ dashFromDate=today; dashToDate=today; }
  else if(range==="week"){ const d=new Date(); const day=d.getDay()||7; d.setDate(d.getDate()-day+1); dashFromDate=d.toISOString().split("T")[0]; dashToDate=today; }
  else if(range==="mtd"){ dashFromDate=firstDayOfMonth(); dashToDate=today; }
  else if(range==="all"){ const allD=entries.map(e=>e.date).sort(); dashFromDate=allD[0]||firstDayOfMonth(); dashToDate=today; }
  dashFromDateDisplay = formatMMDDYYYY(dashFromDate);
  dashToDateDisplay = formatMMDDYYYY(dashToDate);
  renderMain();
}

// ── DASHBOARD CHARTS ───────────────────────────────
const CHART_DEFAULTS = {
  gridColor: "rgba(51,65,85,0.6)",
  tickColor: "#64748B",
  tickFont: { size: 10 },
  legendColor: "#94A3B8",
  legendFont: { size: 10 }
};

function destroyDashCharts() {
  Object.values(dashCharts).forEach(c => { try { c.destroy(); } catch(e){} });
  dashCharts = {};
}

function drawDashboardCharts() {
  if(currentView !== "dashboard") return;
  destroyDashCharts();

  const empEntries = entries.filter(e => e.employee === currentEmp && e.date >= dashFromDate && e.date <= dashToDate);
  const dates = [...new Set(empEntries.map(e => e.date))].sort();

  // ── EMPLOYEE VIEW CHARTS ──────────────────────────
  if(dashLevel === "employee") {

    // Chart 1: Daily Utilization Trend (line)
    const trendCanvas = document.getElementById("chart-util-trend");
    if(trendCanvas) {
      if(dates.length === 0) {
        const ctx = trendCanvas.getContext("2d");
        ctx.fillStyle = "#475569"; ctx.font = "12px sans-serif"; ctx.textAlign = "center";
        ctx.fillText("No data in selected range", trendCanvas.width/2, trendCanvas.height/2);
      } else {
        const utilVals = dates.map(d => parseFloat(calcUtil(currentEmp, d).toFixed(1)));
        dashCharts.trend = new Chart(trendCanvas, {
          type: "line",
          data: {
            labels: dates.map(d => formatMMDDYYYY(d)),
            datasets: [{
              label: "Utilization %",
              data: utilVals,
              borderColor: "#3B82F6",
              backgroundColor: "rgba(59,130,246,0.07)",
              fill: true, tension: 0.4,
              pointBackgroundColor: utilVals.map(v => v>=100?"#10B981":v>=60?"#F59E0B":"#EF4444"),
              pointBorderColor:     utilVals.map(v => v>=100?"#10B981":v>=60?"#F59E0B":"#EF4444"),
              pointRadius: dates.length > 20 ? 2 : 5,
              pointHoverRadius: 7, borderWidth: 2
            }]
          },
          options: {
            responsive: true, maintainAspectRatio: false,
            plugins: {
              legend: { display: false },
              tooltip: { backgroundColor:"#1E293B", borderColor:"#334155", borderWidth:1, titleColor:"#94A3B8", bodyColor:"#E2E8F0",
                callbacks: { label: ctx => "  "+ctx.parsed.y+"%" } }
            },
            scales: {
              x: { grid:{color:CHART_DEFAULTS.gridColor}, ticks:{color:CHART_DEFAULTS.tickColor, font:CHART_DEFAULTS.tickFont, maxTicksLimit:10, maxRotation:40} },
              y: { grid:{color:CHART_DEFAULTS.gridColor}, ticks:{color:CHART_DEFAULTS.tickColor, font:CHART_DEFAULTS.tickFont, callback:v=>v+"%"},
                suggestedMin:0, suggestedMax:120 }
            }
          }
        });
      }
    }

    // Chart 2: Task Mix (doughnut)
    const mixCanvas = document.getElementById("chart-task-mix");
    if(mixCanvas) {
      const rs = getRangeStats(currentEmp, dashFromDate, dashToDate);
      const mixLabels=[], mixData=[], mixColors=[];
      TASKS.forEach(t => {
        const val = rs.byType[t.id]||0;
        if(val > 0) { mixLabels.push(t.icon+" "+t.label); mixData.push(parseFloat(val.toFixed(2))); mixColors.push(t.color); }
      });
      if(mixData.length > 0) {
        dashCharts.mix = new Chart(mixCanvas, {
          type: "doughnut",
          data: { labels: mixLabels, datasets:[{ data:mixData, backgroundColor:mixColors.map(c=>c+"CC"), borderColor:mixColors, borderWidth:1.5, hoverOffset:8 }] },
          options: {
            responsive: true, maintainAspectRatio: false, cutout:"62%",
            plugins: {
              legend: { position:"right", labels:{color:CHART_DEFAULTS.legendColor, font:CHART_DEFAULTS.legendFont, padding:8, boxWidth:10, usePointStyle:true} },
              tooltip: { backgroundColor:"#1E293B", borderColor:"#334155", borderWidth:1, titleColor:"#94A3B8", bodyColor:"#E2E8F0" }
            }
          }
        });
      } else {
        const ctx = mixCanvas.getContext("2d");
        ctx.fillStyle="#475569"; ctx.font="12px sans-serif"; ctx.textAlign="center";
        ctx.fillText("No data yet", mixCanvas.width/2, mixCanvas.height/2);
      }
    }

    // Chart 3: MCS vs Audit daily (grouped bar)
    const mcsCanvas = document.getElementById("chart-mcs-audit");
    if(mcsCanvas) {
      if(dates.length === 0) {
        const ctx = mcsCanvas.getContext("2d");
        ctx.fillStyle="#475569"; ctx.font="12px sans-serif"; ctx.textAlign="center";
        ctx.fillText("No data in selected range", mcsCanvas.width/2, mcsCanvas.height/2);
      } else {
        const mcsVals   = dates.map(d => empEntries.filter(e=>e.date===d&&e.task_type==="mcs").reduce((s,e)=>s+(e.count||0),0));
        const auditVals = dates.map(d => empEntries.filter(e=>e.date===d&&e.task_type==="audit").reduce((s,e)=>s+(e.count||0),0));
        dashCharts.mcsAudit = new Chart(mcsCanvas, {
          type: "bar",
          data: { labels: dates.map(d=>formatMMDDYYYY(d)), datasets: [
            { label:"📋 MCS",   data:mcsVals,   backgroundColor:"rgba(59,130,246,0.75)",  borderColor:"#3B82F6", borderWidth:1, borderRadius:4 },
            { label:"🔍 Audit", data:auditVals, backgroundColor:"rgba(139,92,246,0.75)", borderColor:"#8B5CF6", borderWidth:1, borderRadius:4 }
          ]},
          options: {
            responsive:true, maintainAspectRatio:false,
            plugins: {
              legend:{ labels:{color:CHART_DEFAULTS.legendColor, font:CHART_DEFAULTS.legendFont, boxWidth:10, padding:10} },
              tooltip:{ backgroundColor:"#1E293B", borderColor:"#334155", borderWidth:1, titleColor:"#94A3B8", bodyColor:"#E2E8F0" }
            },
            scales: {
              x:{ grid:{color:CHART_DEFAULTS.gridColor}, ticks:{color:CHART_DEFAULTS.tickColor, font:CHART_DEFAULTS.tickFont, maxTicksLimit:10, maxRotation:40} },
              y:{ grid:{color:CHART_DEFAULTS.gridColor}, ticks:{color:CHART_DEFAULTS.tickColor, font:CHART_DEFAULTS.tickFont}, suggestedMin:0 }
            }
          }
        });
      }
    }
  }

  // ── TEAM VIEW CHARTS ─────────────────────────────
  if(dashLevel === "team") {
    const teamCanvas = document.getElementById("chart-team-bar");
    if(teamCanvas && employees.length > 0) {
      const teamStats = employees.map(e => {
        const s = getRangeStats(e, dashFromDate, dashToDate);
        return { name:e, util:parseFloat(s.avgUtil.toFixed(1)), days:s.days };
      });
      dashCharts.team = new Chart(teamCanvas, {
        type: "bar",
        data: {
          labels: teamStats.map(t=>t.name),
          datasets:[{
            label:"Avg Util %",
            data: teamStats.map(t=>t.util),
            backgroundColor: teamStats.map(t=>t.util>=100?"rgba(16,185,129,0.75)":t.util>=60?"rgba(245,158,11,0.75)":"rgba(239,68,68,0.75)"),
            borderColor:     teamStats.map(t=>t.util>=100?"#10B981":t.util>=60?"#F59E0B":"#EF4444"),
            borderWidth:1, borderRadius:6
          }]
        },
        options: {
          indexAxis:"y", responsive:true, maintainAspectRatio:false,
          plugins: {
            legend:{ display:false },
            tooltip:{ backgroundColor:"#1E293B", borderColor:"#334155", borderWidth:1, titleColor:"#94A3B8", bodyColor:"#E2E8F0",
              callbacks:{ label:ctx=>"  Avg: "+ctx.parsed.x+"%" } }
          },
          scales: {
            x:{ grid:{color:CHART_DEFAULTS.gridColor}, ticks:{color:CHART_DEFAULTS.tickColor, font:CHART_DEFAULTS.tickFont, callback:v=>v+"%"}, suggestedMax:120 },
            y:{ grid:{color:"transparent"}, ticks:{color:"#94A3B8", font:{size:11, weight:"600"}} }
          }
        }
      });
    }
  }
}

// ── HISTORY ────────────────────────────────────────
function buildHistory() {
  if(!histFrom) histFrom = todayStr();
  if(!histTo)   histTo   = todayStr();
  if(!histFromDisplay) histFromDisplay = formatMMDDYYYY(histFrom);
  if(!histToDisplay)   histToDisplay   = formatMMDDYYYY(histTo);

  const he = entries.filter(e=>e.employee===currentEmp&&e.date>=histFrom&&e.date<=histTo).sort((a,b)=>b.logged_at.localeCompare(a.logged_at));

  // Group entries by date
  const dateGroups = {};
  he.forEach(e => {
    if(!dateGroups[e.date]) dateGroups[e.date] = [];
    dateGroups[e.date].push(e);
  });
  const sortedDates = Object.keys(dateGroups).sort((a,b)=>b.localeCompare(a));

  const cards = sortedDates.length ? sortedDates.map(date => {
    const dayEntries = dateGroups[date];
    const dayLabel = date===todayStr()?"Today":date===yesterdayStr()?"Yesterday":formatMMDDYYYY(date);
    const entryCards = dayEntries.map(e => {
      const t=TASKS.find(x=>x.id===e.task_type)||{color:"#334155",icon:"?",label:e.task_type,mode:""};
      return '<div class="entry" style="border-left-color:'+t.color+';margin-bottom:5px;">'
        +'<div style="flex:1;">'
          +'<div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap;">'
            +'<span style="font-size:12px;font-weight:700;color:'+t.color+'">'+t.icon+" "+t.label+'</span>'
            +(e.jira_number?'<span class="jbadge">'+e.jira_number+'</span>':"")
            +(t.mode==="count"
              ?'<span class="cbadge" style="background:'+t.color+'22;color:'+t.color+';margin-left:auto">'+e.count+' items</span>'
              :'<span style="font-size:13px;font-weight:700;color:#E2E8F0;margin-left:auto">'+fmtH(parseFloat(e.hours)||0)+'</span>')
          +'</div>'
          +(e.description?'<div style="font-size:11px;color:#64748B;margin-top:5px;line-height:1.5;">'+e.description+'</div>':"")
          +'<div style="font-size:9px;color:#475569;margin-top:3px;">'+new Date(e.logged_at).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})+'</div>'
        +'</div>'
      +'</div>';
    }).join("");
    return '<div style="margin-bottom:12px;">'
      +'<div style="font-size:11px;font-weight:700;color:#64748B;text-transform:uppercase;letter-spacing:1px;margin-bottom:6px;padding-left:2px;">'+dayLabel+' · '+dayEntries.length+' entr'+(dayEntries.length===1?'y':'ies')+'</div>'
      +entryCards
    +'</div>';
  }).join("") : '<div class="card"><div class="empty">No entries in selected range for '+currentEmp+'</div></div>';

  return '<div class="card" style="margin-bottom:12px;padding:10px 16px;">'
    +'<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">'
      +'<span style="font-size:10px;font-weight:700;color:#64748B;text-transform:uppercase;letter-spacing:1px;white-space:nowrap;">📅 Date Range</span>'
      +buildDateControl(histFromDisplay,"histFromDisplay=this.value","if(parseMMDDYYYY(histFromDisplay)){histFrom=parseMMDDYYYY(histFromDisplay);renderMain();}","hist-from-picker",histFrom,"histFrom=this.value;histFromDisplay=formatMMDDYYYY(this.value);renderMain()",todayStr(),"finp")
      +'<span style="color:#475569;font-size:12px;">→</span>'
      +buildDateControl(histToDisplay,"histToDisplay=this.value","if(parseMMDDYYYY(histToDisplay)){histTo=parseMMDDYYYY(histToDisplay);renderMain();}","hist-to-picker",histTo,"histTo=this.value;histToDisplay=formatMMDDYYYY(this.value);renderMain()",todayStr(),"finp")
      +'<button class="qbtn" onclick="histFrom=todayStr();histTo=todayStr();histFromDisplay=formatMMDDYYYY(todayStr());histToDisplay=formatMMDDYYYY(todayStr());renderMain()">Today</button>'
      +'<button class="qbtn" onclick="var y=yesterdayStr();histFrom=y;histTo=y;histFromDisplay=formatMMDDYYYY(y);histToDisplay=formatMMDDYYYY(y);renderMain()">Yesterday</button>'
      +'<button class="qbtn" onclick="histFrom=firstDayOfMonth();histTo=todayStr();histFromDisplay=formatMMDDYYYY(histFrom);histToDisplay=formatMMDDYYYY(histTo);renderMain()">MTD</button>'
      +'<button class="qbtn" onclick="var d=new Date();d.setDate(d.getDate()-6);histFrom=d.toISOString().slice(0,10);histTo=todayStr();histFromDisplay=formatMMDDYYYY(histFrom);histToDisplay=formatMMDDYYYY(histTo);renderMain()">Last 7D</button>'
      +'<div style="font-size:10px;color:#64748B;margin-left:auto;">'+he.length+' total entries</div>'
    +'</div>'
  +'</div>'+cards;
}

