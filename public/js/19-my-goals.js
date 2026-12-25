// ════════════════════════════════════════════════════════════════════════════
// MY GOALS MODULE
// ════════════════════════════════════════════════════════════════════════════
const GOALS_COMPUTE_ENDPOINT = "/api/goals-compute";
const GOALS_AI_ENDPOINT      = "/api/goals-ai-assist";

const goalsState = {
  employeeMap: {},     // name -> id
  currentEmpId: null,
  year:  new Date().getFullYear(),
  month: new Date().getMonth() + 1,
  snapshot: null,
};

function buildGoalsView() {
  const monthNames = ["January","February","March","April","May","June","July","August","September","October","November","December"];
  const currYear = new Date().getFullYear();
  let monthOpts = "";
  for(let i = 1; i <= 12; i++){
    monthOpts += '<option value="'+i+'"'+(i===goalsState.month?' selected':'')+'>'+monthNames[i-1]+'</option>';
  }
  let yearOpts = "";
  for(let y = currYear - 1; y <= currYear + 1; y++){
    yearOpts += '<option value="'+y+'"'+(y===goalsState.year?' selected':'')+'>'+y+'</option>';
  }

  let html = '<div class="page-hdr"><div>'
    + '<div class="page-name">📈 My Goals</div>'
    + '<div class="page-date">Monthly performance tracker · scored against rubric</div>'
    + '</div></div>';

  html += '<div class="gctrl-bar">'
    + '<select id="g-emp"><option value="">Select team member…</option></select>'
    + '<select id="g-month">'+monthOpts+'</select>'
    + '<select id="g-year">'+yearOpts+'</select>'
    + '<button class="qbtn" onclick="loadGoalsSnapshot()" style="padding:7px 14px;">Refresh</button>'
    + '</div>';

  html += '<div id="goals-body"><div class="gempty-state">Pick a team member to view their goal snapshot.</div></div>';
  return html;
}

async function initGoals() {
  // Load employees (with ids) — TeamEGO's existing `employees` array is name-only
  try {
    const rows = await sbGet("employees", "select=id,name&order=name");
    const sel = document.getElementById("g-emp");
    if(!sel) return;
    goalsState.employeeMap = {};
    rows.forEach(r => { goalsState.employeeMap[r.id] = r.name; });
    sel.innerHTML = '<option value="">Select team member…</option>'
      + rows.map(r => '<option value="'+r.id+'"'+(r.id===goalsState.currentEmpId?' selected':'')+'>'+htmlSafe(r.name)+'</option>').join("");

    // Default to currentEmp if matched
    if(!goalsState.currentEmpId && currentEmp){
      const match = rows.find(r => r.name === currentEmp);
      if(match){
        goalsState.currentEmpId = match.id;
        sel.value = match.id;
        loadGoalsSnapshot();
      }
    }

    sel.addEventListener("change", e => {
      goalsState.currentEmpId = parseInt(e.target.value, 10) || null;
      if(goalsState.currentEmpId) loadGoalsSnapshot();
    });
    document.getElementById("g-month").addEventListener("change", e => {
      goalsState.month = parseInt(e.target.value, 10);
      loadGoalsSnapshot();
    });
    document.getElementById("g-year").addEventListener("change", e => {
      goalsState.year = parseInt(e.target.value, 10);
      loadGoalsSnapshot();
    });
  } catch(err){
    notify("Failed to load employees: " + err.message, "err");
  }
}

async function loadGoalsSnapshot() {
  if(!goalsState.currentEmpId) return;
  const body = document.getElementById("goals-body");
  if(!body) return;
  body.innerHTML = '<div class="gempty-state">Loading snapshot…</div>';

  try {
    const url = GOALS_COMPUTE_ENDPOINT + "?employee_id=" + goalsState.currentEmpId
      + "&year=" + goalsState.year + "&month=" + goalsState.month;
    const res = await fetch(url);
    if(!res.ok){
      const errText = await res.text();
      throw new Error("HTTP " + res.status + " — " + errText.slice(0, 120));
    }
    goalsState.snapshot = await res.json();
    renderGoalsDashboard();
  } catch(err){
    body.innerHTML = '<div class="gempty-state">Could not load snapshot.<br><span style="color:#EF4444;font-size:11px;">'+htmlSafe(err.message)+'</span><br><br><span style="font-size:11px;">Deploy <code>/api/goals-compute</code> and ensure schema is installed.</span></div>';
  }
}

function renderGoalsDashboard() {
  const snap = goalsState.snapshot;
  const body = document.getElementById("goals-body");
  if(!snap || !body) return;

  let html = renderGoalsHero(snap);

  const categories = ["Productivity", "Accuracy & TAT", "Continuous Improvement", "Reverse Metric"];
  for(const cat of categories){
    const metrics = snap.metrics.filter(m => m.category === cat);
    if(!metrics.length) continue;
    const weightTotal = metrics.reduce((s, m) => s + Math.abs(m.weightage_pct), 0);
    html += '<div class="gsec-hdr"><h2>'+cat+'</h2><span class="gsec-wt">'+weightTotal+'% weight</span></div>';
    html += '<div class="gmetric-grid">' + metrics.map(renderGoalsCard).join("") + '</div>';
  }

  html += '<div class="gsec-hdr"><h2>Today\'s Update</h2><span class="gsec-wt">daily entry</span></div>';
  html += renderGoalsDailyPanel();

  html += '<div class="gsec-hdr"><h2>Monthly Inputs</h2><span class="gsec-wt">manual fields</span></div>';
  html += renderGoalsMonthlyPanel();

  html += '<div class="gsec-hdr"><h2>AI Assist</h2><span class="gsec-wt">AI Assist</span></div>';
  html += renderGoalsAIPanel();

  body.innerHTML = html;

  // Hydrate forms with existing data + wire up handlers
  hydrateGoalsDaily();
  hydrateGoalsMonthly();
  document.getElementById("g-save-daily").addEventListener("click", saveGoalsDaily);
  document.getElementById("g-save-monthly").addEventListener("click", saveGoalsMonthly);
  document.getElementById("g-del-monthly").addEventListener("click", deleteGoalsMonthly);
  document.getElementById("g-ai-run").addEventListener("click", runGoalsAI);
}

function renderGoalsHero(snap) {
  const t = snap.totals;
  const p = snap.projection;
  const showProj = !!p;
  const headRating = showProj ? p.rating : t.rating;
  const headScore  = showProj ? p.score  : t.score;
  const headLabel  = showProj ? p.rating_label : t.rating_label;

  let delta = "";
  if(showProj){
    const diff = p.score - t.score;
    const dir = diff > 0.01 ? "up" : (diff < -0.01 ? "down" : "flat");
    const arrow = dir === "up" ? "↑" : dir === "down" ? "↓" : "→";
    delta = '<div class="gh-delta '+dir+'">'+arrow+' '+Math.abs(diff).toFixed(2)+' from current</div>';
  }

  return '<div class="goals-hero">'
    + '<div class="gh-blk">'
      + '<div class="gh-lbl">'+(showProj?"Projected":"Final")+' Rating</div>'
      + '<div class="gh-val">'+headRating+'<span class="gh-unit">/ 5</span></div>'
      + '<div class="gh-chip">'+htmlSafe(headLabel)+'</div>'
    + '</div>'
    + '<div class="gh-blk">'
      + '<div class="gh-lbl">'+(showProj?"Projected":"Final")+' Score</div>'
      + '<div class="gh-val">'+headScore.toFixed(2)+'</div>'
      + delta
    + '</div>'
    + '<div class="gh-blk">'
      + '<div class="gh-lbl">Current Score</div>'
      + '<div class="gh-val">'+t.score.toFixed(2)+'</div>'
      + '<div class="gh-sub">'+htmlSafe(t.rating_label)+'</div>'
    + '</div>'
    + '<div class="gh-blk">'
      + '<div class="gh-lbl">Period Progress</div>'
      + '<div class="gh-val">'+snap.period.days_elapsed+'<span class="gh-unit">/ '+snap.period.days_total+'</span></div>'
      + '<div class="gh-sub">'+(snap.period.is_current_month?"days elapsed":"month complete")+'</div>'
    + '</div>'
    + '</div>';
}

function renderGoalsCard(m) {
  const rating = m.rating || 0;
  const progressPct = m.rating ? (m.rating / 5) * 100 : 0;
  const pctMetrics = ["utilization","attendance","ata_accuracy","pkt_accuracy","mcs_past_due"];
  let valHTML;
  if(m.achieved == null){
    valHTML = '<div class="gcard-val muted">Awaiting input</div>';
  } else if(typeof m.achieved === "number" && pctMetrics.includes(m.metric_key)){
    valHTML = '<div class="gcard-val">'+m.achieved.toFixed(2)+'<span class="gcv-unit">%</span></div>';
  } else {
    valHTML = '<div class="gcard-val">'+m.achieved+'</div>';
  }
  const ratingLbl = m.rating ? m.rating+"/5" : "N/A";
  const weighted = m.weighted_score != null ? m.weighted_score.toFixed(2) : "—";
  const wt = m.weightage_pct > 0 ? "+"+m.weightage_pct : m.weightage_pct;

  return '<div class="gcard">'
    + '<div class="gcard-head">'
      + '<div><div class="gcard-title">'+htmlSafe(m.metric_label)+'</div>'
      + '<div class="gcard-meta">'+wt+'% · '+m.rating_type.replace("_","/")+'</div></div>'
      + '<div class="gpill" data-r="'+rating+'">'+ratingLbl+'</div>'
    + '</div>'
    + valHTML
    + '<div class="gcard-exp">'+htmlSafe(m.explanation || "")+'</div>'
    + '<div class="gbar-bg"><div class="gbar-fill" data-r="'+rating+'" style="width:'+progressPct+'%"></div></div>'
    + '<div class="gcard-foot"><span>weighted: '+weighted+'</span><span class="gcard-src">'+m.source+'</span></div>'
    + '</div>';
}

function renderGoalsDailyPanel() {
  const today = todayStr();
  return '<div class="gpanel">'
    + '<h3>Daily metrics from manager</h3>'
    + '<div class="gform-grid">'
      + '<div class="gfield"><label>Date</label><input type="date" id="g-d-date" value="'+today+'" onchange="hydrateGoalsDaily()"></div>'
      + '<div class="gfield"><label>MCS past due %</label><input type="number" id="g-d-mcs" step="0.01" min="0" placeholder="0.00"></div>'
      + '<div class="gfield"><label>JIRA out of TAT</label><input type="number" id="g-d-jira" step="1" min="0" placeholder="0"></div>'
    + '</div>'
    + '<div class="gpanel-actions"><button class="sub-btn" id="g-save-daily" style="width:auto;padding:9px 18px;margin-top:0;">Save daily update</button></div>'
    + '<div class="gentry-list">'
      + '<div class="gentry-list-title">This month\'s daily entries</div>'
      + '<div id="g-daily-entries"><div class="gentry-empty">Loading…</div></div>'
    + '</div>'
    + '</div>';
}

function renderGoalsMonthlyPanel() {
  const mNames = ["January","February","March","April","May","June","July","August","September","October","November","December"];
  return '<div class="gpanel">'
    + '<h3>'+mNames[goalsState.month-1]+' '+goalsState.year+'</h3>'
    + '<div class="gform-grid">'
      + '<div class="gfield"><label>Working days</label><input type="number" id="g-m-working" min="0"></div>'
      + '<div class="gfield"><label>Leaves taken</label><input type="number" id="g-m-leaves" min="0"></div>'
      + '<div class="gfield"><label>PKT score %</label><input type="number" id="g-m-pkt" step="0.01" min="0" max="100"></div>'
      + '<div class="gfield"><label>Ideas submitted</label><input type="number" id="g-m-ideas" min="0"></div>'
      + '<div class="gfield"><label>D&F practices</label><input type="number" id="g-m-df" min="0"></div>'
      + '<div class="gfield"><label>Client escalations</label><input type="number" id="g-m-esc" min="0"></div>'
    + '</div>'
    + '<div class="gcheck-row">'
      + '<div class="gcheck"><input type="checkbox" id="g-m-warning"><label for="g-m-warning">Warning letter issued</label></div>'
      + '<div class="gcheck"><input type="checkbox" id="g-m-noshow"><label for="g-m-noshow">No-call no-show</label></div>'
    + '</div>'
    + '<div class="gfield" style="margin-top:12px;"><label>Notes on approved ideas</label><input type="text" id="g-m-notes" placeholder="Brief description / links"></div>'
    + '<div class="gpanel-actions"><button class="gentry-btn del" id="g-del-monthly" style="padding:9px 16px;">Delete month</button><button class="sub-btn" id="g-save-monthly" style="width:auto;padding:9px 18px;margin-top:0;">Save monthly inputs</button></div>'
    + '</div>';
}

function renderGoalsAIPanel() {
  return '<div class="gpanel ai">'
    + '<h3>Gap analysis &amp; recommendations</h3>'
    + '<div style="color:#94A3B8;font-size:12px;margin:0 0 12px;">Prioritized actions to lift your rating before month-end, ordered by score impact.</div>'
    + '<button class="sub-btn" id="g-ai-run" style="width:auto;padding:9px 18px;margin-top:0;">Run analysis</button>'
    + '<div class="gai-out" id="g-ai-out" style="display:none;"></div>'
    + '<div class="gai-meta" id="g-ai-meta" style="display:none;"></div>'
    + '</div>';
}

// ── HYDRATION ─────────────────────────────────────
async function hydrateGoalsDaily() {
  const dateEl = document.getElementById("g-d-date");
  const mcsEl  = document.getElementById("g-d-mcs");
  const jiraEl = document.getElementById("g-d-jira");
  if(!dateEl) return;
  const theDate = dateEl.value || todayStr();

  // Prefill the form for the selected date (or clear if none)
  try {
    const rows = await sbGet("goal_daily_inputs",
      "employee_id=eq."+goalsState.currentEmpId+"&entry_date=eq."+theDate);
    if(rows && rows[0]){
      mcsEl.value  = rows[0].mcs_past_due_pct != null ? rows[0].mcs_past_due_pct : "";
      jiraEl.value = rows[0].jira_out_of_tat_count != null ? rows[0].jira_out_of_tat_count : "";
      document.getElementById("g-save-daily").textContent = "Update entry for " + theDate;
    } else {
      mcsEl.value = ""; jiraEl.value = "";
      document.getElementById("g-save-daily").textContent = "Save daily update";
    }
  } catch(_){}

  // Render the month's entries list
  renderGoalsDailyEntries();
}

async function renderGoalsDailyEntries() {
  const box = document.getElementById("g-daily-entries");
  if(!box) return;
  const ms = new Date(Date.UTC(goalsState.year, goalsState.month - 1, 1)).toISOString().slice(0,10);
  const me = new Date(Date.UTC(goalsState.year, goalsState.month, 1)).toISOString().slice(0,10);
  try {
    const rows = await sbGet("goal_daily_inputs",
      "employee_id=eq."+goalsState.currentEmpId+"&entry_date=gte."+ms+"&entry_date=lt."+me+"&order=entry_date.desc");
    if(!rows || !rows.length){
      box.innerHTML = '<div class="gentry-empty">No daily entries yet this month.</div>';
      return;
    }
    box.innerHTML = rows.map(r => {
      const mcs  = r.mcs_past_due_pct != null ? r.mcs_past_due_pct + "%" : "—";
      const jira = r.jira_out_of_tat_count != null ? r.jira_out_of_tat_count : "—";
      return '<div class="gentry-row">'
        + '<div class="ge-date">'+r.entry_date+'</div>'
        + '<div class="ge-val">MCS: <b>'+mcs+'</b></div>'
        + '<div class="ge-val">JIRA: <b>'+jira+'</b></div>'
        + '<div class="gentry-actions">'
          + '<button class="gentry-btn" onclick="editGoalsDaily(\''+r.entry_date+'\','+(r.mcs_past_due_pct??'null')+','+(r.jira_out_of_tat_count??'null')+')">Edit</button>'
          + '<button class="gentry-btn del" onclick="deleteGoalsDaily(\''+r.entry_date+'\')">Delete</button>'
        + '</div>'
      + '</div>';
    }).join("");
  } catch(err){
    box.innerHTML = '<div class="gentry-empty">Could not load entries.</div>';
  }
}

function editGoalsDaily(date, mcs, jira) {
  document.getElementById("g-d-date").value = date;
  document.getElementById("g-d-mcs").value  = mcs  != null ? mcs  : "";
  document.getElementById("g-d-jira").value = jira != null ? jira : "";
  document.getElementById("g-save-daily").textContent = "Update entry for " + date;
  document.getElementById("g-d-date").scrollIntoView({ behavior: "smooth", block: "center" });
}

async function deleteGoalsDaily(date) {
  if(!confirm("Delete the daily entry for " + date + "?")) return;
  try {
    const r = await fetch(SB_URL+"/rest/v1/goal_daily_inputs?employee_id=eq."+goalsState.currentEmpId+"&entry_date=eq."+date, {
      method: "DELETE",
      headers: { "apikey": SB_KEY, "Authorization": "Bearer " + SB_KEY, "Prefer": "return=minimal" },
    });
    if(!r.ok){ const e = await r.json().catch(()=>({})); throw new Error(e.message || r.statusText); }
    notify("Entry for " + date + " deleted", "ok");
    loadGoalsSnapshot();
  } catch(err){
    notify("Delete failed: " + err.message, "err");
  }
}

async function hydrateGoalsMonthly() {
  try {
    const rows = await sbGet("goal_monthly_inputs",
      "employee_id=eq."+goalsState.currentEmpId+"&goal_year=eq."+goalsState.year+"&goal_month=eq."+goalsState.month);
    if(!rows || !rows[0]) return;
    const d = rows[0];
    const setV = (id, v) => { if(v != null) document.getElementById(id).value = v; };
    setV("g-m-working", d.working_days);
    setV("g-m-leaves",  d.leaves_taken);
    setV("g-m-pkt",     d.pkt_score_pct);
    setV("g-m-ideas",   d.ideas_submitted);
    setV("g-m-df",      d.df_practices_count);
    setV("g-m-esc",     d.client_escalations);
    setV("g-m-notes",   d.ideas_notes);
    document.getElementById("g-m-warning").checked = !!d.warning_letter;
    document.getElementById("g-m-noshow").checked  = !!d.no_call_no_show;
  } catch(_){}
}

// ── SAVES ────────────────────────────────────────
async function saveGoalsDaily() {
  const entry_date = document.getElementById("g-d-date").value;
  if(!entry_date){ notify("Pick a date", "err"); return; }
  const mcsVal  = document.getElementById("g-d-mcs").value;
  const jiraVal = document.getElementById("g-d-jira").value;

  const payload = {
    employee_id: goalsState.currentEmpId,
    entry_date: entry_date,
    mcs_past_due_pct:      mcsVal  === "" ? null : Number(mcsVal),
    jira_out_of_tat_count: jiraVal === "" ? null : parseInt(jiraVal, 10),
    updated_by: goalsState.employeeMap[goalsState.currentEmpId] || "",
  };
  try {
    // Upsert via POST with Prefer: resolution=merge-duplicates
    const r = await fetch(SB_URL+"/rest/v1/goal_daily_inputs?on_conflict=employee_id,entry_date", {
      method: "POST",
      headers: {
        "apikey": SB_KEY, "Authorization": "Bearer " + SB_KEY,
        "Content-Type": "application/json",
        "Prefer": "return=representation,resolution=merge-duplicates",
      },
      body: JSON.stringify(payload),
    });
    if(!r.ok){ const e = await r.json(); throw new Error(e.message || r.statusText); }
    notify("✓ Saved " + entry_date + " — MCS " + (mcsVal===""?"—":mcsVal+"%") + ", JIRA " + (jiraVal===""?"—":jiraVal), "ok");
    loadGoalsSnapshot();
  } catch(err){
    notify("Save failed: " + err.message, "err");
  }
}

async function saveGoalsMonthly() {
  const numOrNull = id => { const v = document.getElementById(id).value; return v === "" ? null : Number(v); };
  const payload = {
    employee_id:         goalsState.currentEmpId,
    goal_year:           goalsState.year,
    goal_month:          goalsState.month,
    working_days:        numOrNull("g-m-working"),
    leaves_taken:        numOrNull("g-m-leaves"),
    pkt_score_pct:       numOrNull("g-m-pkt"),
    ideas_submitted:     numOrNull("g-m-ideas") || 0,
    ideas_notes:         document.getElementById("g-m-notes").value || null,
    df_practices_count:  numOrNull("g-m-df") || 0,
    client_escalations:  numOrNull("g-m-esc") || 0,
    warning_letter:      document.getElementById("g-m-warning").checked,
    no_call_no_show:     document.getElementById("g-m-noshow").checked,
    updated_by:          goalsState.employeeMap[goalsState.currentEmpId] || "",
  };
  try {
    const r = await fetch(SB_URL+"/rest/v1/goal_monthly_inputs?on_conflict=employee_id,goal_year,goal_month", {
      method: "POST",
      headers: {
        "apikey": SB_KEY, "Authorization": "Bearer " + SB_KEY,
        "Content-Type": "application/json",
        "Prefer": "return=representation,resolution=merge-duplicates",
      },
      body: JSON.stringify(payload),
    });
    if(!r.ok){ const e = await r.json(); throw new Error(e.message || r.statusText); }
    notify("✓ Monthly inputs saved for " + ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][goalsState.month-1] + " " + goalsState.year, "ok");
    loadGoalsSnapshot();
  } catch(err){
    notify("Save failed: " + err.message, "err");
  }
}

async function deleteGoalsMonthly() {
  const mName = ["January","February","March","April","May","June","July","August","September","October","November","December"][goalsState.month-1];
  if(!confirm("Delete all monthly inputs for " + mName + " " + goalsState.year + "?\n\nThis clears working days, leaves, PKT, ideas, D&F, escalations, and warning/no-show flags for this month. Daily entries are not affected.")) return;
  try {
    const r = await fetch(SB_URL+"/rest/v1/goal_monthly_inputs?employee_id=eq."+goalsState.currentEmpId+"&goal_year=eq."+goalsState.year+"&goal_month=eq."+goalsState.month, {
      method: "DELETE",
      headers: { "apikey": SB_KEY, "Authorization": "Bearer " + SB_KEY, "Prefer": "return=minimal" },
    });
    if(!r.ok){ const e = await r.json().catch(()=>({})); throw new Error(e.message || r.statusText); }
    // Clear the form fields
    ["g-m-working","g-m-leaves","g-m-pkt","g-m-ideas","g-m-df","g-m-esc","g-m-notes"].forEach(id => {
      const el = document.getElementById(id); if(el) el.value = "";
    });
    document.getElementById("g-m-warning").checked = false;
    document.getElementById("g-m-noshow").checked  = false;
    notify("✓ Monthly inputs cleared for " + mName + " " + goalsState.year, "ok");
    loadGoalsSnapshot();
  } catch(err){
    notify("Delete failed: " + err.message, "err");
  }
}
async function runGoalsAI() {
  if(!goalsState.snapshot) return;
  const btn  = document.getElementById("g-ai-run");
  const out  = document.getElementById("g-ai-out");
  const meta = document.getElementById("g-ai-meta");
  btn.disabled = true; btn.textContent = "Analyzing…";
  out.style.display = "block"; out.textContent = "Running analysis…";
  meta.style.display = "none";

  try {
    const res = await fetch(GOALS_AI_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(goalsState.snapshot.ai_payload),
    });
    if(!res.ok) throw new Error("HTTP " + res.status);
    const data = await res.json();
    const text = data.recommendations || data.text || JSON.stringify(data, null, 2);
    out.innerHTML = text.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/\n/g, "<br>");
    meta.style.display = "block";
    meta.textContent = "AI analysis · generated " + new Date().toLocaleTimeString();
  } catch(err){
    out.textContent = "AI analysis is temporarily unavailable. Please try again in a moment.";
  } finally {
    btn.disabled = false; btn.textContent = "Run analysis";
  }
}
// ════════════════════════════════════════════════════════════════════════════
// END MY GOALS MODULE
// ════════════════════════════════════════════════════════════════════════════

// ── BOOT ───────────────────────────────────────────
// Initialize form states whose factory functions live in later classic scripts
if (typeof blankGmedForm === "function" && !gmedForm) gmedForm = blankGmedForm();
if (typeof blankGscForm === "function" && !gscForm)   gscForm  = blankGscForm();
if (typeof blankCAPAForm === "function" && !capaForm) capaForm = blankCAPAForm();

(async function(){
  const session = getSession();
  if(session && session.username) {
    await bootApp();
  } else {
    showLogin();
  }
})();
