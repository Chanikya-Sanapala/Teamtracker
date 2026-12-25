// ── PRACTICE FINDING TRACKER (ported from my-performance-tracker-azure.vercel.app) ──
// Rendered inside the Team Lead subsection of Overview (replaces dashboard data).
//
// ── SUPABASE TABLE ────────────────────────────────────────────────────────
//   CREATE TABLE IF NOT EXISTS practise_findings (
//     id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
//     employee       text NOT NULL,
//     finding_date   date NOT NULL,
//     practice_name  text NOT NULL,
//     specialty_name text,
//     ca_name        text,
//     project_type   text DEFAULT 'New Project',
//     status         text DEFAULT 'Live',
//     churn_date     date,
//     created_at     timestamptz DEFAULT now(),
//     updated_at     timestamptz DEFAULT now()
//   );
// ──────────────────────────────────────────────────────────────────────────

const PF_LOCAL_KEY = "teamego_practise_findings_v1";
let practiseFindings = [];
let practiseFindingLoadError = "";
let currentPractiseFindingDetailId = null;
let selectedPfPracticeIssues = "";
let pfIssueFilter = { emp:"all", status:"all", search:"", from:"", to:"", from_display:"", to_display:"" };
let pfIssueView = "list";

function _loadLocalPf() {
  try { return JSON.parse(localStorage.getItem(PF_LOCAL_KEY) || "[]") || []; } catch(e) { return []; }
}
function _saveLocalPf(list) {
  try { localStorage.setItem(PF_LOCAL_KEY, JSON.stringify(list)); } catch(e) {}
}

function syncPfDateDisplay() {
  const hidden = document.getElementById("pf-date");
  const text   = document.getElementById("pf-date-display");
  if (hidden && text) text.value = formatMMDDYYYY(hidden.value);
}
function setPfDateFromText(value) {
  const hidden = document.getElementById("pf-date");
  const text   = document.getElementById("pf-date-display");
  if (!hidden || !text) return;
  text.value = value;
  const parsed = parseMMDDYYYY(value);
  if (parsed) {
    hidden.value = parsed;
    text.value = formatMMDDYYYY(parsed);
  }
}
function setPfDateFromPicker(value) {
  const hidden = document.getElementById("pf-date");
  const text   = document.getElementById("pf-date-display");
  if (hidden) hidden.value = value;
  if (text) text.value = formatMMDDYYYY(value);
}

function buildPractiseFindings() {
  const filtered = practiseFindings;
  const total = practiseFindings.length;

  const pfNames = new Set(practiseFindings.map(p => (p.practice_name || "").trim().toLowerCase()));
  const totalInProgress = issues.filter(i => i.status === "In Progress" && pfNames.has((i.practice_name || "").trim().toLowerCase())).length;

  let out = '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px;flex-wrap:wrap;gap:10px;">'
    + '<div>'
      + '<div style="font-size:20px;font-weight:800;color:#F8FAFC;">🔍 Practice Finding Tracker</div>'
      + '<div style="font-size:11px;color:#64748B;margin-top:2px;">Track findings identified for each practice and drill into related issues</div>'
    + '</div>'
    + '<div style="display:flex;gap:8px;">'
      + '<button onclick="openPfModal()" style="background:#3B82F6;border:none;border-radius:8px;padding:9px 16px;color:#fff;font-size:13px;font-weight:700;cursor:pointer;">+ Log New Practice Finding</button>'
    + '</div>'
  + '</div>';

  // Summary cards
  out += '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:18px;max-width:520px;">'
    + '<div class="scard"><div class="sl">Total Practices Logged</div><div class="sv" style="color:#3B82F6;">' + total + '</div><div class="ss">all time</div></div>'
    + '<div class="scard"><div class="sl">Total In Progress</div><div class="sv" style="color:#F59E0B;">' + totalInProgress + '</div><div class="ss">open issues</div></div>'
  + '</div>';

  if (practiseFindingLoadError) {
    out += '<div style="background:#F59E0B18;border:1px solid #F59E0B44;border-left:3px solid #F59E0B;border-radius:8px;padding:9px 13px;margin-bottom:14px;font-size:11px;color:#FBBF24;">'
      + 'Using local browser storage — create the <code>practise_findings</code> table in Supabase (see <code>supabase/schema.sql</code>) to sync across devices.'
    + '</div>';
  }

  if (!filtered.length) {
    out += '<div class="card"><div class="empty" style="padding:40px 0;">No practice findings found — click <b>+ Log New Practice Finding</b> to add one.</div></div>';
    return out;
  }

  // Findings cards
  filtered.forEach(finding => {
    const pName = htmlSafe(finding.practice_name || "");
    const pKey = (finding.practice_name || "").trim().toLowerCase();
    const openCnt = issues.filter(i => i.status === "In Progress" && (i.practice_name || "").trim().toLowerCase() === pKey).length;
    const pType = finding.project_type || "";
    const pTypeColor = pType === "New Project" ? "#10B981" : "#3B82F6";
    const pTypeBg    = pType === "New Project" ? "#10B98122" : "#3B82F622";
    out += '<div class="card" style="border-left:3px solid #3B82F6;cursor:pointer;margin-bottom:10px;transition:border-color 0.15s;" onclick="goToPracticeIssues(\'' + esc(finding.practice_name || "") + '\')">'
      + '<div style="display:flex;align-items:flex-start;justify-content:space-between;gap:10px;">'
        + '<div style="flex:1;min-width:0;">'
          + '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px;">'
            + '<span style="font-size:13px;font-weight:700;color:#F8FAFC;">' + pName + '</span>'
            + (pType ? '<span style="font-size:9px;background:' + pTypeBg + ';color:' + pTypeColor + ';border-radius:4px;padding:2px 7px;font-weight:700;">' + htmlSafe(pType) + '</span>' : '')
            + (openCnt > 0 ? '<span style="font-size:9px;background:#F59E0B22;color:#F59E0B;border-radius:4px;padding:2px 7px;font-weight:700;">' + openCnt + ' open</span>' : '')
          + '</div>'
          + '<div style="font-size:11px;color:#94A3B8;">'
            + '<span style="color:#64748B;">CA: </span><b style="color:#E2E8F0;">' + htmlSafe(finding.ca_name || "—") + '</b>'
            + '&nbsp;&middot;&nbsp;<span style="color:#64748B;">Specialty: </span><b style="color:#F59E0B;">' + htmlSafe(finding.specialty_name || "—") + '</b>'
          + '</div>'
        + '</div>'
        + '<div style="text-align:right;flex-shrink:0;display:flex;flex-direction:column;align-items:flex-end;">'
          + '<div style="font-size:9px;color:#64748B;">' + formatMMDDYYYY(finding.finding_date) + '</div>'
          + '<div style="font-size:9px;color:#64748B;margin-top:3px;margin-bottom:6px;">by ' + htmlSafe(finding.employee || "—") + '</div>'
          + '<div style="display:flex;gap:8px;align-items:center;">'
            + '<button onclick="event.stopPropagation();openPfDetail(' + finding.id + ')" style="background:none;border:none;color:#94A3B8;font-size:11px;font-weight:700;cursor:pointer;padding:2px 4px;" title="View Details">👁 View</button>'
            + '<button onclick="event.stopPropagation();editPf(' + finding.id + ')" style="background:none;border:none;color:#60A5FA;font-size:11px;font-weight:700;cursor:pointer;padding:2px 4px;margin-right:-4px;" title="Edit Practice Details">✏️ Edit</button>'
          + '</div>'
        + '</div>'
      + '</div>'
    + '</div>';
  });

  return out;
}

function goToPracticeIssues(practiceName) {
  selectedPfPracticeIssues = practiceName;
  pfIssueFilter = { emp:"all", status:"all", search:"", from:"", to:"", from_display:"", to_display:"" };
  pfIssueView = "list";
  renderMain();
}

function backToPracticeFindings() {
  selectedPfPracticeIssues = "";
  renderMain();
}

function pfSetRange(range) {
  const today = todayStr();
  if (range === "today") { pfIssueFilter.from = today; pfIssueFilter.to = today; }
  else if (range === "week") { const d = new Date(); const day = d.getDay() || 7; d.setDate(d.getDate() - day + 1); pfIssueFilter.from = d.toISOString().split("T")[0]; pfIssueFilter.to = today; }
  else if (range === "mtd") { pfIssueFilter.from = firstDayOfMonth(); pfIssueFilter.to = today; }
  else if (range === "all") { pfIssueFilter.from = ""; pfIssueFilter.to = ""; }
  pfIssueFilter.from_display = pfIssueFilter.from ? formatMMDDYYYY(pfIssueFilter.from) : "";
  pfIssueFilter.to_display = pfIssueFilter.to ? formatMMDDYYYY(pfIssueFilter.to) : "";
  renderMain();
}

function buildPfIssuesPage() {
  const practiceName = selectedPfPracticeIssues;
  const statusColor = s => s === "Resolved" ? "#10B981" : "#F59E0B";
  const statusBg = s => s === "Resolved" ? "#10B98122" : "#F59E0B22";

  const empOpts = '<option value="all">All Employees</option>'
    + employees.map(e => '<option value="' + htmlSafe(e) + '"' + (pfIssueFilter.emp === e ? ' selected' : '') + '>' + htmlSafe(e) + '</option>').join("");

  const filtered = issues.filter(i => {
    if ((i.practice_name || "").trim().toLowerCase() !== practiceName.trim().toLowerCase()) return false;
    if (pfIssueFilter.emp !== "all" && i.employee !== pfIssueFilter.emp) return false;
    if (pfIssueFilter.status !== "all" && i.status !== pfIssueFilter.status) return false;
    if (pfIssueFilter.from && i.issue_date < pfIssueFilter.from) return false;
    if (pfIssueFilter.to && i.issue_date > pfIssueFilter.to) return false;
    if (pfIssueFilter.search) {
      const q = pfIssueFilter.search.toLowerCase();
      return (i.ca_name || "").toLowerCase().includes(q)
        || (i.description || "").toLowerCase().includes(q)
        || (i.payer || "").toLowerCase().includes(q)
        || (i.issue_type || "").toLowerCase().includes(q);
    }
    return true;
  });

  const practiceIssues = issues.filter(i => (i.practice_name || "").trim().toLowerCase() === practiceName.trim().toLowerCase());
  const total = practiceIssues.length;
  const inProgress = practiceIssues.filter(i => i.status === "In Progress").length;
  const resolved = practiceIssues.filter(i => i.status === "Resolved").length;

  let out = '<div style="display:flex;align-items:center;gap:12px;margin-bottom:20px;flex-wrap:wrap;">'
    + '<button onclick="backToPracticeFindings()" style="background:#1E293B;border:1px solid #334155;border-radius:8px;padding:8px 14px;color:#E2E8F0;font-size:12px;font-weight:700;cursor:pointer;">← Back</button>'
    + '<div>'
      + '<div style="font-size:20px;font-weight:800;color:#F8FAFC;">🎯 Issue Tracker</div>'
      + '<div style="font-size:11px;color:#64748B;margin-top:2px;">Filtered for: <strong style="color:#60A5FA;">' + htmlSafe(practiceName) + '</strong></div>'
    + '</div>'
    + '<div style="margin-left:auto;display:flex;gap:8px;">'
      + '<button onclick="openIssueDownload()" style="background:#064E3B;border:1px solid #065F46;border-radius:8px;padding:9px 14px;color:#6EE7B7;font-size:12px;font-weight:700;cursor:pointer;">⬇ Download</button>'
      + '<button onclick="openIssueModal()" style="background:#3B82F6;border:none;border-radius:8px;padding:9px 16px;color:#fff;font-size:13px;font-weight:700;cursor:pointer;">+ Log New Issue</button>'
    + '</div>'
  + '</div>';

  out += '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:18px;">'
    + '<div class="scard"><div class="sl">Total Issues</div><div class="sv" style="color:#F8FAFC;">' + total + '</div><div class="ss">for this practice</div></div>'
    + '<div class="scard"><div class="sl">In Progress</div><div class="sv" style="color:#F59E0B;">' + inProgress + '</div><div class="ss">needs attention</div></div>'
    + '<div class="scard"><div class="sl">Resolved 🏆</div><div class="sv" style="color:#10B981;">' + resolved + '</div><div class="ss">team wins!</div></div>'
  + '</div>';

  out += '<div class="card" style="padding:12px 16px;margin-bottom:14px;">'
    + '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">'
      + '<input type="text" placeholder="🔍 Search issues..." value="' + htmlSafe(pfIssueFilter.search) + '" oninput="pfIssueFilter.search=this.value;renderMain()" style="flex:1;min-width:160px;background:#0F172A;border:1px solid #334155;border-radius:7px;padding:7px 11px;color:#E2E8F0;font-size:12px;outline:none;"/>'
      + '<select onchange="pfIssueFilter.emp=this.value;renderMain()" style="background:#0F172A;border:1px solid #334155;border-radius:7px;padding:7px 10px;color:#E2E8F0;font-size:12px;outline:none;cursor:pointer;">' + empOpts + '</select>'
      + '<select onchange="pfIssueFilter.status=this.value;renderMain()" style="background:#0F172A;border:1px solid #334155;border-radius:7px;padding:7px 10px;color:#E2E8F0;font-size:12px;outline:none;cursor:pointer;">'
        + '<option value="all"' + (pfIssueFilter.status === "all" ? " selected" : "") + '>All Status</option>'
        + '<option value="In Progress"' + (pfIssueFilter.status === "In Progress" ? " selected" : "") + '>🔄 In Progress</option>'
        + '<option value="Resolved"' + (pfIssueFilter.status === "Resolved" ? " selected" : "") + '>✅ Resolved</option>'
      + '</select>'
    + '</div>'
    + '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:10px;">'
      + '<div style="font-size:10px;font-weight:700;color:#64748B;text-transform:uppercase;letter-spacing:1px;flex-shrink:0;">📅 Date</div>'
      + buildDateControl(pfIssueFilter.from_display, "pfIssueFilter.from_display=this.value", "pfIssueFilter.from=parseMMDDYYYY(pfIssueFilter.from_display)||'';renderMain()", "pfi-from-picker", pfIssueFilter.from, "pfIssueFilter.from=this.value;pfIssueFilter.from_display=formatMMDDYYYY(this.value);renderMain()", todayStr(), "finp")
      + '<span style="color:#475569;font-size:12px;">to</span>'
      + buildDateControl(pfIssueFilter.to_display, "pfIssueFilter.to_display=this.value", "pfIssueFilter.to=parseMMDDYYYY(pfIssueFilter.to_display)||'';renderMain()", "pfi-to-picker", pfIssueFilter.to, "pfIssueFilter.to=this.value;pfIssueFilter.to_display=formatMMDDYYYY(this.value);renderMain()", todayStr(), "finp")
      + '<button class="qbtn" onclick="pfSetRange(\'today\')">Today</button>'
      + '<button class="qbtn" onclick="pfSetRange(\'week\')">Week</button>'
      + '<button class="qbtn" onclick="pfSetRange(\'mtd\')">MTD</button>'
      + '<button class="qbtn" onclick="pfSetRange(\'all\')">All Time</button>'
    + '</div>'
  + '</div>';

  out += '<div style="display:flex;gap:6px;margin-bottom:14px;">'
    + '<button onclick="pfIssueView=\'list\';renderMain()" style="flex:1;padding:9px;border-radius:8px;font-size:12px;font-weight:700;cursor:pointer;'
    + (pfIssueView === "list" ? 'background:#3B82F6;border:1px solid #3B82F6;color:#fff;' : 'background:#1E293B;border:1px solid #334155;color:#94A3B8;')
    + '">📋 Issue List</button>'
    + '<button onclick="pfIssueView=\'wins\';renderMain()" style="flex:1;padding:9px;border-radius:8px;font-size:12px;font-weight:700;cursor:pointer;'
    + (pfIssueView === "wins" ? 'background:#10B981;border:1px solid #10B981;color:#fff;' : 'background:#1E293B;border:1px solid #334155;color:#94A3B8;')
    + '">🏆 Quarterly Wins</button>'
  + '</div>';

  if (pfIssueView === "wins") {
    const savedIssues = issues;
    const savedFilter = issueFilter;
    try {
      issues = practiceIssues;
      issueFilter = Object.assign({}, pfIssueFilter);
      out += buildQuarterlyWins();
    } finally {
      issues = savedIssues;
      issueFilter = savedFilter;
    }
    return out;
  }

  if (!filtered.length) {
    out += '<div class="card"><div class="empty" style="padding:40px 0;">No issues found for <strong>' + htmlSafe(practiceName) + '</strong></div></div>';
    return out;
  }

  filtered.forEach(issue => {
    const sc = statusColor(issue.status);
    const sb = statusBg(issue.status);
    const isResolved = issue.status === "Resolved";
    out += '<div class="card" style="border-left:3px solid ' + sc + ';cursor:pointer;margin-bottom:10px;" onclick="openIssueDetail(' + issue.id + ')">'
      + '<div style="display:flex;align-items:flex-start;justify-content:space-between;gap:10px;">'
        + '<div style="flex:1;min-width:0;">'
          + '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px;">'
            + '<span style="font-size:13px;font-weight:700;color:#F8FAFC;">' + htmlSafe(issue.practice_name || "") + '</span>'
            + '<span style="font-size:10px;background:' + sb + ';color:' + sc + ';border-radius:4px;padding:2px 8px;font-weight:700;">' + htmlSafe(issue.status || "") + '</span>'
            + (issue.claim_id ? '<span style="font-size:9px;background:#06B6D422;color:#22D3EE;border-radius:3px;padding:1px 6px;font-weight:700;">CLM: ' + htmlSafe(issue.claim_id) + '</span>' : "")
            + (issue.jira_number ? '<span class="jbadge">' + htmlSafe(issue.jira_number) + '</span>' : "")
            + (isResolved ? '<span style="font-size:10px;background:#10B98122;color:#10B981;border-radius:4px;padding:2px 8px;">🏆 WIN</span>' : "")
          + '</div>'
          + '<div style="font-size:11px;color:#94A3B8;margin-bottom:5px;">'
            + '<span style="color:#64748B;">CA: </span><b style="color:#E2E8F0;">' + htmlSafe(issue.ca_name || "—") + '</b>'
            + (issue.payer ? '&nbsp;&middot;&nbsp;<span style="color:#64748B;">Payer: </span><b style="color:#E2E8F0;">' + htmlSafe(issue.payer) + '</b>' : "")
            + '&nbsp;&middot;&nbsp;<span style="color:#64748B;">Type: </span><b style="color:#F59E0B;">' + htmlSafe(issue.issue_type || "—") + '</b>'
          + '</div>'
          + '<div style="font-size:11px;color:#94A3B8;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;max-width:460px;">' + htmlSafe(issue.description || "") + '</div>'
        + '</div>'
        + '<div style="text-align:right;flex-shrink:0;">'
          + '<div style="font-size:9px;color:#64748B;">' + formatMMDDYYYY(issue.issue_date) + '</div>'
          + '<div style="font-size:9px;color:#64748B;margin-top:3px;">by ' + htmlSafe(issue.employee || "—") + '</div>'
          + '<div style="font-size:10px;color:#64748B;margin-top:3px;">💬 ' + (issue.discussions_count || 0) + ' discussions</div>'
        + '</div>'
      + '</div>'
    + '</div>';
  });

  return out;
}

function openPfModal() {
  const sel = document.getElementById("pf-emp");
  sel.innerHTML = employees.map(e => '<option value="' + htmlSafe(e) + '"' + (e === currentEmp ? " selected" : "") + '>' + htmlSafe(e) + '</option>').join("");
  document.getElementById("pf-edit-id").value = "";
  document.getElementById("pf-modal-title").textContent = "➕ Log New Practice Finding";
  document.getElementById("pf-date").value = todayStr();
  document.getElementById("pf-date").max = todayStr();
  syncPfDateDisplay();
  document.getElementById("pf-practice").value = "";
  document.getElementById("pf-specialty").value = "";
  document.getElementById("pf-ca").value = "";
  const ptEl = document.getElementById("pf-project-type");
  if (ptEl) ptEl.value = "";
  document.getElementById("pf-modal").style.display = "flex";
}

function closePfModal() {
  document.getElementById("pf-modal").style.display = "none";
}

async function savePf() {
  const editId = document.getElementById("pf-edit-id").value;
  const pfDate = document.getElementById("pf-date").value;
  const emp = document.getElementById("pf-emp").value;
  const specialty = document.getElementById("pf-specialty").value;
  const ca = document.getElementById("pf-ca").value.trim();
  const practice = document.getElementById("pf-practice").value.trim();
  const projectType = (document.getElementById("pf-project-type") ? document.getElementById("pf-project-type").value : "").trim();

  if (!pfDate || !emp || !specialty || !ca || !practice || !projectType)
    return notify("Please fill all required fields (*)", "err");

  const row = {
    employee: emp,
    finding_date: pfDate,
    practice_name: practice,
    specialty_name: specialty,
    ca_name: ca,
    project_type: projectType,
    status: "Live",
    churn_date: null,
    created_at: editId ? undefined : new Date().toISOString(),
    updated_at: new Date().toISOString()
  };
  if (editId) delete row.created_at;

  try {
    if (!practiseFindingLoadError) {
      if (editId) {
        const resp = await fetch(SB_URL + "/rest/v1/practise_findings?id=eq." + editId, {
          method: "PATCH",
          headers: { "apikey": SB_KEY, "Authorization": "Bearer " + SB_KEY, "Content-Type": "application/json", "Prefer": "return=representation" },
          body: JSON.stringify(row)
        });
        if (!resp.ok) throw new Error((await resp.json().catch(() => ({}))).message || resp.statusText);
        notify("Practice updated ✓");
      } else {
        await sbPost("practise_findings", row);
        notify("Practice logged ✓");
      }
      await loadAll();
    } else {
      throw new Error(practiseFindingLoadError);
    }
  } catch (e) {
    // Graceful fallback to localStorage if practise_findings table isn't created in Supabase yet
    const list = _loadLocalPf();
    if (editId) {
      const idx = list.findIndex(x => String(x.id) === String(editId));
      if (idx !== -1) list[idx] = Object.assign({}, list[idx], row);
    } else {
      list.unshift(Object.assign({ id: Date.now() }, row, { created_at: new Date().toISOString() }));
    }
    _saveLocalPf(list);
    practiseFindings = list;
    notify((editId ? "Practice updated" : "Practice logged") + " (saved locally — run schema SQL for DB sync)", "warn");
  }
  closePfModal();
  renderAll();
}

function openPfDetail(id) {
  const finding = practiseFindings.find(i => String(i.id) === String(id));
  if (!finding) return;
  currentPractiseFindingDetailId = finding.id;

  const relatedIssues = issues.filter(i =>
    (i.practice_name || "").trim().toLowerCase() === (finding.practice_name || "").trim().toLowerCase()
  );

  let html = '<div style="border-left:3px solid #3B82F6;padding-left:14px;margin-bottom:16px;">'
    + '<div style="font-size:17px;font-weight:800;color:#F8FAFC;margin-bottom:4px;">' + htmlSafe(finding.practice_name || "") + '</div>'
  + '</div>';

  const field = (label, val, color) => val
    ? '<div style="margin-bottom:10px;"><div style="font-size:9px;color:#64748B;text-transform:uppercase;letter-spacing:1px;margin-bottom:3px;">' + label + '</div>'
      + '<div style="font-size:13px;color:' + (color || "#E2E8F0") + ';font-weight:600;">' + htmlSafe(val) + '</div></div>'
    : '';

  html += '<div style="display:grid;grid-template-columns:1fr 1fr;gap:0 20px;margin-bottom:20px;border-bottom:1px solid #334155;padding-bottom:15px;">'
    + field("Start Date", formatMMDDYYYY(finding.finding_date))
    + field("Logged By", finding.employee)
    + field("Specialty", finding.specialty_name, "#F59E0B")
    + field("CA Name", finding.ca_name, "#60A5FA")
    + field("Type of Project", finding.project_type, finding.project_type === "New Project" ? "#10B981" : "#60A5FA")
  + '</div>';

  html += '<div style="font-size:12px;font-weight:800;color:#F8FAFC;margin-bottom:10px;text-transform:uppercase;letter-spacing:0.5px;">📋 Logged Claims Issues (' + relatedIssues.length + ')</div>';

  if (relatedIssues.length === 0) {
    html += '<div style="font-size:12px;color:#64748B;font-style:italic;padding:10px 0;">No claims issues logged for this practice.</div>';
  } else {
    html += '<div style="max-height:220px;overflow-y:auto;display:flex;flex-direction:column;gap:8px;padding-right:4px;">';
    relatedIssues.forEach(issue => {
      const sCol = issue.status === "Resolved" ? "#10B981" : "#F59E0B";
      const sBg  = issue.status === "Resolved" ? "#10B98122" : "#F59E0B22";

      html += '<div onclick="closePfDetail();openIssueDetail(' + issue.id + ')" style="background:#0F172A;border:1px solid #334155;border-radius:6px;padding:12px;display:flex;flex-direction:column;gap:6px;cursor:pointer;">'
        + '<div style="display:flex;justify-content:space-between;align-items:center;">'
          + '<span style="font-size:12px;font-weight:800;color:#F8FAFC;">' + htmlSafe(issue.issue_type || "Issue") + '</span>'
          + '<span style="font-size:10px;font-weight:700;color:' + sCol + ';background:' + sBg + ';padding:2px 8px;border-radius:4px;">' + htmlSafe(issue.status || "") + '</span>'
        + '</div>';

      const meta = [];
      if (issue.payer) meta.push('<span style="color:#64748B;">Payer:</span> <strong style="color:#E2E8F0;">' + htmlSafe(issue.payer) + '</strong>');
      if (issue.claim_id) meta.push('<span style="color:#64748B;">Claim ID:</span> <strong style="color:#E2E8F0;">' + htmlSafe(issue.claim_id) + '</strong>');
      if (issue.impacted_dollar) meta.push('<span style="color:#64748B;">Value:</span> <strong style="color:#10B981;">$' + parseFloat(issue.impacted_dollar).toLocaleString() + '</strong>');
      if (issue.aging_90_plus === "Yes") meta.push('<span style="color:#EF4444;font-weight:700;">⚠️ 90+ Aging</span>');

      if (meta.length > 0) {
        html += '<div style="display:flex;gap:12px;flex-wrap:wrap;font-size:10px;background:#1E293B;padding:6px 10px;border-radius:4px;border:1px solid #334155;margin:2px 0;">' + meta.join(' &middot; ') + '</div>';
      }

      html += '<div style="font-size:11px;color:#94A3B8;line-height:1.4;margin-top:2px;">' + htmlSafe(issue.description || "No description") + '</div>';

      if (issue.current_update) {
        html += '<div style="font-size:10px;color:#10B981;background:#10B98115;padding:4px 8px;border-radius:4px;border-left:2px solid #10B981;margin-top:2px;">'
          + '<span style="font-weight:700;">Update:</span> ' + htmlSafe(issue.current_update)
        + '</div>';
      }

      html += '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:4px;font-size:9px;color:#64748B;border-top:1px dashed #334155;padding-top:6px;">'
        + '<span>Date: ' + formatMMDDYYYY(issue.issue_date) + '</span>'
        + '<span>by ' + htmlSafe(issue.employee || "—") + '</span>'
      + '</div></div>';
    });
    html += '</div>';
  }

  document.getElementById("pf-detail-content").innerHTML = html;
  document.getElementById("pf-detail-modal").style.display = "flex";
}

function closePfDetail() {
  document.getElementById("pf-detail-modal").style.display = "none";
}

function editPf(id) {
  const finding = practiseFindings.find(i => String(i.id) === String(id));
  if (!finding) return;
  closePfDetail();
  openPfModal();
  document.getElementById("pf-edit-id").value = finding.id;
  document.getElementById("pf-modal-title").textContent = "✏️ Edit Practice Finding";
  const sel = document.getElementById("pf-emp");
  sel.innerHTML = employees.map(e => '<option value="' + htmlSafe(e) + '"' + (e === finding.employee ? " selected" : "") + '>' + htmlSafe(e) + '</option>').join("");
  document.getElementById("pf-date").value = finding.finding_date;
  syncPfDateDisplay();
  document.getElementById("pf-practice").value = finding.practice_name || "";
  document.getElementById("pf-specialty").value = finding.specialty_name || "";
  document.getElementById("pf-ca").value = finding.ca_name || "";
  const ptEl = document.getElementById("pf-project-type");
  if (ptEl) ptEl.value = finding.project_type || "";
}
