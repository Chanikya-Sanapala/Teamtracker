// ── EMAIL REPORT ───────────────────────────────────
let emailDate            = "";
let emailDateDisplay     = "";
let emailTab             = "preview"; // "preview" | "text"
let emailReportType      = "util";    // "util" | "issues" | "audit" | "agenda" | "appeals"
let emailMode            = "single";  // "single" | "range"
let emailFromDate        = "";
let emailFromDateDisplay = "";
let emailToDate          = "";
let emailToDateDisplay   = "";

function getYesterdayStr() {
  const d = new Date(); d.setDate(d.getDate()-1);
  return d.toISOString().split("T")[0];
}

function setEmailReportType(type) {
  emailReportType = type;
  const types = ["util","issues","audit","agenda","gmed","appeals"];
  const activeMap = { util:"active-util", issues:"active-anal", audit:"active-audit", agenda:"active-agenda", gmed:"active-gmed", appeals:"active-appeal" };
  types.forEach(t => {
    const btn = document.getElementById("ertype-" + t);
    if (!btn) return;
    btn.className = "rtype-btn " + (t === type ? (activeMap[t] || "active-util") : "inactive");
  });
  generateEmailContent();
}

function openEmailModal() {
  emailDate            = todayStr();
  emailDateDisplay     = formatMMDDYYYY(emailDate);
  emailFromDate        = firstDayOfMonth();
  emailFromDateDisplay = formatMMDDYYYY(emailFromDate);
  emailToDate          = todayStr();
  emailToDateDisplay   = formatMMDDYYYY(emailToDate);
  emailTab             = "preview";
  emailMode            = "single";
  emailReportType      = "util";
  document.getElementById("email-modal").style.display = "flex";
  // Reset report type buttons
  ["util","issues","audit","agenda","gmed","appeals"].forEach(t => {
    const btn = document.getElementById("ertype-"+t);
    if(btn) btn.className = "rtype-btn " + (t==="util" ? "active-util" : "inactive");
  });
  renderEmailModeUI();
  generateEmailContent();
}

function closeEmailModal() {
  document.getElementById("email-modal").style.display = "none";
}

function setEmailMode(mode) {
  emailMode = mode;
  const btnSingle = document.getElementById("email-mode-single");
  const btnRange  = document.getElementById("email-mode-range");
  const singleRow = document.getElementById("email-single-row");
  const rangeRow  = document.getElementById("email-range-row");
  if (mode === "single") {
    btnSingle.style.background = "#3B82F6"; btnSingle.style.borderColor = "#3B82F6"; btnSingle.style.color = "#fff";
    btnRange.style.background  = "#0F172A"; btnRange.style.borderColor  = "#334155"; btnRange.style.color  = "#94A3B8";
    singleRow.style.display = "flex";
    rangeRow.style.display  = "none";
  } else {
    btnRange.style.background  = "#3B82F6"; btnRange.style.borderColor  = "#3B82F6"; btnRange.style.color  = "#fff";
    btnSingle.style.background = "#0F172A"; btnSingle.style.borderColor = "#334155"; btnSingle.style.color = "#94A3B8";
    singleRow.style.display = "none";
    rangeRow.style.display  = "flex";
  }
  renderEmailRangeControls();
  generateEmailContent();
}

function setEmailDate(d) {
  emailDate        = d;
  emailDateDisplay = formatMMDDYYYY(d);
  renderEmailDateControl();
  generateEmailContent();
}

function setEmailRange(from, to) {
  emailFromDate        = from;
  emailFromDateDisplay = formatMMDDYYYY(from);
  emailToDate          = to;
  emailToDateDisplay   = formatMMDDYYYY(to);
  renderEmailRangeControls();
  generateEmailContent();
}

function setEmailRangeWeek() {
  const d = new Date();
  const day = d.getDay();
  const mon = new Date(d); mon.setDate(d.getDate() - (day === 0 ? 6 : day - 1));
  setEmailRange(mon.toISOString().split("T")[0], todayStr());
}

function renderEmailModeUI() {
  renderEmailDateControl();
  renderEmailRangeControls();
}

function renderEmailDateControl() {
  const wrap = document.getElementById("email-date-wrap");
  if(!wrap) return;
  wrap.innerHTML = buildDateControl(
    emailDateDisplay,
    "emailDateDisplay=this.value",
    "const p=parseMMDDYYYY(emailDateDisplay);if(p){emailDate=p;emailDateDisplay=formatMMDDYYYY(p);renderEmailDateControl();generateEmailContent();}",
    "email-date-picker",
    emailDate,
    "emailDate=this.value;emailDateDisplay=formatMMDDYYYY(this.value);renderEmailDateControl();generateEmailContent();",
    todayStr(),
    "modal-inp"
  );
}

function renderEmailRangeControls() {
  const fromWrap = document.getElementById("email-from-wrap");
  const toWrap   = document.getElementById("email-to-wrap");
  if (!fromWrap || !toWrap) return;
  fromWrap.innerHTML = buildDateControl(
    emailFromDateDisplay,
    "emailFromDateDisplay=this.value",
    "const p=parseMMDDYYYY(emailFromDateDisplay);if(p){emailFromDate=p;emailFromDateDisplay=formatMMDDYYYY(p);renderEmailRangeControls();generateEmailContent();}",
    "email-from-picker",
    emailFromDate,
    "emailFromDate=this.value;emailFromDateDisplay=formatMMDDYYYY(this.value);renderEmailRangeControls();generateEmailContent();",
    todayStr(),
    "modal-inp"
  );
  toWrap.innerHTML = buildDateControl(
    emailToDateDisplay,
    "emailToDateDisplay=this.value",
    "const p=parseMMDDYYYY(emailToDateDisplay);if(p){emailToDate=p;emailToDateDisplay=formatMMDDYYYY(p);renderEmailRangeControls();generateEmailContent();}",
    "email-to-picker",
    emailToDate,
    "emailToDate=this.value;emailToDateDisplay=formatMMDDYYYY(this.value);renderEmailRangeControls();generateEmailContent();",
    todayStr(),
    "modal-inp"
  );
}

function switchEmailTab(tab) {
  emailTab = tab;
  const previewPanel = document.getElementById("email-preview-panel");
  const textPanel    = document.getElementById("email-text-panel");
  const tabPreview   = document.getElementById("email-tab-preview");
  const tabText      = document.getElementById("email-tab-text");
  if(tab === "preview") {
    previewPanel.style.display = "block";
    textPanel.style.display    = "none";
    tabPreview.style.background = "#3B82F6"; tabPreview.style.borderColor = "#3B82F6"; tabPreview.style.color = "#fff";
    tabText.style.background    = "#0F172A"; tabText.style.borderColor    = "#334155"; tabText.style.color   = "#94A3B8";
    document.getElementById("copy-body-btn").textContent = "📋 Copy Email Body";
  } else {
    previewPanel.style.display = "none";
    textPanel.style.display    = "block";
    tabPreview.style.background = "#0F172A"; tabPreview.style.borderColor = "#334155"; tabPreview.style.color = "#94A3B8";
    tabText.style.background    = "#3B82F6"; tabText.style.borderColor    = "#3B82F6"; tabText.style.color   = "#fff";
    document.getElementById("copy-body-btn").textContent = "📋 Copy Plain Text";
  }
}

function utilIcon(u) {
  return u >= 100 ? "✅" : u >= 60 ? "🟡" : u > 0 ? "🔴" : "⚪";
}
// ── EMAIL GENERATORS FOR TRACKERS ──────────────────

function getEmailDateRange() {
  if (emailMode === "range") {
    return { from: emailFromDate || firstDayOfMonth(), to: emailToDate || todayStr() };
  }
  return { from: emailDate || todayStr(), to: emailDate || todayStr() };
}

function emailTableStyle() {
  return "width:100%;border-collapse:collapse;font-size:12px;";
}
function emailThStyle(color) {
  return "padding:8px 10px;text-align:left;font-size:9px;color:" + (color||"#64748B") + ";text-transform:uppercase;letter-spacing:1px;border-bottom:2px solid #E2E8F0;font-weight:700;";
}
function emailTdStyle(extra) {
  return "padding:8px 10px;border-bottom:1px solid #F1F5F9;" + (extra||"");
}

function buildEmailShell(title, icon, dateLabel, summaryHTML, tableHTML, footerNote) {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;background:#F1F5F9;font-family:Segoe UI,Arial,sans-serif;">
<div style="max-width:720px;margin:24px auto;background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 2px 12px rgba(0,0,0,0.08);">
  <div style="background:linear-gradient(135deg,#1E3A5F 0%,#1E293B 100%);padding:24px 32px;">
    <div style="font-size:11px;letter-spacing:2px;color:#94A3B8;text-transform:uppercase;margin-bottom:6px;">Team EGO</div>
    <div style="font-size:20px;font-weight:800;color:#F8FAFC;margin-bottom:4px;">${icon} ${title}</div>
    <div style="font-size:12px;color:#94A3B8;">${dateLabel}</div>
  </div>
  ${summaryHTML}
  <div style="padding:20px 32px;">${tableHTML}</div>
  <div style="padding:14px 32px;background:#F8FAFC;border-top:1px solid #E2E8F0;">
    <div style="font-size:10px;color:#94A3B8;">Generated by Team EGO Utilization Tracker &nbsp;·&nbsp; ${dateLabel}${footerNote ? " &nbsp;·&nbsp; " + footerNote : ""}</div>
  </div>
</div></body></html>`;
}

function generateIssueEmail(from, to) {
  const dateLabel = from === to ? formatMMDDYYYY(from) : formatMMDDYYYY(from) + " – " + formatMMDDYYYY(to);
  const filtered  = issues.filter(i => i.issue_date >= from && i.issue_date <= to);
  const total     = filtered.length;
  const inProg    = filtered.filter(i => i.status === "In Progress").length;
  const resolved  = filtered.filter(i => i.status === "Resolved").length;
  const totalAmt  = filtered.reduce((s,i) => s + (parseFloat(i.dollar_value)||0), 0);

  const summaryHTML = `<div style="padding:16px 32px;background:#F8FAFC;border-bottom:1px solid #E2E8F0;display:flex;gap:12px;flex-wrap:wrap;">
    <div style="flex:1;min-width:100px;background:#fff;border-radius:8px;padding:12px;border:1px solid #E2E8F0;text-align:center;">
      <div style="font-size:9px;color:#64748B;text-transform:uppercase;letter-spacing:1px;">Total Issues</div>
      <div style="font-size:24px;font-weight:800;color:#1E293B;">${total}</div>
    </div>
    <div style="flex:1;min-width:100px;background:#fff;border-radius:8px;padding:12px;border:1px solid #E2E8F0;text-align:center;">
      <div style="font-size:9px;color:#64748B;text-transform:uppercase;letter-spacing:1px;">🔄 In Progress</div>
      <div style="font-size:24px;font-weight:800;color:#F59E0B;">${inProg}</div>
    </div>
    <div style="flex:1;min-width:100px;background:#fff;border-radius:8px;padding:12px;border:1px solid #E2E8F0;text-align:center;">
      <div style="font-size:9px;color:#64748B;text-transform:uppercase;letter-spacing:1px;">✅ Resolved</div>
      <div style="font-size:24px;font-weight:800;color:#10B981;">${resolved}</div>
    </div>
    <div style="flex:1;min-width:100px;background:#fff;border-radius:8px;padding:12px;border:1px solid #E2E8F0;text-align:center;">
      <div style="font-size:9px;color:#64748B;text-transform:uppercase;letter-spacing:1px;">💰 Dollar Impact</div>
      <div style="font-size:18px;font-weight:800;color:#2563EB;">$${totalAmt.toLocaleString("en-US",{minimumFractionDigits:0,maximumFractionDigits:0})}</div>
    </div>
  </div>`;

  const rows = filtered.length ? filtered.map(i => {
    const stColor = i.status === "Resolved" ? "#10B981" : "#F59E0B";
    const stBg    = i.status === "Resolved" ? "#F0FDF4" : "#FFFBEB";
    return `<tr style="background:${stBg};">
      <td style="${emailTdStyle()}">${formatMMDDYYYY(i.issue_date)||"—"}</td>
      <td style="${emailTdStyle()}">${i.employee||"—"}</td>
      <td style="${emailTdStyle()}">${i.practice_name||"—"}</td>
      <td style="${emailTdStyle()}">${i.type_of_issue||"—"}</td>
      <td style="${emailTdStyle()}">${i.payer||"—"}</td>
      <td style="${emailTdStyle()}font-weight:700;color:${stColor};">${i.status||"—"}</td>
      <td style="${emailTdStyle()}text-align:right;">${i.dollar_value ? "$"+parseFloat(i.dollar_value).toLocaleString() : "—"}</td>
    </tr>`;
  }).join("") : `<tr><td colspan="7" style="padding:20px;text-align:center;color:#94A3B8;">No issues found for this date range</td></tr>`;

  const tableHTML = `<div style="font-size:11px;font-weight:700;color:#1E293B;margin-bottom:10px;text-transform:uppercase;letter-spacing:1px;">Issue Breakdown</div>
  <table style="${emailTableStyle()}">
    <thead><tr style="background:#F1F5F9;">
      <th style="${emailThStyle()}">Date</th>
      <th style="${emailThStyle()}">Employee</th>
      <th style="${emailThStyle()}">Practice</th>
      <th style="${emailThStyle()}">Type</th>
      <th style="${emailThStyle()}">Payer</th>
      <th style="${emailThStyle()}">Status</th>
      <th style="${emailThStyle()}text-align:right;">$ Value</th>
    </tr></thead>
    <tbody>${rows}</tbody>
  </table>`;

  const html = buildEmailShell("Issue Tracker Report", "🎯", dateLabel, summaryHTML, tableHTML, total + " issue" + (total!==1?"s":""));

  const plain = `${"─".repeat(56)}
TEAM EGO — ISSUE TRACKER REPORT
${dateLabel}
${"─".repeat(56)}
Total: ${total}  |  In Progress: ${inProg}  |  Resolved: ${resolved}  |  $ Impact: $${totalAmt.toLocaleString()}

${"·".repeat(56)}
DATE         EMPLOYEE           PRACTICE             TYPE              STATUS
${"·".repeat(56)}
${filtered.map(i => String(formatMMDDYYYY(i.issue_date)||"").padEnd(13) + String(i.employee||"—").padEnd(19) + String(i.practice_name||"—").padEnd(21) + String(i.type_of_issue||"—").padEnd(18) + (i.status||"—")).join("\n")||"  No issues found."}
${"─".repeat(56)}`;

  return { html, plain, subject: "Team EGO — Issue Tracker Report | " + dateLabel };
}

function generateAuditEmail(from, to) {
  const dateLabel  = from === to ? formatMMDDYYYY(from) : formatMMDDYYYY(from) + " – " + formatMMDDYYYY(to);
  const filtered   = auditRecords.filter(a => a.audit_date >= from && a.audit_date <= to);
  const total      = filtered.length;
  const totalAudits= filtered.reduce((s,a) => s + (parseInt(a.audits_performed)||0), 0);
  const totalErrors= filtered.reduce((s,a) => s + (parseInt(a.errors_marked)||0), 0);
  const rebuttals  = filtered.filter(a => a.rebuttal === "Yes").length;

  const summaryHTML = `<div style="padding:16px 32px;background:#F8FAFC;border-bottom:1px solid #E2E8F0;display:flex;gap:12px;flex-wrap:wrap;">
    <div style="flex:1;min-width:100px;background:#fff;border-radius:8px;padding:12px;border:1px solid #E2E8F0;text-align:center;">
      <div style="font-size:9px;color:#64748B;text-transform:uppercase;letter-spacing:1px;">Records</div>
      <div style="font-size:24px;font-weight:800;color:#1E293B;">${total}</div>
    </div>
    <div style="flex:1;min-width:100px;background:#fff;border-radius:8px;padding:12px;border:1px solid #E2E8F0;text-align:center;">
      <div style="font-size:9px;color:#64748B;text-transform:uppercase;letter-spacing:1px;">Audits Done</div>
      <div style="font-size:24px;font-weight:800;color:#7C3AED;">${totalAudits}</div>
    </div>
    <div style="flex:1;min-width:100px;background:#fff;border-radius:8px;padding:12px;border:1px solid #E2E8F0;text-align:center;">
      <div style="font-size:9px;color:#64748B;text-transform:uppercase;letter-spacing:1px;">Errors Marked</div>
      <div style="font-size:24px;font-weight:800;color:#DC2626;">${totalErrors}</div>
    </div>
    <div style="flex:1;min-width:100px;background:#fff;border-radius:8px;padding:12px;border:1px solid #E2E8F0;text-align:center;">
      <div style="font-size:9px;color:#64748B;text-transform:uppercase;letter-spacing:1px;">Rebuttals</div>
      <div style="font-size:24px;font-weight:800;color:#F59E0B;">${rebuttals}</div>
    </div>
  </div>`;

  const rows = filtered.length ? filtered.map(a => {
    return `<tr>
      <td style="${emailTdStyle()}">${formatMMDDYYYY(a.audit_date)||"—"}</td>
      <td style="${emailTdStyle()}">${a.employee||"—"}</td>
      <td style="${emailTdStyle()}">${a.practice_name||"—"}</td>
      <td style="${emailTdStyle()}text-align:center;font-weight:700;color:#7C3AED;">${a.audits_performed||"—"}</td>
      <td style="${emailTdStyle()}text-align:center;font-weight:700;color:#DC2626;">${a.errors_marked||"0"}</td>
      <td style="${emailTdStyle()}text-align:center;">${a.rebuttal==="Yes"?"✅ Yes":"—"}</td>
    </tr>`;
  }).join("") : `<tr><td colspan="6" style="padding:20px;text-align:center;color:#94A3B8;">No audit records for this date range</td></tr>`;

  const tableHTML = `<div style="font-size:11px;font-weight:700;color:#1E293B;margin-bottom:10px;text-transform:uppercase;letter-spacing:1px;">Audit Breakdown</div>
  <table style="${emailTableStyle()}">
    <thead><tr style="background:#F1F5F9;">
      <th style="${emailThStyle()}">Date</th>
      <th style="${emailThStyle()}">Employee</th>
      <th style="${emailThStyle()}">Practice</th>
      <th style="${emailThStyle("#7C3AED")}text-align:center;">Audits</th>
      <th style="${emailThStyle("#DC2626")}text-align:center;">Errors</th>
      <th style="${emailThStyle()}text-align:center;">Rebuttal</th>
    </tr></thead>
    <tbody>${rows}</tbody>
  </table>`;

  const html = buildEmailShell("Audit Tracker Report", "🛡", dateLabel, summaryHTML, tableHTML, total + " record" + (total!==1?"s":""));

  const plain = `${"─".repeat(56)}
TEAM EGO — AUDIT TRACKER REPORT
${dateLabel}
${"─".repeat(56)}
Records: ${total}  |  Audits Done: ${totalAudits}  |  Errors: ${totalErrors}  |  Rebuttals: ${rebuttals}

${"·".repeat(56)}
DATE         EMPLOYEE           PRACTICE             AUDITS  ERRORS  REBUTTAL
${"·".repeat(56)}
${filtered.map(a => String(formatMMDDYYYY(a.audit_date)||"").padEnd(13) + String(a.employee||"—").padEnd(19) + String(a.practice_name||"—").padEnd(21) + String(a.audits_performed||"—").padEnd(8) + String(a.errors_marked||"0").padEnd(8) + (a.rebuttal||"No")).join("\n")||"  No audit records found."}
${"─".repeat(56)}`;

  return { html, plain, subject: "Team EGO — Audit Tracker Report | " + dateLabel };
}

function generateGmedEmail(from, to) {
  const dateLabel = from === to ? formatMMDDYYYY(from) : formatMMDDYYYY(from) + " – " + formatMMDDYYYY(to);
  const filtered  = gmedRecords.filter(g => g.meeting_date >= from && g.meeting_date <= to);
  const total     = filtered.length;
  const completed = filtered.filter(g => g.item_status === "Completed").length;
  const openAct   = filtered.filter(g => (g.action_items||"").trim() && g.item_status !== "Completed").length;
  const blocked   = filtered.filter(g => g.item_status === "Blocked").length;

  const summaryHTML = `<div style="padding:16px 32px;background:#F8FAFC;border-bottom:1px solid #E2E8F0;display:flex;gap:12px;flex-wrap:wrap;">
    <div style="flex:1;min-width:100px;background:#fff;border-radius:8px;padding:12px;border:1px solid #E2E8F0;text-align:center;">
      <div style="font-size:9px;color:#64748B;text-transform:uppercase;letter-spacing:1px;">Agenda Items</div>
      <div style="font-size:24px;font-weight:800;color:#1E293B;">${total}</div>
    </div>
    <div style="flex:1;min-width:100px;background:#fff;border-radius:8px;padding:12px;border:1px solid #E2E8F0;text-align:center;">
      <div style="font-size:9px;color:#64748B;text-transform:uppercase;letter-spacing:1px;">✅ Completed</div>
      <div style="font-size:24px;font-weight:800;color:#10B981;">${completed}</div>
    </div>
    <div style="flex:1;min-width:100px;background:#fff;border-radius:8px;padding:12px;border:1px solid #E2E8F0;text-align:center;">
      <div style="font-size:9px;color:#64748B;text-transform:uppercase;letter-spacing:1px;">⏳ Open Actions</div>
      <div style="font-size:24px;font-weight:800;color:#F59E0B;">${openAct}</div>
    </div>
    <div style="flex:1;min-width:100px;background:#fff;border-radius:8px;padding:12px;border:1px solid #E2E8F0;text-align:center;">
      <div style="font-size:9px;color:#64748B;text-transform:uppercase;letter-spacing:1px;">🚧 Blocked</div>
      <div style="font-size:24px;font-weight:800;color:#EF4444;">${blocked}</div>
    </div>
  </div>`;

  // Grouped by section so the mail reads in the same order as the call.
  const secOrder = GMED_SECTIONS.filter(s => s !== GMED_SUMMARY_SECTION && filtered.some(g => (g.section||"Other") === s));
  Object.keys(filtered.reduce((m,g)=>{ m[g.section||"Other"]=1; return m; },{}))
    .forEach(s => { if(secOrder.indexOf(s) === -1 && s !== GMED_SUMMARY_SECTION) secOrder.push(s); });

  const stColor = st => st==="Completed" ? "#10B981"
    : st==="Blocked" ? "#EF4444"
    : st==="Carried Forward" ? "#8B5CF6"
    : st==="Discussed" ? "#0F766E" : "#3B82F6";

  let tableHTML = gscEmailBlock(from, to);
  if (!filtered.length) {
    tableHTML += `<div style="font-size:11px;font-weight:700;color:#1E293B;margin-bottom:10px;text-transform:uppercase;letter-spacing:1px;">Agenda</div>
      <table style="${emailTableStyle()}"><tbody><tr><td style="padding:20px;text-align:center;color:#94A3B8;">No GMED agenda items for this date range</td></tr></tbody></table>`;
  } else {
    secOrder.forEach(sec => {
      const items = filtered
        .filter(g => (g.section||"Other") === sec)
        .sort((a,b) => a.meeting_date.localeCompare(b.meeting_date) || (a.id||0)-(b.id||0));
      const rows = items.map(g => {
        const atts = Array.isArray(g.attachments) ? g.attachments : [];
        const pdfs = [...new Set(atts.filter(a=>a.kind==="pdf"&&a.source).map(a=>a.source))];
        const attNote = atts.length
          ? (pdfs.length ? pdfs.join(", ") + " (" + atts.filter(a=>a.kind==="pdf").length + "p)" : atts.length + " image" + (atts.length>1?"s":""))
          : "—";
        return `<tr>
          <td style="${emailTdStyle()}">${formatMMDDYYYY(g.meeting_date)||"—"}</td>
          <td style="${emailTdStyle()}">${g.practice_name||"All practices"}${gmedIdentityLine(g, true) ? '<div style="font-size:10px;color:#64748B;">' + htmlSafe(gmedIdentityLine(g, true)) + '</div>' : ""}</td>
          <td style="${emailTdStyle()}">${g.agenda_title||"—"}</td>
          <td style="${emailTdStyle()}">${g.action_items||"—"}</td>
          <td style="${emailTdStyle()}">${g.owner||"—"}</td>
          <td style="${emailTdStyle()}">${g.due_date?formatMMDDYYYY(g.due_date):"—"}</td>
          <td style="${emailTdStyle()}font-size:10px;color:#64748B;">${attNote}</td>
          <td style="${emailTdStyle()}font-weight:700;color:${stColor(g.item_status)};">${g.item_status||"—"}</td>
        </tr>`;
      }).join("");

      tableHTML += `<div style="font-size:11px;font-weight:700;color:#1E293B;margin:18px 0 10px;text-transform:uppercase;letter-spacing:1px;">${sec} <span style="color:#94A3B8;font-weight:400;">· ${items.length} item${items.length>1?"s":""}</span></div>
      <table style="${emailTableStyle()}">
        <thead><tr style="background:#F1F5F9;">
          <th style="${emailThStyle()}">Date</th>
          <th style="${emailThStyle()}">Practice</th>
          <th style="${emailThStyle()}">Agenda Item</th>
          <th style="${emailThStyle()}">Action</th>
          <th style="${emailThStyle()}">Owner</th>
          <th style="${emailThStyle()}">Due</th>
          <th style="${emailThStyle()}">Attachments</th>
          <th style="${emailThStyle()}">Status</th>
        </tr></thead>
        <tbody>${rows}</tbody>
      </table>`;
    });
  }

  const html = buildEmailShell("GMED Practices Agenda", "🏛", dateLabel, summaryHTML, tableHTML,
    total + " item" + (total!==1?"s":""));

  const plain = `${"─".repeat(56)}
TEAM EGO — GMED PRACTICES AGENDA
${dateLabel}
${"─".repeat(56)}
Items: ${total}  |  Completed: ${completed}  |  Open Actions: ${openAct}  |  Blocked: ${blocked}
${gscPlainBlock(from, to)}

${secOrder.map(sec => {
  const items = filtered.filter(g => (g.section||"Other") === sec);
  return `${"·".repeat(56)}
${sec.toUpperCase()}
${"·".repeat(56)}
` + items.map(g =>
    "  • " + (g.agenda_title||"—")
    + (g.practice_name ? "  [" + g.practice_name + "]" : "")
    + "  (" + (g.item_status||"Planned") + ")"
    + ((g.action_items||"").trim()
        ? "\n      Action: " + g.action_items
          + (g.owner ? "  — " + g.owner : "")
          + (g.due_date ? "  due " + formatMMDDYYYY(g.due_date) : "")
        : "")
  ).join("\n");
}).join("\n\n") || "  No GMED agenda items found."}
${"─".repeat(56)}`;

  return { html, plain, subject: "Team EGO — GMED Practices Agenda | " + dateLabel };
}

function generateAgendaEmail(from, to) {
  const dateLabel = from === to ? formatMMDDYYYY(from) : formatMMDDYYYY(from) + " – " + formatMMDDYYYY(to);
  const filtered  = agendaRecords.filter(a => a.meeting_date >= from && a.meeting_date <= to);
  const total     = filtered.length;
  const planned   = filtered.filter(a => a.meeting_status === "Planned").length;
  const completed = filtered.filter(a => a.meeting_status === "Completed").length;

  const summaryHTML = `<div style="padding:16px 32px;background:#F8FAFC;border-bottom:1px solid #E2E8F0;display:flex;gap:12px;flex-wrap:wrap;">
    <div style="flex:1;min-width:100px;background:#fff;border-radius:8px;padding:12px;border:1px solid #E2E8F0;text-align:center;">
      <div style="font-size:9px;color:#64748B;text-transform:uppercase;letter-spacing:1px;">Total Meetings</div>
      <div style="font-size:24px;font-weight:800;color:#1E293B;">${total}</div>
    </div>
    <div style="flex:1;min-width:100px;background:#fff;border-radius:8px;padding:12px;border:1px solid #E2E8F0;text-align:center;">
      <div style="font-size:9px;color:#64748B;text-transform:uppercase;letter-spacing:1px;">📅 Planned</div>
      <div style="font-size:24px;font-weight:800;color:#3B82F6;">${planned}</div>
    </div>
    <div style="flex:1;min-width:100px;background:#fff;border-radius:8px;padding:12px;border:1px solid #E2E8F0;text-align:center;">
      <div style="font-size:9px;color:#64748B;text-transform:uppercase;letter-spacing:1px;">✅ Completed</div>
      <div style="font-size:24px;font-weight:800;color:#10B981;">${completed}</div>
    </div>
  </div>`;

  const rows = filtered.length ? filtered.map(a => {
    const stColor = a.meeting_status==="Completed" ? "#10B981" : "#3B82F6";
    return `<tr>
      <td style="${emailTdStyle()}">${formatMMDDYYYY(a.meeting_date)||"—"}</td>
      <td style="${emailTdStyle()}">${a.employee||"—"}</td>
      <td style="${emailTdStyle()}">${a.ca_name||"—"}</td>
      <td style="${emailTdStyle()}">${a.practice_name||"—"}</td>
      <td style="${emailTdStyle()}">${a.agenda_title||"—"}</td>
      <td style="${emailTdStyle()}font-weight:700;color:${stColor};">${a.meeting_status||"—"}</td>
    </tr>`;
  }).join("") : `<tr><td colspan="6" style="padding:20px;text-align:center;color:#94A3B8;">No agenda records for this date range</td></tr>`;

  const tableHTML = `<div style="font-size:11px;font-weight:700;color:#1E293B;margin-bottom:10px;text-transform:uppercase;letter-spacing:1px;">Meeting Breakdown</div>
  <table style="${emailTableStyle()}">
    <thead><tr style="background:#F1F5F9;">
      <th style="${emailThStyle()}">Date</th>
      <th style="${emailThStyle()}">Employee</th>
      <th style="${emailThStyle()}">CA Name</th>
      <th style="${emailThStyle()}">Practice</th>
      <th style="${emailThStyle()}">Agenda Title</th>
      <th style="${emailThStyle()}">Status</th>
    </tr></thead>
    <tbody>${rows}</tbody>
  </table>`;

  const html = buildEmailShell("CA Agenda Report", "🗓", dateLabel, summaryHTML, tableHTML, total + " meeting" + (total!==1?"s":""));

  const plain = `${"─".repeat(56)}
TEAM EGO — CA AGENDA REPORT
${dateLabel}
${"─".repeat(56)}
Total Meetings: ${total}  |  Planned: ${planned}  |  Completed: ${completed}

${"·".repeat(56)}
DATE         EMPLOYEE           CA NAME         PRACTICE             STATUS
${"·".repeat(56)}
${filtered.map(a => String(formatMMDDYYYY(a.meeting_date)||"").padEnd(13) + String(a.employee||"—").padEnd(19) + String(a.ca_name||"—").padEnd(16) + String(a.practice_name||"—").padEnd(21) + (a.meeting_status||"—")).join("\n")||"  No agenda records found."}
${"─".repeat(56)}`;

  return { html, plain, subject: "Team EGO — CA Agenda Report | " + dateLabel };
}

function generateAppealsEmail(from, to) {
  const dateLabel = from === to ? formatMMDDYYYY(from) : formatMMDDYYYY(from) + " – " + formatMMDDYYYY(to);
  const filtered  = appealRecords.filter(a => a.appeal_date >= from && a.appeal_date <= to);
  const total     = filtered.length;
  const pending   = filtered.filter(a => a.status === "Pending").length;
  const won       = filtered.filter(a => a.status === "Won").length;
  const lost      = filtered.filter(a => a.status === "Lost").length;
  const totalAmt  = filtered.reduce((s,a) => s + (parseFloat(a.appeal_amount)||0), 0);

  const summaryHTML = `<div style="padding:16px 32px;background:#F8FAFC;border-bottom:1px solid #E2E8F0;display:flex;gap:12px;flex-wrap:wrap;">
    <div style="flex:1;min-width:90px;background:#fff;border-radius:8px;padding:12px;border:1px solid #E2E8F0;text-align:center;">
      <div style="font-size:9px;color:#64748B;text-transform:uppercase;letter-spacing:1px;">Total</div>
      <div style="font-size:24px;font-weight:800;color:#1E293B;">${total}</div>
    </div>
    <div style="flex:1;min-width:90px;background:#fff;border-radius:8px;padding:12px;border:1px solid #E2E8F0;text-align:center;">
      <div style="font-size:9px;color:#64748B;text-transform:uppercase;letter-spacing:1px;">⏳ Pending</div>
      <div style="font-size:24px;font-weight:800;color:#F59E0B;">${pending}</div>
    </div>
    <div style="flex:1;min-width:90px;background:#fff;border-radius:8px;padding:12px;border:1px solid #E2E8F0;text-align:center;">
      <div style="font-size:9px;color:#64748B;text-transform:uppercase;letter-spacing:1px;">✅ Won</div>
      <div style="font-size:24px;font-weight:800;color:#10B981;">${won}</div>
    </div>
    <div style="flex:1;min-width:90px;background:#fff;border-radius:8px;padding:12px;border:1px solid #E2E8F0;text-align:center;">
      <div style="font-size:9px;color:#64748B;text-transform:uppercase;letter-spacing:1px;">❌ Lost</div>
      <div style="font-size:24px;font-weight:800;color:#DC2626;">${lost}</div>
    </div>
    <div style="flex:1;min-width:90px;background:#fff;border-radius:8px;padding:12px;border:1px solid #E2E8F0;text-align:center;">
      <div style="font-size:9px;color:#64748B;text-transform:uppercase;letter-spacing:1px;">💰 Amount</div>
      <div style="font-size:18px;font-weight:800;color:#2563EB;">$${totalAmt.toLocaleString("en-US",{minimumFractionDigits:0,maximumFractionDigits:0})}</div>
    </div>
  </div>`;

  const rows = filtered.length ? filtered.map(a => {
    const stColor = a.status==="Won" ? "#10B981" : a.status==="Lost" ? "#DC2626" : "#F59E0B";
    return `<tr>
      <td style="${emailTdStyle()}">${formatMMDDYYYY(a.appeal_date)||"—"}</td>
      <td style="${emailTdStyle()}">${a.employee||"—"}</td>
      <td style="${emailTdStyle()}">${a.practice_name||"—"}</td>
      <td style="${emailTdStyle()}">${a.payer||"—"}</td>
      <td style="${emailTdStyle()}">${a.appeal_type||"—"}</td>
      <td style="${emailTdStyle()}font-weight:700;color:${stColor};">${a.status||"—"}</td>
      <td style="${emailTdStyle()}text-align:right;">${a.appeal_amount ? "$"+parseFloat(a.appeal_amount).toLocaleString() : "—"}</td>
    </tr>`;
  }).join("") : `<tr><td colspan="7" style="padding:20px;text-align:center;color:#94A3B8;">No appeal records for this date range</td></tr>`;

  const tableHTML = `<div style="font-size:11px;font-weight:700;color:#1E293B;margin-bottom:10px;text-transform:uppercase;letter-spacing:1px;">Appeal Breakdown</div>
  <table style="${emailTableStyle()}">
    <thead><tr style="background:#F1F5F9;">
      <th style="${emailThStyle()}">Date</th>
      <th style="${emailThStyle()}">Employee</th>
      <th style="${emailThStyle()}">Practice</th>
      <th style="${emailThStyle()}">Payer</th>
      <th style="${emailThStyle()}">Type</th>
      <th style="${emailThStyle()}">Status</th>
      <th style="${emailThStyle()}text-align:right;">Amount</th>
    </tr></thead>
    <tbody>${rows}</tbody>
  </table>`;

  const html = buildEmailShell("Appeal Tracker Report", "⚖️", dateLabel, summaryHTML, tableHTML, total + " appeal" + (total!==1?"s":""));

  const plain = `${"─".repeat(56)}
TEAM EGO — APPEAL TRACKER REPORT
${dateLabel}
${"─".repeat(56)}
Total: ${total}  |  Pending: ${pending}  |  Won: ${won}  |  Lost: ${lost}  |  Amount: $${totalAmt.toLocaleString()}

${"·".repeat(56)}
DATE         EMPLOYEE           PRACTICE             PAYER         TYPE          STATUS
${"·".repeat(56)}
${filtered.map(a => String(formatMMDDYYYY(a.appeal_date)||"").padEnd(13) + String(a.employee||"—").padEnd(19) + String(a.practice_name||"—").padEnd(21) + String(a.payer||"—").padEnd(14) + String(a.appeal_type||"—").padEnd(14) + (a.status||"—")).join("\n")||"  No appeal records found."}
${"─".repeat(56)}`;

  return { html, plain, subject: "Team EGO — Appeal Tracker Report | " + dateLabel };
}



function generateEmailContent() {
  const { from, to } = getEmailDateRange();

  // Route to tracker-specific generators
  if (emailReportType === "issues") {
    const r = generateIssueEmail(from, to);
    _applyEmailContent(r.subject, r.html, r.plain); return;
  }
  if (emailReportType === "audit") {
    const r = generateAuditEmail(from, to);
    _applyEmailContent(r.subject, r.html, r.plain); return;
  }
  if (emailReportType === "agenda") {
    const r = generateAgendaEmail(from, to);
    _applyEmailContent(r.subject, r.html, r.plain); return;
  }
  if (emailReportType === "gmed") {
    const r = generateGmedEmail(from, to);
    _applyEmailContent(r.subject, r.html, r.plain); return;
  }
  if (emailReportType === "appeals") {
    const r = generateAppealsEmail(from, to);
    _applyEmailContent(r.subject, r.html, r.plain); return;
  }

  const isRange = emailMode === "range";

  // ── Labels & subject ───────────────────────────────
  let dateLabel, isToday, dayName, subject;
  if (!isRange) {
    dateLabel = formatMMDDYYYY(emailDate);
    isToday   = emailDate === todayStr();
    dayName   = new Date(emailDate + "T12:00:00").toLocaleDateString("en-US", { weekday:"long" });
    subject   = "Team EGO — Daily Utilization Report | " + dayName + ", " + dateLabel;
  } else {
    const from = emailFromDate || firstDayOfMonth();
    const to   = emailToDate   || todayStr();
    dateLabel  = formatMMDDYYYY(from) + " – " + formatMMDDYYYY(to);
    isToday    = false;
    dayName    = "";
    subject    = "Team EGO — Utilization Report | " + dateLabel;
  }

  // ── Build per-employee stats ───────────────────────
  const teamData = employees.map(e => {
    let s, hasData, util;
    if (!isRange) {
      s       = getStats(e, emailDate);
      hasData = s.de.length > 0;
      util    = s.util;
    } else {
      const from = emailFromDate || firstDayOfMonth();
      const to   = emailToDate   || todayStr();
      s       = getRangeStats(e, from, to);
      hasData = s.de.length > 0;
      util    = s.avgUtil;
    }
    return {
      name:     e,
      util:     util,
      mcs:      s.byType.mcs||0,
      audit:    s.byType.audit||0,
      payer:    s.byType.payer||0,
      jira:     s.byType.jira||0,
      research: s.byType.research||0,
      others:   s.byType.others||0,
      downtime: s.byType.downtime||0,
      hasData:  hasData,
      days:     isRange ? (s.days||0) : null
    };
  });

  const activeMembers = teamData.filter(e => e.hasData);
  const teamAvg       = activeMembers.length
    ? activeMembers.reduce((s,e) => s+e.util, 0) / activeMembers.length
    : 0;
  const above100      = teamData.filter(e => e.util >= 100).length;
  const above60       = teamData.filter(e => e.util >= 60 && e.util < 100).length;
  const below60       = teamData.filter(e => e.util > 0 && e.util < 60).length;
  const noEntry       = teamData.filter(e => !e.hasData).length;

  // ── HTML email ──────────────────────────────────────
  const rowsHTML = teamData.map(e => {
    const uc    = e.util >= 100 ? "#10B981" : e.util >= 60 ? "#D97706" : e.util > 0 ? "#DC2626" : "#94A3B8";
    const rowBg = e.util >= 100 ? "#F0FDF4" : e.util >= 60 ? "#FFFBEB" : e.util > 0 ? "#FEF2F2" : "#F8FAFC";
    const otherHrs = e.payer+e.jira+e.research+e.others;
    return `<tr style="background:${rowBg};">
      <td style="padding:10px 12px;border-bottom:1px solid #E2E8F0;font-weight:600;color:#1E293B;">${utilIcon(e.util)} ${e.name}</td>
      <td style="padding:10px 12px;border-bottom:1px solid #E2E8F0;text-align:center;color:#2563EB;font-weight:700;">${e.mcs || "—"}</td>
      <td style="padding:10px 12px;border-bottom:1px solid #E2E8F0;text-align:center;color:#7C3AED;font-weight:700;">${e.audit || "—"}</td>
      <td style="padding:10px 12px;border-bottom:1px solid #E2E8F0;text-align:center;color:#047857;">${otherHrs > 0 ? fmtH(otherHrs) : "—"}</td>
      <td style="padding:10px 12px;border-bottom:1px solid #E2E8F0;text-align:center;color:#6B7280;">${e.downtime > 0 ? fmtH(e.downtime) : "—"}</td>
      <td style="padding:10px 12px;border-bottom:1px solid #E2E8F0;text-align:center;font-weight:800;color:${uc};font-size:14px;">${e.hasData ? e.util.toFixed(0)+"%" : "No Entry"}</td>
    </tr>`;
  }).join("");

  const teamAvgColor = teamAvg >= 100 ? "#10B981" : teamAvg >= 60 ? "#D97706" : "#DC2626";

  const htmlBody = `<!DOCTYPE html>
<html><head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;background:#F1F5F9;font-family:Segoe UI,Arial,sans-serif;">
<div style="max-width:680px;margin:24px auto;background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 2px 12px rgba(0,0,0,0.08);">

  <!-- Header -->
  <div style="background:linear-gradient(135deg,#1E3A5F 0%,#1E293B 100%);padding:28px 32px;">
    <div style="font-size:11px;letter-spacing:2px;color:#94A3B8;text-transform:uppercase;margin-bottom:6px;">Team EGO</div>
    <div style="font-size:22px;font-weight:800;color:#F8FAFC;margin-bottom:4px;">${isRange ? "Utilization Report" : "Daily Utilization Report"}</div>
    <div style="font-size:13px;color:#94A3B8;">${isRange ? dateLabel : (dayName + ", " + dateLabel + (isToday ? " &nbsp;&#x1F7E2; Today" : ""))}</div>
  </div>

  <!-- Team Summary -->
  <div style="padding:22px 32px;background:#F8FAFC;border-bottom:1px solid #E2E8F0;">
    <div style="display:flex;gap:16px;flex-wrap:wrap;">
      <div style="flex:1;min-width:120px;background:#fff;border-radius:10px;padding:14px 16px;border:1px solid #E2E8F0;text-align:center;">
        <div style="font-size:9px;color:#64748B;text-transform:uppercase;letter-spacing:1px;">Team Avg</div>
        <div style="font-size:28px;font-weight:800;color:${teamAvgColor};margin-top:4px;">${activeMembers.length ? teamAvg.toFixed(0)+"%" : "—"}</div>
      </div>
      <div style="flex:1;min-width:120px;background:#fff;border-radius:10px;padding:14px 16px;border:1px solid #E2E8F0;text-align:center;">
        <div style="font-size:9px;color:#64748B;text-transform:uppercase;letter-spacing:1px;">✅ On Target</div>
        <div style="font-size:28px;font-weight:800;color:#10B981;margin-top:4px;">${above100}</div>
      </div>
      <div style="flex:1;min-width:120px;background:#fff;border-radius:10px;padding:14px 16px;border:1px solid #E2E8F0;text-align:center;">
        <div style="font-size:9px;color:#64748B;text-transform:uppercase;letter-spacing:1px;">🟡 In Progress</div>
        <div style="font-size:28px;font-weight:800;color:#D97706;margin-top:4px;">${above60}</div>
      </div>
      <div style="flex:1;min-width:120px;background:#fff;border-radius:10px;padding:14px 16px;border:1px solid #E2E8F0;text-align:center;">
        <div style="font-size:9px;color:#64748B;text-transform:uppercase;letter-spacing:1px;">🔴 Needs Push</div>
        <div style="font-size:28px;font-weight:800;color:#DC2626;margin-top:4px;">${below60}</div>
      </div>
      <div style="flex:1;min-width:120px;background:#fff;border-radius:10px;padding:14px 16px;border:1px solid #E2E8F0;text-align:center;">
        <div style="font-size:9px;color:#64748B;text-transform:uppercase;letter-spacing:1px;">⚪ No Entry</div>
        <div style="font-size:28px;font-weight:800;color:#94A3B8;margin-top:4px;">${noEntry}</div>
      </div>
    </div>
  </div>

  <!-- Table -->
  <div style="padding:22px 32px;">
    <div style="font-size:12px;font-weight:700;color:#1E293B;margin-bottom:4px;text-transform:uppercase;letter-spacing:1px;">Member Breakdown</div>
    ${isRange ? '<div style="font-size:11px;color:#64748B;margin-bottom:10px;">Avg daily utilization over selected range. MCS / Audit = totals for period.</div>' : ""}
    <table style="width:100%;border-collapse:collapse;font-size:13px;">
      <thead>
        <tr style="background:#F1F5F9;">
          <th style="padding:10px 12px;text-align:left;font-size:10px;color:#64748B;text-transform:uppercase;letter-spacing:1px;border-bottom:2px solid #E2E8F0;">Member</th>
          <th style="padding:10px 12px;text-align:center;font-size:10px;color:#2563EB;text-transform:uppercase;letter-spacing:1px;border-bottom:2px solid #E2E8F0;">MCS</th>
          <th style="padding:10px 12px;text-align:center;font-size:10px;color:#7C3AED;text-transform:uppercase;letter-spacing:1px;border-bottom:2px solid #E2E8F0;">Audit</th>
          <th style="padding:10px 12px;text-align:center;font-size:10px;color:#047857;text-transform:uppercase;letter-spacing:1px;border-bottom:2px solid #E2E8F0;">Other Hrs</th>
          <th style="padding:10px 12px;text-align:center;font-size:10px;color:#6B7280;text-transform:uppercase;letter-spacing:1px;border-bottom:2px solid #E2E8F0;">Downtime</th>
          <th style="padding:10px 12px;text-align:center;font-size:10px;color:#1E293B;text-transform:uppercase;letter-spacing:1px;border-bottom:2px solid #E2E8F0;">Util %</th>
        </tr>
      </thead>
      <tbody>${rowsHTML}</tbody>
    </table>
  </div>

  <!-- Footer -->
  <div style="padding:18px 32px;background:#F8FAFC;border-top:1px solid #E2E8F0;">
    <div style="font-size:11px;color:#94A3B8;">Generated by Team EGO Utilization Tracker &nbsp;·&nbsp; ${dateLabel}${isRange && teamData[0] && teamData[0].days ? " &nbsp;·&nbsp; up to " + Math.max(...teamData.map(e=>e.days||0)) + " days" : ""}</div>
    <div style="font-size:10px;color:#CBD5E1;margin-top:4px;">✅ ≥100% &nbsp; 🟡 60–99% &nbsp; 🔴 &lt;60% &nbsp; ⚪ No entry logged</div>
  </div>

</div>
</body></html>`;

  // ── Plain text email ────────────────────────────────
  const divider   = "─".repeat(56);
  const thinLine  = "·".repeat(56);
  const pad = (s, n) => String(s).padEnd(n);
  const rpad = (s, n) => String(s).padStart(n);

  let plainRows = teamData.map(e => {
    const otherHrs = e.payer+e.jira+e.research+e.others;
    const utilStr  = e.hasData ? e.util.toFixed(0)+"%" : "No Entry";
    const icon     = utilIcon(e.util);
    return `  ${icon} ${pad(e.name, 18)} MCS: ${rpad(e.mcs||"—",4)}  Audit: ${rpad(e.audit||"—",4)}  Other: ${rpad(otherHrs>0?fmtH(otherHrs):"—",6)}  ${rpad(utilStr,10)}`;
  }).join("\n");

  const plainText =
`${divider}
${isRange ? "TEAM EGO — UTILIZATION REPORT" : "TEAM EGO — DAILY UTILIZATION REPORT"}
${isRange ? dateLabel : (dayName + ", " + dateLabel + (isToday ? "  (Today)" : ""))}
${divider}

TEAM SUMMARY
  Team Average  : ${activeMembers.length ? teamAvg.toFixed(1)+"%" : "No data"}
  ✅ On Target  : ${above100} member${above100!==1?"s":""}  (≥100%)
  🟡 In Progress: ${above60} member${above60!==1?"s":""}  (60–99%)
  🔴 Needs Push : ${below60} member${below60!==1?"s":""}  (<60%)
  ⚪ No Entry   : ${noEntry} member${noEntry!==1?"s":""}

${thinLine}
MEMBER BREAKDOWN
${thinLine}
${plainRows}
${thinLine}

Legend: ✅ ≥100%  🟡 60–99%  🔴 <60%  ⚪ No entry

Generated by Team EGO Utilization Tracker
${divider}`;

  _applyEmailContent(subject, htmlBody, plainText);
}

function _applyEmailContent(subject, htmlBody, plainText) {
  document.getElementById("email-subject").textContent = subject;
  const panel = document.getElementById("email-preview-panel");
  panel.innerHTML = "";
  const iframe = document.createElement("iframe");
  iframe.style.cssText = "width:100%;height:420px;border:none;border-radius:10px;display:block;";
  iframe.srcdoc = htmlBody;
  panel.appendChild(iframe);
  document.getElementById("email-text-panel").value = plainText;
  panel._htmlBody  = htmlBody;
  panel._plainText = plainText;
  panel._subject   = subject;
}

function copyEmailSubject() {
  const subj = document.getElementById("email-subject").textContent;
  navigator.clipboard.writeText(subj).then(() => {
    const btn = document.getElementById("copy-subject-btn");
    btn.textContent = "✓ Copied!"; btn.style.color = "#10B981";
    setTimeout(() => { btn.textContent = "Copy"; btn.style.color = ""; }, 2000);
  }).catch(() => notify("Copy failed — please copy manually","err"));
}

function copyHtmlRendered(panel, copyBtn) {
  // Method: render HTML into a hidden contenteditable div, select it, execCommand copy
  // This copies rich formatted content that pastes properly into Gmail/Outlook
  try {
    const div = document.createElement("div");
    div.style.cssText = "position:fixed;left:-9999px;top:0;width:600px;opacity:0.01;pointer-events:none;";
    div.contentEditable = "true";
    div.innerHTML = panel._htmlBody;
    document.body.appendChild(div);
    const range = document.createRange();
    range.selectNodeContents(div);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    const ok = document.execCommand("copy");
    sel.removeAllRanges();
    document.body.removeChild(div);
    if (ok) {
      copyBtn.textContent = "✓ Copied!";
      setTimeout(() => { copyBtn.textContent = "📋 Copy Email Body"; }, 2200);
      notify("Copied! Paste directly into Gmail or Outlook ✓");
    } else {
      copyPlainFallback(panel, copyBtn);
    }
  } catch(e) {
    copyPlainFallback(panel, copyBtn);
  }
}

function copyPlainFallback(panel, copyBtn) {
  const text = panel._plainText || "";
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.cssText = "position:fixed;left:-9999px;top:0;opacity:0.01;";
    document.body.appendChild(ta); ta.select();
    document.execCommand("copy");
    document.body.removeChild(ta);
    copyBtn.textContent = "✓ Copied!";
    setTimeout(() => { copyBtn.textContent = "📋 Copy Email Body"; }, 2200);
    notify("Copied as plain text ✓");
  } catch(e) {
    notify("Copy failed — please switch to Plain Text tab and copy manually","err");
  }
}

function copyEmailBody() {
  const panel   = document.getElementById("email-preview-panel");
  const copyBtn = document.getElementById("copy-body-btn");
  if (!panel._htmlBody && !panel._plainText) return notify("No content to copy","err");

  if (emailTab === "preview") {
    // Try ClipboardItem (modern browsers with permission)
    if (typeof ClipboardItem !== "undefined" && navigator.clipboard && navigator.clipboard.write) {
      try {
        const htmlBlob = new Blob([panel._htmlBody], { type: "text/html" });
        const textBlob = new Blob([panel._plainText || ""], { type: "text/plain" });
        navigator.clipboard.write([new ClipboardItem({ "text/html": htmlBlob, "text/plain": textBlob })])
          .then(() => {
            copyBtn.textContent = "✓ Copied!";
            setTimeout(() => { copyBtn.textContent = "📋 Copy Email Body"; }, 2200);
            notify("Copied! Paste directly into Gmail or Outlook ✓");
          })
          .catch(() => copyHtmlRendered(panel, copyBtn));
        return;
      } catch(e) { /* fall through */ }
    }
    // Fallback: rendered div selection
    copyHtmlRendered(panel, copyBtn);
  } else {
    // Plain text tab
    const text = panel._plainText || "";
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => {
        copyBtn.textContent = "✓ Copied!";
        setTimeout(() => { copyBtn.textContent = "📋 Copy Plain Text"; }, 2200);
        notify("Plain text copied to clipboard ✓");
      }).catch(() => copyPlainFallback(panel, copyBtn));
    } else {
      copyPlainFallback(panel, copyBtn);
    }
  }
}


