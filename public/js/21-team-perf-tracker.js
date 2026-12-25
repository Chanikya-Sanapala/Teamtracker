// ── INFINX TEAM PERFORMANCE TRACKER (Team Lead subsection) ─────────────────
// Built from the provided INFINX Team Performance Dashboard specification
// (designed by Kelli • Tarak). Supports:
//   · Manager View & User View toggle
//   · Folder tabs: Performance Overview, Leaderboard, Quality Review, Attendance (+ Admin)
//   · All Overview filters: BY Manager, Team Manager, Specialty, By Year, By Month,
//     By User, Performance Rating, Leave Status, Top/Tail Performer radio + green SELECT button
//   · 3-month Quality & Production bar charts, AVG Utilization, Remote Days (Present-WFH)
//   · Send Message to Associate panel with Gemini/AI Assist (via /api/aranalyze + fallback)
//   · Client-side Excel/CSV upload parser matching PD/Production [Month] [Year] &
//     A/Attendance [Month] [Year] tabs + Google Sheet URL link modal
//   · Admin access management (Employee Name + Email ID)
//   · Footer: "Designed by Kelli • Tarak"
// ──────────────────────────────────────────────────────────────────────────

const TPT_STORAGE_KEY = "infinx_tpt_state_v1";
const TPT_MONTH_NAMES = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

function _tptDefaultRecords() {
  const sample = [
    // 2026 sample data across Nov/Dec/Jan-style 3-month trend so charts work immediately
    { empId:"1001", associate:"Jamalpur Poojitha", email:"jamalpur.poojitha@infinx.com", byManager:"Suresh Rao", teamManager:"Asha", specialty:"Gastro", year:"2026", month:"Oct", monthIndex:9, achieved:480, goal:500, prodPct:96.0, qualScore:100, attPct:100, sl:0, el:0, lwp:0, wfhDays:2, presentDays:20, workingDays:22 },
    { empId:"1001", associate:"Jamalpur Poojitha", email:"jamalpur.poojitha@infinx.com", byManager:"Suresh Rao", teamManager:"Asha", specialty:"Gastro", year:"2026", month:"Nov", monthIndex:10, achieved:510, goal:520, prodPct:98.1, qualScore:99.0, attPct:100, sl:0, el:0, lwp:0, wfhDays:1, presentDays:20, workingDays:21 },
    { empId:"1001", associate:"Jamalpur Poojitha", email:"jamalpur.poojitha@infinx.com", byManager:"Suresh Rao", teamManager:"Asha", specialty:"Gastro", year:"2026", month:"Dec", monthIndex:11, achieved:495, goal:520, prodPct:95.2, qualScore:100, attPct:100, sl:0, el:0, lwp:0, wfhDays:3, presentDays:19, workingDays:22 },

    { empId:"1004", associate:"Raju Kakarla", email:"raju.kakarla@infinx.com", byManager:"Suresh Rao", teamManager:"Asha", specialty:"Cardiology", year:"2026", month:"Oct", monthIndex:9, achieved:420, goal:500, prodPct:84.0, qualScore:96.0, attPct:100, sl:0, el:0, lwp:0, wfhDays:0, presentDays:22, workingDays:22 },
    { empId:"1004", associate:"Raju Kakarla", email:"raju.kakarla@infinx.com", byManager:"Suresh Rao", teamManager:"Asha", specialty:"Cardiology", year:"2026", month:"Nov", monthIndex:10, achieved:455, goal:520, prodPct:87.5, qualScore:98.0, attPct:95.2, sl:1, el:0, lwp:0, wfhDays:0, presentDays:20, workingDays:21 },
    { empId:"1004", associate:"Raju Kakarla", email:"raju.kakarla@infinx.com", byManager:"Suresh Rao", teamManager:"Asha", specialty:"Cardiology", year:"2026", month:"Dec", monthIndex:11, achieved:468, goal:520, prodPct:90.0, qualScore:100, attPct:100, sl:0, el:0, lwp:0, wfhDays:2, presentDays:20, workingDays:22 },

    { empId:"1009", associate:"Nithin Gattu", email:"nithin.gattu@infinx.com", byManager:"Meera Nair", teamManager:"Kelli Tarak", specialty:"ENT", year:"2026", month:"Oct", monthIndex:9, achieved:430, goal:500, prodPct:86.0, qualScore:97.5, attPct:100, sl:0, el:0, lwp:0, wfhDays:0, presentDays:22, workingDays:22 },
    { empId:"1009", associate:"Nithin Gattu", email:"nithin.gattu@infinx.com", byManager:"Meera Nair", teamManager:"Kelli Tarak", specialty:"ENT", year:"2026", month:"Nov", monthIndex:10, achieved:410, goal:520, prodPct:78.8, qualScore:95.0, attPct:90.5, sl:1, el:1, lwp:0, wfhDays:1, presentDays:18, workingDays:21 },
    { empId:"1009", associate:"Nithin Gattu", email:"nithin.gattu@infinx.com", byManager:"Meera Nair", teamManager:"Kelli Tarak", specialty:"ENT", year:"2026", month:"Dec", monthIndex:11, achieved:442, goal:520, prodPct:85.0, qualScore:98.5, attPct:100, sl:0, el:0, lwp:0, wfhDays:0, presentDays:22, workingDays:22 },

    { empId:"1012", associate:"Anugu Surender Reddy", email:"surender.reddy@infinx.com", byManager:"Meera Nair", teamManager:"Kelli Tarak", specialty:"Orthopedic", year:"2026", month:"Oct", monthIndex:9, achieved:390, goal:500, prodPct:78.0, qualScore:92.0, attPct:95.5, sl:0, el:1, lwp:0, wfhDays:2, presentDays:19, workingDays:22 },
    { empId:"1012", associate:"Anugu Surender Reddy", email:"surender.reddy@infinx.com", byManager:"Meera Nair", teamManager:"Kelli Tarak", specialty:"Orthopedic", year:"2026", month:"Nov", monthIndex:10, achieved:385, goal:520, prodPct:74.0, qualScore:94.0, attPct:95.2, sl:1, el:0, lwp:0, wfhDays:0, presentDays:20, workingDays:21 },
    { empId:"1012", associate:"Anugu Surender Reddy", email:"surender.reddy@infinx.com", byManager:"Meera Nair", teamManager:"Kelli Tarak", specialty:"Orthopedic", year:"2026", month:"Dec", monthIndex:11, achieved:405, goal:520, prodPct:77.9, qualScore:95.0, attPct:100, sl:0, el:0, lwp:0, wfhDays:1, presentDays:21, workingDays:22 },

    { empId:"1015", associate:"Bhanu Prasad Bhadriraju", email:"bhanu.prasad@infinx.com", byManager:"Suresh Rao", teamManager:"Kelli Tarak", specialty:"Dermatology", year:"2026", month:"Oct", monthIndex:9, achieved:320, goal:500, prodPct:64.0, qualScore:88.0, attPct:90.9, sl:1, el:1, lwp:0, wfhDays:0, presentDays:20, workingDays:22 },
    { empId:"1015", associate:"Bhanu Prasad Bhadriraju", email:"bhanu.prasad@infinx.com", byManager:"Suresh Rao", teamManager:"Kelli Tarak", specialty:"Dermatology", year:"2026", month:"Nov", monthIndex:10, achieved:340, goal:520, prodPct:65.4, qualScore:90.0, attPct:95.2, sl:0, el:0, lwp:1, wfhDays:2, presentDays:18, workingDays:21 },
    { empId:"1015", associate:"Bhanu Prasad Bhadriraju", email:"bhanu.prasad@infinx.com", byManager:"Suresh Rao", teamManager:"Kelli Tarak", specialty:"Dermatology", year:"2026", month:"Dec", monthIndex:11, achieved:355, goal:520, prodPct:68.3, qualScore:91.0, attPct:95.5, sl:1, el:0, lwp:0, wfhDays:0, presentDays:21, workingDays:22 },

    { empId:"1017", associate:"Akash Vaishnav", email:"akash.vaishnav@infinx.com", byManager:"Meera Nair", teamManager:"Asha", specialty:"OBGYN", year:"2026", month:"Oct", monthIndex:9, achieved:290, goal:500, prodPct:58.0, qualScore:82.5, attPct:95.5, sl:1, el:0, lwp:0, wfhDays:0, presentDays:21, workingDays:22 },
    { empId:"1017", associate:"Akash Vaishnav", email:"akash.vaishnav@infinx.com", byManager:"Meera Nair", teamManager:"Asha", specialty:"OBGYN", year:"2026", month:"Nov", monthIndex:10, achieved:275, goal:520, prodPct:52.9, qualScore:84.0, attPct:85.7, sl:1, el:1, lwp:1, wfhDays:1, presentDays:17, workingDays:21 },
    { empId:"1017", associate:"Akash Vaishnav", email:"akash.vaishnav@infinx.com", byManager:"Meera Nair", teamManager:"Asha", specialty:"OBGYN", year:"2026", month:"Dec", monthIndex:11, achieved:310, goal:520, prodPct:59.6, qualScore:86.0, attPct:95.5, sl:0, el:1, lwp:0, wfhDays:0, presentDays:21, workingDays:22 },
  ];

  return sample.map(r => {
    const totalLeaves = r.sl + r.el + r.lwp;
    const paidDays = Math.max(0, r.workingDays - r.lwp);
    const status = r.prodPct >= 90 ? "On Track" : r.prodPct >= 70 ? "Needs Attention" : "Off Track";
    const qualStatus = r.qualScore >= 95 ? "Excellent" : r.qualScore >= 85 ? "Good" : "Focus Needed";
    const attStatus = r.attPct >= 95 ? "Excellent" : r.attPct >= 85 ? "Good" : "Needs Attention";
    const utilizationPct = r.workingDays > 0
      ? Number(Math.min(100, ((r.workingDays - totalLeaves) / r.workingDays) * 100).toFixed(1))
      : 0;
    return {
      ...r,
      deficient: Math.max(0, r.goal - r.achieved),
      average: Number((r.achieved / Math.max(1, r.workingDays - totalLeaves)).toFixed(1)),
      status,
      qualStatus,
      totalLeaves,
      paidDays,
      attendancePct: r.attPct,
      attendanceStatus: attStatus,
      utilizationPct,
      hasData: r.goal > 0 || r.achieved > 0 || r.qualScore > 0,
    };
  });
}

function _tptLoadPersisted() {
  try {
    const raw = JSON.parse(localStorage.getItem(TPT_STORAGE_KEY) || "null");
    if (raw && Array.isArray(raw.records) && raw.records.length) return raw;
  } catch (e) {}
  return null;
}

function _tptSavePersisted() {
  try {
    localStorage.setItem(TPT_STORAGE_KEY, JSON.stringify({
      records: tptState.records,
      linkedFiles: tptState.linkedFiles,
      authorizedUsers: tptState.authorizedUsers,
      sentMessages: tptState.sentMessages,
      lastUpdated: tptState.lastUpdated,
      isSampleData: tptState.isSampleData,
    }));
  } catch (e) {}
}

const _tptSaved = _tptLoadPersisted();
const tptState = {
  viewMode: "manager", // "manager" | "user"
  activeTab: "overview", // "overview" | "leaderboard" | "quality" | "attendance" | "admin"
  records: _tptSaved ? _tptSaved.records : _tptDefaultRecords(),
  linkedFiles: (_tptSaved && _tptSaved.linkedFiles) || [{ id: "sample", name: "Sample Multi-Month Dataset", isPrimary: true }],
  authorizedUsers: (_tptSaved && _tptSaved.authorizedUsers) || [],
  sentMessages: (_tptSaved && _tptSaved.sentMessages) || [],
  lastUpdated: (_tptSaved && _tptSaved.lastUpdated) || "Sample Data (upload .xlsx to replace)",
  isSampleData: _tptSaved ? !!_tptSaved.isSampleData : true,
  refreshing: false,
  filters: {
    byManager: "",
    teamManager: "",
    specialty: "",
    year: "",
    month: "",
    user: "",
    rating: "",
    leaveStatus: "",
    rankMode: "top", // "top" | "tail"
  },
  userFilters: {
    associate: "",
    month: "",
  },
  attFilters: {
    byManager: "",
    teamManager: "",
    month: "",
    user: "",
  },
  selectedEmpId: null,
  selectedAttEmpId: null,
  msgEmail: "",
  msgSubject: "Performance Review Update",
  msgBody: "",
  aiBusy: false,
  sendBusy: false,
  attachModalMode: null, // null | "file" | "link"
};

function _tptFindCol(headers, candidates) {
  for (let i = 0; i < candidates.length; i++) {
    const target = candidates[i].toLowerCase().trim();
    const idx = headers.findIndex(h => String(h || "").toLowerCase().trim() === target);
    if (idx !== -1) return idx;
  }
  return -1;
}

function _tptParsePercent(val) {
  if (val === null || val === undefined) return 0;
  const str = String(val).trim();
  if (!str || str.includes("#")) return 0;
  const num = parseFloat(str.replace("%", ""));
  if (isNaN(num)) return 0;
  if (!str.includes("%") && num > 0 && num <= 1.5) return Number((num * 100).toFixed(1));
  return Number(num.toFixed(1));
}

function _tptStatusPillClass(status) {
  const s = String(status || "").toLowerCase();
  if (s.includes("on track") || s.includes("excellent")) return "tpt-pill-green";
  if (s.includes("attention") || s.includes("focus") || s.includes("good")) return "tpt-pill-amber";
  if (s.includes("off track")) return "tpt-pill-red";
  return "tpt-pill-slate";
}

function _tptRankDisplay(displayNum, perfRank) {
  const medals = { 1: "🥇", 2: "🥈", 3: "🥉", 4: "🏅", 5: "🏅" };
  return medals[perfRank] ? `${medals[perfRank]} ${displayNum}` : String(displayNum);
}

function _tptGetFilterOptions() {
  const years = [...new Set(tptState.records.map(r => r.year).filter(Boolean))].sort();
  const months = [...new Set(tptState.records.map(r => r.month).filter(Boolean))]
    .sort((a, b) => TPT_MONTH_NAMES.findIndex(m => m.toLowerCase() === a.toLowerCase()) - TPT_MONTH_NAMES.findIndex(m => m.toLowerCase() === b.toLowerCase()));
  return {
    years,
    months,
    byManagers: [...new Set(tptState.records.map(r => r.byManager).filter(Boolean))].sort(),
    teamManagers: [...new Set(tptState.records.map(r => r.teamManager).filter(Boolean))].sort(),
    specialties: [...new Set(tptState.records.map(r => r.specialty).filter(Boolean))].sort(),
    users: [...new Set(tptState.records.map(r => r.associate).filter(Boolean))].sort(),
    ratings: [...new Set(tptState.records.map(r => r.status).filter(s => s && s !== "No Data"))].sort(),
    leaveStatuses: ["On Leave", "No Leave", "Has WFH", "Present Only"],
  };
}

function _tptMatchesLeaveStatus(rec, leaveStatus) {
  if (!leaveStatus) return true;
  if (leaveStatus === "On Leave") return (rec.totalLeaves || 0) > 0;
  if (leaveStatus === "No Leave") return (rec.totalLeaves || 0) === 0;
  if (leaveStatus === "Has WFH") return (rec.wfhDays || 0) > 0;
  if (leaveStatus === "Present Only") return (rec.presentDays || 0) > 0 && (rec.wfhDays || 0) === 0;
  return true;
}

function _tptComputeSubsetAndLeaderboard() {
  const f = tptState.filters;
  let subset = tptState.records.filter(r => {
    if (f.byManager && r.byManager !== f.byManager) return false;
    if (f.teamManager && r.teamManager !== f.teamManager) return false;
    if (f.specialty && r.specialty !== f.specialty) return false;
    if (f.year && r.year !== f.year) return false;
    if (f.month && r.month !== f.month) return false;
    if (f.user && r.associate !== f.user) return false;
    if (f.rating && r.status !== f.rating) return false;
    if (!_tptMatchesLeaveStatus(r, f.leaveStatus)) return false;
    return true;
  });

  const activeSubset = subset.filter(r => r.hasData);
  if (!f.month && activeSubset.length > 0) subset = activeSubset;

  const byAssoc = {};
  subset.forEach(r => {
    if (!byAssoc[r.empId]) {
      byAssoc[r.empId] = {
        empId: r.empId,
        associate: r.associate,
        email: r.email,
        byManager: r.byManager,
        teamManager: r.teamManager,
        specialty: r.specialty,
        status: r.status,
        prodSum: 0, qualSum: 0, attSum: 0, utilSum: 0,
        wfhTotal: 0, presentTotal: 0, count: 0,
      };
    }
    const a = byAssoc[r.empId];
    a.prodSum += Number(r.prodPct || 0);
    a.qualSum += Number(r.qualScore || 0);
    a.attSum += Number(r.attendancePct || 0);
    a.utilSum += Number(r.utilizationPct || 0);
    a.wfhTotal += Number(r.wfhDays || 0);
    a.presentTotal += Number(r.presentDays || 0);
    a.count++;
  });

  const leaderboard = Object.values(byAssoc).map(a => {
    const metTarget = Number((a.prodSum / a.count).toFixed(1));
    const quality = Number((a.qualSum / a.count).toFixed(1));
    const attendance = Number((a.attSum / a.count).toFixed(1));
    const utilization = Number((a.utilSum / a.count).toFixed(1));
    return { ...a, metTarget, quality, attendance, utilization, composite: (metTarget + quality + attendance) / 3 };
  });

  leaderboard.sort((a, b) => f.rankMode === "top" ? b.composite - a.composite : a.composite - b.composite);

  if (leaderboard.length && (!tptState.selectedEmpId || !leaderboard.some(x => x.empId === tptState.selectedEmpId))) {
    tptState.selectedEmpId = leaderboard[0].empId;
    tptState.msgEmail = leaderboard[0].email || "";
    tptState.msgSubject = leaderboard[0].metTarget >= 95
      ? `Performance Review - Exceeded Targets (${leaderboard[0].associate})`
      : `Performance Review Update (${leaderboard[0].associate})`;
  }
  return { subset, leaderboard };
}

function _tptBuildBarChart(dataArr, field) {
  const colors = ["#b9d2ea", "#6ca6d8", "#1d70b8"];
  const maxVal = Math.max(100, ...dataArr.map(d => Number(d[field] || 0)));
  const cols = dataArr.map((d, i) => {
    const val = Number(d[field] || 0);
    const heightPct = Math.max(6, Math.round((val / maxVal) * 85));
    return `<div class="tpt-bar-col">
      <div class="tpt-bar-val">${val}%</div>
      <div class="tpt-bar-fill" style="height:${heightPct}%;background:${colors[i % colors.length]};"></div>
    </div>`;
  }).join("");
  const labels = dataArr.map(d => `<span>${htmlSafe(d.label)}</span>`).join("");
  return `<div class="tpt-bar-chart-area">${cols}</div><div class="tpt-bar-labels-row">${labels}</div>`;
}

function _tptGetLast3Months(filterFn) {
  const byMonth = {};
  tptState.records.filter(r => r.hasData && filterFn(r)).forEach(r => {
    const key = `${r.year}-${String(r.monthIndex).padStart(2, "0")}`;
    if (!byMonth[key]) byMonth[key] = { label: r.month, qualSum: 0, prodSum: 0, count: 0 };
    byMonth[key].qualSum += Number(r.qualScore || 0);
    byMonth[key].prodSum += Number(r.prodPct || 0);
    byMonth[key].count++;
  });
  const last3 = Object.keys(byMonth).sort().slice(-3).map(k => ({
    label: byMonth[k].label,
    quality: Number((byMonth[k].qualSum / byMonth[k].count).toFixed(1)),
    production: Number((byMonth[k].prodSum / byMonth[k].count).toFixed(1)),
  }));
  if (!last3.length) return [
    { label: "Month 1", quality: 0, production: 0 },
    { label: "Month 2", quality: 0, production: 0 },
    { label: "Month 3", quality: 0, production: 0 },
  ];
  return last3;
}

// ── ACTIONS ────────────────────────────────────────────────────────────────
function tptSetViewMode(mode) {
  tptState.viewMode = mode === "user" ? "user" : "manager";
  if (tptState.viewMode === "user" && (tptState.activeTab === "leaderboard" || tptState.activeTab === "attendance" || tptState.activeTab === "admin")) {
    tptState.activeTab = "overview";
  }
  renderMain();
}

function tptSwitchTab(tab) {
  if (tptState.viewMode === "user" && (tab === "leaderboard" || tab === "attendance" || tab === "admin")) return;
  tptState.activeTab = tab;
  renderMain();
}

function tptSetFilter(key, val) {
  tptState.filters[key] = val;
  if (key === "year" || key === "rankMode") renderMain();
}

function tptApplyFilters() {
  renderMain();
}

function tptSetUserFilter(key, val) {
  tptState.userFilters[key] = val;
  renderMain();
}

function tptSetAttFilter(key, val) {
  tptState.attFilters[key] = val;
}

function tptSelectAssociate(empId) {
  const { leaderboard } = _tptComputeSubsetAndLeaderboard();
  const assoc = leaderboard.find(x => String(x.empId) === String(empId));
  if (!assoc) return;
  tptState.selectedEmpId = assoc.empId;
  tptState.msgEmail = assoc.email || "";
  tptState.msgSubject = assoc.metTarget >= 95
    ? `Performance Review - Exceeded Targets (${assoc.associate})`
    : `Performance Review Update (${assoc.associate})`;
  renderMain();
}

function tptSelectAttAssociate(empId) {
  tptState.selectedAttEmpId = empId;
  renderMain();
}

function tptClearAttAssociate() {
  tptState.selectedAttEmpId = null;
  renderMain();
}

function tptRefreshData() {
  tptState.refreshing = true;
  renderMain();
  setTimeout(() => {
    tptState.refreshing = false;
    renderMain();
    notify("Performance data refreshed!");
  }, 450);
}

function tptOpenAttachModal(mode) {
  tptState.attachModalMode = mode === "link" ? "link" : "file";
  renderMain();
}

function tptCloseAttachModal() {
  tptState.attachModalMode = null;
  renderMain();
}

function tptRemoveLinkedFile(id) {
  tptState.linkedFiles = tptState.linkedFiles.filter(f => String(f.id) !== String(id));
  if (!tptState.linkedFiles.length) {
    tptState.records = _tptDefaultRecords();
    tptState.linkedFiles = [{ id: "sample", name: "Sample Multi-Month Dataset", isPrimary: true }];
    tptState.isSampleData = true;
    tptState.lastUpdated = "Sample Data (upload .xlsx to replace)";
  }
  _tptSavePersisted();
  renderMain();
  notify("Workbook removed", "info");
}

function _tptParseWorkbookIntoRecords(wb, fileName) {
  const sheetNames = wb.SheetNames || [];
  const parsedRecords = [];
  const yearsFound = new Set();

  sheetNames.forEach(name => {
    const pdMatch = name.trim().match(/^(?:PD|Production)\s+([A-Za-z]+)\s+(\d{4})$/i);
    if (!pdMatch) return;
    const monthStr = pdMatch[1];
    const yearStr = pdMatch[2];
    yearsFound.add(yearStr);

    const aName = sheetNames.find(sn => {
      const m = sn.trim().match(/^(?:A|Attendance)\s+([A-Za-z]+)\s+(\d{4})$/i);
      return m && m[1].toLowerCase() === monthStr.toLowerCase() && m[2] === yearStr;
    });

    const pdRows = XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, defval: "" });
    if (pdRows.length < 2) return;
    const pdH = pdRows[0].map(h => String(h || "").trim());

    const idxEmpId     = _tptFindCol(pdH, ["Employee ID"]);
    const idxAssoc     = _tptFindCol(pdH, ["Associate"]);
    const idxEmail     = _tptFindCol(pdH, ["Associate email"]);
    const idxByMgr     = _tptFindCol(pdH, ["Email, Manager"]);
    const idxTeamMgr   = _tptFindCol(pdH, ["Team Manager"]);
    const idxSpec      = _tptFindCol(pdH, ["Specialty"]);
    const idxAchieved  = _tptFindCol(pdH, ["Achieved"]);
    const idxGoal      = _tptFindCol(pdH, ["Goal"]);
    const idxDeficient = _tptFindCol(pdH, ["Deficient"]);
    const idxPct       = _tptFindCol(pdH, ["Percentage"]);
    const idxAvg       = _tptFindCol(pdH, ["Average"]);
    const idxStatus    = _tptFindCol(pdH, ["Status"]);
    const idxQualScore = _tptFindCol(pdH, ["Quality Score"]);
    const idxQualStat  = _tptFindCol(pdH, ["Quality status"]);

    const attMap = {};
    if (aName) {
      const aRows = XLSX.utils.sheet_to_json(wb.Sheets[aName], { header: 1, defval: "" });
      if (aRows.length >= 2) {
        const aH = aRows[0].map(h => String(h || "").trim());
        const aId = _tptFindCol(aH, ["Employee ID"]);
        const aSL = _tptFindCol(aH, ["SL"]);
        const aEL = _tptFindCol(aH, ["EL"]);
        const aLWP = _tptFindCol(aH, ["LWP"]);
        const aLeaves = _tptFindCol(aH, ["Total Leavs", "Total Leaves"]);
        const aWork = _tptFindCol(aH, ["Total Working Days"]);
        const aPaid = _tptFindCol(aH, ["Paid Days"]);
        const aPct = _tptFindCol(aH, ["Attendance%", "Attendance%"]);
        const aStat = _tptFindCol(aH, ["Attendance status", "Attendance Status"]);

        for (let r = 1; r < aRows.length; r++) {
          const row = aRows[r];
          const empId = String(row[aId] || "").trim();
          if (!empId) continue;
          let wfhCount = 0;
          let explicitPresent = 0;
          const endDateCol = aSL > 2 ? aSL : row.length;
          for (let c = 2; c < endDateCol; c++) {
            const cv = String(row[c] || "").trim().toUpperCase();
            if (cv === "WFH") wfhCount++;
            else if (cv === "P" || cv === "PRESENT" || (!isNaN(parseFloat(cv)) && parseFloat(cv) > 0)) explicitPresent++;
          }
          const workingDays = parseFloat(row[aWork]) || 0;
          const totalLeaves = parseFloat(row[aLeaves]) || 0;
          const presentDays = explicitPresent > 0 ? explicitPresent : Math.max(0, workingDays - totalLeaves - wfhCount);
          const attPct = _tptParsePercent(row[aPct]);
          const rawAttStatus = aStat !== -1 ? String(row[aStat] || "").trim() : "";
          attMap[empId] = {
            sl: parseFloat(row[aSL]) || 0,
            el: parseFloat(row[aEL]) || 0,
            lwp: parseFloat(row[aLWP]) || 0,
            totalLeaves,
            workingDays,
            paidDays: parseFloat(row[aPaid]) || 0,
            attendancePct: attPct,
            attendanceStatus: rawAttStatus || (attPct >= 95 ? "Excellent" : "Needs Attention"),
            wfhDays: wfhCount,
            presentDays,
          };
        }
      }
    }

    for (let r = 1; r < pdRows.length; r++) {
      const row = pdRows[r];
      const empId = String(row[idxEmpId] || "").trim();
      const associate = String(row[idxAssoc] || "").trim();
      if (!empId || !associate) continue;

      const achieved = parseFloat(row[idxAchieved]) || 0;
      const goal = parseFloat(row[idxGoal]) || 0;
      const deficient = parseFloat(row[idxDeficient]) || 0;
      const prodPct = _tptParsePercent(row[idxPct]);
      const average = parseFloat(row[idxAvg]) || 0;
      const rawStatus = String(row[idxStatus] || "").trim();
      const status = rawStatus && !rawStatus.includes("#") ? rawStatus : (goal === 0 ? "No Data" : "Off Track");
      const qualScore = _tptParsePercent(row[idxQualScore]);
      const qualStatus = String(row[idxQualStat] || "").trim();

      let scheduledWorkDays = 0;
      const endPdDateCol = idxAchieved > 6 ? idxAchieved : row.length;
      for (let c = 6; c < endPdDateCol; c++) {
        const cv = String(row[c] || "").trim().toUpperCase();
        if (cv !== "WH" && cv !== "HOLIDAY") scheduledWorkDays++;
      }

      const att = attMap[empId] || {
        sl: 0, el: 0, lwp: 0, totalLeaves: 0,
        workingDays: scheduledWorkDays, paidDays: scheduledWorkDays,
        attendancePct: 100, attendanceStatus: "Excellent", wfhDays: 0, presentDays: scheduledWorkDays,
      };
      const utilizationPct = att.workingDays > 0
        ? Number(Math.min(100, ((att.workingDays - att.totalLeaves) / att.workingDays) * 100).toFixed(1))
        : 0;
      const monthIndex = TPT_MONTH_NAMES.findIndex(m => m.toLowerCase() === monthStr.slice(0, 3).toLowerCase());

      parsedRecords.push({
        empId,
        associate,
        email: String(row[idxEmail] || "").trim(),
        byManager: String(row[idxByMgr] || "").trim(),
        teamManager: String(row[idxTeamMgr] || "").trim(),
        specialty: String(row[idxSpec] || "").trim(),
        year: yearStr,
        month: monthStr.slice(0, 3),
        monthIndex: monthIndex >= 0 ? monthIndex : 0,
        achieved, goal, deficient, prodPct, average, status, qualScore, qualStatus,
        sl: att.sl, el: att.el, lwp: att.lwp,
        workingDays: att.workingDays, paidDays: att.paidDays,
        attendancePct: att.attendancePct, attendanceStatus: att.attendanceStatus,
        totalLeaves: att.totalLeaves, wfhDays: att.wfhDays, presentDays: att.presentDays,
        utilizationPct,
        hasData: goal > 0 || achieved > 0 || qualScore > 0,
      });
    }
  });

  if (!parsedRecords.length) {
    throw new Error('No "PD [Month] [Year]" or "Production [Month] [Year]" tabs found in "' + fileName + '".');
  }

  return { parsedRecords, years: [...yearsFound].sort() };
}

function tptHandleFileUpload(input) {
  const file = input && input.files && input.files[0];
  if (!file) return;
  if (typeof XLSX === "undefined") {
    notify("Excel parser library (XLSX) not loaded yet.", "err");
    return;
  }
  const reader = new FileReader();
  reader.onload = function(e) {
    try {
      const data = new Uint8Array(e.target.result);
      const wb = XLSX.read(data, { type: "array" });
      const { parsedRecords, years } = _tptParseWorkbookIntoRecords(wb, file.name);
      if (tptState.isSampleData) {
        tptState.records = parsedRecords;
        tptState.linkedFiles = [{ id: String(Date.now()), name: file.name, isPrimary: true }];
        tptState.isSampleData = false;
      } else {
        tptState.records = tptState.records.concat(parsedRecords);
        tptState.linkedFiles.push({ id: String(Date.now()), name: file.name, isPrimary: false });
      }
      tptState.filters.year = years[years.length - 1] || "";
      tptState.lastUpdated = new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
      tptState.attachModalMode = null;
      _tptSavePersisted();
      renderMain();
      notify(`Attached "${file.name}" (${years.join(", ")}) — ${parsedRecords.length} rows loaded!`);
    } catch (err) {
      notify(err.message || "Failed to parse Excel workbook.", "err");
    } finally {
      input.value = "";
    }
  };
  reader.readAsArrayBuffer(file);
}

async function tptHandleLinkSheet() {
  const inp = document.getElementById("tpt-sheet-url-input");
  const raw = inp ? inp.value.trim() : "";
  if (!raw) return notify("Enter a Google Sheet URL or Spreadsheet ID.", "err");
  const match = raw.match(/[-\w]{25,}/);
  if (!match) return notify("Could not extract a valid Google Sheet ID.", "err");
  const sheetId = match[0];
  try {
    const csvUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=xlsx`;
    const resp = await fetch(csvUrl);
    if (!resp.ok) throw new Error("Sheet must be shared as 'Anyone with the link can view' — or download as .xlsx and use Attach Year File.");
    const buf = await resp.arrayBuffer();
    const wb = XLSX.read(new Uint8Array(buf), { type: "array" });
    const { parsedRecords, years } = _tptParseWorkbookIntoRecords(wb, `Sheet ${sheetId.slice(0, 8)}...`);
    tptState.records = tptState.isSampleData ? parsedRecords : tptState.records.concat(parsedRecords);
    if (tptState.isSampleData) tptState.linkedFiles = [];
    tptState.linkedFiles.push({ id: sheetId, name: `Google Sheet (${sheetId.slice(0, 8)}...)`, isPrimary: tptState.linkedFiles.length === 0 });
    tptState.isSampleData = false;
    tptState.filters.year = years[years.length - 1] || "";
    tptState.lastUpdated = new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
    tptState.attachModalMode = null;
    _tptSavePersisted();
    renderMain();
    notify(`Linked Google Sheet (${years.join(", ")}) — ${parsedRecords.length} rows loaded!`);
  } catch (err) {
    notify(err.message || "Could not fetch Google Sheet.", "err");
  }
}

async function tptTriggerGeminiAssist() {
  const { leaderboard } = _tptComputeSubsetAndLeaderboard();
  const assoc = leaderboard.find(x => String(x.empId) === String(tptState.selectedEmpId));
  if (!assoc) return notify("Please select an associate from the leaderboard first.", "warn");

  tptState.aiBusy = true;
  renderMain();

  const firstName = (assoc.associate || "Team Member").split(" ")[0];
  const fallbackMsg = (assoc.metTarget >= 95 && assoc.quality >= 95)
    ? `Hi ${firstName}, exceptional quality score (${assoc.quality}%) and production (${assoc.metTarget}%) over the last 3 months. Keep up the great work!`
    : assoc.metTarget >= 80
      ? `Hi ${firstName}, solid consistency with ${assoc.quality}% quality and ${assoc.attendance}% attendance. Let's focus on pushing production from ${assoc.metTarget}% toward our 95% target next month!`
      : `Hi ${firstName}, thank you for your commitment and ${assoc.attendance}% attendance. Let's connect this week to review workflow blockers and help boost your production (${assoc.metTarget}%) and quality (${assoc.quality}%).`;

  try {
    const resp = await fetch("/api/aranalyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system: "Write a concise, warm, professional 2-sentence performance update message from a manager to an associate. No subject line, no placeholders.",
        message: `Associate: ${assoc.associate}\nMet Target: ${assoc.metTarget}%\nQuality Score: ${assoc.quality}%\nAttendance: ${assoc.attendance}%\nStatus: ${assoc.status}\nUtilization: ${assoc.utilization}%`,
      }),
    });
    const data = await resp.json();
    tptState.msgBody = (resp.ok && data && data.text) ? data.text.trim() : fallbackMsg;
  } catch (e) {
    tptState.msgBody = fallbackMsg;
  } finally {
    tptState.aiBusy = false;
    renderMain();
  }
}

function tptSendMessage() {
  const email = (tptState.msgEmail || "").trim();
  const subject = (tptState.msgSubject || "").trim();
  const body = (tptState.msgBody || "").trim();
  if (!email || !email.includes("@")) return notify("Please enter a valid associate email address.", "err");
  if (!subject || !body) return notify("Subject and message body are required.", "err");

  tptState.sentMessages.unshift({
    id: Date.now(),
    to: email,
    subject,
    body,
    sentAt: new Date().toLocaleString(),
  });
  _tptSavePersisted();

  // Open mail client as immediate delivery path (works without SMTP backend)
  try {
    const mailto = `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    window.open(mailto, "_blank");
  } catch (e) {}

  notify(`Performance update prepared for ${email} ✓`);
  renderMain();
}

function tptGrantUserAccess() {
  const nameEl = document.getElementById("tpt-admin-emp-name");
  const emailEl = document.getElementById("tpt-admin-emp-email");
  const name = nameEl ? nameEl.value.trim() : "";
  const email = emailEl ? emailEl.value.trim().toLowerCase() : "";
  if (!name) return notify("Please enter Employee Name.", "err");
  if (!email || !email.includes("@")) return notify("Please enter a valid Email ID.", "err");

  const sess = typeof getSession === "function" ? getSession() : null;
  const grantedBy = (sess && (sess.email || sess.username)) || "Team Lead";
  const timestamp = new Date().toISOString().slice(0, 16).replace("T", " ");
  const existingIdx = tptState.authorizedUsers.findIndex(u => (u.email || "").toLowerCase() === email);
  if (existingIdx !== -1) {
    tptState.authorizedUsers[existingIdx] = { ...tptState.authorizedUsers[existingIdx], name, addedBy: grantedBy, addedAt: timestamp };
  } else {
    tptState.authorizedUsers.push({ name, email, addedBy: grantedBy, addedAt: timestamp });
  }
  _tptSavePersisted();
  notify(`Access granted to ${name} (${email})`);
  renderMain();
}

function tptRevokeUserAccess(email) {
  tptState.authorizedUsers = tptState.authorizedUsers.filter(u => (u.email || "").toLowerCase() !== String(email || "").toLowerCase());
  _tptSavePersisted();
  notify(`Access removed for ${email}`, "info");
  renderMain();
}

// ── RENDER ─────────────────────────────────────────────────────────────────
function buildTeamPerfTracker() {
  const opts = _tptGetFilterOptions();
  if (!tptState.filters.year && opts.years.length) {
    tptState.filters.year = opts.years[opts.years.length - 1];
  }
  if (!tptState.userFilters.associate && opts.users.length) {
    const sess = typeof getSession === "function" ? getSession() : null;
    const myEmail = (sess && (sess.email || sess.username) || "").toLowerCase();
    const match = tptState.records.find(r => (r.email || "").toLowerCase() === myEmail);
    tptState.userFilters.associate = match ? match.associate : opts.users[0];
  }

  const sess = typeof getSession === "function" ? getSession() : null;
  const signedInLabel = (sess && (sess.email || sess.username)) || "Team Lead";
  const { subset, leaderboard } = _tptComputeSubsetAndLeaderboard();
  const isUser = tptState.viewMode === "user";
  const avg = (arr, key) => arr.length ? (arr.reduce((s, x) => s + Number(x[key] || 0), 0) / arr.length) : 0;

  // Header
  let html = `<div class="tpt-root">
    <div class="tpt-top-header">
      <div class="tpt-brand-box">
        <svg class="tpt-brand-logo" viewBox="0 0 60 66" fill="none">
          <defs>
            <linearGradient id="tptHexGrad" x1="0" y1="0" x2="60" y2="66" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="#38bdf8"/>
              <stop offset="100%" stop-color="#4ade80"/>
            </linearGradient>
          </defs>
          <polygon points="30,3 56,18 56,48 30,63 4,48 4,18" fill="#0d223a" stroke="url(#tptHexGrad)" stroke-width="4.5"/>
          <text x="30" y="40" text-anchor="middle" fill="#67e8f9" font-size="22" font-weight="800">AI</text>
        </svg>
        <div class="tpt-brand-text">
          <h1>INFIN<span>X</span></h1>
          <p>TEAM PERFORMANCE DASHBOARD</p>
        </div>
      </div>

      <div class="tpt-header-center-mode">
        <div class="tpt-view-mode-switch">
          <button type="button" class="tpt-mode-btn ${!isUser ? "active" : ""}" onclick="tptSetViewMode('manager')">Manager View</button>
          <button type="button" class="tpt-mode-btn ${isUser ? "active" : ""}" onclick="tptSetViewMode('user')">User View</button>
        </div>
      </div>

      <div class="tpt-header-right-stack">
        <div class="tpt-header-actions">
          <button type="button" class="tpt-header-btn" onclick="tptOpenAttachModal('file')">📎 Attach Year File <span class="tpt-file-count-pill">${tptState.linkedFiles.length}</span></button>
          <button type="button" class="tpt-header-btn" onclick="tptOpenAttachModal('link')">🔗 Attach Link</button>
          <button type="button" class="tpt-header-btn" onclick="tptRefreshData()"><span class="${tptState.refreshing ? "tpt-spin" : ""}">↻</span> Refresh Data</button>
          ${isUser ? "" : `<button type="button" class="tpt-header-btn ${tptState.activeTab === "admin" ? "active" : ""}" onclick="tptSwitchTab('admin')">🛡 Admin</button>`}
        </div>
        <div class="tpt-year-bar">
          <div class="tpt-year-select-wrap">
            <select class="tpt-year-select" onchange="tptSetFilter('year', this.value)">
              <option value="">All Years</option>
              ${opts.years.map(y => `<option value="${htmlSafe(y)}" ${tptState.filters.year === y ? "selected" : ""}>Year: ${htmlSafe(y)}</option>`).join("")}
            </select>
          </div>
          <span class="tpt-user-badge">Signed in: ${htmlSafe(signedInLabel)}</span>
        </div>
      </div>
    </div>`;

  // Folder Tabs
  html += `<nav class="tpt-nav-tabs">
    <button type="button" class="tpt-tab-btn ${tptState.activeTab === "overview" ? "active" : ""}" onclick="tptSwitchTab('overview')">📊 Performance Overview</button>
    ${isUser ? "" : `<button type="button" class="tpt-tab-btn ${tptState.activeTab === "leaderboard" ? "active" : ""}" onclick="tptSwitchTab('leaderboard')">🏆 Leaderboard</button>`}
    <button type="button" class="tpt-tab-btn ${tptState.activeTab === "quality" ? "active" : ""}" onclick="tptSwitchTab('quality')">🔍 Quality Review</button>
    ${isUser ? "" : `<button type="button" class="tpt-tab-btn ${tptState.activeTab === "attendance" ? "active" : ""}" onclick="tptSwitchTab('attendance')">📅 Attendance</button>`}
  </nav>`;

  html += `<main class="tpt-main-container">`;

  // Filter Card (hidden on Admin & Attendance tabs)
  if (tptState.activeTab !== "admin" && tptState.activeTab !== "attendance") {
    if (!isUser) {
      const f = tptState.filters;
      const mkOpts = (ph, arr, sel) => `<option value="">${ph}</option>` + arr.map(v => `<option value="${htmlSafe(v)}" ${sel === v ? "selected" : ""}>${htmlSafe(v)}</option>`).join("");
      html += `<section class="tpt-filter-card">
        <div class="tpt-filter-top-row">
          <span class="tpt-filter-title">Performance Overview Filters</span>
          <div class="tpt-radio-group">
            <span>Filter:</span>
            <label><input type="radio" name="tptRankMode" value="top" ${f.rankMode === "top" ? "checked" : ""} onchange="tptSetFilter('rankMode','top')"/> Top Performer</label>
            <label><input type="radio" name="tptRankMode" value="tail" ${f.rankMode === "tail" ? "checked" : ""} onchange="tptSetFilter('rankMode','tail')"/> Tail Performance</label>
          </div>
        </div>
        <div class="tpt-filter-grid-5">
          <select class="tpt-filter-select" onchange="tptSetFilter('byManager', this.value)">${mkOpts("BY Manager", opts.byManagers, f.byManager)}</select>
          <select class="tpt-filter-select" onchange="tptSetFilter('teamManager', this.value)">${mkOpts("Team Manager", opts.teamManagers, f.teamManager)}</select>
          <select class="tpt-filter-select" onchange="tptSetFilter('specialty', this.value)">${mkOpts("Specialty", opts.specialties, f.specialty)}</select>
          <select class="tpt-filter-select" onchange="tptSetFilter('month', this.value)">${mkOpts("By Month", opts.months, f.month)}</select>
          <select class="tpt-filter-select" onchange="tptSetFilter('user', this.value)">${mkOpts("By User", opts.users, f.user)}</select>
        </div>
        <div class="tpt-filter-grid-3">
          <select class="tpt-filter-select" onchange="tptSetFilter('rating', this.value)">${mkOpts("Performance Rating", opts.ratings, f.rating)}</select>
          <select class="tpt-filter-select" onchange="tptSetFilter('leaveStatus', this.value)">${mkOpts("Leave Status", opts.leaveStatuses, f.leaveStatus)}</select>
          <button type="button" class="tpt-select-action-btn" onclick="tptApplyFilters()">SELECT</button>
        </div>
      </section>`;
    } else {
      const uf = tptState.userFilters;
      const sample = tptState.records.find(r => r.associate === uf.associate) || {};
      html += `<section class="tpt-filter-card">
        <div class="tpt-user-mode-bar">
          <div>
            <div class="tpt-filter-title">User Dashboard View — ${htmlSafe(uf.associate || "Select Associate")}</div>
            <div class="tpt-user-mode-meta">Team Manager: ${htmlSafe(sample.teamManager || "--")} &nbsp;|&nbsp; Specialty: ${htmlSafe(sample.specialty || "--")}</div>
          </div>
          <div class="tpt-user-mode-controls">
            <select class="tpt-filter-select" style="width:210px;" onchange="tptSetUserFilter('associate', this.value)">
              ${opts.users.map(u => `<option value="${htmlSafe(u)}" ${uf.associate === u ? "selected" : ""}>${htmlSafe(u)}</option>`).join("")}
            </select>
            <select class="tpt-filter-select" style="width:140px;" onchange="tptSetUserFilter('month', this.value)">
              <option value="">All Months</option>
              ${opts.months.map(m => `<option value="${htmlSafe(m)}" ${uf.month === m ? "selected" : ""}>${htmlSafe(m)}</option>`).join("")}
            </select>
          </div>
        </div>
      </section>`;
    }
  }

  // ── TAB 1: PERFORMANCE OVERVIEW ───────────────────────────────────────────
  if (tptState.activeTab === "overview") {
    if (!isUser) {
      const f = tptState.filters;
      const metTargetAvg = avg(leaderboard, "metTarget").toFixed(1).replace(/\.0$/, "");
      const qualityAvg = avg(leaderboard, "quality").toFixed(1);
      const attendanceAvg = avg(leaderboard, "attendance").toFixed(1);
      const utilAvg = avg(leaderboard, "utilization").toFixed(1);
      const totalWFH = leaderboard.reduce((s, x) => s + x.wfhTotal, 0);
      const totalPresent = leaderboard.reduce((s, x) => s + x.presentTotal, 0);
      const last3 = _tptGetLast3Months(r =>
        (!f.byManager || r.byManager === f.byManager) &&
        (!f.teamManager || r.teamManager === f.teamManager) &&
        (!f.specialty || r.specialty === f.specialty) &&
        (!f.year || r.year === f.year) &&
        (!f.user || r.associate === f.user)
      );

      const previewRows = leaderboard.slice(0, 6).map((row, idx) => {
        const dotClass = row.quality >= 95 ? "tpt-dot-green" : row.quality >= 85 ? "tpt-dot-amber" : "tpt-dot-red";
        const perfRank = f.rankMode === "top" ? idx + 1 : leaderboard.length - idx;
        const sel = String(row.empId) === String(tptState.selectedEmpId) ? "tpt-selected-row" : "";
        return `<tr class="tpt-click-row ${sel}" onclick="tptSelectAssociate('${esc(row.empId)}')">
          <td>${_tptRankDisplay(idx + 1, perfRank)}</td>
          <td><strong>${htmlSafe(row.associate)}</strong></td>
          <td>${row.metTarget}%</td>
          <td>${row.quality}%</td>
          <td>${row.attendance}%</td>
          <td><span class="tpt-status-dot ${dotClass}"></span></td>
        </tr>`;
      }).join("") || `<tr><td colspan="6" style="text-align:center;color:#64748b;padding:18px;">No matching records for selected filters.</td></tr>`;

      html += `<div class="tpt-dashboard-columns">
        <div class="tpt-section-wrapper">
          <div class="tpt-section-heading">Performance Overview &amp; Leaderboard</div>
          <div class="tpt-white-card">
            <h3>Filter Metrics</h3>
            <div class="tpt-kpi-row">
              <div class="tpt-kpi-item"><div class="tpt-kpi-label">Met Target (%)</div><div class="tpt-kpi-value">${metTargetAvg}%</div></div>
              <div class="tpt-kpi-item"><div class="tpt-kpi-label">Quality Score (%)</div><div class="tpt-kpi-value">${qualityAvg}%</div></div>
              <div class="tpt-kpi-item"><div class="tpt-kpi-label">Attendance (%)</div><div class="tpt-kpi-value">${attendanceAvg}%</div></div>
            </div>
          </div>
          <div class="tpt-white-card" style="flex:1;">
            <h3>${f.rankMode === "top" ? "Leaderboard Preview / Top Performers" : "Leaderboard Preview / Tail Performance"}</h3>
            <div class="tpt-lb-table-wrap">
              <table class="tpt-lb-table">
                <thead><tr><th>Rank</th><th>Name</th><th>Met Target (%)</th><th>Quality Score (%)</th><th>Attendance (%)</th><th></th></tr></thead>
                <tbody>${previewRows}</tbody>
              </table>
            </div>
          </div>
        </div>

        <div class="tpt-section-wrapper">
          <div class="tpt-section-heading">Quality Review &amp; Performance Update</div>
          <div class="tpt-right-subgrid">
            <div class="tpt-right-left-stack">
              <div class="tpt-white-card">
                <h3>Quality Review (Last 3 Months)</h3>
                <div class="tpt-charts-split">
                  <div><div class="tpt-chart-box-title">Quality</div>${_tptBuildBarChart(last3, "quality")}</div>
                  <div><div class="tpt-chart-box-title">Production</div>${_tptBuildBarChart(last3, "production")}</div>
                </div>
              </div>
              <div class="tpt-white-card">
                <h3>Key Metrics</h3>
                <div class="tpt-key-metrics-grid">
                  <div><div class="tpt-kpi-label">AVG Utilization</div><div class="tpt-km-val">${utilAvg}%</div></div>
                  <div><div class="tpt-kpi-label">Remote Days (Present-WFH)</div><div class="tpt-km-val">${totalWFH} WFH / ${totalPresent} Present</div></div>
                </div>
              </div>
            </div>

            <div class="tpt-white-card tpt-message-card">
              <div>
                <h3>Send Message to Associate</h3>
                <label class="tpt-field-label">Associate Email</label>
                <input type="email" class="tpt-text-input" placeholder="associate@infinx.com" value="${htmlSafe(tptState.msgEmail)}" oninput="tptState.msgEmail=this.value"/>
                <label class="tpt-field-label" style="margin-top:8px;">Team Performance Update</label>
                <input type="text" class="tpt-text-input" value="${htmlSafe(tptState.msgSubject)}" oninput="tptState.msgSubject=this.value"/>
                <div class="tpt-field-label-row">
                  <label class="tpt-field-label" style="margin:0;">Type Your Message</label>
                  <span class="tpt-ai-badge">✨ AI Interactive with Gemini</span>
                </div>
                <textarea class="tpt-text-area" placeholder="Select an associate from the leaderboard or click Gemini AI Assist..." oninput="tptState.msgBody=this.value">${htmlSafe(tptState.msgBody)}</textarea>
              </div>
              <div class="tpt-msg-actions">
                <button type="button" class="tpt-gemini-btn" ${tptState.aiBusy ? "disabled" : ""} onclick="tptTriggerGeminiAssist()">✨ ${tptState.aiBusy ? "Drafting..." : "Gemini AI Assist"}</button>
                <button type="button" class="tpt-send-btn" onclick="tptSendMessage()">➤ Send Message</button>
              </div>
            </div>
          </div>
        </div>
      </div>`;
    } else {
      // USER VIEW
      const uf = tptState.userFilters;
      const userRows = tptState.records.filter(r =>
        (!tptState.filters.year || r.year === tptState.filters.year) &&
        (!uf.month || r.month === uf.month) &&
        (!uf.associate || r.associate === uf.associate)
      ).sort((a, b) => a.monthIndex - b.monthIndex);
      const metricRows = userRows.filter(r => r.hasData).length ? userRows.filter(r => r.hasData) : userRows;
      const latest = metricRows[metricRows.length - 1] || {};
      const last3 = _tptGetLast3Months(r => (!tptState.filters.year || r.year === tptState.filters.year) && r.associate === uf.associate);
      const totalWFH = metricRows.reduce((s, x) => s + (x.wfhDays || 0), 0);
      const totalPresent = metricRows.reduce((s, x) => s + (x.presentDays || 0), 0);
      const totalAch = metricRows.reduce((s, x) => s + (x.achieved || 0), 0);
      const totalGoal = metricRows.reduce((s, x) => s + (x.goal || 0), 0);
      const totalLeaves = metricRows.reduce((s, x) => s + (x.totalLeaves || 0), 0);

      html += `<div class="tpt-dashboard-columns">
        <div class="tpt-section-wrapper">
          <div class="tpt-section-heading">My Performance Overview</div>
          <div class="tpt-white-card">
            <h3>My Metrics</h3>
            <div class="tpt-kpi-row">
              <div class="tpt-kpi-item"><div class="tpt-kpi-label">Met Target (%)</div><div class="tpt-kpi-value">${avg(metricRows, "prodPct").toFixed(1).replace(/\.0$/, "")}%</div></div>
              <div class="tpt-kpi-item"><div class="tpt-kpi-label">Quality Score (%)</div><div class="tpt-kpi-value">${avg(metricRows, "qualScore").toFixed(1)}%</div></div>
              <div class="tpt-kpi-item"><div class="tpt-kpi-label">Attendance (%)</div><div class="tpt-kpi-value">${avg(metricRows, "attendancePct").toFixed(1)}%</div></div>
            </div>
          </div>
          <div class="tpt-white-card" style="flex:1;">
            <h3>My Monthly History</h3>
            <div class="tpt-lb-table-wrap">
              <table class="tpt-lb-table">
                <thead><tr><th>Month</th><th>Achieved / Goal</th><th>Target (%)</th><th>Quality (%)</th><th>Att. (%)</th><th>Status</th></tr></thead>
                <tbody>
                  ${userRows.map(r => `<tr>
                    <td><strong>${htmlSafe(r.month)} ${htmlSafe(r.year)}</strong></td>
                    <td>${r.achieved} / ${r.goal}</td>
                    <td>${r.prodPct}%</td>
                    <td>${r.qualScore}%</td>
                    <td>${r.attendancePct}%</td>
                    <td><span class="tpt-status-pill ${_tptStatusPillClass(r.status)}">${htmlSafe(r.status)}</span></td>
                  </tr>`).join("") || `<tr><td colspan="6" style="text-align:center;color:#64748b;padding:18px;">No records found for this associate.</td></tr>`}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div class="tpt-section-wrapper">
          <div class="tpt-section-heading">Quality Review &amp; Personal Summary</div>
          <div class="tpt-right-subgrid">
            <div class="tpt-right-left-stack">
              <div class="tpt-white-card">
                <h3>Quality Review (Last 3 Months)</h3>
                <div class="tpt-charts-split">
                  <div><div class="tpt-chart-box-title">Quality</div>${_tptBuildBarChart(last3, "quality")}</div>
                  <div><div class="tpt-chart-box-title">Production</div>${_tptBuildBarChart(last3, "production")}</div>
                </div>
              </div>
              <div class="tpt-white-card">
                <h3>Key Metrics</h3>
                <div class="tpt-key-metrics-grid">
                  <div><div class="tpt-kpi-label">AVG Utilization</div><div class="tpt-km-val">${avg(metricRows, "utilizationPct").toFixed(1)}%</div></div>
                  <div><div class="tpt-kpi-label">Remote Days (Present-WFH)</div><div class="tpt-km-val">${totalWFH} WFH / ${totalPresent} Present</div></div>
                </div>
              </div>
            </div>
            <div class="tpt-white-card">
              <h3>My Performance &amp; Attendance Summary</h3>
              <div class="tpt-user-summary-grid">
                <div class="tpt-summary-stat-box"><div class="tpt-kpi-label">Employee ID</div><div class="tpt-summary-stat-val">${htmlSafe(latest.empId || "--")}</div></div>
                <div class="tpt-summary-stat-box"><div class="tpt-kpi-label">Current Status</div><div class="tpt-summary-stat-val"><span class="tpt-status-pill ${_tptStatusPillClass(latest.status)}">${htmlSafe(latest.status || "--")}</span></div></div>
                <div class="tpt-summary-stat-box"><div class="tpt-kpi-label">Total Achieved / Goal</div><div class="tpt-summary-stat-val">${totalAch} / ${totalGoal}</div></div>
                <div class="tpt-summary-stat-box"><div class="tpt-kpi-label">Total Leaves</div><div class="tpt-summary-stat-val">${totalLeaves} days</div></div>
                <div class="tpt-summary-stat-box"><div class="tpt-kpi-label">Team Manager</div><div class="tpt-summary-stat-val">${htmlSafe(latest.teamManager || "--")}</div></div>
                <div class="tpt-summary-stat-box"><div class="tpt-kpi-label">Specialty</div><div class="tpt-summary-stat-val">${htmlSafe(latest.specialty || "--")}</div></div>
              </div>
            </div>
          </div>
        </div>
      </div>`;
    }
  }

  // ── TAB 2: FULL LEADERBOARD ───────────────────────────────────────────────
  if (tptState.activeTab === "leaderboard") {
    const rankMode = tptState.filters.rankMode;
    const totalRows = leaderboard.length;
    html += `<div class="tpt-white-card">
      <div class="tpt-att-chart-header">
        <h3 style="margin:0;">Full Team Leaderboard</h3>
        <div class="tpt-lb-legend">
          <span class="tpt-lb-legend-item"><span class="tpt-lb-legend-swatch" style="background:#dcfce7;border:1px solid #16a34a;"></span>Top 3 Associates</span>
          <span class="tpt-lb-legend-item"><span class="tpt-lb-legend-swatch" style="background:#fee2e2;border:1px solid #dc2626;"></span>Bottom 3 Associates</span>
        </div>
      </div>
      <div class="tpt-lb-table-wrap tall">
        <table class="tpt-lb-table">
          <thead><tr><th>Rank</th><th>Employee ID</th><th>Associate</th><th>Team Manager</th><th>Specialty</th><th>Met Target (%)</th><th>Quality Score (%)</th><th>Attendance (%)</th><th>Status</th></tr></thead>
          <tbody>
            ${leaderboard.map((row, idx) => {
              const isTop3 = rankMode === "top" ? idx < 3 : idx >= Math.max(0, totalRows - 3);
              const isBot3 = rankMode === "top" ? idx >= Math.max(0, totalRows - 3) : idx < 3;
              const perfRank = rankMode === "top" ? idx + 1 : totalRows - idx;
              const cls = isTop3 ? "tpt-lb-top-three" : (isBot3 ? "tpt-lb-bottom-three" : "");
              return `<tr class="tpt-click-row ${cls}" onclick="tptSelectAssociate('${esc(row.empId)}');tptSwitchTab('overview');">
                <td>${_tptRankDisplay(idx + 1, perfRank)}</td>
                <td>${htmlSafe(row.empId)}</td>
                <td><strong>${htmlSafe(row.associate)}</strong></td>
                <td>${htmlSafe(row.teamManager || "—")}</td>
                <td>${htmlSafe(row.specialty || "—")}</td>
                <td class="tpt-lb-metric">${row.metTarget}%</td>
                <td class="tpt-lb-metric">${row.quality}%</td>
                <td class="tpt-lb-metric">${row.attendance}%</td>
                <td><span class="tpt-status-pill ${_tptStatusPillClass(row.status)}">${htmlSafe(row.status)}</span></td>
              </tr>`;
            }).join("") || `<tr><td colspan="9" style="text-align:center;color:#64748b;padding:24px;">No matching records.</td></tr>`}
          </tbody>
        </table>
      </div>
    </div>`;
  }

  // ── TAB 3: QUALITY REVIEW ─────────────────────────────────────────────────
  if (tptState.activeTab === "quality") {
    const qRows = isUser
      ? tptState.records.filter(r => (!tptState.filters.year || r.year === tptState.filters.year) && (!tptState.userFilters.month || r.month === tptState.userFilters.month) && (!tptState.userFilters.associate || r.associate === tptState.userFilters.associate))
      : subset;
    html += `<div class="tpt-white-card">
      <h3>Associate Quality &amp; Production Audit</h3>
      <div class="tpt-lb-table-wrap tall">
        <table class="tpt-lb-table">
          <thead><tr><th>Associate</th><th>Month / Year</th><th>Achieved</th><th>Goal</th><th>Production (%)</th><th>Status</th><th>Quality Score (%)</th><th>Quality Status</th></tr></thead>
          <tbody>
            ${qRows.map(r => `<tr>
              <td><strong>${htmlSafe(r.associate)}</strong></td>
              <td>${htmlSafe(r.month)} ${htmlSafe(r.year)}</td>
              <td>${r.achieved}</td>
              <td>${r.goal}</td>
              <td>${r.prodPct}%</td>
              <td><span class="tpt-status-pill ${_tptStatusPillClass(r.status)}">${htmlSafe(r.status)}</span></td>
              <td>${r.qualScore}%</td>
              <td><span class="tpt-status-pill ${_tptStatusPillClass(r.qualStatus)}">${htmlSafe(r.qualStatus || "—")}</span></td>
            </tr>`).join("") || `<tr><td colspan="8" style="text-align:center;color:#64748b;padding:24px;">No quality records found.</td></tr>`}
          </tbody>
        </table>
      </div>
    </div>`;
  }

  // ── TAB 4: ATTENDANCE ─────────────────────────────────────────────────────
  if (tptState.activeTab === "attendance") {
    const af = tptState.attFilters;
    const mkOpts = (ph, arr, sel) => `<option value="">${ph}</option>` + arr.map(v => `<option value="${htmlSafe(v)}" ${sel === v ? "selected" : ""}>${htmlSafe(v)}</option>`).join("");
    const attRows = tptState.records.filter(r => {
      if (tptState.filters.year && r.year !== tptState.filters.year) return false;
      if (af.byManager && r.byManager !== af.byManager) return false;
      if (af.teamManager && r.teamManager !== af.teamManager) return false;
      if (af.month && r.month !== af.month) return false;
      if (af.user && r.associate !== af.user) return false;
      return true;
    }).sort((a, b) => a.monthIndex - b.monthIndex || a.associate.localeCompare(b.associate));

    const avgAtt = attRows.length ? avg(attRows, "attendancePct").toFixed(1).replace(/\.0$/, "") : "0";
    const totalPresent = attRows.reduce((s, x) => s + (x.presentDays || 0), 0);
    const totalWfh = attRows.reduce((s, x) => s + (x.wfhDays || 0), 0);
    const totalLeaves = attRows.reduce((s, x) => s + (x.totalLeaves || 0), 0);

    let leaveChartHtml = "";
    if (tptState.selectedAttEmpId) {
      const assocRows = tptState.records.filter(r =>
        String(r.empId) === String(tptState.selectedAttEmpId) &&
        (!tptState.filters.year || r.year === tptState.filters.year)
      ).sort((a, b) => a.monthIndex - b.monthIndex);
      if (assocRows.length) {
        const totalSL = assocRows.reduce((s, r) => s + (r.sl || 0), 0);
        const totalEL = assocRows.reduce((s, r) => s + (r.el || 0), 0);
        const totalLWP = assocRows.reduce((s, r) => s + (r.lwp || 0), 0);
        const maxL = Math.max(1, ...assocRows.map(r => r.totalLeaves || 0));
        leaveChartHtml = `<div class="tpt-white-card">
          <div class="tpt-att-chart-header">
            <h3 style="margin:0;">Month-Wise Leave Bar — ${htmlSafe(assocRows[0].associate)}</h3>
            <div class="tpt-lb-legend">
              <span class="tpt-lb-legend-item"><span class="tpt-lb-legend-swatch" style="background:#f59e0b;"></span>SL (${totalSL})</span>
              <span class="tpt-lb-legend-item"><span class="tpt-lb-legend-swatch" style="background:#2563eb;"></span>EL (${totalEL})</span>
              <span class="tpt-lb-legend-item"><span class="tpt-lb-legend-swatch" style="background:#dc2626;"></span>LWP (${totalLWP})</span>
              <button type="button" class="tpt-att-clear-btn" onclick="tptClearAttAssociate()">Clear</button>
            </div>
          </div>
          <div class="tpt-bar-chart-area">
            ${assocRows.map(r => {
              const val = r.totalLeaves || 0;
              if (!val) return `<div class="tpt-bar-col"><div class="tpt-bar-val">0</div><div class="tpt-bar-fill" style="height:3px;background:#cbd5e1;"></div></div>`;
              const hp = Math.max(10, Math.round((val / maxL) * 85));
              const segs = [
                { v: r.sl || 0, c: "#f59e0b" },
                { v: r.el || 0, c: "#2563eb" },
                { v: r.lwp || 0, c: "#dc2626" },
              ].filter(s => s.v > 0).map(s => `<div class="tpt-leave-seg" style="height:${(s.v / val) * 100}%;background:${s.c};"></div>`).join("");
              return `<div class="tpt-bar-col"><div class="tpt-bar-val">${val}</div><div class="tpt-leave-bar-stack" style="height:${hp}%;">${segs}</div></div>`;
            }).join("")}
          </div>
          <div class="tpt-bar-labels-row">${assocRows.map(r => `<span>${htmlSafe(r.month)}</span>`).join("")}</div>
        </div>`;
      }
    }

    html += `<div style="display:flex;flex-direction:column;gap:12px;">
      <div class="tpt-filter-card">
        <div class="tpt-filter-top-row"><span class="tpt-filter-title">Attendance Filters</span></div>
        <div class="tpt-filter-grid-att">
          <select class="tpt-filter-select" onchange="tptSetAttFilter('byManager', this.value)">${mkOpts("BY Manager", opts.byManagers, af.byManager)}</select>
          <select class="tpt-filter-select" onchange="tptSetAttFilter('teamManager', this.value)">${mkOpts("Team Manager", opts.teamManagers, af.teamManager)}</select>
          <select class="tpt-filter-select" onchange="tptSetAttFilter('month', this.value)">${mkOpts("By Month", opts.months, af.month)}</select>
          <select class="tpt-filter-select" onchange="tptSetAttFilter('user', this.value)">${mkOpts("By User", opts.users, af.user)}</select>
          <button type="button" class="tpt-select-action-btn" onclick="tptApplyFilters()">SELECT</button>
        </div>
      </div>
      ${leaveChartHtml}
      <div class="tpt-white-card">
        <div class="tpt-kpi-row" style="margin-bottom:14px;">
          <div class="tpt-kpi-item"><div class="tpt-kpi-label">Avg Attendance (%)</div><div class="tpt-kpi-value">${avgAtt}%</div></div>
          <div class="tpt-kpi-item"><div class="tpt-kpi-label">Present / WFH Days</div><div class="tpt-kpi-value">${totalPresent} / ${totalWfh}</div></div>
          <div class="tpt-kpi-item"><div class="tpt-kpi-label">Total Leaves</div><div class="tpt-kpi-value">${totalLeaves}</div></div>
        </div>
        <h3>Attendance Breakdown</h3>
        <div class="tpt-lb-table-wrap tall">
          <table class="tpt-lb-table">
            <thead><tr><th>Employee ID</th><th>Associate</th><th>Month / Year</th><th>Working Days</th><th>Present</th><th>WFH</th><th>SL</th><th>EL</th><th>LWP</th><th>Total Leaves</th><th>Paid Days</th><th>Attendance (%)</th><th>Status</th></tr></thead>
            <tbody>
              ${attRows.map(r => `<tr class="${String(r.empId) === String(tptState.selectedAttEmpId) ? "tpt-selected-row" : ""}">
                <td>${htmlSafe(r.empId)}</td>
                <td><button type="button" class="tpt-att-assoc-btn" onclick="tptSelectAttAssociate('${esc(r.empId)}')" title="View month-wise leave bar">${htmlSafe(r.associate)}</button></td>
                <td>${htmlSafe(r.month)} ${htmlSafe(r.year)}</td>
                <td>${r.workingDays}</td>
                <td>${r.presentDays}</td>
                <td>${r.wfhDays}</td>
                <td>${r.sl}</td>
                <td>${r.el}</td>
                <td>${r.lwp}</td>
                <td>${r.totalLeaves}</td>
                <td>${r.paidDays}</td>
                <td><strong>${r.attendancePct}%</strong></td>
                <td><span class="tpt-status-pill ${_tptStatusPillClass(r.attendanceStatus)}">${htmlSafe(r.attendanceStatus)}</span></td>
              </tr>`).join("") || `<tr><td colspan="13" style="text-align:center;color:#64748b;padding:24px;">No attendance records found.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    </div>`;
  }

  // ── TAB 5: ADMIN ACCESS MANAGEMENT ────────────────────────────────────────
  if (tptState.activeTab === "admin") {
    const namesList = [...new Set(tptState.records.map(r => r.associate).filter(Boolean))].sort();
    const emailsList = [...new Set(tptState.records.map(r => r.email).filter(Boolean))].sort();
    html += `<div class="tpt-white-card">
      <h3>Admin — Grant Dashboard Access</h3>
      <div class="tpt-admin-form-grid">
        <div>
          <label class="tpt-field-label">Employee Name</label>
          <input type="text" id="tpt-admin-emp-name" class="tpt-text-input" list="tpt-name-opts" placeholder="Enter employee name"/>
          <datalist id="tpt-name-opts">${namesList.map(n => `<option value="${htmlSafe(n)}"></option>`).join("")}</datalist>
        </div>
        <div>
          <label class="tpt-field-label">Email ID</label>
          <input type="email" id="tpt-admin-emp-email" class="tpt-text-input" list="tpt-email-opts" placeholder="employee@infinx.com"/>
          <datalist id="tpt-email-opts">${emailsList.map(e => `<option value="${htmlSafe(e)}"></option>`).join("")}</datalist>
        </div>
        <button type="button" class="tpt-select-action-btn" style="padding:0 18px;" onclick="tptGrantUserAccess()">Grant Access</button>
      </div>
      <h3>Authorized Users</h3>
      <div class="tpt-lb-table-wrap">
        <table class="tpt-lb-table">
          <thead><tr><th>Employee Name</th><th>Email ID</th><th>Granted By</th><th>Granted On</th><th>Action</th></tr></thead>
          <tbody>
            ${tptState.authorizedUsers.map(u => `<tr>
              <td><strong>${htmlSafe(u.name)}</strong></td>
              <td>${htmlSafe(u.email)}</td>
              <td>${htmlSafe(u.addedBy || "—")}</td>
              <td>${htmlSafe(u.addedAt || "—")}</td>
              <td><button type="button" class="tpt-remove-btn" onclick="tptRevokeUserAccess('${esc(u.email)}')">Remove</button></td>
            </tr>`).join("") || `<tr><td colspan="5" style="text-align:center;color:#64748b;padding:18px;">No users added yet.</td></tr>`}
          </tbody>
        </table>
      </div>
    </div>`;
  }

  html += `</main>`;

  // Footer
  html += `<footer class="tpt-footer">
    <div>Designed by <strong>Kelli • Tarak</strong></div>
    <div>Team Performance Dashboard &nbsp;|&nbsp; Data updated: <strong>${htmlSafe(tptState.lastUpdated)}</strong></div>
  </footer>`;

  // Attach File / Link Modal
  if (tptState.attachModalMode) {
    const isLink = tptState.attachModalMode === "link";
    html += `<div class="tpt-modal-backdrop open" onclick="if(event.target===this)tptCloseAttachModal()">
      <div class="tpt-modal-box">
        <div class="tpt-modal-header">
          <h2>${isLink ? "🔗 Attach Google Sheet Link" : "📎 Attach Year Excel File"}</h2>
          <button type="button" class="tpt-close-modal" onclick="tptCloseAttachModal()">&times;</button>
        </div>
        ${isLink
          ? `<div>
              <label class="tpt-field-label">Google Sheet URL or Spreadsheet ID</label>
              <div style="display:flex;gap:8px;">
                <input type="text" id="tpt-sheet-url-input" class="tpt-text-input" placeholder="https://docs.google.com/spreadsheets/d/..."/>
                <button type="button" class="tpt-send-btn" onclick="tptHandleLinkSheet()">Link</button>
              </div>
              <div style="font-size:10.5px;color:#64748b;margin-top:6px;">Requires tabs named <code>PD [Month] [Year]</code> &amp; <code>A [Month] [Year]</code>.</div>
            </div>`
          : `<div class="tpt-dropzone" onclick="document.getElementById('tpt-excel-input').click()">
              <div style="font-size:13px;font-weight:700;color:#1e293b;">Click to upload Year Excel file (.xlsx / .xls / .csv)</div>
              <div style="font-size:11px;color:#64748b;margin-top:4px;">Requires matching tabs ("PD [Month] [Year]" &amp; "A [Month] [Year]")</div>
              <input type="file" id="tpt-excel-input" accept=".xlsx,.xls,.csv" style="display:none;" onchange="tptHandleFileUpload(this)"/>
            </div>`}
        <div style="border-top:1px solid #e2e8f0;padding-top:10px;margin-top:12px;">
          <div style="font-size:11.5px;font-weight:700;color:#475569;margin-bottom:6px;">Connected Workbooks</div>
          ${tptState.linkedFiles.map(f => `<div class="tpt-attached-item">
            <span><strong>${htmlSafe(f.name)}</strong> ${f.isPrimary ? '<em style="color:#16a34a;">(Primary)</em>' : ""}</span>
            ${!f.isPrimary ? `<button type="button" class="tpt-remove-btn" onclick="tptRemoveLinkedFile('${esc(f.id)}')">Remove</button>` : ""}
          </div>`).join("")}
        </div>
      </div>
    </div>`;
  }

  html += `</div>`;
  return html;
}
