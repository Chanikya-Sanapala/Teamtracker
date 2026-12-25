// Loaded dynamically from GET /api/config so no keys are hardcoded in Git.
let SB_URL = "";
let SB_KEY = "";
let GOOGLE_CLIENT_ID = "";
let ALLOWED_EMAIL_DOMAIN = "infinx.com";

async function loadPublicConfig() {
  if (SB_URL && SB_KEY) return;
  const resp = await fetch("/api/config");
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || !data.url || !data.anonKey) {
    throw new Error(data.error || "Failed to load /api/config");
  }
  SB_URL = data.url;
  SB_KEY = data.anonKey;
  GOOGLE_CLIENT_ID = data.googleClientId || "";
  ALLOWED_EMAIL_DOMAIN = (data.allowedEmailDomain || "infinx.com").toLowerCase();
}

const TASKS = [
  { id:"mcs",      label:"MCS Bucket Review",        color:"#3B82F6", icon:"📋", mode:"count", target:30 },
  { id:"audit",    label:"Audit",                    color:"#8B5CF6", icon:"🔍", mode:"count", target:30 },
  { id:"payer",    label:"Payer Based Analysis",     color:"#10B981", icon:"📊", mode:"hours", target:8  },
  { id:"jira",     label:"Jira Request",             color:"#F59E0B", icon:"🎫", mode:"hours", target:8  },
  { id:"research", label:"Research",                 color:"#06B6D4", icon:"🔬", mode:"hours", target:8  },
  { id:"others",   label:"Others",                   color:"#EC4899", icon:"📌", mode:"hours", target:8  },
  { id:"downtime", label:"Downtime / Team Activity", color:"#6B7280", icon:"☕", mode:"hours", target:8  },
];

const QUOTES = {
  excellent: ["🔥 Absolute beast mode! You are carrying the team today!","⚡ Unstoppable! This is what elite performance looks like!","🏆 Not just hitting targets — destroying them!","🚀 100%+ and still going? You are in a league of your own!","🌟 Outstanding work! Team EGO is lucky to have you!"],
  good:      ["💚 Solid work! Right on track — keep pushing!","📈 Building momentum, do not stop now!","✅ Consistent and reliable. That is a winner's mindset!","🎯 Almost there! One final push to hit your target!"],
  low:       ["💙 Every expert was once a beginner. Today is your comeback!","⏰ The day is not over yet — your best could be next!","🌱 Small steps still move forward. Keep going!","💡 Slow start? No problem. Finish strong and own the day!","🔄 Reset. Refocus. You have got what it takes!"],
  zero:      ["👋 Ready to make today count? Log your first entry!","🌅 Fresh day, fresh start — let us get to work!","💫 Your utilization story starts with the first entry!"]
};

function getQuote(util, hasEntries) {
  const arr = !hasEntries ? QUOTES.zero : util >= 100 ? QUOTES.excellent : util >= 60 ? QUOTES.good : QUOTES.low;
  return arr[Math.floor(Math.random() * arr.length)];
}

// ── STATE ──────────────────────────────────────────
const TEAM_ROLES = [
  { id:"Manager",   label:"Manager",   icon:"👔", color:"#8B5CF6", bg:"#8B5CF622" },
  { id:"Team Lead", label:"Team Lead", icon:"🧭", color:"#3B82F6", bg:"#3B82F622" },
  { id:"Associate", label:"Associate", icon:"👤", color:"#10B981", bg:"#10B98122" },
];
let employees = [], entries = [], currentEmp = "", currentView = "log";
let employeeRoles = {}; // name -> "Manager" | "Team Lead" | "Associate"
let employeeEmails = {}; // name -> "user@infinx.com"
let homeRoleFilter = "all"; // "all" | "Manager" | "Team Lead" | "Associate"
let tlSubView = "dashboard"; // "dashboard" | "pf" | "agenda" | "perf"
let tlDropdownOpen = true;
let selectedDate  = todayStr();
let selectedDateDisplay = formatMMDDYYYY(todayStr());
let homeFrom = firstDayOfMonth(); let homeTo = todayStr();
let homeFromDisplay = ""; let homeToDisplay = "";
let histFrom = todayStr(); let histTo = todayStr();
let histFromDisplay = ""; let histToDisplay = "";
let dashFromDate  = "";
let dashToDate    = "";
let dashFromDateDisplay = "";
let dashToDateDisplay = "";
let csvRType      = "util";
let issues        = [];
let auditRecords  = [];
let agendaRecords = [];
let appealRecords = [];
let practiceAudits = [];
const PA_BUCKETS = ["Practice Provider","Practice Coding","Practice Enrollment","Practice Credentialing","Practice Auth","Other Practice"];
let pAuditFilter = { from:"", to:"", from_display:"", to_display:"", bucket:"all", emp:"all", search:"" };
let pAuditForm   = { audit_date:"", audit_date_display:"", auditor:"", practice_name:"", provider_name:"", claim_id:"", dos:"", dos_display:"", payer:"", bucket_type:"Practice Provider", reason:"", dollar_amount:"", notes:"" };
let pAuditEditId = null;
let pAuditAI     = { loading:false, response:"", input:"" };
let currentDetailId = null;
let currentAuditEditId = "";
let issueFilter   = { emp:"all", status:"all", search:"", from:"", to:"", from_display:"", to_display:"" };
let issueView      = "list"; // "list" | "wins"
let issueWinsChart = null;
let issueAssist    = { open:false, loading:false, messages:[] };
let issueAssistFilteredSnapshot = [];
// ── KPI METRICS STATE ──────────────────────────────────────────────────────────
let metricsRecords  = [];
let metricsFormOpen = false;
let metricsEditId   = null;
let metricsChart    = null;
let metricsView     = "table"; // "table" | "trend"
let metricsAssist   = { open:false, loading:false, messages:[] };
let kpiWordRange    = "4";    // KPI Word export range: "1" latest week · "4" · "12" · "all"
let metricsDraft    = null;   // live KPI form state (incl. levers) while the form is open
let auditFilter   = { emp:"all", search:"", from:"", to:"", from_display:"", to_display:"" };
let agendaFilter  = { emp:"all", search:"", from:"", to:"", from_display:"", to_display:"" };
let appealFilter  = { emp:"all", status:"all", search:"", from:"", to:"", from_display:"", to_display:"" };
let currentAppealEditId = "";
let dashCharts    = {};
let dashLevel     = "employee"; // "employee" | "team"
let currentAgendaEditId = "";
// ── GMED PRACTICES AGENDA STATE ───────────────────────────────────────────
let gmedRecords      = [];
let gmedFilter       = { emp:"all", section:"all", search:"", from:"", to:"", from_display:"", to_display:"" };
let currentGmedEditId = "";
let gmedForm         = null; // initialized after all modules load (19-my-goals.js)
let gmedPdfBusy      = false;
let gmedTab          = "agenda";      // "agenda" | "scorecard"
let gmedLoadError    = "";
// ── TO-DO LIST STATE (Supabase-backed) ────────────────────────────────────
let todoItems        = [];
let todoLoadError    = "";
// ── GMED LEVERS & PRACTICE GRADE STATE ────────────────────────────────────
let gscRecords       = [];
let gscLoadError     = "";
let currentGscEditId = "";
let gscForm          = null; // initialized after all modules load (19-my-goals.js)
// ── SUMMARY OF PRACTICES / PEOPLE ─────────────────────────────────────────
let gmedSumRows      = [];
let gmedSumDate      = "";
let gmedSumDirty     = false;
let gmedSumRemoved   = [];
let gmedPeopleColsMissing = false;
let appState      = { type:"mcs", count:"", hours:"0", minutes:"30", jira:"", desc:"" };
let auditForm     = blankAuditForm();
let agendaForm    = blankAgendaForm();
let appealForm    = blankAppealForm();
let capaRecords   = [];
let capaFilter    = { emp:"all", category:"all", avoidable:"all", search:"", from:"", to:"", from_display:"", to_display:"" };
let capaEditId    = "";
let capaForm      = null; // initialized after all modules load (19-my-goals.js)
let csvFromDisplay = "";
let csvToDisplay = "";

// ── UTILS ──────────────────────────────────────────
function todayStr()     { return new Date().toISOString().split("T")[0]; }
function yesterdayStr() { var d=new Date(); d.setDate(d.getDate()-1); return d.toISOString().split("T")[0]; }
function uCol(u)     { return u >= 100 ? "#10B981" : u >= 60 ? "#F59E0B" : "#EF4444"; }
function fmtH(h)     { const hr=Math.floor(h), mn=Math.round((h-hr)*60); if(!hr&&!mn)return"0m"; if(!hr)return mn+"m"; if(!mn)return hr+"h"; return hr+"h "+mn+"m"; }
function esc(s)      { return s.replace(/'/g, "\\'"); }
function h(pct, col) { return '<div class="bar-bg"><div class="bar-fill" style="width:'+Math.min(pct,200)+'%;background:'+col+'"></div></div>'; }
function firstDayOfMonth() {
  const n=new Date();
  return n.getFullYear()+"-"+String(n.getMonth()+1).padStart(2,"0")+"-01";
}
function yesNoChip(v) {
  return v==="Yes"
    ? '<span class="chip" style="background:#10B98122;color:#10B981;">Yes</span>'
    : '<span class="chip" style="background:#47556933;color:#94A3B8;">No</span>';
}
function csvSafe(v) {
  const s = String(v==null?"":v);
  return /[",\r\n]/.test(s) ? '"'+s.replace(/"/g,'""')+'"' : s;
}
function htmlSafe(v) {
  return String(v==null?"":v)
    .replace(/&/g,"&amp;")
    .replace(/</g,"&lt;")
    .replace(/>/g,"&gt;")
    .replace(/"/g,"&quot;");
}
function formatMMDDYYYY(dateStr) {
  if(!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr || "";
  const [yyyy, mm, dd] = dateStr.split("-");
  return mm + "/" + dd + "/" + yyyy;
}
function parseMMDDYYYY(value) {
  const cleaned = String(value||"").trim();
  const m = cleaned.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if(!m) return "";
  const mm = m[1].padStart(2,"0");
  const dd = m[2].padStart(2,"0");
  const yyyy = m[3];
  const iso = yyyy+"-"+mm+"-"+dd;
  const d = new Date(iso+"T12:00:00");
  if(Number.isNaN(d.getTime())) return "";
  if(d.getFullYear()!==parseInt(yyyy,10) || d.getMonth()+1!==parseInt(mm,10) || d.getDate()!==parseInt(dd,10)) return "";
  return iso;
}
function formatDateTimeUS(dateTimeStr) {
  if(!dateTimeStr) return "";
  return new Date(dateTimeStr).toLocaleString("en-US", {
    month:"2-digit",
    day:"2-digit",
    year:"numeric",
    hour:"2-digit",
    minute:"2-digit"
  });
}
function openDatePicker(id) {
  const el = document.getElementById(id);
  if(!el) return;
  if(el.showPicker) el.showPicker();
  else el.click();
}
function buildDateControl(textValue, textInputHandler, blurHandler, nativeId, nativeValue, nativeChangeHandler, maxValue, cls) {
  const op = "var n=document.getElementById('"+nativeId+"');if(n){try{n.showPicker();}catch(e){n.focus();n.click();}}";
  return '<div class="date-wrap">'
    +'<input type="text" class="'+(cls||'finp')+' date-text" value="'+(textValue||'')+'" placeholder="MM/DD/YYYY" oninput="'+textInputHandler+'" onblur="'+blurHandler+'" tabindex="0"/>'
    +'<span class="date-picker-box" onclick="'+op+'">'
      +'<button type="button" class="date-btn" tabindex="-1">📅</button>'
      +'<input type="date" id="'+nativeId+'" class="date-native" value="'+(nativeValue||'')+'"'+(maxValue?' max="'+maxValue+'"':'')+' onchange="'+nativeChangeHandler+';(function(){var _n=document.getElementById(\''+nativeId+'\');if(_n){var _t=_n.closest(\'.date-wrap\').querySelector(\'.date-text\');if(_t)_t.value=formatMMDDYYYY(_n.value);}})()" tabindex="-1"/>'
    +'</span>'
  +'</div>';
}
function syncSelectedDateFromText(value) {
  selectedDateDisplay = value;
}
function commitSelectedDate() {
  const parsed = parseMMDDYYYY(selectedDateDisplay);
  if(parsed) {
    selectedDate = parsed;
    selectedDateDisplay = formatMMDDYYYY(parsed);
    renderMain();
  }
}
function setSelectedDateFromPicker(value) {
  selectedDate = value;
  selectedDateDisplay = formatMMDDYYYY(value);
  renderMain();
}
function syncDashDateText(which, value) {
  if(which==="from") dashFromDateDisplay = value;
  else dashToDateDisplay = value;
}
function commitDashDate(which) {
  const source = which==="from" ? dashFromDateDisplay : dashToDateDisplay;
  const parsed = parseMMDDYYYY(source);
  if(parsed) {
    if(which==="from") { dashFromDate = parsed; dashFromDateDisplay = formatMMDDYYYY(parsed); }
    else { dashToDate = parsed; dashToDateDisplay = formatMMDDYYYY(parsed); }
    renderMain();
  }
}
function setDashDateFromPicker(which, value) {
  if(which==="from") { dashFromDate = value; dashFromDateDisplay = formatMMDDYYYY(value); }
  else { dashToDate = value; dashToDateDisplay = formatMMDDYYYY(value); }
  renderMain();
}
function updateIssueFilterDisplay(which, value) {
  issueFilter[which+"_display"] = value;
}
function commitIssueFilterDate(which) {
  const parsed = parseMMDDYYYY(issueFilter[which+"_display"]);
  if(parsed) {
    issueFilter[which] = parsed;
    issueFilter[which+"_display"] = formatMMDDYYYY(parsed);
    renderMain();
  }
}
function setIssueQuickRange(range) {
  const today = todayStr();
  if(range==="today") {
    issueFilter.from = today; issueFilter.to = today;
  } else if(range==="week") {
    const d = new Date(); const day = d.getDay()||7; d.setDate(d.getDate()-day+1);
    issueFilter.from = d.toISOString().split("T")[0]; issueFilter.to = today;
  } else if(range==="mtd") {
    issueFilter.from = firstDayOfMonth(); issueFilter.to = today;
  } else if(range==="quarter") {
    const qr = quarterRange(new Date().getFullYear(), Math.floor(new Date().getMonth()/3)+1);
    issueFilter.from = qr.from; issueFilter.to = today;
  } else if(range==="all") {
    issueFilter.from = ""; issueFilter.to = "";
  }
  issueFilter.from_display = issueFilter.from ? formatMMDDYYYY(issueFilter.from) : "";
  issueFilter.to_display   = issueFilter.to   ? formatMMDDYYYY(issueFilter.to)   : "";
  renderMain();
}
// ── QUARTER HELPERS ────────────────────────────────
function quarterOf(dateStr) {
  if(!dateStr) return null;
  const d = new Date(dateStr.length>10 ? dateStr : dateStr+"T12:00:00");
  if(Number.isNaN(d.getTime())) return null;
  const q = Math.floor(d.getMonth()/3)+1;
  return { year:d.getFullYear(), q, label:"Q"+q+" "+d.getFullYear(), key:d.getFullYear()+"-Q"+q };
}
function quarterRange(year, q) {
  const startMonth = (q-1)*3;
  const from = year+"-"+String(startMonth+1).padStart(2,"0")+"-01";
  const endDate = new Date(year, startMonth+3, 0);
  const to = endDate.getFullYear()+"-"+String(endDate.getMonth()+1).padStart(2,"0")+"-"+String(endDate.getDate()).padStart(2,"0");
  return { from, to };
}

function updateAuditFilterDisplay(which, value) {
  auditFilter[which+"_display"] = value;
}
function commitAuditFilterDate(which) {
  const parsed = parseMMDDYYYY(auditFilter[which+"_display"]);
  if(parsed) {
    auditFilter[which] = parsed;
    auditFilter[which+"_display"] = formatMMDDYYYY(parsed);
    renderMain();
  }
}
function updateAuditFormDateDisplay(value) {
  auditForm.audit_date_display = value;
}
function commitAuditFormDate() {
  const parsed = parseMMDDYYYY(auditForm.audit_date_display);
  if(parsed) {
    auditForm.audit_date = parsed;
    auditForm.audit_date_display = formatMMDDYYYY(parsed);
  }
}
function updateCSVDateDisplay(which, value) {
  if(which==="from") csvFromDisplay = value;
  else csvToDisplay = value;
}
function commitCSVDate(which) {
  const parsed = parseMMDDYYYY(which==="from" ? csvFromDisplay : csvToDisplay);
  if(parsed) {
    document.getElementById(which==="from"?"csv-from":"csv-to").value = parsed;
    if(which==="from") csvFromDisplay = formatMMDDYYYY(parsed);
    else csvToDisplay = formatMMDDYYYY(parsed);
  }
}
function setCSVDateFromPicker(which, value) {
  document.getElementById(which==="from"?"csv-from":"csv-to").value = value;
  if(which==="from") csvFromDisplay = formatMMDDYYYY(value);
  else csvToDisplay = formatMMDDYYYY(value);
}
function syncIssueDateDisplay() {
  const hidden = document.getElementById("iss-date");
  const text = document.getElementById("iss-date-display");
  if(hidden && text) text.value = formatMMDDYYYY(hidden.value);
}
function setIssueDateFromText(value) {
  const hidden = document.getElementById("iss-date");
  const text = document.getElementById("iss-date-display");
  if(!hidden || !text) return;
  text.value = value;
  const parsed = parseMMDDYYYY(value);
  if(parsed) {
    hidden.value = parsed;
    text.value = formatMMDDYYYY(parsed);
  }
}
function setIssueDateFromPicker(value) {
  const hidden = document.getElementById("iss-date");
  const text = document.getElementById("iss-date-display");
  if(hidden) hidden.value = value;
  if(text) text.value = formatMMDDYYYY(value);
}
function syncIssResolvedDateDisplay() {
  const hidden = document.getElementById("iss-resolved-date");
  const text = document.getElementById("iss-resolved-display");
  if(hidden && text) text.value = formatMMDDYYYY(hidden.value);
}
function setIssResolvedDateFromText(value) {
  const hidden = document.getElementById("iss-resolved-date");
  const text = document.getElementById("iss-resolved-display");
  if(!hidden || !text) return;
  text.value = value;
  const parsed = parseMMDDYYYY(value);
  if(parsed) {
    hidden.value = parsed;
    text.value = formatMMDDYYYY(parsed);
  }
}
function setIssResolvedDateFromPicker(value) {
  const hidden = document.getElementById("iss-resolved-date");
  const text = document.getElementById("iss-resolved-display");
  if(hidden) hidden.value = value;
  if(text) text.value = formatMMDDYYYY(value);
}
function toggleResolvedDateField() {
  const status = document.getElementById("iss-status").value;
  const field  = document.getElementById("resolved-date-field");
  const hidden = document.getElementById("iss-resolved-date");
  field.style.display = status==="Resolved" ? "block" : "none";
  if(status==="Resolved" && !hidden.value) {
    hidden.value = todayStr();
    syncIssResolvedDateDisplay();
  }
}
function blankAuditForm() {
  return {
    audit_date: todayStr(),
    audit_date_display: formatMMDDYYYY(todayStr()),
    employee: currentEmp || "",
    practice_name: "",
    audits_performed: "",
    errors_marked: "",
    rebuttal: "No",
    rebuttal_accepted: "No",
    duplicate_audit: "No",
    duplicate_audit_id: "",
    request_sent_quality: "No",
    duplicate_removed: "No",
    notes: ""
  };
}
function blankAgendaForm() {
  return {
    meeting_date: todayStr(),
    meeting_date_display: formatMMDDYYYY(todayStr()),
    employee: currentEmp || "",
    ca_name: "",
    practice_name: "",
    agenda_title: "",
    agenda_points: "",
    action_items: "",
    meeting_status: "Planned",
    screenshots: []
  };
}

// ── CA Agenda screenshot helpers ─────────────────────────────────────────
// Each screenshot is stored as { data: "data:image/jpeg;base64,...", caption: "" }
// Images are auto-resized to max 1400px wide and re-encoded as JPEG q=0.82
// to keep Supabase rows compact (~150–300KB per screenshot).
function compressAgendaImage(file) {
  return new Promise(function(resolve, reject) {
    var reader = new FileReader();
    reader.onload = function(e) {
      var img = new Image();
      img.onload = function() {
        try {
          var MAX_W = 1400;
          var w = img.width, h = img.height;
          if (w > MAX_W) { h = Math.round(h * (MAX_W / w)); w = MAX_W; }
          var canvas = document.createElement("canvas");
          canvas.width = w; canvas.height = h;
          var ctx = canvas.getContext("2d");
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL("image/jpeg", 0.82));
        } catch (err) { reject(err); }
      };
      img.onerror = function() { reject(new Error("Could not load image")); };
      img.src = e.target.result;
    };
    reader.onerror = function() { reject(new Error("Could not read file")); };
    reader.readAsDataURL(file);
  });
}

async function handleAgendaImageFiles(fileList) {
  if (!fileList || !fileList.length) return;
  if (!Array.isArray(agendaForm.screenshots)) agendaForm.screenshots = [];
  var files = Array.from(fileList).filter(function(f) {
    return f && f.type && f.type.indexOf("image/") === 0;
  });
  if (!files.length) return notify("Only image files are supported", "err");
  if (agendaForm.screenshots.length + files.length > 8)
    return notify("Up to 8 screenshots per agenda", "err");
  try {
    for (var i = 0; i < files.length; i++) {
      var dataUrl = await compressAgendaImage(files[i]);
      agendaForm.screenshots.push({ data: dataUrl, caption: "" });
    }
    renderMain();
    notify(files.length + " screenshot" + (files.length > 1 ? "s" : "") + " attached");
  } catch (e) {
    notify("Image error: " + e.message, "err");
  }
}

function triggerAgendaImagePicker() {
  var inp = document.getElementById("agenda-image-picker");
  if (inp) inp.click();
}

function removeAgendaScreenshot(index) {
  if (!Array.isArray(agendaForm.screenshots)) return;
  agendaForm.screenshots.splice(index, 1);
  renderMain();
}

function updateAgendaScreenshotCaption(index, value) {
  if (!Array.isArray(agendaForm.screenshots)) return;
  if (!agendaForm.screenshots[index]) return;
  agendaForm.screenshots[index].caption = value;
  // Intentionally NOT calling renderMain — keeps caption input focused while typing.
}

// Clipboard paste handler — when the CA Agenda view is active and the user
// pastes (Ctrl+V / Cmd+V), grab any image off the clipboard.
// Enables the Win+Shift+S → Ctrl+V flow for capturing a snip directly.
function agendaPasteHandler(e) {
  if (typeof currentView !== "undefined" && currentView !== "agenda") return;
  if (!e.clipboardData || !e.clipboardData.items) return;
  var items = e.clipboardData.items;
  var imgs = [];
  for (var i = 0; i < items.length; i++) {
    if (items[i].kind === "file" && items[i].type && items[i].type.indexOf("image/") === 0) {
      var f = items[i].getAsFile();
      if (f) imgs.push(f);
    }
  }
  if (imgs.length) {
    e.preventDefault();
    handleAgendaImageFiles(imgs);
  }
}
if (typeof window !== "undefined" && !window.__agendaPasteBound) {
  window.addEventListener("paste", agendaPasteHandler);
  window.__agendaPasteBound = true;
}
// ── NOTE FOR DEPLOYMENT ───────────────────────────
// Ensure the ca_agenda table exists in your Supabase project:
//   CREATE TABLE ca_agenda (
//     id          bigint generated always as identity primary key,
//     meeting_date date not null,
//     employee    text not null,
//     ca_name     text not null,
//     practice_name text,
//     agenda_title  text not null,
//     agenda_points text,
//     action_items  text,
//     meeting_status text default 'Planned',
//     screenshots   jsonb default '[]'::jsonb,
//     created_at  timestamptz default now(),
//     updated_at  timestamptz default now()
//   );
//
// EXISTING DEPLOYMENTS — run this one-time migration for screenshot support:
//   ALTER TABLE ca_agenda
//     ADD COLUMN IF NOT EXISTS screenshots jsonb DEFAULT '[]'::jsonb;
// ─────────────────────────────────────────────────
function resetAuditForm() {
  currentAuditEditId = "";
  auditForm = blankAuditForm();
}
function resetAgendaForm() {
  currentAgendaEditId = "";
  agendaForm = blankAgendaForm();
}
function blankAppealForm() {
  return {
    appeal_date: todayStr(),
    appeal_date_display: formatMMDDYYYY(todayStr()),
    employee: currentEmp || "",
    practice_name: "",
    ca_name: "",
    claim_id: "",
    payer: "",
    denial_code: "",
    denial_reason: "",
    appeal_type: "First Level",
    appeal_method: "Portal",
    appeal_deadline: "",
    appeal_deadline_display: "",
    appeal_amount: "",
    jira_created: "No",
    jira_number: "",
    status: "Pending",
    outcome_notes: ""
  };
}
function resetAppealForm() {
  currentAppealEditId = "";
  appealForm = blankAppealForm();
}
