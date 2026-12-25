// ── HOME / OVERVIEW ────────────────────────────────
function buildHome() {
  const today    = todayStr();
  const todayFmt = formatMMDDYYYY(today);
  const dayName  = new Date(today+"T12:00:00").toLocaleDateString("en-US",{weekday:"long"});

  // ── Compute alerts ────────────────────────────────
  const notLoggedToday  = employees.filter(e => !entries.some(x => x.employee===e && x.date===today));
  const overdueAppeals  = appealRecords.filter(a => a.status==="Pending" && a.appeal_deadline && a.appeal_deadline < today);
  const nearDeadline    = appealRecords.filter(a => {
    if(a.status!=="Pending" || !a.appeal_deadline) return false;
    const daysLeft = Math.ceil((new Date(a.appeal_deadline)-new Date(today))/(1000*60*60*24));
    return daysLeft >= 0 && daysLeft <= 3;
  });
  const aging90Issues   = issues.filter(i => i.status==="In Progress" && i.aging_90_plus==="Yes");
  const openIssues      = issues.filter(i => i.status==="In Progress");
  const pendingAppeals  = appealRecords.filter(a => a.status==="Pending");
  const totalAlerts     = notLoggedToday.length + overdueAppeals.length + aging90Issues.length + nearDeadline.length;

  // ── MTD pace ──────────────────────────────────────
  const monthStart = firstDayOfMonth();
  const d = new Date(); const totalDays = new Date(d.getFullYear(),d.getMonth()+1,0).getDate();
  const dayOfMonth = d.getDate(); const daysLeft = totalDays - dayOfMonth;
  const workDaysPassed = Math.round(dayOfMonth * 5/7);
  const workDaysLeft   = Math.round(daysLeft * 5/7);
  if(!homeFrom) homeFrom = firstDayOfMonth();
  if(!homeTo)   homeTo   = today;
  const teamMCS   = employees.reduce((s,e)=>{ const rs=getRangeStats(e,homeFrom,homeTo); return s+(rs.byType.mcs||0); },0);
  const teamAudit = employees.reduce((s,e)=>{ const rs=getRangeStats(e,homeFrom,homeTo); return s+(rs.byType.audit||0); },0);
  const mcsTarget = employees.length * 30;
  const auditTarget = employees.length * 30;
  const activeToday = employees.filter(e => entries.some(x=>x.employee===e&&x.date===today));
  const teamAvgUtil = activeToday.length
    ? activeToday.reduce((s,e)=>s+calcUtil(e,today),0)/activeToday.length : 0;

  let out = "";

  // ── HEADER ────────────────────────────────────────
  if(!homeFromDisplay) homeFromDisplay = formatMMDDYYYY(homeFrom);
  if(!homeToDisplay)   homeToDisplay   = formatMMDDYYYY(homeTo);

  out += '<div style="display:flex;align-items:flex-start;justify-content:space-between;margin-bottom:18px;flex-wrap:wrap;gap:10px;">'
    +'<div>'
      +'<div style="font-size:22px;font-weight:800;color:#F8FAFC;">Good '+getTimeGreeting()+', team 👋</div>'
      +'<div style="font-size:12px;color:#64748B;margin-top:3px;">'+dayName+' · '+todayFmt+' · '+employees.length+' member'+(employees.length!==1?'s':'')+'</div>'
    +'</div>'
    +(totalAlerts > 0
      ? '<div style="display:flex;align-items:center;gap:6px;background:#EF444422;border:1px solid #EF4444;border-radius:8px;padding:8px 14px;">'
          +'<span style="font-size:16px;">🔴</span>'
          +'<span style="font-size:12px;font-weight:700;color:#EF4444;">'+totalAlerts+' alert'+(totalAlerts!==1?'s':'')+' need attention</span>'
        +'</div>'
      : '<div style="display:flex;align-items:center;gap:6px;background:#10B98122;border:1px solid #10B981;border-radius:8px;padding:8px 14px;">'
          +'<span style="font-size:16px;">✅</span>'
          +'<span style="font-size:12px;font-weight:700;color:#10B981;">All clear — no alerts today</span>'
        +'</div>')
  +'</div>'
  +'<div class="card" style="padding:10px 16px;margin-bottom:14px;">'
    +'<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">'
      +'<span style="font-size:10px;font-weight:700;color:#64748B;text-transform:uppercase;letter-spacing:1px;white-space:nowrap;">📅 Date Range</span>'
      +buildDateControl(homeFromDisplay,"homeFromDisplay=this.value","if(parseMMDDYYYY(homeFromDisplay)){homeFrom=parseMMDDYYYY(homeFromDisplay);renderMain();}","home-from-picker",homeFrom,"homeFrom=this.value;homeFromDisplay=formatMMDDYYYY(this.value);renderMain()",todayStr(),"finp")
      +'<span style="color:#475569;font-size:12px;">→</span>'
      +buildDateControl(homeToDisplay,"homeToDisplay=this.value","if(parseMMDDYYYY(homeToDisplay)){homeTo=parseMMDDYYYY(homeToDisplay);renderMain();}","home-to-picker",homeTo,"homeTo=this.value;homeToDisplay=formatMMDDYYYY(this.value);renderMain()",todayStr(),"finp")
      +'<button class="qbtn" onclick="homeFrom=todayStr();homeTo=todayStr();homeFromDisplay=formatMMDDYYYY(todayStr());homeToDisplay=formatMMDDYYYY(todayStr());renderMain()">Today</button>'
      +'<button class="qbtn" onclick="var y=yesterdayStr();homeFrom=y;homeTo=y;homeFromDisplay=formatMMDDYYYY(y);homeToDisplay=formatMMDDYYYY(y);renderMain()">Yesterday</button>'
      +'<button class="qbtn" onclick="homeFrom=firstDayOfMonth();homeTo=todayStr();homeFromDisplay=formatMMDDYYYY(homeFrom);homeToDisplay=formatMMDDYYYY(homeTo);renderMain()">MTD</button>'
      +'<button class="qbtn" onclick="var d=new Date();d.setDate(d.getDate()-6);homeFrom=d.toISOString().slice(0,10);homeTo=todayStr();homeFromDisplay=formatMMDDYYYY(homeFrom);homeToDisplay=formatMMDDYYYY(homeTo);renderMain()">Last 7D</button>'
    +'</div>'
  +'</div>';

  // ── ALERT BANNERS ─────────────────────────────────
  if(notLoggedToday.length > 0) {
    out += '<div style="background:#F59E0B18;border:1px solid #F59E0B44;border-left:3px solid #F59E0B;border-radius:8px;padding:10px 14px;margin-bottom:8px;display:flex;align-items:center;gap:10px;">'
      +'<span style="font-size:15px;">⏰</span>'
      +'<div style="flex:1;">'
        +'<div style="font-size:11px;font-weight:700;color:#F59E0B;">'+notLoggedToday.length+' member'+(notLoggedToday.length!==1?'s have':' has')+' not logged today</div>'
        +'<div style="font-size:10px;color:#64748B;margin-top:2px;">'+notLoggedToday.join(' · ')+'</div>'
      +'</div>'
      +'<button onclick="switchView(\'log\')" class="qbtn" style="white-space:nowrap;">Go to Log →</button>'
    +'</div>';
  }
  if(overdueAppeals.length > 0) {
    out += '<div style="background:#EF444418;border:1px solid #EF444444;border-left:3px solid #EF4444;border-radius:8px;padding:10px 14px;margin-bottom:8px;display:flex;align-items:center;gap:10px;">'
      +'<span style="font-size:15px;">⚖️</span>'
      +'<div style="flex:1;">'
        +'<div style="font-size:11px;font-weight:700;color:#EF4444;">'+overdueAppeals.length+' appeal'+(overdueAppeals.length!==1?'s are':' is')+' past deadline</div>'
        +'<div style="font-size:10px;color:#64748B;margin-top:2px;">'+overdueAppeals.slice(0,3).map(a=>(a.practice_name||a.claim_id)).join(' · ')+'</div>'
      +'</div>'
      +'<button onclick="switchView(\'appeals\')" class="qbtn" style="white-space:nowrap;border-color:#EF4444;color:#EF4444;">View Appeals →</button>'
    +'</div>';
  }
  if(nearDeadline.length > 0) {
    out += '<div style="background:#F97316 18;border:1px solid #F9731644;border-left:3px solid #F97316;border-radius:8px;padding:10px 14px;margin-bottom:8px;display:flex;align-items:center;gap:10px;">'
      +'<span style="font-size:15px;">⏳</span>'
      +'<div style="flex:1;">'
        +'<div style="font-size:11px;font-weight:700;color:#F97316;">'+nearDeadline.length+' appeal'+(nearDeadline.length!==1?'s due':' due')+' within 3 days</div>'
        +'<div style="font-size:10px;color:#64748B;margin-top:2px;">'+nearDeadline.slice(0,3).map(a=>(a.practice_name||a.claim_id)+" ("+formatMMDDYYYY(a.appeal_deadline)+")").join(' · ')+'</div>'
      +'</div>'
      +'<button onclick="switchView(\'appeals\')" class="qbtn" style="white-space:nowrap;border-color:#F97316;color:#F97316;">View Appeals →</button>'
    +'</div>';
  }
  if(aging90Issues.length > 0) {
    out += '<div style="background:#8B5CF618;border:1px solid #8B5CF644;border-left:3px solid #8B5CF6;border-radius:8px;padding:10px 14px;margin-bottom:8px;display:flex;align-items:center;gap:10px;">'
      +'<span style="font-size:15px;">🎯</span>'
      +'<div style="flex:1;">'
        +'<div style="font-size:11px;font-weight:700;color:#A78BFA;">'+aging90Issues.length+' issue'+(aging90Issues.length!==1?'s are':' is')+' 90+ days aging and still open</div>'
        +'<div style="font-size:10px;color:#64748B;margin-top:2px;">'+aging90Issues.slice(0,3).map(i=>i.practice_name).join(' · ')+'</div>'
      +'</div>'
      +'<button onclick="switchView(\'issues\')" class="qbtn" style="white-space:nowrap;border-color:#8B5CF6;color:#A78BFA;">View Issues →</button>'
    +'</div>';
  }

  // ── TEAM STAT STRIP ───────────────────────────────
  const teamUtilColor = uCol(teamAvgUtil);
  out += '<div style="display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin-bottom:16px;">'
    +'<div class="scard" style="border-color:'+teamUtilColor+'44;">'
      +'<div class="sl">Team Avg Today</div>'
      +'<div class="sv" style="color:'+teamUtilColor+';">'+(activeToday.length?teamAvgUtil.toFixed(0)+"%" : "—")+'</div>'
      +'<div class="ss">'+activeToday.length+' of '+employees.length+' logged</div>'
    +'</div>'
    +'<div class="scard"><div class="sl">MTD MCS</div><div class="sv" style="color:#3B82F6;">'+teamMCS+'</div><div class="ss">team total</div></div>'
    +'<div class="scard"><div class="sl">MTD Audits</div><div class="sv" style="color:#8B5CF6;">'+teamAudit+'</div><div class="ss">team total</div></div>'
    +'<div class="scard" style="cursor:pointer;" onclick="switchView(\'issues\')">'
      +'<div class="sl">Open Issues</div>'
      +'<div class="sv" style="color:'+(openIssues.length>0?"#F59E0B":"#10B981")+'">'+(openIssues.length||"0")+'</div>'
      +'<div class="ss">click to view</div>'
    +'</div>'
    +'<div class="scard" style="cursor:pointer;" onclick="switchView(\'appeals\')">'
      +'<div class="sl">Pending Appeals</div>'
      +'<div class="sv" style="color:'+(pendingAppeals.length>0?"#F97316":"#10B981")+'">'+(pendingAppeals.length||"0")+'</div>'
      +'<div class="ss">click to view</div>'
    +'</div>'
  +'</div>';

  // ── MAIN BODY: Team Today + Quick Log ─────────────
  out += '<div style="display:grid;grid-template-columns:1fr 340px;gap:14px;margin-bottom:14px;">';

  // LEFT: Team Today attendance grid
  const isSingleDay = homeFrom === homeTo;
  const teamCards = employees.map(e => {
    const rs  = getRangeStats(e, homeFrom, homeTo);
    const rangeUtil = rs.days > 0 ? rs.avgUtil : 0;
    const uc = uCol(rangeUtil);
    const hasEntries = rs.de.length > 0;
    const isSelected = e === currentEmp;
    const mcs   = rs.byType.mcs   || 0;
    const audit = rs.byType.audit || 0;
    const rangeLabel = isSingleDay
      ? (hasEntries ? rangeUtil.toFixed(0) + "% util" : "No entries")
      : (hasEntries ? "Avg " + rangeUtil.toFixed(0) + "% · " + rs.days + " day" + (rs.days!==1?"s":"") : "No entries");
    return '<div style="background:#0F172A;border:1px solid '+(isSelected?"#3B82F6":"#334155")+';border-radius:10px;padding:12px;cursor:pointer;transition:all 0.15s;" onclick="selectEmpAndLog(\''+esc(e)+'\')">'
      +'<div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;">'
        +'<div style="width:32px;height:32px;border-radius:50%;background:'+uc+'22;border:2px solid '+(hasEntries?uc:"#334155")+';display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:800;color:'+(hasEntries?uc:"#475569")+';flex-shrink:0;">'+e[0].toUpperCase()+'</div>'
        +'<div style="flex:1;min-width:0;">'
          +'<div style="font-size:12px;font-weight:700;color:#F1F5F9;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">'+e+'</div>'
          +'<div style="font-size:9px;color:'+(hasEntries?uc:"#475569")+';margin-top:1px;">'+rangeLabel+'</div>'
        +'</div>'
        +'<div style="font-size:18px;font-weight:800;color:'+(hasEntries?uc:"#334155")+';">'+(hasEntries?rangeUtil.toFixed(0)+"%":"—")+'</div>'
      +'</div>'
      +(hasEntries
        ? '<div style="height:4px;background:#1E293B;border-radius:2px;overflow:hidden;"><div style="height:100%;width:'+Math.min(rangeUtil,100)+'%;background:'+uc+';border-radius:2px;transition:width 0.4s;"></div></div>'
        : '<div style="height:4px;background:#1E293B;border-radius:2px;"></div>')
      +'<div style="display:flex;gap:8px;margin-top:7px;">'
        +'<span style="font-size:9px;color:#64748B;">MCS: <b style="color:#3B82F6;">'+mcs+'</b></span>'
        +'<span style="font-size:9px;color:#64748B;">Audit: <b style="color:#8B5CF6;">'+audit+'</b></span>'
        +(rs.de.length>0?'<span style="font-size:9px;color:#64748B;margin-left:auto;">'+rs.de.length+' entries</span>':"")
      +'</div>'
    +'</div>';
  }).join("");

  out += '<div>'
    +'<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">'
      +'<div class="ctitle" style="margin-bottom:0;">👥 Team · '+homeFromDisplay+' → '+homeToDisplay+'</div>'
      +'<button onclick="switchView(\'dashboard\')" class="qbtn">Full Dashboard →</button>'
    +'</div>'
    +'<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:8px;">'+teamCards+'</div>'
  +'</div>';

  // RIGHT: Quick Log panel for current employee
  const task = TASKS.find(t=>t.id===appState.type);
  const empUtil = calcUtil(currentEmp, today);
  const empUc   = uCol(empUtil);
  const hasEntry = entries.some(x=>x.employee===currentEmp&&x.date===today);

  const taskBtns = TASKS.map(t =>
    '<button onclick="setType(\''+t.id+'\')" style="padding:6px 8px;border-radius:6px;border:1px solid '+(appState.type===t.id?t.color:"#334155")+';background:'+(appState.type===t.id?t.color+"22":"#0F172A")+';color:'+(appState.type===t.id?t.color:"#64748B")+';font-size:10px;cursor:pointer;text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">'+t.icon+" "+t.label+'</button>'
  ).join("");

  let qFields = "";
  if(task.mode==="count"){
    qFields = '<label class="flbl">Count <span style="color:#475569;">(target '+task.target+'/day)</span></label>'
      +'<input class="finp" type="number" min="1" placeholder="e.g. 15" value="'+appState.count+'" oninput="appState.count=this.value" style="font-size:13px;"/>';
  } else {
    qFields = '<div class="g2">'
      +'<div><label class="flbl">Hours</label><select class="fsel" onchange="appState.hours=this.value">'
      +[0,1,2,3,4,5,6,7,8].map(n=>'<option value="'+n+'"'+(appState.hours==n?" selected":"")+'>'+n+'h</option>').join("")
      +'</select></div>'
      +'<div><label class="flbl">Minutes</label><select class="fsel" onchange="appState.minutes=this.value">'
      +[0,15,30,45].map(n=>'<option value="'+n+'"'+(appState.minutes==n?" selected":"")+'>'+n+'m</option>').join("")
      +'</select></div></div>';
    if(appState.type==="jira")
      qFields += '<label class="flbl">Jira #</label><input class="finp" placeholder="PROJ-1234" value="'+appState.jira+'" style="border-color:#F59E0B" oninput="appState.jira=this.value"/>';
  }

  out += '<div class="card" style="display:flex;flex-direction:column;gap:0;">'
    +'<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">'
      +'<div class="ctitle" style="margin-bottom:0;">⚡ Quick Log</div>'
      +'<div style="font-size:20px;font-weight:800;color:'+(hasEntry?empUc:"#475569")+'">'+(hasEntry?empUtil.toFixed(0)+"%":"—")+'</div>'
    +'</div>'
    +'<div style="background:#0F172A;border-radius:8px;padding:8px;margin-bottom:10px;">'
      +'<div style="font-size:9px;color:#475569;text-transform:uppercase;letter-spacing:1px;margin-bottom:5px;">Logging as</div>'
      +'<select class="fsel" style="width:100%;" onchange="selectEmp(this.value)">'
      +employees.map(e=>'<option value="'+e+'"'+(e===currentEmp?" selected":"")+'>'+e+'</option>').join("")
      +'</select>'
    +'</div>'
    +'<div style="font-size:9px;color:#64748B;text-transform:uppercase;letter-spacing:1px;margin-bottom:5px;">Task</div>'
    +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;margin-bottom:8px;">'+taskBtns+'</div>'
    +qFields
    +'<label class="flbl">Notes</label>'
    +'<textarea class="finp" rows="2" style="resize:none;font-size:12px;" placeholder="Brief note..." oninput="appState.desc=this.value">'+appState.desc+'</textarea>'
    +'<button class="sub-btn" onclick="logEntry()" style="margin-top:8px;">Log Entry</button>'
    +(hasEntry?'<div style="font-size:10px;color:#64748B;text-align:center;margin-top:6px;">'+empUtil.toFixed(0)+'% · <span style="cursor:pointer;color:#3B82F6;" onclick="switchView(\'log\')">View full log →</span></div>':"")
  +'</div>';

  out += '</div>'; // end two-col grid

  // ── BOTTOM ROW: Recent Issues + CA Agenda Today + Recent Appeals ──
  out += '<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:12px;margin-top:4px;">';

  // Open Issues
  const topIssues = openIssues.slice(0,4);
  out += '<div class="card">'
    +'<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">'
      +'<div class="ctitle" style="margin-bottom:0;">🎯 Open Issues</div>'
      +'<button onclick="switchView(\'issues\')" class="qbtn">View All</button>'
    +'</div>'
    +(topIssues.length
      ? topIssues.map(i=>'<div style="padding:8px 0;border-bottom:1px solid #1E293B;">'
          +'<div style="display:flex;align-items:center;gap:6px;">'
            +'<span style="font-size:10px;background:'+(i.aging_90_plus==="Yes"?"#EF444422":"#F59E0B22")+';color:'+(i.aging_90_plus==="Yes"?"#EF4444":"#F59E0B")+';border-radius:3px;padding:1px 5px;font-weight:700;flex-shrink:0;">'+(i.aging_90_plus==="Yes"?"90+":"Open")+'</span>'
            +'<span style="font-size:11px;font-weight:600;color:#E2E8F0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">'+i.practice_name+'</span>'
          +'</div>'
          +'<div style="font-size:9px;color:#64748B;margin-top:3px;">'+i.issue_type+' · CA: '+i.ca_name+'</div>'
        +'</div>').join("")
      : '<div class="empty" style="padding:16px 0;">No open issues 🎉</div>')
  +'</div>';

  // Today's CA Agenda
  const todayAgenda = agendaRecords.filter(a=>a.meeting_date===today).slice(0,4);
  const upcomingAgenda = agendaRecords.filter(a=>a.meeting_date>today&&a.meeting_date<=new Date(Date.now()+7*86400000).toISOString().split("T")[0]).slice(0,4);
  const agendaItems = todayAgenda.length ? todayAgenda : upcomingAgenda;
  out += '<div class="card">'
    +'<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">'
      +'<div class="ctitle" style="margin-bottom:0;">🗓 '+(todayAgenda.length?"Today\'s Agenda":"Upcoming Agenda")+'</div>'
      +'<button onclick="switchView(\'agenda\')" class="qbtn">View All</button>'
    +'</div>'
    +(agendaItems.length
      ? agendaItems.map(a=>'<div style="padding:8px 0;border-bottom:1px solid #1E293B;">'
          +'<div style="display:flex;align-items:center;gap:6px;">'
            +'<span style="font-size:10px;background:'+(a.meeting_status==="Completed"?"#10B98122":"#F59E0B22")+';color:'+(a.meeting_status==="Completed"?"#10B981":"#F59E0B")+';border-radius:3px;padding:1px 5px;font-weight:700;">'+a.meeting_status+'</span>'
            +'<span style="font-size:11px;font-weight:600;color:#E2E8F0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">'+a.agenda_title+'</span>'
          +'</div>'
          +'<div style="font-size:9px;color:#64748B;margin-top:3px;">'+formatMMDDYYYY(a.meeting_date)+' · CA: '+a.ca_name+'</div>'
        +'</div>').join("")
      : '<div class="empty" style="padding:16px 0;">No meetings scheduled</div>')
  +'</div>';

  // Pending Appeals
  const topAppeals = pendingAppeals.slice(0,4);
  out += '<div class="card">'
    +'<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">'
      +'<div class="ctitle" style="margin-bottom:0;">⚖️ Pending Appeals</div>'
      +'<button onclick="switchView(\'appeals\')" class="qbtn">View All</button>'
    +'</div>'
    +(topAppeals.length
      ? topAppeals.map(a=>{
          const isOver = a.appeal_deadline && a.appeal_deadline < today;
          const daysLeft = a.appeal_deadline ? Math.ceil((new Date(a.appeal_deadline)-new Date(today))/(1000*60*60*24)) : null;
          return '<div style="padding:8px 0;border-bottom:1px solid #1E293B;">'
            +'<div style="display:flex;align-items:center;gap:6px;">'
              +(isOver
                ? '<span style="font-size:10px;background:#EF444422;color:#EF4444;border-radius:3px;padding:1px 5px;font-weight:700;">OVERDUE</span>'
                : daysLeft!==null && daysLeft<=3
                  ? '<span style="font-size:10px;background:#F9731622;color:#F97316;border-radius:3px;padding:1px 5px;font-weight:700;">'+daysLeft+'d left</span>'
                  : '<span style="font-size:10px;background:#F59E0B22;color:#F59E0B;border-radius:3px;padding:1px 5px;font-weight:700;">Pending</span>')
              +'<span style="font-size:11px;font-weight:600;color:#E2E8F0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">'+(a.practice_name||a.claim_id)+'</span>'
            +'</div>'
            +'<div style="font-size:9px;color:#64748B;margin-top:3px;">'+a.appeal_type+' · '+(a.payer||"No payer")+(a.appeal_amount?" · $"+parseFloat(a.appeal_amount).toLocaleString():"")+'</div>'
          +'</div>';
        }).join("")
      : '<div class="empty" style="padding:16px 0;">No pending appeals 🎉</div>')
  +'</div>';

  out += '</div>'; // end bottom row

  return out;
}

function getTimeGreeting() {
  const h = new Date().getHours();
  return h < 12 ? "morning" : h < 17 ? "afternoon" : "evening";
}

function selectEmpAndLog(name) {
  currentEmp = name;
  renderAll();
}

