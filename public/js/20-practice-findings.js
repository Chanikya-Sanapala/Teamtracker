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
const PF_REQ_LOCAL_KEY = "teamego_pf_access_requests_v1";
let practiseFindings = [];
let practiseFindingLoadError = "";
let pfAccessRequests = [];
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
function _loadLocalPfRequests() {
  try { return JSON.parse(localStorage.getItem(PF_REQ_LOCAL_KEY) || "[]") || []; } catch(e) { return []; }
}
function _saveLocalPfRequests(list) {
  try { localStorage.setItem(PF_REQ_LOCAL_KEY, JSON.stringify(list)); } catch(e) {}
}
function _ensurePfRequestsLoaded() {
  if (!pfAccessRequests.length) pfAccessRequests = _loadLocalPfRequests();
}
function pfCurrentActorRole() {
  if (!currentEmp) return "Team Lead";
  return typeof getEmpRole === "function" ? getEmpRole(currentEmp) : "Associate";
}
function pfIsLeadOrManager() {
  const r = pfCurrentActorRole();
  return r === "Team Lead" || r === "Manager";
}
function pfGetRequestsFor(findingId, empName) {
  _ensurePfRequestsLoaded();
  return pfAccessRequests
    .filter(r => String(r.finding_id) === String(findingId) && (r.requester || "").toLowerCase() === (empName || "").toLowerCase())
    .sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || "")));
}
function pfGetLatestRequest(findingId, empName) {
  const list = pfGetRequestsFor(findingId, empName);
  return list[0] || null;
}
function pfHasApproved(findingId, empName, needEdit) {
  _ensurePfRequestsLoaded();
  return pfAccessRequests.some(r => {
    if (String(r.finding_id) !== String(findingId)) return false;
    if ((r.requester || "").toLowerCase() !== (empName || "").toLowerCase()) return false;
    if (r.status !== "approved") return false;
    if (needEdit) return r.access_type === "view_edit" || r.access_type === "edit";
    return true;
  });
}
function pfCanView(finding) {
  if (pfIsLeadOrManager()) return true;
  return !!(finding && pfHasApproved(finding.id, currentEmp, false));
}
function pfCanEdit(finding) {
  if (pfIsLeadOrManager()) return true;
  return !!(finding && pfHasApproved(finding.id, currentEmp, true));
}
function pfFindByName(practiceName) {
  const key = (practiceName || "").trim().toLowerCase();
  return practiseFindings.find(p => (p.practice_name || "").trim().toLowerCase() === key) || null;
}

function openPfRequestModal(findingId, defaultType) {
  const finding = practiseFindings.find(p => String(p.id) === String(findingId));
  if (!finding) return;
  document.getElementById("pf-req-finding-id").value = finding.id;
  document.getElementById("pf-req-practice-name").value = finding.practice_name || "";
  document.getElementById("pf-req-sub").textContent = "Requesting as " + (currentEmp || "Associate") + " for \"" + (finding.practice_name || "") + "\"";
  document.getElementById("pf-req-type").value = defaultType || "view_edit";
  document.getElementById("pf-req-reason").value = "";
  document.getElementById("pf-request-modal").style.display = "flex";
}
function closePfRequestModal() {
  document.getElementById("pf-request-modal").style.display = "none";
}
async function submitPfAccessRequest() {
  _ensurePfRequestsLoaded();
  const findingId = document.getElementById("pf-req-finding-id").value;
  const practiceName = document.getElementById("pf-req-practice-name").value;
  const accessType = document.getElementById("pf-req-type").value || "view_edit";
  const reason = (document.getElementById("pf-req-reason").value || "").trim();
  const requester = currentEmp || "Associate";
  if (!findingId) return;

  const alreadyPending = pfAccessRequests.some(r =>
    String(r.finding_id) === String(findingId) &&
    (r.requester || "").toLowerCase() === requester.toLowerCase() &&
    r.status === "pending"
  );
  if (alreadyPending) {
    closePfRequestModal();
    return notify("Your request is already pending Team Lead approval.", "info");
  }

  const row = {
    id: Date.now(),
    finding_id: Number(findingId) || findingId,
    practice_name: practiceName,
    requester,
    access_type: accessType,
    reason,
    status: "pending",
    reviewed_by: null,
    reviewed_at: null,
    created_at: new Date().toISOString()
  };

  pfAccessRequests.unshift(row);
  _saveLocalPfRequests(pfAccessRequests);
  // Best-effort sync to Supabase if table exists
  sbPost("pf_access_requests", {
    finding_id: row.finding_id,
    practice_name: row.practice_name,
    requester: row.requester,
    access_type: row.access_type,
    reason: row.reason,
    status: "pending"
  }).catch(() => {});

  closePfRequestModal();
  notify("Access request sent to Team Lead for " + practiceName + " ✓");
  renderMain();
}
function decidePfRequest(reqId, decision) {
  if (!pfIsLeadOrManager()) return notify("Only Team Lead or Manager can review requests.", "err");
  _ensurePfRequestsLoaded();
  const idx = pfAccessRequests.findIndex(r => String(r.id) === String(reqId));
  if (idx === -1) return;
  pfAccessRequests[idx].status = decision;
  pfAccessRequests[idx].reviewed_by = currentEmp || "Team Lead";
  pfAccessRequests[idx].reviewed_at = new Date().toISOString();
  _saveLocalPfRequests(pfAccessRequests);

  const label = decision === "approved" ? "approved" : decision === "rejected" ? "rejected" : "revoked";
  notify("Request " + label + " for " + pfAccessRequests[idx].requester + " (" + (pfAccessRequests[idx].practice_name || "") + ")");
  renderMain();
}
function buildPfAccessRequestsPanel() {
  if (!pfIsLeadOrManager()) return "";
  _ensurePfRequestsLoaded();
  const pending = pfAccessRequests.filter(r => r.status === "pending");
  const approved = pfAccessRequests.filter(r => r.status === "approved");
  if (!pending.length && !approved.length) return "";

  let html = '<div class="card" style="margin-bottom:14px;border:1px solid ' + (pending.length ? '#F59E0B66' : '#334155') + ';background:#1E293B;">'
    + '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">'
      + '<div style="font-size:12px;font-weight:800;color:#F8FAFC;">🔔 Associate Access Requests '
        + (pending.length ? '<span style="background:#F59E0B22;color:#F59E0B;border-radius:10px;padding:1px 8px;font-size:10px;margin-left:6px;">' + pending.length + ' pending</span>' : '')
      + '</div>'
    + '</div>';

  if (pending.length) {
    html += pending.map(r => {
      const lvl = r.access_type === "view" ? "View Only" : "View & Edit";
      return '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;background:#0F172A;border:1px solid #F59E0B44;border-radius:8px;padding:10px 12px;margin-bottom:8px;">'
        + '<div style="flex:1;min-width:180px;">'
          + '<div style="font-size:12px;color:#F8FAFC;font-weight:700;">' + htmlSafe(r.requester) + ' <span style="color:#64748B;font-weight:400;">requested</span> <span style="color:#60A5FA;">' + htmlSafe(lvl) + '</span> <span style="color:#64748B;font-weight:400;">for</span> ' + htmlSafe(r.practice_name || "") + '</div>'
          + (r.reason ? '<div style="font-size:11px;color:#94A3B8;margin-top:3px;">“' + htmlSafe(r.reason) + '”</div>' : '')
        + '</div>'
        + '<div style="display:flex;gap:6px;">'
          + '<button onclick="decidePfRequest(' + r.id + ',\'approved\')" style="background:#10B981;border:none;border-radius:6px;padding:6px 12px;color:#fff;font-size:11px;font-weight:700;cursor:pointer;">✓ Approve</button>'
          + '<button onclick="decidePfRequest(' + r.id + ',\'rejected\')" style="background:#EF444422;border:1px solid #EF444455;border-radius:6px;padding:6px 12px;color:#EF4444;font-size:11px;font-weight:700;cursor:pointer;">✕ Reject</button>'
        + '</div>'
      + '</div>';
    }).join("");
  }

  if (approved.length) {
    html += '<div style="margin-top:' + (pending.length ? '8px' : '0') + ';padding-top:' + (pending.length ? '8px' : '0') + ';border-top:' + (pending.length ? '1px solid #334155' : 'none') + ';">'
      + '<div style="font-size:10px;color:#64748B;text-transform:uppercase;letter-spacing:0.8px;margin-bottom:6px;">Approved Access (' + approved.length + ')</div>'
      + '<div style="display:flex;flex-wrap:wrap;gap:6px;">'
        + approved.map(r => {
          const lvl = r.access_type === "view" ? "View" : "View & Edit";
          return '<div style="display:inline-flex;align-items:center;gap:6px;background:#0F172A;border:1px solid #10B98144;border-radius:6px;padding:4px 8px;font-size:10px;color:#E2E8F0;">'
            + '<span><b>' + htmlSafe(r.requester) + '</b> → ' + htmlSafe(r.practice_name || "") + ' <span style="color:#10B981;">(' + lvl + ')</span></span>'
            + '<button onclick="decidePfRequest(' + r.id + ',\'revoked\')" style="background:none;border:none;color:#EF4444;font-size:10px;font-weight:700;cursor:pointer;padding:0 2px;" title="Revoke access">Revoke</button>'
          + '</div>';
        }).join("")
      + '</div>'
    + '</div>';
  }

  html += '</div>';
  return html;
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

function buildTeamLeadDashboard() {
  _ensurePfRequestsLoaded();
  const isLead = pfIsLeadOrManager();
  const total = practiseFindings.length;
  const newProjCount = practiseFindings.filter(p => p.project_type === "New Project").length;
  const existingProjCount = practiseFindings.filter(p => p.project_type === "Existing Project").length;
  const pfNames = new Set(practiseFindings.map(p => (p.practice_name || "").trim().toLowerCase()));
  const openIssuesCnt = issues.filter(i => i.status === "In Progress" && pfNames.has((i.practice_name || "").trim().toLowerCase())).length;
  const pendingReqCnt = pfAccessRequests.filter(r => r.status === "pending").length;

  // Specialty counts (live from practiseFindings)
  const specOrder = ["ENT", "OBGYN", "Cardiology", "Orthopedic", "Dermatology"];
  const specColors = {
    ENT: "#3B82F6",
    OBGYN: "#EC4899",
    Cardiology: "#EF4444",
    Orthopedic: "#F59E0B",
    Dermatology: "#10B981",
  };
  const specCounts = {};
  practiseFindings.forEach(p => {
    const s = p.specialty_name || "Other";
    specCounts[s] = (specCounts[s] || 0) + 1;
  });
  const allSpecs = [...new Set([...specOrder, ...Object.keys(specCounts)])];

  let out = '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px;flex-wrap:wrap;gap:10px;">'
    + '<div>'
      + '<div style="font-size:20px;font-weight:800;color:#F8FAFC;">🧭 Team Lead Dashboard</div>'
      + '<div style="font-size:11px;color:#64748B;margin-top:2px;">Live overview — automatically updates whenever a practice finding is logged or edited</div>'
    + '</div>'
    + '<div style="display:flex;gap:8px;flex-wrap:wrap;">'
      + '<button onclick="switchTeamLeadSubView(\'pf\')" style="background:#1E293B;border:1px solid #334155;border-radius:8px;padding:9px 14px;color:#E2E8F0;font-size:12px;font-weight:700;cursor:pointer;">Open Practice Finding Tracker →</button>'
      + (isLead
        ? '<button onclick="openPfModal()" style="background:#3B82F6;border:none;border-radius:8px;padding:9px 16px;color:#fff;font-size:12px;font-weight:700;cursor:pointer;">+ Log New Practice Finding</button>'
        : '')
    + '</div>'
  + '</div>';

  // Live KPI strip
  out += '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:10px;margin-bottom:16px;">'
    + '<div class="scard" style="cursor:pointer;" onclick="switchTeamLeadSubView(\'pf\')"><div class="sl">Total Practices</div><div class="sv" style="color:#3B82F6;">' + total + '</div><div class="ss">live from tracker</div></div>'
    + '<div class="scard"><div class="sl">New Projects</div><div class="sv" style="color:#10B981;">' + newProjCount + '</div><div class="ss">type: New Project</div></div>'
    + '<div class="scard"><div class="sl">Existing Projects</div><div class="sv" style="color:#60A5FA;">' + existingProjCount + '</div><div class="ss">type: Existing Project</div></div>'
    + '<div class="scard"><div class="sl">Open Issues</div><div class="sv" style="color:' + (openIssuesCnt > 0 ? '#F59E0B' : '#10B981') + ';">' + openIssuesCnt + '</div><div class="ss">across tracked practices</div></div>'
    + '<div class="scard" style="cursor:pointer;" onclick="switchTeamLeadSubView(\'pf\')"><div class="sl">Pending Requests</div><div class="sv" style="color:' + (pendingReqCnt > 0 ? '#F59E0B' : '#64748B') + ';">' + pendingReqCnt + '</div><div class="ss">from Associates</div></div>'
  + '</div>';

  // Pending Associate Access Requests (also visible right on TL Dashboard!)
  out += buildPfAccessRequestsPanel();

  // Breakdown grid: Specialties + Project Types
  out += '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px;margin-bottom:16px;">'
    + '<div class="card">'
      + '<div class="ctitle" style="margin-bottom:10px;">🏥 Practices by Specialty</div>'
      + allSpecs.map(spec => {
          const cnt = specCounts[spec] || 0;
          const pct = total > 0 ? Math.round((cnt / total) * 100) : 0;
          const col = specColors[spec] || "#64748B";
          return '<div style="margin-bottom:9px;">'
            + '<div style="display:flex;justify-content:space-between;font-size:11px;margin-bottom:4px;">'
              + '<span style="color:#E2E8F0;font-weight:600;">' + htmlSafe(spec) + '</span>'
              + '<span style="color:' + col + ';font-weight:700;">' + cnt + ' (' + pct + '%)</span>'
            + '</div>'
            + '<div style="height:6px;background:#0F172A;border-radius:4px;overflow:hidden;">'
              + '<div style="height:100%;width:' + pct + '%;background:' + col + ';border-radius:4px;transition:width 0.3s;"></div>'
            + '</div>'
          + '</div>';
        }).join("")
    + '</div>'
    + '<div class="card">'
      + '<div class="ctitle" style="margin-bottom:10px;">📁 Project Type Breakdown</div>'
      + [
          { label: "New Project", cnt: newProjCount, color: "#10B981" },
          { label: "Existing Project", cnt: existingProjCount, color: "#3B82F6" },
        ].map(pt => {
          const pct = total > 0 ? Math.round((pt.cnt / total) * 100) : 0;
          return '<div style="background:#0F172A;border:1px solid ' + pt.color + '33;border-left:3px solid ' + pt.color + ';border-radius:8px;padding:12px;margin-bottom:10px;">'
            + '<div style="display:flex;align-items:center;justify-content:space-between;">'
              + '<span style="font-size:12px;font-weight:700;color:#F8FAFC;">' + pt.label + '</span>'
              + '<span style="font-size:18px;font-weight:800;color:' + pt.color + ';">' + pt.cnt + '</span>'
            + '</div>'
            + '<div style="height:5px;background:#1E293B;border-radius:3px;overflow:hidden;margin-top:8px;">'
              + '<div style="height:100%;width:' + pct + '%;background:' + pt.color + ';border-radius:3px;"></div>'
            + '</div>'
            + '<div style="font-size:10px;color:#64748B;margin-top:4px;">' + pct + '% of total practices</div>'
          + '</div>';
        }).join("")
    + '</div>'
  + '</div>';

  // Live Recent Practice Updates table
  const recent = [...practiseFindings]
    .sort((a, b) => String(b.updated_at || b.created_at || b.finding_date || "").localeCompare(String(a.updated_at || a.created_at || a.finding_date || "")))
    .slice(0, 10);

  out += '<div class="card">'
    + '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;flex-wrap:wrap;gap:8px;">'
      + '<div class="ctitle" style="margin-bottom:0;">🔄 Live Practice Findings Updates (' + recent.length + ' of ' + total + ')</div>'
      + '<button onclick="switchTeamLeadSubView(\'pf\')" class="qbtn">View All in Tracker →</button>'
    + '</div>';

  if (!recent.length) {
    out += '<div class="empty" style="padding:28px 0;">No practice findings logged yet' + (isLead ? ' — click <b>+ Log New Practice Finding</b> to populate this dashboard.' : '.') + '</div>';
  } else {
    out += '<div style="overflow-x:auto;">'
      + '<table style="width:100%;border-collapse:collapse;font-size:11px;">'
        + '<thead><tr style="border-bottom:1px solid #334155;color:#64748B;text-transform:uppercase;font-size:9px;letter-spacing:0.8px;text-align:left;">'
          + '<th style="padding:8px 8px;">Practice</th>'
          + '<th style="padding:8px 8px;">Project Type</th>'
          + '<th style="padding:8px 8px;">Specialty</th>'
          + '<th style="padding:8px 8px;">CA Name</th>'
          + '<th style="padding:8px 8px;">Start Date</th>'
          + '<th style="padding:8px 8px;">Logged By</th>'
          + '<th style="padding:8px 8px;">Open Issues</th>'
          + '<th style="padding:8px 8px;text-align:right;">Action</th>'
        + '</tr></thead><tbody>'
        + recent.map(f => {
            const pKey = (f.practice_name || "").trim().toLowerCase();
            const openCnt = issues.filter(i => i.status === "In Progress" && (i.practice_name || "").trim().toLowerCase() === pKey).length;
            const pType = f.project_type || "—";
            const ptCol = pType === "New Project" ? "#10B981" : pType === "Existing Project" ? "#60A5FA" : "#64748B";
            const canView = pfCanView(f);
            const canEdit = pfCanEdit(f);
            return '<tr style="border-bottom:1px solid #1E293B;">'
              + '<td style="padding:9px 8px;color:#F8FAFC;font-weight:700;">' + htmlSafe(f.practice_name || "") + '</td>'
              + '<td style="padding:9px 8px;"><span style="background:' + ptCol + '22;color:' + ptCol + ';border-radius:4px;padding:2px 7px;font-size:9px;font-weight:700;">' + htmlSafe(pType) + '</span></td>'
              + '<td style="padding:9px 8px;color:#F59E0B;font-weight:600;">' + htmlSafe(f.specialty_name || "—") + '</td>'
              + '<td style="padding:9px 8px;color:#E2E8F0;">' + htmlSafe(f.ca_name || "—") + '</td>'
              + '<td style="padding:9px 8px;color:#94A3B8;">' + formatMMDDYYYY(f.finding_date) + '</td>'
              + '<td style="padding:9px 8px;color:#94A3B8;">' + htmlSafe(f.employee || "—") + '</td>'
              + '<td style="padding:9px 8px;color:' + (openCnt > 0 ? '#F59E0B' : '#64748B') + ';font-weight:700;">' + openCnt + '</td>'
              + '<td style="padding:9px 8px;text-align:right;white-space:nowrap;">'
                + (canView
                  ? '<button onclick="openPfDetail(' + f.id + ')" style="background:none;border:none;color:#94A3B8;font-size:10px;font-weight:700;cursor:pointer;padding:2px 5px;">View</button>'
                    + (canEdit ? '<button onclick="editPf(' + f.id + ')" style="background:none;border:none;color:#60A5FA;font-size:10px;font-weight:700;cursor:pointer;padding:2px 5px;">Edit</button>' : '')
                  : '<button onclick="openPfRequestModal(' + f.id + ',\'view_edit\')" style="background:#3B82F622;border:1px solid #3B82F655;border-radius:5px;color:#60A5FA;font-size:10px;font-weight:700;cursor:pointer;padding:2px 7px;">🔒 Request</button>')
              + '</td>'
            + '</tr>';
          }).join("")
        + '</tbody></table>'
      + '</div>';
  }
  out += '</div>';
  return out;
}

function buildPractiseFindings() {
  _ensurePfRequestsLoaded();
  const isLead = pfIsLeadOrManager();
  const filtered = practiseFindings;
  const total = practiseFindings.length;

  const pfNames = new Set(practiseFindings.map(p => (p.practice_name || "").trim().toLowerCase()));
  const totalInProgress = issues.filter(i => i.status === "In Progress" && pfNames.has((i.practice_name || "").trim().toLowerCase())).length;

  let out = '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px;flex-wrap:wrap;gap:10px;">'
    + '<div>'
      + '<div style="font-size:20px;font-weight:800;color:#F8FAFC;">🔍 Practice Finding Tracker</div>'
      + '<div style="font-size:11px;color:#64748B;margin-top:2px;">Track findings identified for each practice and drill into related issues</div>'
    + '</div>'
    + '<div style="display:flex;gap:8px;align-items:center;">'
      + (isLead
        ? '<button onclick="openPfModal()" style="background:#3B82F6;border:none;border-radius:8px;padding:9px 16px;color:#fff;font-size:13px;font-weight:700;cursor:pointer;">+ Log New Practice Finding</button>'
        : '<span style="background:#F59E0B18;border:1px solid #F59E0B44;border-radius:8px;padding:7px 12px;color:#FBBF24;font-size:11px;font-weight:700;">🔒 Associate Mode — Request Team Lead approval to access/edit</span>')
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

  // Team Lead / Manager approval panel
  out += buildPfAccessRequestsPanel();

  if (!filtered.length) {
    out += '<div class="card"><div class="empty" style="padding:40px 0;">No practice findings found' + (isLead ? ' — click <b>+ Log New Practice Finding</b> to add one.' : '.') + '</div></div>';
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
    const canView = pfCanView(finding);
    const canEdit = pfCanEdit(finding);
    const latestReq = !isLead ? pfGetLatestRequest(finding.id, currentEmp) : null;

    let accessBadge = "";
    let actionsHtml = "";
    let cardClick = "";

    if (canView) {
      cardClick = 'goToPracticeIssues(\'' + esc(finding.practice_name || "") + '\')';
      actionsHtml = '<button onclick="event.stopPropagation();openPfDetail(' + finding.id + ')" style="background:none;border:none;color:#94A3B8;font-size:11px;font-weight:700;cursor:pointer;padding:2px 4px;" title="View Details">👁 View</button>'
        + (canEdit
          ? '<button onclick="event.stopPropagation();editPf(' + finding.id + ')" style="background:none;border:none;color:#60A5FA;font-size:11px;font-weight:700;cursor:pointer;padding:2px 4px;margin-right:-4px;" title="Edit Practice Details">✏️ Edit</button>'
          : (latestReq && latestReq.status === "pending" && (latestReq.access_type === "view_edit" || latestReq.access_type === "edit")
            ? '<span style="font-size:10px;color:#FBBF24;font-weight:700;">⏳ Edit Pending</span>'
            : '<button onclick="event.stopPropagation();openPfRequestModal(' + finding.id + ',\'view_edit\')" style="background:#F59E0B22;border:1px solid #F59E0B55;border-radius:6px;color:#FBBF24;font-size:10px;font-weight:700;cursor:pointer;padding:3px 8px;">🔑 Request Edit</button>'));
    } else if (latestReq && latestReq.status === "pending") {
      accessBadge = '<span style="font-size:9px;background:#F59E0B22;color:#FBBF24;border-radius:4px;padding:2px 7px;font-weight:700;">⏳ Pending TL Approval</span>';
      cardClick = 'notify(\'Your access request is pending Team Lead approval.\',\'info\')';
      actionsHtml = '<span style="font-size:10px;color:#FBBF24;font-weight:700;">⏳ Requested</span>';
    } else if (latestReq && latestReq.status === "rejected") {
      accessBadge = '<span style="font-size:9px;background:#EF444422;color:#EF4444;border-radius:4px;padding:2px 7px;font-weight:700;">✕ Access Denied</span>';
      cardClick = 'openPfRequestModal(' + finding.id + ',\'view_edit\')';
      actionsHtml = '<button onclick="event.stopPropagation();openPfRequestModal(' + finding.id + ',\'view_edit\')" style="background:#3B82F622;border:1px solid #3B82F655;border-radius:6px;color:#60A5FA;font-size:10px;font-weight:700;cursor:pointer;padding:4px 10px;">🔄 Request Again</button>';
    } else {
      accessBadge = '<span style="font-size:9px;background:#64748B22;color:#94A3B8;border-radius:4px;padding:2px 7px;font-weight:700;">🔒 Access Required</span>';
      cardClick = 'openPfRequestModal(' + finding.id + ',\'view_edit\')';
      actionsHtml = '<button onclick="event.stopPropagation();openPfRequestModal(' + finding.id + ',\'view_edit\')" style="background:#3B82F6;border:none;border-radius:6px;color:#fff;font-size:10px;font-weight:700;cursor:pointer;padding:4px 10px;">🔒 Request Access</button>';
    }

    out += '<div class="card" style="border-left:3px solid ' + (canView ? '#3B82F6' : '#475569') + ';cursor:pointer;margin-bottom:10px;transition:border-color 0.15s;" onclick="' + cardClick + '">'
      + '<div style="display:flex;align-items:flex-start;justify-content:space-between;gap:10px;">'
        + '<div style="flex:1;min-width:0;">'
          + '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px;">'
            + '<span style="font-size:13px;font-weight:700;color:#F8FAFC;">' + pName + '</span>'
            + (pType ? '<span style="font-size:9px;background:' + pTypeBg + ';color:' + pTypeColor + ';border-radius:4px;padding:2px 7px;font-weight:700;">' + htmlSafe(pType) + '</span>' : '')
            + accessBadge
            + (openCnt > 0 && canView ? '<span style="font-size:9px;background:#F59E0B22;color:#F59E0B;border-radius:4px;padding:2px 7px;font-weight:700;">' + openCnt + ' open</span>' : '')
          + '</div>'
          + '<div style="font-size:11px;color:#94A3B8;">'
            + '<span style="color:#64748B;">CA: </span><b style="color:#E2E8F0;">' + htmlSafe(finding.ca_name || "—") + '</b>'
            + '&nbsp;&middot;&nbsp;<span style="color:#64748B;">Specialty: </span><b style="color:#F59E0B;">' + htmlSafe(finding.specialty_name || "—") + '</b>'
          + '</div>'
        + '</div>'
        + '<div style="text-align:right;flex-shrink:0;display:flex;flex-direction:column;align-items:flex-end;">'
          + '<div style="font-size:9px;color:#64748B;">' + formatMMDDYYYY(finding.finding_date) + '</div>'
          + '<div style="font-size:9px;color:#64748B;margin-top:3px;margin-bottom:6px;">by ' + htmlSafe(finding.employee || "—") + '</div>'
          + '<div style="display:flex;gap:8px;align-items:center;">' + actionsHtml + '</div>'
        + '</div>'
      + '</div>'
    + '</div>';
  });

  return out;
}

function goToPracticeIssues(practiceName) {
  const finding = pfFindByName(practiceName);
  if (finding && !pfCanView(finding)) {
    openPfRequestModal(finding.id, "view_edit");
    return notify("Request Team Lead approval to access this practice.", "warn");
  }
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
  if (!pfIsLeadOrManager()) {
    return notify("Only Team Lead or Manager can log a new practice finding.", "warn");
  }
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
  if (!pfCanView(finding)) {
    openPfRequestModal(finding.id, "view_edit");
    return notify("Request Team Lead approval to view this practice.", "warn");
  }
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

  const detailEditBtn = document.getElementById("pf-detail-edit-btn");
  if (detailEditBtn) {
    if (pfCanEdit(finding)) {
      detailEditBtn.textContent = "✏️ Edit";
      detailEditBtn.style.background = "#F59E0B";
      detailEditBtn.onclick = () => editPf(currentPractiseFindingDetailId);
    } else {
      detailEditBtn.textContent = "🔑 Request Edit Access";
      detailEditBtn.style.background = "#3B82F6";
      detailEditBtn.onclick = () => { closePfDetail(); openPfRequestModal(finding.id, "view_edit"); };
    }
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
  if (!pfCanEdit(finding)) {
    closePfDetail();
    openPfRequestModal(finding.id, "view_edit");
    return notify("Request Team Lead approval to edit this practice.", "warn");
  }
  closePfDetail();
  const sel = document.getElementById("pf-emp");
  sel.innerHTML = employees.map(e => '<option value="' + htmlSafe(e) + '"' + (e === finding.employee ? " selected" : "") + '>' + htmlSafe(e) + '</option>').join("");
  document.getElementById("pf-edit-id").value = finding.id;
  document.getElementById("pf-modal-title").textContent = "✏️ Edit Practice Finding";
  document.getElementById("pf-date").value = finding.finding_date;
  document.getElementById("pf-date").max = todayStr();
  syncPfDateDisplay();
  document.getElementById("pf-practice").value = finding.practice_name || "";
  document.getElementById("pf-specialty").value = finding.specialty_name || "";
  document.getElementById("pf-ca").value = finding.ca_name || "";
  const ptEl = document.getElementById("pf-project-type");
  if (ptEl) ptEl.value = finding.project_type || "";
  document.getElementById("pf-modal").style.display = "flex";
}
