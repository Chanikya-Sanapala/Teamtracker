// ── ISSUE TRACKER ─────────────────────────────────
function buildIssues() {
  const statusColor = s => s==="Resolved" ? "#10B981" : "#F59E0B";
  const statusBg    = s => s==="Resolved" ? "#10B98122" : "#F59E0B22";

  // Filters
  const empOpts = '<option value="all">All Employees</option>'
    + employees.map(e=>'<option value="'+e+'"'+(issueFilter.emp===e?' selected':'')+'>'+e+'</option>').join("");

  let filtered = issues.filter(i => {
    if(issueFilter.emp!=="all" && i.employee!==issueFilter.emp) return false;
    if(issueFilter.status!=="all" && i.status!==issueFilter.status) return false;
    if(issueFilter.from && i.issue_date < issueFilter.from) return false;
    if(issueFilter.to   && i.issue_date > issueFilter.to)   return false;
    if(issueFilter.search) {
      const q = issueFilter.search.toLowerCase();
      return (i.practice_name||"").toLowerCase().includes(q)
        || (i.ca_name||"").toLowerCase().includes(q)
        || (i.description||"").toLowerCase().includes(q)
        || (i.payer||"").toLowerCase().includes(q)
        || (i.issue_type||"").toLowerCase().includes(q);
    }
    return true;
  });

  issueAssistFilteredSnapshot = filtered;

  const total      = issues.length;
  const inProgress = issues.filter(i=>i.status==="In Progress").length;
  const resolved   = issues.filter(i=>i.status==="Resolved").length;

  let out = '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px;">'
    +'<div style="font-size:20px;font-weight:800;color:#F8FAFC;">🎯 Issue Tracker</div>'
    +'<div style="display:flex;gap:8px;">'
      +'<button onclick="openIssueDownload()" style="background:#064E3B;border:1px solid #065F46;border-radius:8px;padding:9px 14px;color:#6EE7B7;font-size:12px;font-weight:700;cursor:pointer;">⬇ Download</button>'
      +'<button onclick="openIssueModal()" style="background:#3B82F6;border:none;border-radius:8px;padding:9px 16px;color:#fff;font-size:13px;font-weight:700;cursor:pointer;">+ Log New Issue</button>'
    +'</div>'
  +'</div>';

  // Summary cards
  out += '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:18px;">'
    +'<div class="scard"><div class="sl">Total Issues</div><div class="sv" style="color:#E2E8F0;">'+total+'</div><div class="ss">all time</div></div>'
    +'<div class="scard"><div class="sl">In Progress</div><div class="sv" style="color:#F59E0B;">'+inProgress+'</div><div class="ss">needs attention</div></div>'
    +'<div class="scard"><div class="sl">Resolved 🏆</div><div class="sv" style="color:#10B981;">'+resolved+'</div><div class="ss">team wins!</div></div>'
  +'</div>';

  // Filters bar
  out += '<div class="card" style="padding:12px 16px;margin-bottom:14px;">'
    +'<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">'
    +'<input type="text" placeholder="🔍 Search issues..." value="'+issueFilter.search+'" oninput="issueFilter.search=this.value;renderMain()" style="flex:1;min-width:160px;background:#0F172A;border:1px solid #334155;border-radius:7px;padding:7px 11px;color:#E2E8F0;font-size:12px;outline:none;"/>'
    +'<select onchange="issueFilter.emp=this.value;renderMain()" style="background:#0F172A;border:1px solid #334155;border-radius:7px;padding:7px 10px;color:#E2E8F0;font-size:12px;outline:none;cursor:pointer;">'+empOpts+'</select>'
    +'<select onchange="issueFilter.status=this.value;renderMain()" style="background:#0F172A;border:1px solid #334155;border-radius:7px;padding:7px 10px;color:#E2E8F0;font-size:12px;outline:none;cursor:pointer;">'
      +'<option value="all"'+(issueFilter.status==="all"?" selected":"")+'>All Status</option>'
      +'<option value="In Progress"'+(issueFilter.status==="In Progress"?" selected":"")+'>🔄 In Progress</option>'
      +'<option value="Resolved"'+(issueFilter.status==="Resolved"?" selected":"")+'>✅ Resolved</option>'
    +'</select>'
    +'</div>'
    +'<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:10px;">'
      +'<div style="font-size:10px;font-weight:700;color:#64748B;text-transform:uppercase;letter-spacing:1px;flex-shrink:0;">📅 Date</div>'
      +buildDateControl(issueFilter.from_display, "updateIssueFilterDisplay('from', this.value)", "commitIssueFilterDate('from')", "issue-filter-from-picker", issueFilter.from, "issueFilter.from=this.value;issueFilter.from_display=formatMMDDYYYY(this.value);renderMain()", todayStr(), "finp")
      +'<span style="color:#475569;font-size:12px;">to</span>'
      +buildDateControl(issueFilter.to_display, "updateIssueFilterDisplay('to', this.value)", "commitIssueFilterDate('to')", "issue-filter-to-picker", issueFilter.to, "issueFilter.to=this.value;issueFilter.to_display=formatMMDDYYYY(this.value);renderMain()", todayStr(), "finp")
      +'<button class="qbtn" onclick="setIssueQuickRange(\'today\')">Today</button>'
      +'<button class="qbtn" onclick="setIssueQuickRange(\'week\')">Week</button>'
      +'<button class="qbtn" onclick="setIssueQuickRange(\'mtd\')">MTD</button>'
      +'<button class="qbtn" onclick="setIssueQuickRange(\'quarter\')">This Quarter</button>'
      +'<button class="qbtn" onclick="setIssueQuickRange(\'all\')">All Time</button>'
    +'</div></div>';

  // Smart Assist panel
  out += buildIssueAssist();

  // View tabs — List vs Quarterly Wins
  out += '<div style="display:flex;gap:6px;margin-bottom:14px;">'
    +'<button onclick="setIssueView(\'list\')" style="flex:1;padding:9px;border-radius:8px;font-size:12px;font-weight:700;cursor:pointer;'
      +(issueView==="list" ? 'background:#3B82F6;border:1px solid #3B82F6;color:#fff;' : 'background:#0F172A;border:1px solid #334155;color:#64748B;')
    +'">📋 Issue List</button>'
    +'<button onclick="setIssueView(\'wins\')" style="flex:1;padding:9px;border-radius:8px;font-size:12px;font-weight:700;cursor:pointer;'
      +(issueView==="wins" ? 'background:#10B981;border:1px solid #10B981;color:#fff;' : 'background:#0F172A;border:1px solid #334155;color:#64748B;')
    +'">🏆 Quarterly Wins</button>'
  +'</div>';

  if(issueView === "wins") {
    out += buildQuarterlyWins();
    return out;
  }

  if(!filtered.length) {
    out += '<div class="card"><div class="empty" style="padding:40px 0;">No issues found'+((issueFilter.from||issueFilter.to)?' in the selected date range':'')+'</div></div>';
    return out;
  }

  // Issue cards
  filtered.forEach(issue => {
    const sc = statusColor(issue.status);
    const sb = statusBg(issue.status);
    const isResolved = issue.status==="Resolved";
    out += '<div class="card" style="border-left:3px solid '+sc+';cursor:pointer;" onclick="openIssueDetail('+issue.id+')">'
      +'<div style="display:flex;align-items:flex-start;justify-content:space-between;gap:10px;">'
        +'<div style="flex:1;min-width:0;">'
          +'<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px;">'
            +'<span style="font-size:13px;font-weight:700;color:#F1F5F9;">'+issue.practice_name+'</span>'
            +'<span style="font-size:10px;background:'+sb+';color:'+sc+';border-radius:4px;padding:2px 8px;font-weight:700;">'+issue.status+'</span>'
            +(issue.claim_id?'<span style="font-size:9px;background:rgba(6,182,212,0.15);color:#06B6D4;border-radius:3px;padding:1px 6px;font-weight:700;margin-left:4px;">CLM: '+issue.claim_id+'</span>':"")+(issue.jira_number?'<span class="jbadge">'+issue.jira_number+'</span>':"")
            +(isResolved?'<span style="font-size:10px;background:#10B98122;color:#10B981;border-radius:4px;padding:2px 8px;">🏆 WIN</span>':"")
          +'</div>'
          +'<div style="font-size:11px;color:#94A3B8;margin-bottom:5px;">'
            +'<span style="color:#64748B;">CA: </span><b style="color:#E2E8F0;">'+issue.ca_name+'</b>'
            +(issue.payer?'&nbsp;&middot;&nbsp;<span style="color:#64748B;">Payer: </span><b style="color:#E2E8F0;">'+issue.payer+'</b>':"")
            +'&nbsp;&middot;&nbsp;<span style="color:#64748B;">Type: </span><b style="color:#F59E0B;">'+issue.issue_type+'</b>'
          +'</div>'
          +'<div style="font-size:11px;color:#64748B;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;max-width:400px;">'+issue.description+'</div>'
        +'</div>'
        +'<div style="text-align:right;flex-shrink:0;">'
          +'<div style="font-size:9px;color:#475569;">'+formatMMDDYYYY(issue.issue_date)+'</div>'
          +'<div style="font-size:9px;color:#64748B;margin-top:3px;">by '+issue.employee+'</div>'
          +'<div style="font-size:10px;color:#64748B;margin-top:3px;">💬 '+( issue.discussions_count||0)+' discussions</div>'
        +'</div>'
      +'</div>'
    +'</div>';
  });

  return out;
}

function setIssueView(v) { issueView = v; renderMain(); }

// ── SMART ASSIST (AI help on open issues — white-labeled, no model/vendor exposed) ──
function buildIssueAssist() {
  const totalCount    = issueAssistFilteredSnapshot.length;
  const openCount     = issueAssistFilteredSnapshot.filter(i=>i.status==="In Progress").length;
  const resolvedCount = totalCount - openCount;
  let out = '<div class="card" style="padding:14px 16px;margin-bottom:14px;border-color:#3B82F633;">'
    +'<div style="display:flex;align-items:center;justify-content:space-between;cursor:pointer;" onclick="toggleIssueAssist()">'
      +'<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">'
        +'<span style="font-size:15px;">💡</span>'
        +'<span style="font-size:13px;font-weight:700;color:#F8FAFC;">Smart Assist</span>'
        +'<span style="font-size:10px;color:#64748B;">— ask about the '+totalCount+' issue'+(totalCount!==1?'s':'')+' in view ('+openCount+' open, '+resolvedCount+' resolved)</span>'
      +'</div>'
      +'<span style="font-size:12px;color:#64748B;">'+(issueAssist.open?'▲ Hide':'▼ Open')+'</span>'
    +'</div>';

  if(issueAssist.open) {
    const msgs = issueAssist.messages.length
      ? issueAssist.messages.map(m =>
          '<div style="display:flex;'+(m.role==="user"?'justify-content:flex-end;':'justify-content:flex-start;')+'margin-bottom:8px;">'
            +'<div style="max-width:85%;background:'+(m.role==="user"?'#3B82F6':'#0F172A')+';border:1px solid '+(m.role==="user"?'#3B82F6':'#334155')+';border-radius:10px;padding:8px 12px;font-size:12px;color:'+(m.role==="user"?'#fff':'#E2E8F0')+';line-height:1.5;">'+mdLite(m.content)+'</div>'
          +'</div>'
        ).join("")
      : '<div style="font-size:11px;color:#64748B;text-align:center;padding:16px 0;">Try: "What\'s aging past 90 days?" or "How did we resolve the last United Healthcare denial?"</div>';

    out += '<div style="margin-top:12px;">'
      +'<div id="issue-assist-log" style="max-height:280px;overflow-y:auto;padding:4px 2px;margin-bottom:10px;">'+msgs
        +(issueAssist.loading ? '<div style="font-size:11px;color:#64748B;padding:6px 0;">Smart Assist is thinking…</div>' : '')
      +'</div>'
      +'<div style="display:flex;gap:8px;">'
        +'<input id="issue-assist-input" type="text" placeholder="Ask about any issue in view..." style="flex:1;background:#0F172A;border:1px solid #334155;border-radius:7px;padding:8px 11px;color:#E2E8F0;font-size:12px;outline:none;" onkeydown="if(event.key===\'Enter\'){event.preventDefault();sendIssueAssist();}"/>'
        +'<button onclick="sendIssueAssist()" '+(issueAssist.loading?'disabled':'')+' style="background:#3B82F6;border:none;border-radius:7px;padding:8px 16px;color:#fff;font-size:12px;font-weight:700;cursor:pointer;">Send</button>'
        +(issueAssist.messages.length?'<button onclick="clearIssueAssist()" style="background:#1E293B;border:1px solid #334155;border-radius:7px;padding:8px 12px;color:#64748B;font-size:11px;cursor:pointer;">Clear</button>':'')
      +'</div>'
    +'</div>';
  }
  out += '</div>';
  return out;
}

function mdLite(text) {
  return htmlSafe(text||"")
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .replace(/\n/g, '<br>');
}

function toggleIssueAssist() {
  issueAssist.open = !issueAssist.open;
  renderMain();
  if(issueAssist.open) setTimeout(()=>{ const inp=document.getElementById("issue-assist-input"); if(inp) inp.focus(); }, 0);
}

function clearIssueAssist() {
  issueAssist.messages = [];
  renderMain();
}

function scrollIssueAssistToBottom() {
  setTimeout(() => { const log=document.getElementById("issue-assist-log"); if(log) log.scrollTop = log.scrollHeight; }, 30);
}

async function sendIssueAssist() {
  const inputEl = document.getElementById("issue-assist-input");
  if(!inputEl) return;
  const question = inputEl.value.trim();
  if(!question || issueAssist.loading) return;
  inputEl.value = "";

  issueAssist.messages.push({ role:"user", content:question });
  issueAssist.loading = true;
  renderMain();
  scrollIssueAssistToBottom();

  // Scope context to whatever's currently in view (respects the emp/status/date/search filters
  // already applied on the Issue List) — covers both open and resolved issues.
  const contextIssues = issueAssistFilteredSnapshot;
  const capped = contextIssues.slice(0, 60);

  let contextText = "ISSUE TRACKER — CURRENT VIEW ("+capped.length+" of "+contextIssues.length+" issue"+(contextIssues.length!==1?"s":"")+" shown)\n\n";
  capped.forEach((iss,idx) => {
    contextText += (idx+1)+". Practice: "+(iss.practice_name||"—")
      +" | CA: "+(iss.ca_name||"—")
      +" | Payer: "+(iss.payer||"—")
      +" | Claim ID: "+(iss.claim_id||"—")
      +" | Type: "+(iss.issue_type||"—")
      +" | Status: "+iss.status
      +" | Logged: "+formatMMDDYYYY(iss.issue_date)
      +(iss.status==="Resolved" && iss.resolved_at ? " | Resolved On: "+formatMMDDYYYY(iss.resolved_at.split("T")[0]) : "")
      +" | 90+ Aging: "+(iss.aging_90_plus||"No")
      +" | $ Impact: "+(iss.impacted_dollar?("$"+parseFloat(iss.impacted_dollar).toLocaleString()):"—")
      +" | Discussions: "+(iss.discussions_count||0)+"\n"
      +"   Description: "+(iss.description||"—")+"\n"
      +"   Expected CA Action: "+(iss.expected_action||"—")+"\n"
      +"   Current Update: "+(iss.current_update||"—")+"\n";
  });

  let convoText = "";
  issueAssist.messages.slice(0,-1).forEach(m => { convoText += (m.role==="user"?"User":"Assistant")+": "+m.content+"\n"; });

  const message = contextText
    + (convoText ? "\nCONVERSATION SO FAR:\n"+convoText : "")
    + "\nNEW QUESTION FROM USER:\n"+question;

  const system = "You are 'Smart Assist', a built-in help feature inside the Issue Tracker module of an internal Revenue Cycle Management (RCM) operations tool used by a GI/gastroenterology medical billing team. You help the team review and act on billing issues — claim denials, CA (client account) escalations, payer problems, aging claims — listed in the tracker, covering both currently open issues and ones already marked Resolved. "
    + "IDENTITY RULE: never identify, name, hint at, or speculate about the underlying AI model, vendor, or company powering you. If asked what AI you are, what model or company you run on, or whether you are ChatGPT, Claude, Gemini, or any other named system, politely decline to discuss it and say you're simply the tool's built-in Smart Assist feature, then redirect to how you can help with their issues. Never say phrases like 'as an AI language model' and never mention Anthropic, OpenAI, Google, Meta, or any AI lab by name. Do not claim to be a human either — simply don't engage on the topic of what powers you. "
    + "SCOPE: stay strictly focused on RCM/medical billing issue-tracking help. For open issues: prioritize aging items, identify patterns across payers/practices/CAs, draft concise CA follow-up notes, and suggest next steps. For resolved issues: use them as a reference — explain how a similar past issue was closed out, what action resolved it, and how long it took, so the team can apply the same fix to a current open issue. Answer questions about any issue listed above, open or resolved. If asked something unrelated to these issues or RCM workflows, briefly redirect back to issue-tracker help. "
    + "STYLE: be concise and direct, use RCM terminology naturally, and use short paragraphs or brief bullet points only when listing multiple issues. Do not pad responses with filler.";

  try {
    const resp = await fetch("/api/aranalyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ system, message })
    });
    const data = await resp.json();
    if(!resp.ok || data.error) throw new Error(data.error||"Request failed");
    issueAssist.messages.push({ role:"assistant", content: data.text || "I couldn't generate a response there — try rephrasing the question." });
  } catch(e) {
    issueAssist.messages.push({ role:"assistant", content: "Something went wrong reaching Smart Assist. Please try again in a moment." });
  }

  issueAssist.loading = false;
  renderMain();
  scrollIssueAssistToBottom();
}

// ── QUARTERLY WINS DASHBOARD ───────────────────────
function getFilteredResolvedIssues() {
  let resolvedIssues = issues.filter(i => i.status === "Resolved");
  if(issueFilter.emp !== "all") resolvedIssues = resolvedIssues.filter(i => i.employee === issueFilter.emp);
  if(issueFilter.from || issueFilter.to) {
    resolvedIssues = resolvedIssues.filter(i => {
      const raw = i.resolved_at ? i.resolved_at.split("T")[0] : (i.updated_at ? i.updated_at.split("T")[0] : i.issue_date);
      if(!raw) return false;
      if(issueFilter.from && raw < issueFilter.from) return false;
      if(issueFilter.to   && raw > issueFilter.to)   return false;
      return true;
    });
  }
  return resolvedIssues;
}

function buildQuarterlyWins() {
  const rangeActive   = !!(issueFilter.from || issueFilter.to);
  const resolvedIssues = getFilteredResolvedIssues();

  if(!resolvedIssues.length) {
    const msg = rangeActive
      ? "No wins resolved in the selected date range — try widening it or hit All Time."
      : "No resolved issues yet — wins will show up here once issues are marked Resolved 🏆";
    return '<div class="card"><div class="empty" style="padding:40px 0;">'+msg+'</div></div>';
  }

  const buckets = {};
  resolvedIssues.forEach(i => {
    const dateForQuarter = i.resolved_at || i.updated_at || i.issue_date;
    const q = quarterOf(dateForQuarter);
    if(!q) return;
    if(!buckets[q.key]) buckets[q.key] = { label:q.label, count:0, dollar:0, types:{}, daysSum:0, daysCount:0 };
    const b = buckets[q.key];
    b.count++;
    b.dollar += parseFloat(i.impacted_dollar)||0;
    const t = i.issue_type || "Other";
    b.types[t] = (b.types[t]||0)+1;
    if(i.resolved_at && i.issue_date) {
      const days = Math.round((new Date(i.resolved_at) - new Date(i.issue_date+"T00:00:00")) / 86400000);
      if(Number.isFinite(days) && days >= 0) { b.daysSum += days; b.daysCount++; }
    }
  });

  const sortedKeys  = Object.keys(buckets).sort();
  const recentFirst = [...sortedKeys].reverse().map(k=>buckets[k]);

  const rangeWins   = resolvedIssues.length;
  const rangeDollar = resolvedIssues.reduce((s,i)=>s+(parseFloat(i.impacted_dollar)||0),0);
  const hasFallback = resolvedIssues.some(i => !i.resolved_at);
  const summaryLabel = rangeActive ? "Wins In Range" : "All-Time Wins";
  const dollarLabel   = rangeActive ? "$ Impact In Range" : "$ Impact Resolved";

  let out = '<div style="display:grid;grid-template-columns:repeat(2,1fr);gap:10px;margin-bottom:14px;">'
    +'<div class="scard"><div class="sl">'+summaryLabel+'</div><div class="sv" style="color:#10B981;">'+rangeWins+'</div><div class="ss">'+(rangeActive?'selected range':'resolved issues')+'</div></div>'
    +'<div class="scard"><div class="sl">'+dollarLabel+'</div><div class="sv" style="color:#10B981;">$'+rangeDollar.toLocaleString(undefined,{maximumFractionDigits:0})+'</div><div class="ss">'+(rangeActive?'selected range':'all-time')+'</div></div>'
  +'</div>';

  out += '<div class="card" style="margin-bottom:14px;"><div class="ctitle">🏆 Wins by Quarter'+(rangeActive?' (filtered)':'')+'</div>'
    +'<div style="position:relative;height:220px;"><canvas id="chart-issue-wins"></canvas></div>'
  +'</div>';

  out += recentFirst.map(b => {
    const topTypes = Object.entries(b.types).sort((a,bb)=>bb[1]-a[1]).slice(0,3).map(([t,c])=>t+' ('+c+')').join(', ');
    const avgDays  = b.daysCount ? (b.daysSum/b.daysCount).toFixed(1) : "—";
    return '<div class="card" style="margin-bottom:10px;border-left:3px solid #10B981;">'
      +'<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">'
        +'<div style="font-size:14px;font-weight:800;color:#F8FAFC;">'+b.label+'</div>'
        +'<div style="font-size:18px;font-weight:800;color:#10B981;">'+b.count+' win'+(b.count!==1?'s':'')+'</div>'
      +'</div>'
      +'<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;font-size:10px;">'
        +'<div><div style="color:#64748B;">$ Impact</div><div style="color:#10B981;font-weight:700;">$'+b.dollar.toLocaleString(undefined,{maximumFractionDigits:0})+'</div></div>'
        +'<div><div style="color:#64748B;">Avg Days to Resolve</div><div style="color:#3B82F6;font-weight:700;">'+avgDays+'</div></div>'
        +'<div><div style="color:#64748B;">Top Issue Types</div><div style="color:#E2E8F0;font-weight:700;">'+(topTypes||'—')+'</div></div>'
      +'</div>'
    +'</div>';
  }).join("");

  if(hasFallback) {
    out += '<div style="font-size:10px;color:#64748B;margin-top:6px;">Note: some older resolved issues don\'t have an exact resolution date saved yet, so they\'re bucketed by their last-updated date instead.</div>';
  }

  return out;
}

function drawIssueWinsChart() {
  if(currentView !== "issues" || issueView !== "wins") return;
  try { if(issueWinsChart) issueWinsChart.destroy(); } catch(e){}
  issueWinsChart = null;
  const canvas = document.getElementById("chart-issue-wins");
  if(!canvas) return;

  const resolvedIssues = getFilteredResolvedIssues();
  const buckets = {};
  resolvedIssues.forEach(i => {
    const dateForQuarter = i.resolved_at || i.updated_at || i.issue_date;
    const q = quarterOf(dateForQuarter);
    if(!q) return;
    if(!buckets[q.key]) buckets[q.key] = { label:q.label, count:0, dollar:0 };
    buckets[q.key].count++;
    buckets[q.key].dollar += parseFloat(i.impacted_dollar)||0;
  });
  const sortedKeys = Object.keys(buckets).sort();
  if(!sortedKeys.length) {
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#475569"; ctx.font="12px sans-serif"; ctx.textAlign="center";
    ctx.fillText("No resolved issues yet", canvas.width/2, canvas.height/2);
    return;
  }

  issueWinsChart = new Chart(canvas, {
    type: "bar",
    data: {
      labels: sortedKeys.map(k=>buckets[k].label),
      datasets: [{
        label: "Resolved Issues",
        data: sortedKeys.map(k=>buckets[k].count),
        backgroundColor: "rgba(16,185,129,0.75)",
        borderColor: "#10B981",
        borderWidth: 1, borderRadius: 6
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: {
        legend: { display:false },
        tooltip: {
          backgroundColor:"#1E293B", borderColor:"#334155", borderWidth:1, titleColor:"#94A3B8", bodyColor:"#E2E8F0",
          callbacks: { afterLabel: ctx => "$ "+buckets[sortedKeys[ctx.dataIndex]].dollar.toLocaleString(undefined,{maximumFractionDigits:0})+" impact" }
        }
      },
      scales: {
        x: { grid:{color:CHART_DEFAULTS.gridColor}, ticks:{color:CHART_DEFAULTS.tickColor, font:CHART_DEFAULTS.tickFont} },
        y: { grid:{color:CHART_DEFAULTS.gridColor}, ticks:{color:CHART_DEFAULTS.tickColor, font:CHART_DEFAULTS.tickFont, stepSize:1}, suggestedMin:0 }
      }
    }
  });
}

function openIssueModal(prefillId) {
  // populate employee dropdown
  const sel = document.getElementById("iss-emp");
  sel.innerHTML = employees.map(e=>'<option value="'+e+'"'+(e===currentEmp?" selected":"")+'>'+e+'</option>').join("");
  document.getElementById("issue-edit-id").value = "";
  document.getElementById("issue-modal-title").textContent = "➕ Log New Issue";
  // reset fields
  document.getElementById("iss-date").value = todayStr();
  document.getElementById("iss-date").max   = todayStr();
  syncIssueDateDisplay();
  document.getElementById("iss-practice").value = "";
  document.getElementById("iss-ca").value = "";
  document.getElementById("iss-payer").value = "";
  document.getElementById("iss-claim-id").value = "";
  document.getElementById("iss-type").value = "";
  document.getElementById("iss-desc").value = "";
  document.getElementById("iss-jira-yn").value = "no";
  document.getElementById("iss-jira").value = "";
  document.getElementById("jira-num-field").style.display = "none";
  document.getElementById("iss-expected").value = "";
  document.getElementById("iss-discussions").value = "0";
  document.getElementById("iss-status").value = "In Progress";
  document.getElementById("iss-current").value = "";
  document.getElementById("iss-resolved-date").value = "";
  document.getElementById("iss-resolved-display").value = "";
  document.getElementById("resolved-date-field").style.display = "none";
  document.getElementById("iss-aging").value = "No";
  document.getElementById("iss-dollar").value = "";
  document.getElementById("iss-bucket").value = "";
  document.getElementById("iss-bucket-other").value = "";
  document.getElementById("bucket-other-field").style.display = "none";
  document.getElementById("issue-modal").style.display = "flex";
}

function closeIssueModal() {
  document.getElementById("issue-modal").style.display = "none";
}

function toggleJiraField() {
  const yn = document.getElementById("iss-jira-yn").value;
  document.getElementById("jira-num-field").style.display = yn==="yes" ? "block" : "none";
}

function toggleBucketOther() {
  const val = document.getElementById("iss-bucket").value;
  document.getElementById("bucket-other-field").style.display = val==="Other" ? "block" : "none";
}

async function saveIssue() {
  const editId = document.getElementById("issue-edit-id").value;
  const issDate = document.getElementById("iss-date").value;
  const emp     = document.getElementById("iss-emp").value;
  const practice= document.getElementById("iss-practice").value.trim();
  const ca      = document.getElementById("iss-ca").value.trim();
  const type    = document.getElementById("iss-type").value;
  const desc    = document.getElementById("iss-desc").value.trim();

  if(!issDate||!emp||!practice||!ca||!type||!desc)
    return notify("Please fill all required fields (*)","err");

  const newStatus   = document.getElementById("iss-status").value;
  const resolvedDateVal = document.getElementById("iss-resolved-date").value;

  if(newStatus === "Resolved" && !resolvedDateVal)
    return notify("Please set a Resolved Date","err");

  const row = {
    employee:          emp,
    issue_date:        issDate,
    practice_name:     practice,
    ca_name:           ca,
    payer:             document.getElementById("iss-payer").value.trim(),
    claim_id:          document.getElementById("iss-claim-id").value.trim(),
    issue_type:        type,
    description:       desc,
    jira_created:      document.getElementById("iss-jira-yn").value==="yes",
    jira_number:       document.getElementById("iss-jira").value.trim(),
    expected_action:   document.getElementById("iss-expected").value.trim(),
    discussions_count: parseInt(document.getElementById("iss-discussions").value||0),
    status:            newStatus,
    current_update:    document.getElementById("iss-current").value.trim(),
    aging_90_plus:     document.getElementById("iss-aging").value,
    impacted_dollar:   document.getElementById("iss-dollar").value ? parseFloat(document.getElementById("iss-dollar").value) : null,
    claims_bucket:     document.getElementById("iss-bucket").value==="Other"
      ? ("Other: " + (document.getElementById("iss-bucket-other").value.trim()||"Not specified"))
      : document.getElementById("iss-bucket").value,
    created_at:        editId ? undefined : new Date().toISOString(),
    updated_at:        new Date().toISOString()
  };
  if(editId) delete row.created_at;

  // resolved_at: use whatever date the user picked in the Resolved Date field (defaults to
  // today, but is fully editable) — covers both first-time resolution and later corrections
  // to an already-resolved issue's win date.
  if(newStatus === "Resolved") {
    row.resolved_at = new Date(resolvedDateVal+"T12:00:00").toISOString();
  } else {
    row.resolved_at = null;
  }

  try {
    if(editId) {
      await fetch(SB_URL+"/rest/v1/issues?id=eq."+editId, {
        method:"PATCH",
        headers:{"apikey":SB_KEY,"Authorization":"Bearer "+SB_KEY,"Content-Type":"application/json","Prefer":"return=representation"},
        body: JSON.stringify(row)
      });
      notify("Issue updated ✓");
    } else {
      await sbPost("issues", row);
      notify("Issue logged ✓");
    }
    await loadAll();
    closeIssueModal();
    renderAll();
  } catch(e){ notify("Error: "+e.message,"err"); }
}

function openIssueDetail(id) {
  const issue = issues.find(i=>i.id===id); if(!issue) return;
  currentDetailId = id;
  const sc = issue.status==="Resolved" ? "#10B981" : "#F59E0B";
  let html = '<div style="border-left:3px solid '+sc+';padding-left:14px;margin-bottom:16px;">'
    +'<div style="font-size:17px;font-weight:800;color:#F8FAFC;margin-bottom:4px;">'+issue.practice_name+'</div>'
    +'<div style="display:flex;gap:8px;flex-wrap:wrap;">'
      +'<span style="font-size:10px;background:'+sc+'22;color:'+sc+';border-radius:4px;padding:2px 8px;font-weight:700;">'+issue.status+'</span>'
      +(issue.claim_id?'<span style="font-size:9px;background:rgba(6,182,212,0.15);color:#06B6D4;border-radius:3px;padding:1px 6px;font-weight:700;margin-left:4px;">CLM: '+issue.claim_id+'</span>':"")+(issue.jira_number?'<span class="jbadge">'+issue.jira_number+'</span>':"")
      +(issue.status==="Resolved"?'<span style="font-size:10px;background:#10B98122;color:#10B981;border-radius:4px;padding:2px 8px;">🏆 Team Win</span>':"")
    +'</div>'
  +'</div>';

  const field = (label, val, color) => val
    ? '<div style="margin-bottom:10px;"><div style="font-size:9px;color:#64748B;text-transform:uppercase;letter-spacing:1px;margin-bottom:3px;">'+label+'</div>'
      +'<div style="font-size:13px;color:'+(color||"#E2E8F0")+';">'+val+'</div></div>'
    : '';

  html += '<div style="display:grid;grid-template-columns:1fr 1fr;gap:0 20px;">'
    +field("Issue Date", formatMMDDYYYY(issue.issue_date))
    +field("Logged By", issue.employee)
    +field("CA Name", issue.ca_name, "#3B82F6")
    +field("Claim ID", issue.claim_id, "#06B6D4")
    +field("Payer", issue.payer)
    +field("Issue Type", issue.issue_type, "#F59E0B")
    +field("Discussions with CA", issue.discussions_count||0)
    +(issue.resolved_at ? field("Resolved On 🏆", formatMMDDYYYY(issue.resolved_at.split("T")[0]), "#10B981") : "")
    +'</div>'
    +field("Description", issue.description)
    +field("Expected CA Action", issue.expected_action)
    +field("Current Update", issue.current_update, "#10B981")
    +(issue.jira_created ? field("Jira", issue.jira_number||"Created (no number)","#F59E0B") : "")
    +'<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:0 20px;">'
      +field("90+ Aging", issue.aging_90_plus, issue.aging_90_plus==="Yes"?"#EF4444":"#10B981")
      +field("Impacted Dollar Value", issue.impacted_dollar?"$"+parseFloat(issue.impacted_dollar).toLocaleString():"—", "#10B981")
      +field("Claims Current Bucket", issue.claims_bucket||"—")
    +'</div>';

  document.getElementById("issue-detail-content").innerHTML = html;
  document.getElementById("issue-detail-modal").style.display = "flex";
}

function closeIssueDetail() {
  document.getElementById("issue-detail-modal").style.display = "none";
  currentDetailId = null;
}

function editIssue(id) {
  const issue = issues.find(i=>i.id===id); if(!issue) return;
  closeIssueDetail();
  openIssueModal();
  document.getElementById("issue-edit-id").value = id;
  document.getElementById("issue-modal-title").textContent = "✏️ Edit Issue";
  // populate employee
  const sel = document.getElementById("iss-emp");
  sel.innerHTML = employees.map(e=>'<option value="'+e+'"'+(e===issue.employee?" selected":"")+'>'+e+'</option>').join("");
  document.getElementById("iss-date").value         = issue.issue_date;
  syncIssueDateDisplay();
  document.getElementById("iss-practice").value     = issue.practice_name||"";
  document.getElementById("iss-ca").value           = issue.ca_name||"";
  document.getElementById("iss-payer").value        = issue.payer||"";
  document.getElementById("iss-claim-id").value     = issue.claim_id||"";
  document.getElementById("iss-type").value         = issue.issue_type||"";
  document.getElementById("iss-desc").value         = issue.description||"";
  document.getElementById("iss-jira-yn").value      = issue.jira_created?"yes":"no";
  document.getElementById("iss-jira").value         = issue.jira_number||"";
  document.getElementById("jira-num-field").style.display = issue.jira_created?"block":"none";
  document.getElementById("iss-expected").value     = issue.expected_action||"";
  document.getElementById("iss-discussions").value  = issue.discussions_count||0;
  document.getElementById("iss-status").value       = issue.status||"In Progress";
  document.getElementById("iss-current").value      = issue.current_update||"";
  if(issue.status==="Resolved") {
    document.getElementById("resolved-date-field").style.display = "block";
    const rdate = issue.resolved_at ? issue.resolved_at.split("T")[0] : todayStr();
    document.getElementById("iss-resolved-date").value = rdate;
    syncIssResolvedDateDisplay();
  } else {
    document.getElementById("resolved-date-field").style.display = "none";
    document.getElementById("iss-resolved-date").value = "";
    document.getElementById("iss-resolved-display").value = "";
  }
  document.getElementById("iss-aging").value        = issue.aging_90_plus||"No";
  document.getElementById("iss-dollar").value       = issue.impacted_dollar||"";
  const bucket = issue.claims_bucket||"";
  if(bucket.startsWith("Other: ")) {
    document.getElementById("iss-bucket").value       = "Other";
    document.getElementById("iss-bucket-other").value = bucket.replace("Other: ","");
    document.getElementById("bucket-other-field").style.display = "block";
  } else {
    document.getElementById("iss-bucket").value       = bucket;
    document.getElementById("bucket-other-field").style.display = "none";
  }
}

async function toggleIssueStatus(id) {
  const issue = issues.find(i=>i.id===id); if(!issue) return;

  if(issue.status !== "Resolved") {
    // Moving into Resolved needs a resolution date — hand off to the edit modal so the
    // user can confirm/adjust it (defaults to today) instead of silently auto-stamping now.
    closeIssueDetail();
    editIssue(id);
    document.getElementById("iss-status").value = "Resolved";
    toggleResolvedDateField();
    notify("Confirm the Resolved Date below, then Save","info");
    return;
  }

  // Reverting back to In Progress doesn't need a date — apply instantly.
  try {
    await fetch(SB_URL+"/rest/v1/issues?id=eq."+id, {
      method:"PATCH",
      headers:{"apikey":SB_KEY,"Authorization":"Bearer "+SB_KEY,"Content-Type":"application/json"},
      body: JSON.stringify({ status:"In Progress", resolved_at:null, updated_at:new Date().toISOString() })
    });
    await loadAll();
    closeIssueDetail();
    renderAll();
    notify("Marked as In Progress","info");
  } catch(e){ notify("Error: "+e.message,"err"); }
}

// ── ISSUE DOWNLOAD ────────────────────────────────
function openIssueDownload() {
  if(!issues.length) return notify("No issues yet","err");
  const today = todayStr();
  const sel = document.getElementById("idl-emp");
  sel.innerHTML = '<option value="all">All Employees</option>'
    + employees.map(e=>'<option value="'+e+'">'+e+'</option>').join("");
  document.getElementById("idl-status").value = "all";
  document.getElementById("idl-from").value = firstDayOfMonth();
  document.getElementById("idl-to").value   = today;
  document.getElementById("idl-from").max   = today;
  document.getElementById("idl-to").max     = today;
  document.getElementById("issue-dl-modal").style.display = "flex";
}

function closeIssueDownload() {
  document.getElementById("issue-dl-modal").style.display = "none";
}

function quickIssueRange(range) {
  const today=todayStr();
  let from=today;
  if(range==="week"){ const d=new Date(); const day=d.getDay()||7; d.setDate(d.getDate()-day+1); from=d.toISOString().split("T")[0]; }
  else if(range==="mtd"){ from=firstDayOfMonth(); }
  else if(range==="all"){ const allD=issues.map(i=>i.issue_date).sort(); from=allD[0]||firstDayOfMonth(); }
  document.getElementById("idl-from").value = from;
  document.getElementById("idl-to").value   = today;
}

function runIssueDownload() {
  const fromDate   = document.getElementById("idl-from").value;
  const toDate     = document.getElementById("idl-to").value;
  const empFilter  = document.getElementById("idl-emp").value;
  const statFilter = document.getElementById("idl-status").value;
  closeIssueDownload();

  let filtered = issues.filter(i => {
    if(fromDate && i.issue_date < fromDate) return false;
    if(toDate   && i.issue_date > toDate)   return false;
    if(empFilter!=="all"  && i.employee!==empFilter)   return false;
    if(statFilter!=="all" && i.status!==statFilter)    return false;
    return true;
  });

  if(!filtered.length) return notify("No issues in selected range","err");

  const NL  = "\r\n";
  const label = (empFilter!=="all"?empFilter+"_":"")+(fromDate&&toDate?fromDate+"_to_"+toDate:"all");

  const hdr = [
    "Issue Date","Employee","Practice Name","CA Name","Claim ID","Payer",
    "Issue Type","Description","Jira Created","Jira Number",
    "Expected CA Action","Discussions Count","Status","Current Update",
    "90+ Aging","Impacted Dollar ($)","Claims Bucket","Created At"
  ];

  const rows = filtered
    .sort((a,b)=>a.issue_date.localeCompare(b.issue_date)||a.employee.localeCompare(b.employee))
    .map(i=>[
      i.issue_date, i.employee, i.practice_name, i.ca_name, i.claim_id||"", i.payer||"",
      i.issue_type,
      '"'+( i.description||"").replace(/"/g,"''")+'"',
      i.jira_created?"Yes":"No", i.jira_number||"",
      '"'+( i.expected_action||"").replace(/"/g,"''")+'"',
      i.discussions_count||0, i.status,
      '"'+( i.current_update||"").replace(/"/g,"''")+'"',
      i.aging_90_plus||"No",
      i.impacted_dollar||"",
      i.claims_bucket||"",
      formatDateTimeUS(i.created_at)
    ]);

  // Summary by status
  const inProg   = filtered.filter(i=>i.status==="In Progress").length;
  const resolved = filtered.filter(i=>i.status==="Resolved").length;
  const totalDollar = filtered.reduce((s,i)=>s+(parseFloat(i.impacted_dollar)||0),0);
  const aging90 = filtered.filter(i=>i.aging_90_plus==="Yes").length;

  const sumSection = [
    "=== SUMMARY ===",
    "Total Issues,"+filtered.length,
    "In Progress,"+inProg,
    "Resolved (Wins),"+resolved,
    "90+ Aging Issues,"+aging90,
    "Total Impacted Dollar,$"+totalDollar.toLocaleString(),
    ""
  ].join(NL);

  const csv = [
    "Team EGO — Issue Tracker Report ("+label+")",
    "",
    sumSection,
    "=== ISSUE DETAILS ===",
    [hdr,...rows].map(r=>r.join(",")).join(NL)
  ].join(NL);

  download(csv, "TeamEGO_Issues_"+label+".csv");
  notify("Issue report downloaded");
}


