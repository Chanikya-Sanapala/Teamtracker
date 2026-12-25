// ══════════════════════════════════════════════════════
// KPI METRICS MODULE
// Grading per Power BI data dictionary (DSO 40% + AR 40% + Denial Rate 20%)
// ══════════════════════════════════════════════════════

const KPI_GRADES = {
  DSO: [
    { min:50, grade:"F", color:"#EF4444" },
    { min:40, grade:"D", color:"#F97316" },
    { min:35, grade:"C", color:"#F59E0B" },
    { min:30, grade:"B", color:"#3B82F6" },
    { min:25, grade:"A", color:"#10B981" },
    { min:-Infinity, grade:"A+", color:"#34D399" }
  ],
  AR: [
    { min:30, grade:"F", color:"#EF4444" },
    { min:20, grade:"D", color:"#F97316" },
    { min:15, grade:"C", color:"#F59E0B" },
    { min:10, grade:"B", color:"#3B82F6" },
    { min:5,  grade:"A", color:"#10B981" },
    { min:-Infinity, grade:"A+", color:"#34D399" }
  ],
  DENIAL: [
    { min:15, grade:"F", color:"#EF4444" },
    { min:10, grade:"D", color:"#F97316" },
    { min:6,  grade:"C", color:"#F59E0B" },
    { min:3,  grade:"B", color:"#3B82F6" },
    { min:2,  grade:"A", color:"#10B981" },
    { min:-Infinity, grade:"A+", color:"#34D399" }
  ]
};

const GRADE_WEIGHT = { F:0, D:1, C:2, B:3, A:4, "A+":5 };

function getKpiGrade(type, value) {
  const v = parseFloat(value);
  if(Number.isNaN(v)) return { grade:"—", color:"#64748B" };
  const tiers = KPI_GRADES[type];
  for(const tier of tiers) {
    if(v >= tier.min) return { grade:tier.grade, color:tier.color };
  }
  return { grade:"A+", color:"#34D399" };
}

function calcKpiComposite(dso, ar, denial) {
  const dsoG = getKpiGrade("DSO", dso);
  const arG  = getKpiGrade("AR",  ar);
  const denG = getKpiGrade("DENIAL", denial);
  if(dsoG.grade==="—"||arG.grade==="—"||denG.grade==="—") return { grade:"—", color:"#64748B", score:null };
  const score = (GRADE_WEIGHT[dsoG.grade]*0.4) + (GRADE_WEIGHT[arG.grade]*0.4) + (GRADE_WEIGHT[denG.grade]*0.2);
  const rounded = Math.round(score * 10) / 10;
  let grade, color;
  if(score >= 4.5)      { grade="A+"; color="#34D399"; }
  else if(score >= 3.5) { grade="A";  color="#10B981"; }
  else if(score >= 2.5) { grade="B";  color="#3B82F6"; }
  else if(score >= 1.5) { grade="C";  color="#F59E0B"; }
  else if(score >= 0.5) { grade="D";  color="#F97316"; }
  else                  { grade="F";  color="#EF4444"; }
  return { grade, color, score:rounded };
}

function escGrade(type, value) {
  const g = getKpiGrade(type, value);
  if(g.grade === "D" || g.grade === "F") return " 🔴 Escalated";
  if(g.grade === "C") return " 🟡 Approaching";
  return "";
}

// ══════════════════════════════════════════════════════════════════════════
// KPI DOLLAR ENGINE  +  LEVERS
//
// Dollars in, KPIs out:
//   DSO       = Total AR ÷ ADR
//   AR >90 %  = 90+ AR $ ÷ Total AR × 100
//
// Denial Rate is NOT derived — its Power BI definition is more involved than
// Denied $ ÷ charges, so it is entered by hand exactly as the report states
// it. Denied $ is captured alongside it so levers can move the rate.
//
// LEVERS are the out-of-scope dollars — work your research ruled out of your
// accountability. Each lever carries up to three amounts (90+ AR $, Total AR $,
// Denied $) and every included lever is subtracted to produce the TENTATIVE
// position and its grade:
//
//   Tentative Total AR = Total AR − Σ lever Total AR      (90+ always leaves AR too)
//   Tentative 90+ $    = 90+ $    − Σ lever 90+ $
//   Tentative 90+ %    = scaled by the change in the 90+ ÷ Total AR ratio
//   Tentative DSO      = DSO × (Tentative Total AR ÷ Total AR)
//   Tentative Denial % = Denial % × (Tentative Denied $ ÷ Denied $)
//
// Denial % is scaled proportionally rather than recomputed, because the Power
// BI billed base is not held here — the same approach the GMED scorecard uses.
//
// DSO and 90+ % also run backwards — type one by hand and the missing dollar
// figure is back-solved from it. Typed KPI fields are flagged MANUAL, blank
// ones AUTO.
//
// ── SUPABASE MIGRATION (run once) ────────────────────────────────────────
//   ALTER TABLE kpi_metrics
//     ADD COLUMN IF NOT EXISTS total_ar         numeric,
//     ADD COLUMN IF NOT EXISTS adr              numeric,
//     ADD COLUMN IF NOT EXISTS ar90_dollars     numeric,
//     ADD COLUMN IF NOT EXISTS denied_dollars   numeric,
//     ADD COLUMN IF NOT EXISTS dso_manual       boolean DEFAULT false,
//     ADD COLUMN IF NOT EXISTS ar_manual        boolean DEFAULT false,
//     ADD COLUMN IF NOT EXISTS levers           jsonb DEFAULT '[]'::jsonb,
//     ADD COLUMN IF NOT EXISTS tent_total_ar    numeric,
//     ADD COLUMN IF NOT EXISTS tent_ar90_dollars numeric,
//     ADD COLUMN IF NOT EXISTS tent_denied_dollars numeric,
//     ADD COLUMN IF NOT EXISTS tent_dso         numeric,
//     ADD COLUMN IF NOT EXISTS tent_ar_over_90  numeric,
//     ADD COLUMN IF NOT EXISTS tent_denial_rate numeric,
//     ADD COLUMN IF NOT EXISTS tent_kpi_grade   text,
//     ADD COLUMN IF NOT EXISTS tent_kpi_score   numeric;
//
// Until that runs the module still works — kpiSafeWrite() strips any column
// Supabase does not recognise and tells you which ones were skipped.
// ══════════════════════════════════════════════════════════════════════════

const KPI_BUILD = "levers-v3";   // bump when the KPI module changes; shown next to the KPI Metrics title

const KPI_LEVER_CATEGORIES = [
  "Credentialing / Enrollment",
  "Practice / Front Desk",
  "Coding / Documentation",
  "Payer Issue",
  "Patient Responsibility",
  "Timely Filing / Legacy",
  "Other"
];

function kpiNum(v) {
  if (v === null || v === undefined) return null;
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  const s = String(v).replace(/[$,%\s]/g, "");
  if (s === "" || s === "-" || s === "." || s === "-.") return null;
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : null;
}
function kpiMoney(n) {
  if (n == null || !Number.isFinite(n)) return "—";
  return (n < 0 ? "-" : "") + "$" + Math.round(Math.abs(n)).toLocaleString("en-US");
}
function kpiFix(n, d) {
  if (n == null || !Number.isFinite(n)) return "—";
  return n.toFixed(d == null ? 1 : d);
}
function kpiSigned(n, d, unit) {
  if (n == null || !Number.isFinite(n)) return "—";
  const dd = d == null ? 1 : d;
  const r = Number(n.toFixed(dd));
  return (r > 0 ? "+" : r < 0 ? "−" : "±") + Math.abs(r).toFixed(dd) + (unit || "");
}

function blankKpiLever() {
  return {
    id: "L" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    desc: "", category: "Payer Issue",
    ar90: "", total_ar: "", denied: "",
    include: true, note: ""
  };
}

// The whole engine. Give it whatever you know, it resolves the rest.
// onlyLeverIdx: when set, apply ONLY that lever — used to show each issue's
// individual impact without disturbing the real tentative position.
function kpiSolve(raw, onlyLeverIdx) {
  const N = kpiNum;
  let total = N(raw.total_ar);
  let adr   = N(raw.adr);
  let ar90d = N(raw.ar90_dollars);
  const dend = N(raw.denied_dollars);

  const mDso = N(raw.dso), mAr = N(raw.ar_over_90);
  const denial = N(raw.denial_rate);   // always entered by hand, from Power BI

  // Back-solve a missing dollar figure from a typed DSO / 90+ %.
  const back = {};
  if (total == null && mDso != null && adr != null)               { total = mDso * adr;        back.total_ar = true; }
  if (adr   == null && mDso != null && mDso > 0 && total != null) { adr   = total / mDso;      back.adr = true; }
  if (ar90d == null && mAr  != null && total != null)             { ar90d = mAr / 100 * total; back.ar90_dollars = true; }

  const autoDso = (total != null && adr   != null && adr   > 0) ? total / adr         : null;
  const autoAr  = (total != null && total > 0 && ar90d != null) ? ar90d / total * 100 : null;

  const cur = {
    total_ar: total, adr: adr, ar90_dollars: ar90d, denied_dollars: dend,
    implied_billed: (dend != null && denial != null && denial > 0) ? dend / (denial / 100) : null,
    dso:         mDso != null ? mDso : autoDso,
    ar_over_90:  mAr  != null ? mAr  : autoAr,
    denial_rate: denial
  };

  // ── Levers ──
  const levers = Array.isArray(raw.levers) ? raw.levers : [];
  let r90 = 0, rTot = 0, rDen = 0, used = 0;
  levers.forEach(function(l, i) {
    if (onlyLeverIdx != null) { if (i !== onlyLeverIdx) return; }
    else if (l.include === false) return;
    const a = Math.max(0, N(l.ar90)     || 0);
    const t = Math.max(0, N(l.total_ar) || 0);
    const d = Math.max(0, N(l.denied)   || 0);
    r90  += a;
    rTot += Math.max(t, a);     // 90+ removed always leaves Total AR as well
    rDen += d;
    if (a || t || d) used++;
  });

  const tTotal = total != null ? Math.max(0, total - rTot) : null;
  const tAr90d = ar90d != null ? Math.max(0, ar90d - r90)  : null;
  const tDend  = dend  != null ? Math.max(0, dend  - rDen) : null;

  // 90+ % moves with the ratio, so a manually typed % still scales correctly.
  const ratioC = (total != null && total > 0 && ar90d != null) ? ar90d / total : null;
  let tArPct = cur.ar_over_90;
  if (ratioC != null && tTotal != null && tAr90d != null) {
    const ratioT = tTotal > 0 ? Math.min(1, tAr90d / tTotal) : 0;
    tArPct = (mAr != null && ratioC > 0) ? mAr * (ratioT / ratioC) : ratioT * 100;
  }
  const tDso = (cur.dso != null && total != null && total > 0 && tTotal != null)
    ? cur.dso * (tTotal / total) : cur.dso;
  const tDenial = (denial != null && dend != null && dend > 0 && tDend != null)
    ? denial * (tDend / dend) : denial;

  const tent = {
    total_ar: tTotal, adr: adr, ar90_dollars: tAr90d, denied_dollars: tDend,
    dso: tDso, ar_over_90: tArPct, denial_rate: tDenial
  };

  const warn = [];
  if (onlyLeverIdx == null) {
    if (total != null && ar90d != null && ar90d > total)
      warn.push("90+ AR (" + kpiMoney(ar90d) + ") is larger than Total AR (" + kpiMoney(total) + ")");
    if (adr   != null && adr   <= 0) warn.push("ADR must be greater than zero to calculate DSO");
    if (total != null && total <= 0) warn.push("Total AR must be greater than zero to calculate 90+ AR %");
    if (mDso != null && autoDso != null && Math.abs(mDso - autoDso) >= 0.05)
      warn.push("Typed DSO " + kpiFix(mDso) + " does not match Total AR ÷ ADR = " + kpiFix(autoDso));
    if (mAr != null && autoAr != null && Math.abs(mAr - autoAr) >= 0.05)
      warn.push("Typed 90+ AR % " + kpiFix(mAr) + " does not match 90+ $ ÷ Total AR = " + kpiFix(autoAr));
    if (total == null && rTot > 0) warn.push("Enter Total AR so the lever AR adjustments can apply");
    if (ar90d == null && r90  > 0) warn.push("Enter the 90+ AR $ so the lever 90+ adjustments can apply");
    if (dend  == null && rDen > 0) warn.push("Enter Denied $ so the lever denial adjustments can apply");
    if (total != null && rTot > total)  warn.push("Out-of-scope AR (" + kpiMoney(rTot) + ") is more than Total AR");
    if (ar90d != null && r90  > ar90d)  warn.push("Out-of-scope 90+ (" + kpiMoney(r90) + ") is more than the 90+ balance");
    if (dend  != null && rDen > dend)   warn.push("Out-of-scope denials (" + kpiMoney(rDen) + ") are more than Denied $");
  }

  const gradesOf = function(x) {
    return {
      dso:  getKpiGrade("DSO", x.dso),
      ar:   getKpiGrade("AR", x.ar_over_90),
      den:  getKpiGrade("DENIAL", x.denial_rate),
      comp: calcKpiComposite(x.dso, x.ar_over_90, x.denial_rate)
    };
  };

  return {
    v: cur, tent: tent,
    auto: { dso: autoDso, ar: autoAr },
    manual: { dso: mDso != null, ar: mAr != null },
    back: back,
    removed: { ar90: r90, total: rTot, denied: rDen, count: used },
    grades: gradesOf(cur), gradesTent: gradesOf(tent),
    warn: warn
  };
}

// What one lever is worth on its own.
function kpiLeverImpact(raw, i) {
  const c = kpiSolve(raw, i);
  const parts = [];
  const d90 = (c.tent.ar_over_90  != null && c.v.ar_over_90  != null) ? c.tent.ar_over_90  - c.v.ar_over_90  : null;
  const dDs = (c.tent.dso         != null && c.v.dso         != null) ? c.tent.dso         - c.v.dso         : null;
  const dDn = (c.tent.denial_rate != null && c.v.denial_rate != null) ? c.tent.denial_rate - c.v.denial_rate : null;
  if (d90 != null && Math.abs(d90) >= 0.05) parts.push("90+ " + kpiSigned(d90, 1, " pts"));
  if (dDs != null && Math.abs(dDs) >= 0.05) parts.push("DSO " + kpiSigned(dDs, 1, " days"));
  if (dDn != null && Math.abs(dDn) >= 0.05) parts.push("Denial " + kpiSigned(dDn, 1, " pts"));
  return parts.join(" · ");
}

function kpiReadForm() {
  const g = function(id) { const el = document.getElementById(id); return el ? el.value : ""; };
  return {
    total_ar:       g("m-total-ar"),
    adr:            g("m-adr"),
    ar90_dollars:   g("m-ar90-dollars"),
    denied_dollars: g("m-denied-dollars"),
    dso:            g("m-dso"),
    ar_over_90:     g("m-ar"),
    denial_rate:    g("m-denial"),
    levers:         (metricsDraft && Array.isArray(metricsDraft.levers)) ? metricsDraft.levers : []
  };
}

function kpiBadge(isManual) {
  return isManual
    ? '<span style="font-size:8px;font-weight:800;color:#F59E0B;background:#F59E0B22;border-radius:4px;padding:1px 5px;letter-spacing:.05em;">MANUAL</span>'
    : '<span style="font-size:8px;font-weight:800;color:#5EEAD4;background:#14B8A622;border-radius:4px;padding:1px 5px;letter-spacing:.05em;">AUTO</span>';
}
function kpiPbiBadge() {
  return '<span style="font-size:8px;font-weight:800;color:#C4B5FD;background:#7C3AED33;border-radius:4px;padding:1px 5px;letter-spacing:.05em;">POWER BI</span>';
}

function kpiChip(g, score, big) {
  const col = (g && g.color) ? g.color : "#64748B";
  const grade = (g && g.grade) ? g.grade : "—";
  return '<span style="display:inline-flex;align-items:baseline;gap:5px;background:' + col + '22;border:1px solid ' + col + '66;color:' + col
    + ';border-radius:' + (big ? '10px' : '6px') + ';padding:' + (big ? '6px 14px' : '1px 7px')
    + ';font-weight:900;font-size:' + (big ? '24px' : '11px') + ';line-height:1.2;">'
    + grade + (score != null ? '<span style="font-size:' + (big ? '12px' : '9px') + ';font-weight:700;opacity:.85;">' + score.toFixed(1) + '</span>' : '')
  + '</span>';
}

function kpiTile(label, val, sub, color) {
  return '<div style="background:#0F172A;border:1px solid #1F2D3D;border-radius:8px;padding:8px 10px;min-width:0;">'
    + '<div style="font-size:9px;color:#64748B;font-weight:700;letter-spacing:.06em;text-transform:uppercase;">' + label + '</div>'
    + '<div style="font-size:13px;font-weight:800;color:' + (color || "#E2E8F0") + ';margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + val + '</div>'
    + (sub ? '<div style="font-size:9px;color:#475569;margin-top:2px;">' + sub + '</div>' : '')
  + '</div>';
}

function kpiDerivedStrip(c) {
  const tag = function(k) { return c.back[k] ? "back-solved" : "entered"; };
  return kpiTile("Total AR", kpiMoney(c.v.total_ar), c.v.total_ar != null ? tag("total_ar") : "needed for DSO")
    + kpiTile("ADR", kpiMoney(c.v.adr), c.v.adr != null ? tag("adr") : "needed for DSO")
    + kpiTile("90+ AR $", kpiMoney(c.v.ar90_dollars), c.v.ar90_dollars != null ? tag("ar90_dollars") : "needed for 90+ %", "#F59E0B")
    + kpiTile("Denied $", kpiMoney(c.v.denied_dollars), "drives lever denial %", "#EF4444")
    + kpiTile("Implied billed", kpiMoney(c.v.implied_billed), "Denied $ ÷ denial %");
}

// Current → Tentative headline.
function kpiHero(c) {
  const a = c.grades.comp, b = c.gradesTent.comp;
  const delta = (a.score != null && b.score != null) ? b.score - a.score : null;
  return '<div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;background:linear-gradient(135deg,#0C1422 0%,#101c2e 100%);border:1px solid #1E3A5F;border-radius:12px;padding:12px 16px;">'
    + '<div style="font-size:9px;color:#64748B;font-weight:800;letter-spacing:.1em;line-height:1.5;">KPI<br>GRADE</div>'
    + '<div style="text-align:center;"><div style="font-size:9px;color:#64748B;margin-bottom:4px;">CURRENT</div>' + kpiChip(a, a.score, true) + '</div>'
    + '<div style="font-size:22px;color:#475569;">→</div>'
    + '<div style="text-align:center;"><div style="font-size:9px;color:#64748B;margin-bottom:4px;">TENTATIVE</div>' + kpiChip(b, b.score, true) + '</div>'
    + '<div style="margin-left:auto;text-align:right;font-size:11px;line-height:1.6;">'
      + (delta != null
          ? '<div style="color:' + (delta > 0 ? '#10B981' : delta < 0 ? '#EF4444' : '#94A3B8') + ';font-weight:800;">' + kpiSigned(delta, 1, "") + ' composite</div>'
          : '<div style="color:#64748B;">Enter the metrics to compare</div>')
      + (c.removed.count
          ? '<div style="color:#94A3B8;">' + c.removed.count + ' lever' + (c.removed.count > 1 ? 's' : '') + ' excluded</div>'
          : '<div style="color:#475569;">No levers excluded yet</div>')
    + '</div>'
  + '</div>';
}

// Side-by-side current vs tentative for the three graded metrics.
function kpiCompareStrip(c) {
  const row = function(label, weight, curVal, curG, tentVal, tentG, delta, unit) {
    return '<div style="display:grid;grid-template-columns:1.1fr 1fr auto 1fr 0.9fr;gap:8px;align-items:center;padding:7px 0;border-top:1px solid #1E293B;font-size:11px;">'
      + '<div style="color:#94A3B8;font-weight:700;">' + label + '<span style="color:#475569;font-weight:400;"> · ' + weight + '</span></div>'
      + '<div style="text-align:right;color:#CBD5E1;">' + curVal + ' ' + kpiChip(curG, null, false) + '</div>'
      + '<div style="color:#475569;">→</div>'
      + '<div style="text-align:right;color:#E2E8F0;font-weight:700;">' + tentVal + ' ' + kpiChip(tentG, null, false) + '</div>'
      + '<div style="text-align:right;color:' + (delta == null ? '#475569' : (delta < 0 ? '#10B981' : delta > 0 ? '#EF4444' : '#94A3B8')) + ';font-weight:700;">'
        + (delta != null && Math.abs(delta) >= 0.05 ? kpiSigned(delta, 1, unit) : '—') + '</div>'
    + '</div>';
  };
  const d = function(a, b) { return (a != null && b != null) ? b - a : null; };
  return '<div style="background:#0F172A;border:1px solid #1F2D3D;border-radius:10px;padding:4px 12px 8px;">'
    + '<div style="display:grid;grid-template-columns:1.1fr 1fr auto 1fr 0.9fr;gap:8px;padding:8px 0 2px;font-size:9px;color:#64748B;font-weight:800;letter-spacing:.06em;text-transform:uppercase;">'
      + '<div>Metric</div><div style="text-align:right;">Current</div><div></div><div style="text-align:right;">Tentative</div><div style="text-align:right;">Change</div>'
    + '</div>'
    + row("DSO", "40%", kpiFix(c.v.dso), c.grades.dso, kpiFix(c.tent.dso), c.gradesTent.dso, d(c.v.dso, c.tent.dso), " days")
    + row("90+ AR", "40%", kpiFix(c.v.ar_over_90) + "%", c.grades.ar, kpiFix(c.tent.ar_over_90) + "%", c.gradesTent.ar, d(c.v.ar_over_90, c.tent.ar_over_90), " pts")
    + row("Denial", "20%", kpiFix(c.v.denial_rate) + "%", c.grades.den, kpiFix(c.tent.denial_rate) + "%", c.gradesTent.den, d(c.v.denial_rate, c.tent.denial_rate), " pts")
    + '<div style="display:grid;grid-template-columns:1.1fr 1fr auto 1fr 0.9fr;gap:8px;align-items:center;padding:8px 0 4px;border-top:1px solid #334155;font-size:11px;">'
      + '<div style="color:#F8FAFC;font-weight:800;">Composite</div>'
      + '<div style="text-align:right;">' + kpiChip(c.grades.comp, c.grades.comp.score, false) + '</div>'
      + '<div style="color:#475569;">→</div>'
      + '<div style="text-align:right;">' + kpiChip(c.gradesTent.comp, c.gradesTent.comp.score, false) + '</div>'
      + '<div></div>'
    + '</div>'
  + '</div>';
}

function kpiRemovedHTML(c) {
  if (!c.removed.count) return '<span style="color:#475569;">Nothing excluded yet — add the issues your research ruled out of scope.</span>';
  return 'Excluding <strong style="color:#E2E8F0;">' + c.removed.count + '</strong> issue' + (c.removed.count > 1 ? 's' : '')
    + ': <strong style="color:#5EEAD4;">' + kpiMoney(c.removed.total) + '</strong> AR'
    + ' (<strong style="color:#5EEAD4;">' + kpiMoney(c.removed.ar90) + '</strong> in 90+)'
    + (c.removed.denied ? ' · <strong style="color:#F59E0B;">' + kpiMoney(c.removed.denied) + '</strong> denied' : '');
}

function kpiWarnHTML(c) {
  if (!c.warn.length) return "";
  return '<div style="background:#7F1D1D33;border:1px solid #7F1D1D;border-radius:8px;padding:8px 12px;font-size:11px;color:#FCA5A5;line-height:1.6;">'
    + c.warn.map(function(w) { return "⚠ " + htmlSafe(w); }).join("<br>") + '</div>';
}

function kpiClearOverrides() {
  ["m-dso", "m-ar"].forEach(function(id) {
    const el = document.getElementById(id); if (el) el.value = "";
  });
  refreshMetricsPreview();
}

// ── Draft state ──────────────────────────────────────────────────────────
// Lever rows re-render the form, so the typed dollar/KPI values are captured
// into the draft first and seeded back — nothing is lost mid-entry.
function kpiCaptureDraft() {
  const g = function(id) { const el = document.getElementById(id); return el ? el.value : ""; };
  if (!metricsDraft) metricsDraft = { levers: [] };
  if (!document.getElementById("m-week")) return;
  metricsDraft.active         = true;
  metricsDraft.week_ending    = g("m-week");
  metricsDraft.bu             = g("m-bu");
  metricsDraft.total_ar       = g("m-total-ar");
  metricsDraft.adr            = g("m-adr");
  metricsDraft.ar90_dollars   = g("m-ar90-dollars");
  metricsDraft.denied_dollars = g("m-denied-dollars");
  metricsDraft.dso            = g("m-dso");
  metricsDraft.ar_over_90     = g("m-ar");
  metricsDraft.denial_rate    = g("m-denial");
  metricsDraft.notes          = g("m-notes");
}
function kpiAddLever() {
  kpiCaptureDraft();
  if (!metricsDraft) metricsDraft = { levers: [] };
  if (!Array.isArray(metricsDraft.levers)) metricsDraft.levers = [];
  metricsDraft.levers.push(blankKpiLever());
  renderMain();
}
function kpiRemoveLever(i) {
  kpiCaptureDraft();
  if (metricsDraft && Array.isArray(metricsDraft.levers)) metricsDraft.levers.splice(i, 1);
  renderMain();
}
function kpiToggleLever(i, on) {
  if (metricsDraft && metricsDraft.levers && metricsDraft.levers[i]) {
    metricsDraft.levers[i].include = !!on;
  }
  refreshMetricsPreview();
}
// Carry forward the out-of-scope issues from this BU's previous week.
function kpiCopyLastLevers() {
  kpiCaptureDraft();
  const week = metricsDraft ? metricsDraft.week_ending : "";
  const bu   = (metricsDraft && metricsDraft.bu ? metricsDraft.bu : "").trim().toLowerCase();
  const prev = metricsRecords.filter(function(r) {
    return String(r.id) !== String(metricsEditId)
      && r.week_ending < week
      && (r.bu || "").trim().toLowerCase() === bu
      && Array.isArray(r.levers) && r.levers.length;
  }).sort(function(a, b) { return b.week_ending.localeCompare(a.week_ending); })[0];

  if (!prev) return notify("No earlier week with levers for this BU", "err");
  if (!Array.isArray(metricsDraft.levers)) metricsDraft.levers = [];
  const have = new Set(metricsDraft.levers.map(function(l) { return (l.desc || "").trim().toLowerCase(); }));
  const sv = function(v) { return v == null ? "" : String(v); };
  let added = 0;
  prev.levers.forEach(function(l) {
    const k = (l.desc || "").trim().toLowerCase();
    if (k && have.has(k)) return;
    metricsDraft.levers.push(Object.assign(blankKpiLever(), {
      desc: l.desc || "", category: l.category || "Other",
      ar90: sv(l.ar90), total_ar: sv(l.total_ar), denied: sv(l.denied),
      include: l.include !== false, note: l.note || ""
    }));
    added++;
  });
  renderMain();
  notify(added
    ? added + " lever" + (added > 1 ? "s" : "") + " carried forward from " + formatMMDDYYYY(prev.week_ending) + " — refresh the amounts"
    : "Those levers are already listed", added ? undefined : "info");
}

// Saves, surviving a half-run (or not-yet-run) migration: any column Supabase
// rejects by name is dropped and the save retried, so the KPI row still lands.
async function kpiSafeWrite(id, row) {
  const OPTIONAL = {
    total_ar: "Total AR", adr: "ADR", ar90_dollars: "90+ AR $", denied_dollars: "Denied $",
    dso_manual: "DSO flag", ar_manual: "AR flag", levers: "Levers",
    tent_total_ar: "Tentative AR", tent_ar90_dollars: "Tentative 90+ $", tent_denied_dollars: "Tentative denied $",
    tent_dso: "Tentative DSO", tent_ar_over_90: "Tentative 90+ %", tent_denial_rate: "Tentative denial %",
    tent_kpi_grade: "Tentative grade", tent_kpi_score: "Tentative score"
  };
  const go = function(r) { return id ? sbPatch("kpi_metrics", "id=eq." + id, r) : sbPost("kpi_metrics", r); };
  const r = Object.assign({}, row);
  const skipped = [];
  for (let attempt = 0; attempt <= Object.keys(OPTIONAL).length; attempt++) {
    try {
      const out = await go(r);
      if (skipped.length) notify("Saved, but " + skipped.join(" / ") + " could not be stored — run the KPI migration SQL", "warn");
      return out;
    } catch (e) {
      const m = String((e && e.message) || "");
      const col = Object.keys(OPTIONAL).find(function(c) {
        return (c in r) && (m.indexOf("'" + c + "'") !== -1 || new RegExp("\\b" + c + "\\b").test(m));
      });
      if (!col) throw e;
      delete r[col];
      skipped.push(OPTIONAL[col]);
    }
  }
  throw new Error("Save failed after removing optional columns");
}
function buildMetrics() {
  const latest = metricsRecords[0];
  let out = '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px;">'
    +'<div style="display:flex;align-items:baseline;gap:8px;"><div style="font-size:20px;font-weight:800;color:#F8FAFC;">📐 KPI Metrics</div>'
      +'<span title="Build marker — confirms which version is loaded" style="font-size:9px;font-weight:800;color:#5EEAD4;background:#14B8A622;border:1px solid #14B8A655;border-radius:4px;padding:2px 6px;letter-spacing:.05em;">'+KPI_BUILD+'</span></div>'
    +'<div style="display:flex;gap:8px;">'
      +'<button onclick="metricsView=\'table\';renderMain()" style="padding:8px 14px;border-radius:8px;font-size:12px;font-weight:700;cursor:pointer;'+(metricsView==="table"?'background:#3B82F6;border:1px solid #3B82F6;color:#fff;':'background:#0F172A;border:1px solid #334155;color:#64748B;')+'">📋 Table</button>'
      +'<button onclick="metricsView=\'trend\';renderMain()" style="padding:8px 14px;border-radius:8px;font-size:12px;font-weight:700;cursor:pointer;'+(metricsView==="trend"?'background:#8B5CF6;border:1px solid #8B5CF6;color:#fff;':'background:#0F172A;border:1px solid #334155;color:#64748B;')+'">📈 Trend</button>'
      +'<div style="display:flex;align-items:stretch;border:1px solid #14B8A6;border-radius:8px;overflow:hidden;" title="Download a Word report (current vs tentative) for managers">'
        +'<select onchange="kpiWordRange=this.value" style="background:#0F172A;border:none;border-right:1px solid #14B8A655;color:#5EEAD4;font-size:11px;font-weight:700;padding:0 6px;cursor:pointer;outline:none;">'
          +[["1","Latest week"],["4","Last 4 weeks"],["12","Last 12 weeks"],["all","All weeks"]].map(function(o){return '<option value="'+o[0]+'"'+(kpiWordRange===o[0]?' selected':'')+'>'+o[1]+'</option>';}).join("")
        +'</select>'
        +'<button onclick="runKpiWordDownload()" style="background:#14B8A622;border:none;padding:8px 12px;color:#5EEAD4;font-size:12px;font-weight:700;cursor:pointer;">⬇ Word</button>'
      +'</div>'
      +'<button onclick="openMetricsNew()" style="background:#3B82F6;border:none;border-radius:8px;padding:9px 14px;color:#fff;font-size:12px;font-weight:700;cursor:pointer;">+ Log Week</button>'
    +'</div>'
  +'</div>';

  // Latest week summary cards
  if(latest) {
    const dsoG  = getKpiGrade("DSO",    latest.dso);
    const arG   = getKpiGrade("AR",     latest.ar_over_90);
    const denG  = getKpiGrade("DENIAL", latest.denial_rate);
    const kpiG  = calcKpiComposite(latest.dso, latest.ar_over_90, latest.denial_rate);
    out += '<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:16px;">'
      +mCard("DSO", latest.dso+" days", dsoG.grade, dsoG.color, "Week of "+formatMMDDYYYY(latest.week_ending))
      +mCard("AR >90%", latest.ar_over_90+"%", arG.grade, arG.color, "")
      +mCard("Denial Rate", latest.denial_rate+"%", denG.grade, denG.color, "Last 30 days")
      +mCard("KPI Grade", kpiG.grade, kpiG.grade, kpiG.color, "DSO 40% · AR 40% · Denial 20%")
    +'</div>';

    // Current → tentative, when this week carries levers
    if(latest.tent_kpi_grade && Array.isArray(latest.levers) && latest.levers.length) {
      const tG = { grade: latest.tent_kpi_grade, color: calcKpiComposite(latest.tent_dso, latest.tent_ar_over_90, latest.tent_denial_rate).color, score: latest.tent_kpi_score };
      const diff = (latest.kpi_score != null && latest.tent_kpi_score != null) ? latest.tent_kpi_score - latest.kpi_score : null;
      const inc = latest.levers.filter(function(l){ return l.include !== false; }).length;
      out += '<div class="card" style="padding:12px 16px;margin-bottom:12px;display:flex;align-items:center;gap:14px;flex-wrap:wrap;">'
        +'<div style="font-size:9px;color:#64748B;font-weight:800;letter-spacing:.1em;line-height:1.5;">AFTER<br>LEVERS</div>'
        +'<div style="text-align:center;"><div style="font-size:9px;color:#64748B;margin-bottom:4px;">CURRENT</div>'+kpiChip(kpiG, kpiG.score, true)+'</div>'
        +'<div style="font-size:22px;color:#475569;">→</div>'
        +'<div style="text-align:center;"><div style="font-size:9px;color:#64748B;margin-bottom:4px;">TENTATIVE</div>'+kpiChip(tG, tG.score, true)+'</div>'
        +'<div style="margin-left:auto;text-align:right;font-size:11px;line-height:1.6;">'
          +(diff!=null?'<div style="color:'+(diff>0?'#10B981':diff<0?'#EF4444':'#94A3B8')+';font-weight:800;">'+kpiSigned(diff,1,"")+' composite</div>':'')
          +'<div style="color:#94A3B8;">'+inc+' lever'+(inc!==1?'s':'')+' excluded</div>'
          +'<div style="color:#64748B;font-size:10px;">DSO '+kpiFix(latest.tent_dso)+' · 90+ '+kpiFix(latest.tent_ar_over_90)+'% · Den '+kpiFix(latest.tent_denial_rate)+'%</div>'
        +'</div>'
      +'</div>';
    }

    // Dollar context behind this week's grades
    if(latest.total_ar != null || latest.adr != null || latest.ar90_dollars != null || latest.denied_dollars != null) {
      out += '<div class="card" style="padding:10px 14px;margin-bottom:12px;">'
        +'<div style="font-size:9px;color:#64748B;font-weight:700;letter-spacing:.08em;text-transform:uppercase;margin-bottom:8px;">💵 Dollars behind these grades</div>'
        +'<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;">'
          +kpiTile("Total AR", kpiMoney(latest.total_ar), "balance")
          +kpiTile("ADR", kpiMoney(latest.adr), "avg daily revenue")
          +kpiTile("90+ AR $", kpiMoney(latest.ar90_dollars), "aged balance", "#F59E0B")
          +kpiTile("Denied $", kpiMoney(latest.denied_dollars), "context only", "#EF4444")
        +'</div></div>';
    }

    // Escalation flags
    const flags = [];
    if(dsoG.grade==="D"||dsoG.grade==="F") flags.push({ label:"DSO", grade:dsoG.grade, color:dsoG.color });
    if(arG.grade==="D"||arG.grade==="F")   flags.push({ label:"AR >90%", grade:arG.grade, color:arG.color });
    if(denG.grade==="D"||denG.grade==="F") flags.push({ label:"Denial Rate", grade:denG.grade, color:denG.color });
    if(flags.length) {
      out += '<div class="card" style="border-left:3px solid #EF4444;margin-bottom:12px;padding:12px 16px;">'
        +'<div style="font-size:11px;font-weight:700;color:#EF4444;margin-bottom:8px;">🔴 ESCALATED — Requires Attention</div>'
        +'<div style="display:flex;gap:10px;flex-wrap:wrap;">'
        +flags.map(f=>'<span style="background:#EF444422;border:1px solid #EF444444;border-radius:6px;padding:4px 10px;font-size:11px;color:'+f.color+';font-weight:700;">'+f.label+' — '+f.grade+'</span>').join("")
        +'</div></div>';
    } else if(kpiG.grade==="C") {
      out += '<div class="card" style="border-left:3px solid #F59E0B;margin-bottom:12px;padding:12px 16px;font-size:11px;color:#F59E0B;font-weight:700;">🟡 APPROACHING ESCALATION — Monitor Closely</div>';
    } else {
      out += '<div class="card" style="border-left:3px solid #10B981;margin-bottom:12px;padding:12px 16px;font-size:11px;color:#10B981;font-weight:700;">✅ All KPIs on track this week</div>';
    }
  }

  // Log form
  if(metricsFormOpen) out += buildMetricsForm();

  // Grading reference legend
  out += '<div class="card" style="margin-bottom:12px;padding:12px 16px;">'
    +'<div class="ctitle">Grading Reference (per Power BI Data Dictionary)</div>'
    +'<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px;font-size:10px;">'
    +gradeLegend("DSO (Days)", [["≥50","F","#EF4444"],["≥40","D","#F97316"],["≥35","C","#F59E0B"],["≥30","B","#3B82F6"],["≥25","A","#10B981"],["<25","A+","#34D399"]])
    +gradeLegend("AR >90% (%)", [["≥30%","F","#EF4444"],["≥20%","D","#F97316"],["≥15%","C","#F59E0B"],["≥10%","B","#3B82F6"],["≥5%","A","#10B981"],["<5%","A+","#34D399"]])
    +gradeLegend("Denial Rate (%)", [["≥15%","F","#EF4444"],["≥10%","D","#F97316"],["≥6%","C","#F59E0B"],["≥3%","B","#3B82F6"],["≥2%","A","#10B981"],["<2%","A+","#34D399"]])
    +'</div>'
    +'<div style="font-size:9px;color:#475569;margin-top:8px;border-top:1px solid #1E293B;padding-top:6px;">KPI composite = DSO (40%) + AR >90% (40%) + Denial Rate (20%). Escalated = D or F. Approaching = C.</div>'
  +'</div>';

  // Smart Assist panel
  out += buildMetricsAssist();

  if(metricsView === "trend") {
    out += '<div class="card" style="margin-bottom:12px;">'
      +'<div class="ctitle">KPI Trend — Last 12 Weeks</div>'
      +'<div style="position:relative;height:260px;"><canvas id="chart-metrics-trend"></canvas></div>'
    +'</div>';
  }

  // History table
  if(metricsView === "table") {
    if(!metricsRecords.length) {
      out += '<div class="card"><div class="empty" style="padding:32px 0;">No data yet — log your first week above 📐</div></div>';
    } else {
      out += '<div class="card" style="padding:0;overflow:hidden;">'
        +'<div style="overflow-x:auto;">'
        +'<table style="width:100%;border-collapse:collapse;font-size:11px;">'
        +'<thead><tr style="background:#0F172A;border-bottom:1px solid #334155;">'
        +'<th style="padding:10px 12px;text-align:left;color:#64748B;font-weight:700;white-space:nowrap;">Week Ending</th>'
        +'<th style="padding:10px 12px;text-align:right;color:#64748B;font-weight:700;white-space:nowrap;">AR Dollars</th>'
        +'<th style="padding:10px 12px;text-align:center;color:#64748B;font-weight:700;">DSO</th>'
        +'<th style="padding:10px 12px;text-align:center;color:#64748B;font-weight:700;">DSO Grade</th>'
        +'<th style="padding:10px 12px;text-align:center;color:#64748B;font-weight:700;">AR >90%</th>'
        +'<th style="padding:10px 12px;text-align:center;color:#64748B;font-weight:700;">AR Grade</th>'
        +'<th style="padding:10px 12px;text-align:center;color:#64748B;font-weight:700;">Denial Rate</th>'
        +'<th style="padding:10px 12px;text-align:center;color:#64748B;font-weight:700;">Denial Grade</th>'
        +'<th style="padding:10px 12px;text-align:center;color:#64748B;font-weight:700;">KPI Grade</th>'
        +'<th style="padding:10px 12px;text-align:center;color:#64748B;font-weight:700;">Tentative</th>'
        +'<th style="padding:10px 12px;text-align:center;color:#64748B;font-weight:700;">Notes</th>'
        +'<th style="padding:10px 12px;text-align:center;color:#64748B;font-weight:700;"></th>'
        +'</tr></thead><tbody>';
      metricsRecords.forEach((r,i) => {
        const dsoG = getKpiGrade("DSO", r.dso);
        const arG  = getKpiGrade("AR",  r.ar_over_90);
        const denG = getKpiGrade("DENIAL", r.denial_rate);
        const kpiG = calcKpiComposite(r.dso, r.ar_over_90, r.denial_rate);
        const rowBg = i%2===0 ? "#1E293B" : "#162032";
        out += '<tr style="background:'+rowBg+';border-bottom:1px solid #0F172A;">'
          +'<td style="padding:9px 12px;color:#E2E8F0;white-space:nowrap;font-weight:600;">'+formatMMDDYYYY(r.week_ending)+'</td>'
          +'<td style="padding:9px 12px;text-align:right;white-space:nowrap;font-size:10px;color:#94A3B8;line-height:1.5;">'
            +((r.total_ar!=null||r.ar90_dollars!=null||r.denied_dollars!=null)
              ? 'AR '+kpiMoney(r.total_ar)+'<br>90+ '+kpiMoney(r.ar90_dollars)+'<br>Den '+kpiMoney(r.denied_dollars)
              : '<span style="color:#475569;">—</span>')
          +'</td>'
          +'<td style="padding:9px 12px;text-align:center;color:#E2E8F0;">'+r.dso+'</td>'
          +'<td style="padding:9px 12px;text-align:center;"><span style="background:'+dsoG.color+'22;color:'+dsoG.color+';border-radius:5px;padding:2px 8px;font-weight:800;">'+dsoG.grade+'</span></td>'
          +'<td style="padding:9px 12px;text-align:center;color:#E2E8F0;">'+r.ar_over_90+'%</td>'
          +'<td style="padding:9px 12px;text-align:center;"><span style="background:'+arG.color+'22;color:'+arG.color+';border-radius:5px;padding:2px 8px;font-weight:800;">'+arG.grade+'</span></td>'
          +'<td style="padding:9px 12px;text-align:center;color:#E2E8F0;">'+r.denial_rate+'%</td>'
          +'<td style="padding:9px 12px;text-align:center;"><span style="background:'+denG.color+'22;color:'+denG.color+';border-radius:5px;padding:2px 8px;font-weight:800;">'+denG.grade+'</span></td>'
          +'<td style="padding:9px 12px;text-align:center;"><span style="background:'+kpiG.color+'22;color:'+kpiG.color+';border-radius:5px;padding:2px 10px;font-size:13px;font-weight:900;">'+kpiG.grade+'</span></td>'
          +'<td style="padding:9px 12px;text-align:center;">'
            +(r.tent_kpi_grade
              ? (function(){ var tc=calcKpiComposite(r.tent_dso,r.tent_ar_over_90,r.tent_denial_rate);
                  return '<span style="background:'+tc.color+'22;color:'+tc.color+';border-radius:5px;padding:2px 10px;font-size:13px;font-weight:900;">'+r.tent_kpi_grade+'</span>'
                    +(Array.isArray(r.levers)&&r.levers.length?'<div style="font-size:9px;color:#5EEAD4;margin-top:2px;">'+r.levers.filter(function(l){return l.include!==false;}).length+' lever'+(r.levers.filter(function(l){return l.include!==false;}).length!==1?'s':'')+'</div>':''); })()
              : '<span style="color:#475569;">—</span>')
          +'</td>'
          +'<td style="padding:9px 12px;color:#94A3B8;max-width:160px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="'+(r.notes||"")+'">'+((r.notes||"").substring(0,40)+(r.notes&&r.notes.length>40?"…":""))+'</td>'
          +'<td style="padding:9px 12px;text-align:center;white-space:nowrap;">'
            +'<button onclick="openMetricsEdit(\''+r.id+'\')" style="background:none;border:none;color:#3B82F6;cursor:pointer;font-size:13px;padding:2px 6px;" title="Edit">✏️</button>'
            +'<button onclick="deleteMetricsRecord(\''+r.id+'\')" style="background:none;border:none;color:#EF4444;cursor:pointer;font-size:13px;padding:2px 6px;" title="Delete">🗑</button>'
          +'</td>'
        +'</tr>';
      });
      out += '</tbody></table></div></div>';
    }
  }

  return out;
}

function mCard(label, value, grade, color, sub) {
  return '<div class="scard" style="border-left:3px solid '+color+';">'
    +'<div class="sl">'+label+'</div>'
    +'<div style="display:flex;align-items:baseline;gap:6px;margin:4px 0;">'
      +'<div style="font-size:18px;font-weight:800;color:#E2E8F0;">'+value+'</div>'
      +'<div style="font-size:14px;font-weight:900;color:'+color+';">'+grade+'</div>'
    +'</div>'
    +'<div class="ss">'+sub+'</div>'
  +'</div>';
}

// ── KPI WORD EXPORT ───────────────────────────────────────────────────────
// Manager-ready .docx: title band, grade scorecard, key takeaways, current vs
// tentative comparison, levers, week-by-week trend and grading reference.
// Real Word styles (Heading 1/2 → navigation pane), header + page X of Y footer.
async function runKpiWordDownload() {
  if (!metricsRecords.length) return notify("No KPI weeks logged yet", "err");
  if (typeof JSZip === "undefined") return notify("Document library not loaded yet — refresh and retry", "err");

  const N = function(v) { if (v == null || v === "") return null; const n = Number(v); return Number.isFinite(n) ? n : null; };

  // Weeks in range (records are week_ending desc; one week can hold several BUs)
  const weeks = [];
  metricsRecords.forEach(function(r) { if (weeks.indexOf(r.week_ending) === -1) weeks.push(r.week_ending); });
  const keep = kpiWordRange === "all" ? weeks : weeks.slice(0, parseInt(kpiWordRange, 10) || 1);
  const recs = metricsRecords.filter(function(r) { return keep.indexOf(r.week_ending) !== -1; });
  const latestWeek = keep[0];
  const latestRecs = recs.filter(function(r) { return r.week_ending === latestWeek; });
  const bus = [];
  recs.forEach(function(r) { if (r.bu && bus.indexOf(r.bu) === -1) bus.push(r.bu); });

  notify("Building Word document…");

  // ── Palette (print-safe: dark text on light tints) ──────────────────
  const INK = "1E293B", MUTED = "64748B", NAVY = "0F172A", TEAL = "0D9488", LINE = "CBD5E1", BAND = "F1F5F9";
  const GRADE_INK  = { "A+": "047857", A: "047857", B: "1D4ED8", C: "B45309", D: "C2410C", F: "B91C1C", "—": MUTED };
  const GRADE_TINT = { "A+": "D1FAE5", A: "DCFCE7", B: "DBEAFE", C: "FEF3C7", D: "FFEDD5", F: "FEE2E2", "—": "F1F5F9" };
  const gInk  = function(gr) { return GRADE_INK[gr]  || MUTED; };
  const gTint = function(gr) { return GRADE_TINT[gr] || "F1F5F9"; };
  const W = 10800; // usable width (twips) — Letter portrait, 0.75" margins

  // ── XML builders ─────────────────────────────────────────────────────
  function x(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&apos;");
  }
  function run(text, o) {
    o = o || {};
    const rPr = '<w:rPr><w:noProof/>' + (o.bold ? "<w:b/>" : "") + (o.italic ? "<w:i/>" : "") + (o.caps ? "<w:caps/>" : "")
      + (o.color ? '<w:color w:val="' + o.color + '"/>' : "")
      + (o.spacing ? '<w:spacing w:val="' + o.spacing + '"/>' : "")
      + (o.size ? '<w:sz w:val="' + Math.round(o.size * 2) + '"/><w:szCs w:val="' + Math.round(o.size * 2) + '"/>' : "") + '</w:rPr>';
    return String(text == null ? "" : text).split(/\r?\n/).map(function(line, i) {
      return (i ? "<w:r><w:br/></w:r>" : "") + '<w:r>' + rPr + '<w:t xml:space="preserve">' + x(line) + '</w:t></w:r>';
    }).join("");
  }
  // p(text | [[text, runOpts]...], paraOpts)
  function p(content, o) {
    o = o || {};
    const runs = Array.isArray(content) ? content.map(function(c) { return run(c[0], c[1]); }).join("") : run(content, o);
    return '<w:p><w:pPr>'
      + (o.style ? '<w:pStyle w:val="' + o.style + '"/>' : "")
      + (o.keepNext ? "<w:keepNext/>" : "")
      + (o.before != null || o.after != null || o.line ? '<w:spacing w:before="' + (o.before || 0) + '" w:after="' + (o.after == null ? 0 : o.after) + '"' + (o.line ? ' w:line="' + o.line + '" w:lineRule="auto"' : '') + '/>' : "")
      + (o.indent ? '<w:ind w:left="' + o.indent + '" w:hanging="' + (o.hanging || 0) + '"/>' : "")
      + (o.align ? '<w:jc w:val="' + o.align + '"/>' : "")
      + '</w:pPr>' + runs + '</w:p>';
  }
  const gap = function(after) { return p("", { after: after == null ? 120 : after, size: 4 }); };
  const H1 = function(t) { return p(t, { style: "Heading1" }); };
  const H2 = function(t) { return p(t, { style: "Heading2" }); };
  const bullet = function(runs) { return p([["•", { color: TEAL, bold: true }], ["\t", {}]].concat(runs), { indent: 360, hanging: 240, after: 70 }); };

  function borders(color, sz, sides) {
    return '<w:tblBorders>' + (sides || ["top", "left", "bottom", "right", "insideH", "insideV"]).map(function(s) {
      return '<w:' + s + ' w:val="' + (color ? "single" : "nil") + '" w:sz="' + (sz || 4) + '" w:space="0" w:color="' + (color || "auto") + '"/>';
    }).join("") + '</w:tblBorders>';
  }
  // c: string | { t | runs, bold, color, fill, align, size, left (border colour), span }
  function tc(c, w, o) {
    o = o || {};
    if (c == null || typeof c !== "object") c = { t: c };
    const mar = o.pad || 80;
    const content = c.paras ? c.paras.join("")
      : p(c.runs || [[c.t == null ? "—" : c.t, { bold: c.bold, color: c.color || INK, size: c.size || o.size || 9 }]],
          { align: c.align, after: 0, keepNext: o.keepNext });
    return '<w:tc><w:tcPr><w:tcW w:w="' + w + '" w:type="dxa"/>'
      + (c.span ? '<w:gridSpan w:val="' + c.span + '"/>' : "")
      + (c.left ? '<w:tcBorders><w:left w:val="single" w:sz="36" w:space="0" w:color="' + c.left + '"/></w:tcBorders>' : "")
      + (c.fill ? '<w:shd w:val="clear" w:color="auto" w:fill="' + c.fill + '"/>' : "")
      + '<w:tcMar><w:top w:w="' + mar + '" w:type="dxa"/><w:bottom w:w="' + mar + '" w:type="dxa"/><w:left w:w="110" w:type="dxa"/><w:right w:w="110" w:type="dxa"/></w:tcMar>'
      + '<w:vAlign w:val="center"/></w:tcPr>' + content + '</w:tc>';
  }
  function grid(widths) { return '<w:tblGrid>' + widths.map(function(w) { return '<w:gridCol w:w="' + w + '"/>'; }).join("") + '</w:tblGrid>'; }
  function tblOpen(widths, bdr) {
    const total = widths.reduce(function(a, b) { return a + b; }, 0);
    return '<w:tbl><w:tblPr><w:tblW w:w="' + total + '" w:type="dxa"/>' + bdr + '<w:tblLayout w:type="fixed"/>'
      + '<w:tblCellMar><w:left w:w="0" w:type="dxa"/><w:right w:w="0" w:type="dxa"/></w:tblCellMar></w:tblPr>' + grid(widths);
  }
  // Data table: navy header, zebra rows, light horizontal rules only
  function table(headers, rows, widths, aligns) {
    aligns = aligns || [];
    const bdr = '<w:tblBorders><w:top w:val="single" w:sz="4" w:space="0" w:color="' + NAVY + '"/><w:left w:val="nil"/>'
      + '<w:bottom w:val="single" w:sz="8" w:space="0" w:color="' + NAVY + '"/><w:right w:val="nil"/>'
      + '<w:insideH w:val="single" w:sz="4" w:space="0" w:color="E2E8F0"/><w:insideV w:val="nil"/></w:tblBorders>';
    let out = tblOpen(widths, bdr)
      + '<w:tr><w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>'
      + headers.map(function(h, i) { return tc({ t: h, bold: true, color: "FFFFFF", fill: NAVY, align: aligns[i] || "left", size: 8.5 }, widths[i], { pad: 90, keepNext: true }); }).join("") + '</w:tr>';
    const together = rows.length <= 8;   // short tables never split across pages
    rows.forEach(function(r, ri) {
      out += '<w:tr><w:trPr><w:cantSplit/></w:trPr>' + r.map(function(c, i) {
        if (c == null || typeof c !== "object") c = { t: c };
        c = Object.assign({ align: aligns[i] }, c);
        if (!c.fill && ri % 2 === 1) c.fill = "F8FAFC";
        return tc(c, widths[i], { keepNext: together && ri < rows.length - 1 });
      }).join("") + '</w:tr>';
    });
    return out + '</w:tbl>' + gap(160);
  }
  // Grade chip cell: tinted fill, dark grade-coloured bold text
  function chip(gr, extra, o) {
    o = o || {};
    return { runs: [[gr, { bold: true, color: gInk(gr), size: o.size || 9.5 }]].concat(extra ? [["  " + extra, { color: gInk(gr), size: 8.5 }]] : []),
             fill: gTint(gr), align: "center" };
  }
  // A full-width callout box with a coloured left bar
  function callout(runs, ink, tint) {
    return tblOpen([W], borders(null)) + '<w:tr>' + tc({ runs: runs, fill: tint, left: ink }, W, { pad: 110 }) + '</w:tr></w:tbl>' + gap(140);
  }

  const pct = function(v) { return v == null ? "—" : kpiFix(v) + "%"; };
  const fx  = function(v) { return v == null ? "—" : kpiFix(v); };
  const levOf = function(r) { return Array.isArray(r.levers) ? r.levers : []; };
  const hasTent = function(r) { return !!(r.tent_kpi_grade && levOf(r).length); };
  const deltaCell = function(a, b, unit) {
    if (a == null || b == null) return { t: "—", color: MUTED };
    const d = b - a;
    if (Math.abs(d) < 0.05) return { t: "no change", color: MUTED };
    return { t: (d < 0 ? "▼ " : "▲ ") + kpiSigned(d, 1, unit), bold: true, color: d < 0 ? "047857" : "B91C1C" };
  };

  function leverTotals(r) {
    const t = { ar90: 0, total: 0, den: 0, on: 0, off: 0 };
    levOf(r).forEach(function(l) {
      const a90 = N(l.ar90), at = N(l.total_ar) != null ? N(l.total_ar) : a90, dn = N(l.denied);
      if (l.include !== false) { t.on++; t.ar90 += a90 || 0; t.total += at || 0; t.den += dn || 0; } else t.off++;
    });
    return t;
  }

  function leverTable(r) {
    const tot = leverTotals(r);
    const rows = levOf(r).map(function(l) {
      const on = l.include !== false, mute = on ? INK : "94A3B8";
      const a90 = N(l.ar90), at = N(l.total_ar) != null ? N(l.total_ar) : a90, dn = N(l.denied);
      return [
        on ? { t: "Included", bold: true, color: "047857", fill: "ECFDF5", size: 8 } : { t: "Excluded", color: "94A3B8", size: 8 },
        { runs: [[l.desc || "(no description)", { bold: on, color: mute, size: 9 }]] },
        { t: l.category || "Other", color: mute },
        { t: a90 ? kpiMoney(a90) : "—", color: mute },
        { t: at ? kpiMoney(at) : "—", color: mute },
        { t: dn ? kpiMoney(dn) : "—", color: mute },
        { t: l.note || "", color: on ? "475569" : "94A3B8", size: 8.5 }
      ];
    });
    const tf = { fill: "E2E8F0", bold: true };
    rows.push([Object.assign({ t: "" }, tf), Object.assign({ t: "Total removed (" + tot.on + " included)" }, tf), Object.assign({ t: "" }, tf),
      Object.assign({ t: kpiMoney(tot.ar90) }, tf), Object.assign({ t: kpiMoney(tot.total) }, tf), Object.assign({ t: kpiMoney(tot.den) }, tf), Object.assign({ t: "" }, tf)]);
    return table(["Status", "Issue", "Category", "90+ AR $", "Total AR $", "Denied $", "Evidence / note"], rows,
      [950, 2650, 1450, 1150, 1150, 1050, 2400], ["center", "left", "left", "right", "right", "right", "left"]);
  }

  // Scorecard: 5 tiles across the page
  function scorecard(cur, tent, t, vals) {
    const tw = W / 5;
    const tile = function(label, big, gr, sub) {
      return tc({ fill: gTint(gr), paras: [
        p(label, { caps: true, bold: true, size: 7.5, color: MUTED, spacing: 10, after: 40, align: "center" }),
        p([[big, { bold: true, size: 20, color: gInk(gr) }]], { after: 20, align: "center" }),
        p(sub, { size: 8, color: "475569", align: "center" })
      ] }, tw, { pad: 120 });
    };
    const spacerB = '<w:tblBorders><w:top w:val="nil"/><w:left w:val="nil"/><w:bottom w:val="nil"/><w:right w:val="nil"/>'
      + '<w:insideH w:val="nil"/><w:insideV w:val="single" w:sz="24" w:space="0" w:color="FFFFFF"/></w:tblBorders>';
    return tblOpen([tw, tw, tw, tw, tw], spacerB) + '<w:tr><w:trPr><w:cantSplit/></w:trPr>'
      + tile("KPI grade", cur.grade, cur.grade, cur.score != null ? "Score " + cur.score.toFixed(1) + " / 5" : "")
      + tile("Tentative", t ? tent.grade : "—", t ? tent.grade : "—",
             t && tent.score != null ? "Score " + tent.score.toFixed(1) + " / 5" + (cur.score != null ? "  (" + kpiSigned(tent.score - cur.score, 1, "") + ")" : "") : "No levers applied")
      + tile("DSO · 40%", fx(vals.dso), vals.dG.grade, "Grade " + vals.dG.grade + (t ? " → " + vals.tdG.grade + " tentative" : ""))
      + tile("AR >90 · 40%", pct(vals.ar), vals.aG.grade, "Grade " + vals.aG.grade + (t ? " → " + vals.taG.grade + " tentative" : ""))
      + tile("Denial · 20%", pct(vals.den), vals.nG.grade, "Grade " + vals.nG.grade + (t ? " → " + vals.tnG.grade + " tentative" : ""))
      + '</w:tr></w:tbl>' + gap(160);
  }

  // ── Body ─────────────────────────────────────────────────────────────
  let body = "";
  const rangeLbl = keep.length === 1 ? "Week ending " + formatMMDDYYYY(latestWeek)
    : formatMMDDYYYY(keep[keep.length - 1]) + " – " + formatMMDDYYYY(latestWeek) + "  ·  " + keep.length + " weeks";
  const genLbl = new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

  // Title band
  body += tblOpen([W], borders(null)) + '<w:tr>' + tc({ fill: NAVY, paras: [
      p([["KPI METRICS REPORT", { bold: true, size: 8, color: "5EEAD4", spacing: 30 }]], { after: 60 }),
      p([["Revenue Cycle Performance", { bold: true, size: 22, color: "FFFFFF" }]], { after: 40 }),
      p([["Current vs tentative grade" + (bus.length ? "  ·  " + bus.join(", ") : ""), { size: 10.5, color: "CBD5E1" }]], { after: 0 })
    ] }, W, { pad: 260 }) + '</w:tr>'
    + '<w:tr>' + tc({ fill: "E2E8F0", runs: [["Period  ", { bold: true, size: 8.5, color: MUTED }], [rangeLbl, { size: 8.5, color: INK }],
        ["          Prepared  ", { bold: true, size: 8.5, color: MUTED }], [genLbl, { size: 8.5, color: INK }]] }, W, { pad: 90 }) + '</w:tr>'
    + '</w:tbl>' + gap(200);

  let sec = 1;
  latestRecs.forEach(function(r) {
    const dso = N(r.dso), ar = N(r.ar_over_90), den = N(r.denial_rate);
    const tD = N(r.tent_dso), tA = N(r.tent_ar_over_90), tN = N(r.tent_denial_rate);
    const v = { dso: dso, ar: ar, den: den,
      dG: getKpiGrade("DSO", dso), aG: getKpiGrade("AR", ar), nG: getKpiGrade("DENIAL", den),
      tdG: getKpiGrade("DSO", tD), taG: getKpiGrade("AR", tA), tnG: getKpiGrade("DENIAL", tN) };
    const cG = calcKpiComposite(dso, ar, den), tcG = calcKpiComposite(tD, tA, tN);
    const t = hasTent(r), tot = leverTotals(r);

    body += H1(sec++ + ".  Week Ending " + formatMMDDYYYY(r.week_ending) + (r.bu ? "  —  " + r.bu : ""));
    body += scorecard(cG, tcG, t, v);

    // Status callout
    const esc = [["DSO", v.dG, fx(dso) + " days"], ["AR >90%", v.aG, pct(ar)], ["Denial rate", v.nG, pct(den)]]
      .filter(function(e) { return e[1].grade === "D" || e[1].grade === "F"; });
    if (esc.length) body += callout([["ESCALATED  ", { bold: true, size: 9.5, color: "B91C1C", spacing: 10 }],
        [esc.map(function(e) { return e[0] + " at " + e[2] + " (" + e[1].grade + ")"; }).join("  ·  ") + " — requires attention", { size: 9.5, color: "7F1D1D" }]], "DC2626", "FEF2F2");
    else if (cG.grade === "C") body += callout([["APPROACHING ESCALATION  ", { bold: true, size: 9.5, color: "B45309", spacing: 10 }], ["Composite at C — monitor closely", { size: 9.5, color: "78350F" }]], "F59E0B", "FFFBEB");
    else body += callout([["ON TRACK  ", { bold: true, size: 9.5, color: "047857", spacing: 10 }], ["All KPIs within target this week", { size: 9.5, color: "064E3B" }]], "10B981", "ECFDF5");

    // Key takeaways (auto-generated)
    body += H2("Key takeaways");
    if (t && cG.score != null && tcG.score != null) {
      body += bullet([["Composite is ", {}], [cG.grade + " (" + cG.score.toFixed(1) + "/5)", { bold: true, color: gInk(cG.grade) }],
        [". Removing " + kpiMoney(tot.total) + " of out-of-scope AR across " + tot.on + " lever" + (tot.on !== 1 ? "s" : "") + " moves it to ", {}],
        [tcG.grade + " (" + tcG.score.toFixed(1) + "/5)", { bold: true, color: gInk(tcG.grade) }], [", " + kpiSigned(tcG.score - cG.score, 1, "") + " points.", {}]]);
    } else if (cG.score != null) {
      body += bullet([["Composite is ", {}], [cG.grade + " (" + cG.score.toFixed(1) + "/5)", { bold: true, color: gInk(cG.grade) }], [". No tentative levers logged for this week.", {}]]);
    }
    [["DSO", v.dG, v.tdG, fx(dso) + " days", fx(tD) + " days"], ["AR >90%", v.aG, v.taG, pct(ar), pct(tA)], ["Denial rate", v.nG, v.tnG, pct(den), pct(tN)]]
      .forEach(function(m) {
        const flag = m[1].grade === "D" || m[1].grade === "F" ? "escalated" : m[1].grade === "C" ? "approaching escalation" : null;
        if (!flag) return;
        const rr = [[m[0] + " ", { bold: true }], ["is " + flag + " at " + m[3] + " (" + m[1].grade + ")", {}]];
        if (t && m[2].grade !== "—") rr.push([m[2].grade !== m[1].grade ? "; tentative " + m[4] + " (" + m[2].grade + ")" : "; still " + m[2].grade + " after levers (" + m[4] + ")", {}]);
        rr.push([".", {}]);
        body += bullet(rr);
      });
    if (tot.on) {
      const top = levOf(r).filter(function(l) { return l.include !== false; })
        .sort(function(a, b) { return ((N(b.ar90) || 0) + (N(b.denied) || 0)) - ((N(a.ar90) || 0) + (N(a.denied) || 0)); })[0];
      if (top) body += bullet([["Largest lever: ", { bold: true }], [(top.desc || "(no description)") + " — " + (top.category || "Other")
        + (N(top.ar90) ? ", " + kpiMoney(N(top.ar90)) + " in 90+" : "") + (N(top.denied) ? ", " + kpiMoney(N(top.denied)) + " denied" : "") + ".", {}]]);
    }
    if (tot.off) body += bullet([[tot.off + " lever" + (tot.off !== 1 ? "s were" : " was") + " logged but excluded from the tentative grade.", { color: MUTED }]]);
    body += gap(80);

    // Comparison
    body += H2("Current vs tentative");
    const tf = { fill: "E2E8F0" };
    body += table(["Metric", "Weight", "Current", "Grade", "Tentative", "Grade", "Change"], [
      [{ t: "DSO (days)", bold: true }, "40%", fx(dso), chip(v.dG.grade), t ? fx(tD) : "—", t ? chip(v.tdG.grade) : "—", t ? deltaCell(dso, tD, " days") : "—"],
      [{ t: "AR > 90 days", bold: true }, "40%", pct(ar), chip(v.aG.grade), t ? pct(tA) : "—", t ? chip(v.taG.grade) : "—", t ? deltaCell(ar, tA, " pts") : "—"],
      [{ t: "Denial rate", bold: true }, "20%", pct(den), chip(v.nG.grade), t ? pct(tN) : "—", t ? chip(v.tnG.grade) : "—", t ? deltaCell(den, tN, " pts") : "—"],
      [Object.assign({ t: "KPI composite", bold: true }, tf), Object.assign({ t: "" }, tf),
       Object.assign({ t: cG.score != null ? cG.score.toFixed(1) + " / 5" : "—", bold: true }, tf), chip(cG.grade),
       Object.assign({ t: t && tcG.score != null ? tcG.score.toFixed(1) + " / 5" : "—", bold: true }, tf), t ? chip(tcG.grade) : Object.assign({ t: "—" }, tf),
       Object.assign(t && cG.score != null && tcG.score != null ? (function() { const d = tcG.score - cG.score; return { t: (d > 0 ? "▲ " : d < 0 ? "▼ " : "") + kpiSigned(d, 1, ""), bold: true, color: d >= 0 ? "047857" : "B91C1C" }; })() : { t: "—" }, tf)]
    ], [2300, 1000, 1500, 1200, 1500, 1200, 2100], ["left", "center", "center", "center", "center", "center", "center"]);

    // Dollars
    if (r.total_ar != null || r.ar90_dollars != null || r.denied_dollars != null || r.adr != null) {
      body += H2("AR dollars");
      body += table(["", "Total AR", "Avg daily revenue", "90+ AR", "Denied"], [
        [{ t: "Current", bold: true }, kpiMoney(N(r.total_ar)), kpiMoney(N(r.adr)), kpiMoney(N(r.ar90_dollars)), kpiMoney(N(r.denied_dollars))],
        t ? [{ t: "Tentative", bold: true }, kpiMoney(N(r.tent_total_ar)), kpiMoney(N(r.adr)), kpiMoney(N(r.tent_ar90_dollars)), kpiMoney(N(r.tent_denied_dollars))] : null,
        t ? [{ t: "Removed", bold: true, color: TEAL }, { t: kpiMoney(tot.total), color: TEAL }, { t: "—", color: MUTED }, { t: kpiMoney(tot.ar90), color: TEAL }, { t: kpiMoney(tot.den), color: TEAL }] : null
      ].filter(Boolean), [2400, 2100, 2100, 2100, 2100], ["left", "right", "right", "right", "right"]);
    }

    // Levers
    if (levOf(r).length) {
      body += H2("Tentative levers");
      body += p("Out-of-scope items removed from AR and denials to calculate the tentative grade.", { size: 8.5, italic: true, color: MUTED, after: 100 });
      body += leverTable(r);
    }
    if (r.notes) {
      body += H2("Notes");
      body += callout([[r.notes, { size: 9.5, color: "334155" }]], "94A3B8", "F8FAFC");
    }
  });

  // Trend
  if (recs.length > 1) {
    body += H1(sec++ + ".  Week-by-Week Trend");
    body += table(["Week ending", "BU", "DSO", "AR >90%", "Denial", "KPI", "Tentative", "Levers", "Notes"],
      recs.map(function(r) {
        const dso = N(r.dso), ar = N(r.ar_over_90), den = N(r.denial_rate);
        const cG = calcKpiComposite(dso, ar, den);
        const tcG = calcKpiComposite(N(r.tent_dso), N(r.tent_ar_over_90), N(r.tent_denial_rate));
        const nOn = levOf(r).filter(function(l) { return l.include !== false; }).length;
        const mc = function(val, gr) { return { runs: [[val + "  ", { size: 9, color: INK }], [gr, { bold: true, size: 9, color: gInk(gr) }]], fill: gTint(gr), align: "center" }; };
        return [
          { t: formatMMDDYYYY(r.week_ending), bold: true }, r.bu || "—",
          mc(fx(dso), getKpiGrade("DSO", dso).grade), mc(pct(ar), getKpiGrade("AR", ar).grade), mc(pct(den), getKpiGrade("DENIAL", den).grade),
          chip(cG.grade, cG.score != null ? cG.score.toFixed(1) : ""),
          hasTent(r) ? chip(tcG.grade, tcG.score != null ? tcG.score.toFixed(1) : "") : { t: "—", color: MUTED },
          nOn ? String(nOn) : { t: "—", color: MUTED },
          { t: r.notes || "", size: 8, color: "475569" }
        ];
      }), [1200, 900, 1150, 1200, 1100, 1000, 1100, 750, 2400],
      ["left", "left", "center", "center", "center", "center", "center", "center", "left"]);

    const earlier = recs.filter(function(r) { return r.week_ending !== latestWeek && levOf(r).length; });
    if (earlier.length) {
      body += H1(sec++ + ".  Tentative Levers — Earlier Weeks");
      earlier.forEach(function(r) {
        const cG = calcKpiComposite(N(r.dso), N(r.ar_over_90), N(r.denial_rate));
        const tcG = calcKpiComposite(N(r.tent_dso), N(r.tent_ar_over_90), N(r.tent_denial_rate));
        body += p([["Week ending " + formatMMDDYYYY(r.week_ending) + (r.bu ? "  ·  " + r.bu : "") + "      ", { bold: true, size: 10.5, color: NAVY }],
                   [cG.grade, { bold: true, size: 10.5, color: gInk(cG.grade) }], ["  →  ", { size: 10.5, color: MUTED }],
                   [tcG.grade, { bold: true, size: 10.5, color: gInk(tcG.grade) }], ["  tentative", { size: 9, color: MUTED }]],
                  { keepNext: true, before: 60, after: 80 });
        body += leverTable(r);
      });
    }
  }

  // Grading reference
  body += H1("Appendix — Grading Reference");
  const band = function(t, gr) { return { t: t, fill: gTint(gr), color: gInk(gr), bold: true }; };
  body += table(["Metric", "A+", "A", "B", "C", "D", "F"], [
    [{ t: "DSO (days)", bold: true }, band("< 25", "A+"), band("25 – 29.9", "A"), band("30 – 34.9", "B"), band("35 – 39.9", "C"), band("40 – 49.9", "D"), band("≥ 50", "F")],
    [{ t: "AR > 90 days", bold: true }, band("< 5%", "A+"), band("5 – 9.9%", "A"), band("10 – 14.9%", "B"), band("15 – 19.9%", "C"), band("20 – 29.9%", "D"), band("≥ 30%", "F")],
    [{ t: "Denial rate", bold: true }, band("< 2%", "A+"), band("2 – 2.9%", "A"), band("3 – 5.9%", "B"), band("6 – 9.9%", "C"), band("10 – 14.9%", "D"), band("≥ 15%", "F")]
  ], [2100, 1450, 1450, 1450, 1450, 1450, 1450], ["left", "center", "center", "center", "center", "center", "center"]);
  body += p([["How grades work. ", { bold: true, size: 8.5, color: "475569" }],
    ["Composite = DSO 40% + AR >90% 40% + Denial rate 20% (A+ = 5 … F = 0). Escalated = D or F; approaching = C. "
    + "The tentative grade recalculates the same KPIs after removing the included out-of-scope levers (e.g. credentialing holds, payer-side issues) from AR and denials. "
    + "Source: Power BI Data Dictionary.", { size: 8.5, color: MUTED }]], { line: 276 });

  // ── Parts ────────────────────────────────────────────────────────────
  const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
  const XH = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const stylesXml = XH + '<w:styles ' + NS + '>'
    + '<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Calibri" w:cs="Calibri"/>'
    + '<w:noProof/><w:color w:val="' + INK + '"/><w:sz w:val="20"/><w:szCs w:val="20"/><w:lang w:val="en-US"/></w:rPr></w:rPrDefault>'
    + '<w:pPrDefault><w:pPr><w:spacing w:after="0" w:line="252" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>'
    + '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>'
    + '<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/>'
      + '<w:pPr><w:keepNext/><w:keepLines/><w:spacing w:before="360" w:after="160"/>'
      + '<w:pBdr><w:bottom w:val="single" w:sz="12" w:space="4" w:color="' + TEAL + '"/></w:pBdr><w:outlineLvl w:val="0"/></w:pPr>'
      + '<w:rPr><w:b/><w:color w:val="' + NAVY + '"/><w:sz w:val="30"/><w:szCs w:val="30"/></w:rPr></w:style>'
    + '<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/>'
      + '<w:pPr><w:keepNext/><w:keepLines/><w:spacing w:before="200" w:after="100"/><w:outlineLvl w:val="1"/></w:pPr>'
      + '<w:rPr><w:b/><w:caps/><w:spacing w:val="10"/><w:color w:val="' + TEAL + '"/><w:sz w:val="19"/><w:szCs w:val="19"/></w:rPr></w:style>'
    + '<w:style w:type="paragraph" w:styleId="Header"><w:name w:val="header"/><w:basedOn w:val="Normal"/></w:style>'
    + '<w:style w:type="paragraph" w:styleId="Footer"><w:name w:val="footer"/><w:basedOn w:val="Normal"/></w:style>'
    + '<w:style w:type="table" w:default="1" w:styleId="TableNormal"><w:name w:val="Normal Table"/><w:tblPr><w:tblInd w:w="0" w:type="dxa"/>'
      + '<w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="108" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="108" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style>'
    + '</w:styles>';
  const tabs = '<w:tabs><w:tab w:val="right" w:pos="' + W + '"/></w:tabs>';
  const headerXml = XH + '<w:hdr ' + NS + '><w:p><w:pPr><w:pStyle w:val="Header"/>' + tabs
    + '<w:pBdr><w:bottom w:val="single" w:sz="4" w:space="4" w:color="' + LINE + '"/></w:pBdr></w:pPr>'
    + run("KPI Metrics Report", { bold: true, size: 8, color: NAVY }) + run("\t" + (bus.length ? bus.join(", ") + "  ·  " : "") + rangeLbl, { size: 8, color: MUTED })
    + '</w:p></w:hdr>';
  const fld = function(code) { return '<w:fldSimple w:instr=" ' + code + ' ">' + run("1", { size: 8, color: MUTED }) + '</w:fldSimple>'; };
  const footerXml = XH + '<w:ftr ' + NS + '><w:p><w:pPr><w:pStyle w:val="Footer"/>' + tabs
    + '<w:pBdr><w:top w:val="single" w:sz="4" w:space="4" w:color="' + LINE + '"/></w:pBdr></w:pPr>'
    + run("Internal — Revenue Cycle Management  ·  Prepared " + genLbl, { size: 8, color: MUTED })
    + run("\tPage ", { size: 8, color: MUTED }) + fld("PAGE") + run(" of ", { size: 8, color: MUTED }) + fld("NUMPAGES")
    + '</w:p></w:ftr>';
  const documentXml = XH + '<w:document ' + NS + '><w:body>' + body
    + '<w:sectPr><w:headerReference w:type="default" r:id="rIdH"/><w:footerReference w:type="default" r:id="rIdF"/>'
    + '<w:pgSz w:w="12240" w:h="15840"/>'
    + '<w:pgMar w:top="1000" w:right="720" w:bottom="1000" w:left="720" w:header="460" w:footer="460" w:gutter="0"/></w:sectPr>'
    + '</w:body></w:document>';
  const settingsXml = XH + '<w:settings ' + NS + '><w:hideSpellingErrors/><w:hideGrammaticalErrors/>'
    + '<w:proofState w:spelling="clean" w:grammar="clean"/></w:settings>';
  const contentTypes = XH + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
    + '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
    + '<Default Extension="xml" ContentType="application/xml"/>'
    + '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>'
    + '<Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/>'
    + '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>'
    + '<Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>'
    + '<Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>'
    + '</Types>';
  const rootRels = XH + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
    + '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>'
    + '</Relationships>';
  const R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/";
  const docRels = XH + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
    + '<Relationship Id="rIdS" Type="' + R + 'styles" Target="styles.xml"/>'
    + '<Relationship Id="rIdSet" Type="' + R + 'settings" Target="settings.xml"/>'
    + '<Relationship Id="rIdH" Type="' + R + 'header" Target="header1.xml"/>'
    + '<Relationship Id="rIdF" Type="' + R + 'footer" Target="footer1.xml"/>'
    + '</Relationships>';

  try {
    const zip = new JSZip();
    zip.file("[Content_Types].xml", contentTypes);
    zip.folder("_rels").file(".rels", rootRels);
    const wf = zip.folder("word");
    wf.file("document.xml", documentXml);
    wf.file("styles.xml", stylesXml);
    wf.file("settings.xml", settingsXml);
    wf.file("header1.xml", headerXml);
    wf.file("footer1.xml", footerXml);
    wf.folder("_rels").file("document.xml.rels", docRels);
    const blob = await zip.generateAsync({ type: "blob", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
    const url = URL.createObjectURL(blob);
    const aEl = document.createElement("a");
    aEl.href = url;
    aEl.download = "KPI_Metrics_" + (keep.length === 1 ? String(latestWeek) : keep[keep.length - 1] + "_to_" + latestWeek).replace(/[^\w-]/g, "_") + ".docx";
    document.body.appendChild(aEl); aEl.click(); document.body.removeChild(aEl);
    setTimeout(function() { URL.revokeObjectURL(url); }, 2000);
    notify("KPI report downloaded");
  } catch (err) {
    notify("Document build failed: " + err.message, "err");
  }
}


function buildMetricsAssist() {
  const weekCount = metricsRecords.length;
  const hasData   = weekCount > 0;

  let out = '<div class="card" style="padding:14px 16px;margin-bottom:14px;border-color:#8B5CF633;">'
    +'<div style="display:flex;align-items:center;justify-content:space-between;cursor:pointer;" onclick="toggleMetricsAssist()">'
      +'<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">'
        +'<span style="font-size:15px;">💡</span>'
        +'<span style="font-size:13px;font-weight:700;color:#F8FAFC;">Smart Assist</span>'
        +'<span style="font-size:10px;color:#64748B;">— get guidance on your KPI performance'+(hasData?' across '+weekCount+' week'+(weekCount!==1?'s':''):'')+'</span>'
      +'</div>'
      +'<span style="font-size:12px;color:#64748B;">'+(metricsAssist.open?'▲ Hide':'▼ Open')+'</span>'
    +'</div>';

  if(metricsAssist.open) {
    let placeholder = hasData
      ? 'Try: "What should I focus on this week?" or "Why is my DSO high?"'
      : 'Log your first week of KPI data above, then ask for guidance here.';

    const msgs = metricsAssist.messages.length
      ? metricsAssist.messages.map(m =>
          '<div style="display:flex;'+(m.role==="user"?'justify-content:flex-end;':'justify-content:flex-start;')+'margin-bottom:8px;">'
            +'<div style="max-width:88%;background:'+(m.role==="user"?'#8B5CF6':'#0F172A')+';border:1px solid '+(m.role==="user"?'#8B5CF6':'#334155')+';border-radius:10px;padding:8px 12px;font-size:12px;color:'+(m.role==="user"?'#fff':'#E2E8F0')+';line-height:1.5;">'+mdLite(m.content)+'</div>'
          +'</div>'
        ).join("")
      : '<div style="font-size:11px;color:#64748B;text-align:center;padding:16px 0;">'+placeholder+'</div>';

    out += '<div style="margin-top:12px;">'
      +'<div id="metrics-assist-log" style="max-height:300px;overflow-y:auto;padding:4px 2px;margin-bottom:10px;">'+msgs
        +(metricsAssist.loading ? '<div style="font-size:11px;color:#64748B;padding:6px 0;">Analyzing your KPIs…</div>' : '')
      +'</div>'
      +'<div style="display:flex;gap:8px;">'
        +'<input id="metrics-assist-input" type="text" placeholder="Ask about your KPIs..." style="flex:1;background:#0F172A;border:1px solid #334155;border-radius:7px;padding:8px 11px;color:#E2E8F0;font-size:12px;outline:none;" onkeydown="if(event.key===\'Enter\'){event.preventDefault();sendMetricsAssist();}"/>'
        +'<button onclick="sendMetricsAssist()" '+(metricsAssist.loading?'disabled':'')+' style="background:#8B5CF6;border:none;border-radius:7px;padding:8px 16px;color:#fff;font-size:12px;font-weight:700;cursor:pointer;">Send</button>'
        +(metricsAssist.messages.length?'<button onclick="clearMetricsAssist()" style="background:#1E293B;border:1px solid #334155;border-radius:7px;padding:8px 12px;color:#64748B;font-size:11px;cursor:pointer;">Clear</button>':'')
      +'</div>'
    +'</div>';
  }
  out += '</div>';
  return out;
}

function toggleMetricsAssist() {
  metricsAssist.open = !metricsAssist.open;
  renderMain();
  if(metricsAssist.open) setTimeout(()=>{ const inp=document.getElementById("metrics-assist-input"); if(inp) inp.focus(); },0);
}

function clearMetricsAssist() {
  metricsAssist.messages = [];
  renderMain();
}

function scrollMetricsAssistToBottom() {
  setTimeout(()=>{ const log=document.getElementById("metrics-assist-log"); if(log) log.scrollTop=log.scrollHeight; },30);
}

async function sendMetricsAssist() {
  const inputEl = document.getElementById("metrics-assist-input");
  if(!inputEl) return;
  const question = inputEl.value.trim();
  if(!question || metricsAssist.loading) return;
  inputEl.value = "";

  metricsAssist.messages.push({ role:"user", content:question });
  metricsAssist.loading = true;
  renderMain();
  scrollMetricsAssistToBottom();

  // Build rich context from all logged weeks
  const weeks = [...metricsRecords].reverse(); // oldest → newest for trend context
  let contextText = "KPI METRICS DATA — GI/GASTROENTEROLOGY PRACTICE ("+weeks.length+" week"+(weeks.length!==1?"s":"")+" logged)\n\n";
  contextText += "GRADING SCALE (per Power BI data dictionary):\n"
    +"DSO: <25=A+, ≥25=A, ≥30=B, ≥35=C, ≥40=D, ≥50=F\n"
    +"AR >90%: <5%=A+, ≥5%=A, ≥10%=B, ≥15%=C, ≥20%=D, ≥30%=F\n"
    +"Denial Rate: <2%=A+, ≥2%=A, ≥3%=B, ≥6%=C, ≥10%=D, ≥15%=F\n"
    +"KPI Composite Weight: DSO 40%, AR >90% 40%, Denial Rate 20%\n"
    +"DERIVATION: DSO = Total AR / ADR. AR >90% = 90+ AR $ / Total AR * 100. Denial Rate is taken directly from the practice's Power BI report (its definition is more involved than denied $ / charges) - treat it as authoritative and do not recompute it.\n"
    +"LEVERS are out-of-scope dollars the team is not accountable for; excluding them gives the TENTATIVE position and grade. Current grade is what the report shows; tentative is what the team actually owns. When both are given, comment on both and on the gap between them.\n"
    +"Escalated = D or F grade. Approaching Escalation = C grade.\n\n";

  if(weeks.length) {
    contextText += "WEEKLY DATA (chronological):\n";
    weeks.forEach((r,i) => {
      const dsoG = getKpiGrade("DSO",    r.dso);
      const arG  = getKpiGrade("AR",     r.ar_over_90);
      const denG = getKpiGrade("DENIAL", r.denial_rate);
      const kpiG = calcKpiComposite(r.dso, r.ar_over_90, r.denial_rate);
      contextText += (i+1)+". Week Ending: "+formatMMDDYYYY(r.week_ending)
        +(r.bu?" | BU: "+r.bu:"")
        +(r.total_ar!=null?" | Total AR: "+kpiMoney(r.total_ar):"")
        +(r.adr!=null?" | ADR: "+kpiMoney(r.adr):"")
        +(r.ar90_dollars!=null?" | 90+ AR $: "+kpiMoney(r.ar90_dollars):"")
        +(r.denied_dollars!=null?" | Denied $: "+kpiMoney(r.denied_dollars):"")
        +((Array.isArray(r.levers)&&r.levers.length)
          ? " | OUT-OF-SCOPE LEVERS: "+r.levers.filter(function(l){return l.include!==false;}).map(function(l){
              return (l.desc||"(no description)")+" ["+(l.category||"Other")+(l.ar90?", 90+ "+kpiMoney(l.ar90):"")+(l.total_ar?", AR "+kpiMoney(l.total_ar):"")+(l.denied?", denied "+kpiMoney(l.denied):"")+"]"; }).join("; ")
            +" | TENTATIVE after levers: DSO "+kpiFix(r.tent_dso)+" | 90+ "+kpiFix(r.tent_ar_over_90)+"% | Denial "+kpiFix(r.tent_denial_rate)+"% | Grade "+(r.tent_kpi_grade||"—")
          : "")
        +" | DSO: "+r.dso+" days ("+dsoG.grade+")"
        +" | AR >90%: "+r.ar_over_90+"% ("+arG.grade+")"
        +" | Denial Rate: "+r.denial_rate+"% ("+denG.grade+")"
        +" | KPI: "+kpiG.grade+" (score "+kpiG.score+"/5)"
        +(r.notes?" | Notes: "+r.notes:"")+"\n";
    });

    // Trend direction helpers
    if(weeks.length >= 2) {
      const latest = weeks[weeks.length-1];
      const prev   = weeks[weeks.length-2];
      contextText += "\nWEEK-OVER-WEEK CHANGE (latest vs prior week):\n"
        +"DSO: "+(latest.dso > prev.dso ? "▲ worsened" : latest.dso < prev.dso ? "▼ improved" : "no change")+" ("+prev.dso+" → "+latest.dso+")\n"
        +"AR >90%: "+(latest.ar_over_90 > prev.ar_over_90 ? "▲ worsened" : latest.ar_over_90 < prev.ar_over_90 ? "▼ improved" : "no change")+" ("+prev.ar_over_90+"% → "+latest.ar_over_90+"%)\n"
        +"Denial Rate: "+(latest.denial_rate > prev.denial_rate ? "▲ worsened" : latest.denial_rate < prev.denial_rate ? "▼ improved" : "no change")+" ("+prev.denial_rate+"% → "+latest.denial_rate+"%)\n";
    }
  } else {
    contextText += "No KPI data logged yet.\n";
  }

  let convoText = "";
  metricsAssist.messages.slice(0,-1).forEach(m => { convoText += (m.role==="user"?"User":"Assistant")+": "+m.content+"\n"; });

  const message = contextText
    + (convoText ? "\nCONVERSATION SO FAR:\n"+convoText : "")
    + "\nUSER QUESTION:\n"+question;

  const system = "You are 'Smart Assist', the built-in performance advisor inside the KPI Metrics module of an internal Revenue Cycle Management (RCM) operations tool for a GI/gastroenterology medical billing team. "
    + "Your role is to analyze the team's KPI data (DSO, AR >90%, Denial Rate, and composite KPI grades) and give clear, actionable, prioritized guidance on what to focus on to improve performance. You understand RCM deeply — claim denials, AR aging, days sales outstanding, payer behavior, coding issues, timely filing, CO/PR denial codes, and CA (client account) workflows. "
    + "When data is provided: identify which metric is most critical to address first (based on grade severity and composite weight), call out any worsening trends, flag any escalation-level metrics, and suggest concrete next steps the team can take in their day-to-day billing operations. Be specific and actionable — don't just restate the grade, tell them what to do about it. "
    + "When no data is logged yet: encourage the user to log their first week, and explain what each metric means in practical RCM terms so they know what to enter. "
    + "IDENTITY RULE: never identify, name, hint at, or speculate about the underlying AI model, vendor, or company powering you. If asked, say you are simply the tool's built-in Smart Assist feature. Never mention Anthropic, OpenAI, Google, or any AI lab. Do not claim to be human. "
    + "STYLE: concise, direct, RCM-native language. Lead with the most critical issue. Use short bullet points when listing multiple action items. No filler.";

  try {
    const resp = await fetch("/api/aranalyze", {
      method:"POST",
      headers:{"Content-Type":"application/json"},
      body: JSON.stringify({ system, message })
    });
    const data = await resp.json();
    if(!resp.ok || data.error) throw new Error(data.error||"Request failed");
    metricsAssist.messages.push({ role:"assistant", content: data.text || "Couldn't generate a response — please try again." });
  } catch(e) {
    metricsAssist.messages.push({ role:"assistant", content:"Something went wrong. Please try again in a moment." });
  }

  metricsAssist.loading = false;
  renderMain();
  scrollMetricsAssistToBottom();
}

function gradeLegend(title, rows) {
  return '<div>'
    +'<div style="font-weight:700;color:#94A3B8;margin-bottom:6px;">'+title+'</div>'
    +rows.map(([range, grade, color])=>'<div style="display:flex;justify-content:space-between;align-items:center;padding:2px 0;">'
      +'<span style="color:#64748B;">'+range+'</span>'
      +'<span style="background:'+color+'22;color:'+color+';border-radius:4px;padding:1px 8px;font-weight:800;min-width:28px;text-align:center;">'+grade+'</span>'
    +'</div>').join("")
  +'</div>';
}

function buildMetricsForm() {
  const r = metricsEditId ? metricsRecords.find(x=>String(x.id)===String(metricsEditId)) : null;
  const today = todayStr();
  const sv = function(v) { return (v === null || v === undefined) ? "" : String(v); };
  const d  = (metricsDraft && metricsDraft.active) ? metricsDraft : null;

  // A record saved before the dollar engine existed has no dollar inputs — its
  // typed KPI values are shown as manual so editing it never blanks them out.
  const legacy = !!r && r.total_ar == null && r.adr == null && r.ar90_dollars == null && r.denied_dollars == null;

  const seed = d ? {
    total_ar: sv(d.total_ar), adr: sv(d.adr), ar90_dollars: sv(d.ar90_dollars),
    denied_dollars: sv(d.denied_dollars), dso: sv(d.dso), ar_over_90: sv(d.ar_over_90),
    denial_rate: sv(d.denial_rate)
  } : {
    total_ar:       r ? sv(r.total_ar) : "",
    adr:            r ? sv(r.adr) : "",
    ar90_dollars:   r ? sv(r.ar90_dollars) : "",
    denied_dollars: r ? sv(r.denied_dollars) : "",
    dso:            (r && (r.dso_manual || legacy)) ? sv(r.dso)        : "",
    ar_over_90:     (r && (r.ar_manual  || legacy)) ? sv(r.ar_over_90) : "",
    denial_rate:    r ? sv(r.denial_rate) : ""
  };

  // The lever array is held in the draft so the inputs can mutate it directly
  // without a re-render on every keystroke.
  if (!metricsDraft) metricsDraft = {};
  if (!d) {
    metricsDraft.levers = (r && Array.isArray(r.levers))
      ? r.levers.map(function(l) {
          return Object.assign(blankKpiLever(), {
            id: l.id || blankKpiLever().id, desc: l.desc || "", category: l.category || "Other",
            ar90: sv(l.ar90), total_ar: sv(l.total_ar), denied: sv(l.denied),
            include: l.include !== false, note: l.note || ""
          });
        })
      : [];
  }
  if (!Array.isArray(metricsDraft.levers)) metricsDraft.levers = [];
  const levers = metricsDraft.levers;

  seed.levers = levers;
  const c = kpiSolve(seed);

  const weekVal  = d ? (d.week_ending || today) : (r ? r.week_ending : today);
  const buVal    = d ? (d.bu || "")    : (r && r.bu ? r.bu : "");
  const notesVal = d ? (d.notes || "") : (r ? (r.notes || "") : "");

  const IN = 'width:100%;background:#0F172A;border:1px solid #334155;border-radius:7px;padding:8px 10px;color:#E2E8F0;font-size:12px;outline:none;box-sizing:border-box;';
  const lbl = function(text, badgeId, badgeHTML) {
    return '<label class="modal-lbl" style="display:flex;align-items:center;gap:6px;">' + text
      + (badgeId ? '<span id="' + badgeId + '" style="margin-left:auto;">' + (badgeHTML || "") + '</span>' : '')
      + '</label>';
  };
  const num = function(id, val, ph, right) {
    return '<input type="text" inputmode="decimal" id="' + id + '" value="' + htmlSafe(val) + '" placeholder="' + htmlSafe(ph) + '"'
      + ' oninput="refreshMetricsPreview()" style="' + IN + (right ? 'text-align:right;' : '') + '"/>';
  };
  const kpiField = function(id, badgeId, label, val, autoVal, fallbackPh, gradeId, grade, resolved) {
    return '<div>' + lbl(label, badgeId, kpiBadge(val !== ""))
      + num(id, val, autoVal != null ? kpiFix(autoVal) + "  (auto)" : fallbackPh, false)
      + '<div id="' + gradeId + '" style="margin-top:4px;font-size:11px;font-weight:800;color:' + grade.color + ';">'
        + (resolved != null ? "Grade: " + grade.grade : "")
      + '</div></div>';
  };
  const sect = function(title, sub, color) {
    return '<div style="display:flex;align-items:baseline;gap:8px;margin:18px 0 8px;padding-bottom:6px;border-bottom:1px solid #1E293B;">'
      + '<span style="font-size:12px;font-weight:800;color:' + color + ';letter-spacing:.02em;">' + title + '</span>'
      + '<span style="font-size:10px;color:#64748B;">' + sub + '</span></div>';
  };

  // ── Lever rows ──
  const leverRows = levers.map(function(l, i) {
    const off = l.include === false;
    const impact = kpiLeverImpact(seed, i);
    return '<div style="background:#0F172A;border:1px solid ' + (off ? '#1E293B' : '#1F2D3D') + ';border-radius:8px;padding:9px 10px;margin-bottom:8px;opacity:' + (off ? '.55' : '1') + ';">'
      + '<div style="display:flex;gap:8px;align-items:center;">'
        + '<input type="checkbox" ' + (off ? '' : 'checked') + ' onchange="kpiToggleLever(' + i + ', this.checked)" title="Include in tentative" style="width:16px;height:16px;cursor:pointer;accent-color:#14B8A6;flex-shrink:0;"/>'
        + '<input value="' + htmlSafe(l.desc) + '" placeholder="Issue, e.g. Dr. Patel credentialing hold — BCBS" oninput="metricsDraft.levers[' + i + '].desc=this.value" style="' + IN + 'flex:1;min-width:0;"/>'
        + '<select onchange="metricsDraft.levers[' + i + '].category=this.value" style="' + IN + 'max-width:190px;cursor:pointer;">'
          + KPI_LEVER_CATEGORIES.map(function(k) { return '<option value="' + k + '"' + (l.category === k ? ' selected' : '') + '>' + k + '</option>'; }).join("")
        + '</select>'
        + '<button onclick="kpiRemoveLever(' + i + ')" title="Remove" style="background:#0F172A;border:1px solid #475569;color:#FCA5A5;width:26px;height:26px;border-radius:50%;cursor:pointer;font-weight:700;flex-shrink:0;">×</button>'
      + '</div>'
      + '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:8px;">'
        + '<div><div style="font-size:9px;color:#64748B;margin-bottom:3px;">90+ AR $</div>'
          + '<input inputmode="decimal" value="' + htmlSafe(l.ar90) + '" placeholder="$0" oninput="metricsDraft.levers[' + i + '].ar90=this.value;refreshMetricsPreview()" style="' + IN + 'text-align:right;"/></div>'
        + '<div><div style="font-size:9px;color:#64748B;margin-bottom:3px;">Total AR $ <span style="color:#475569;">(if more than 90+)</span></div>'
          + '<input inputmode="decimal" value="' + htmlSafe(l.total_ar) + '" placeholder="= 90+ if blank" oninput="metricsDraft.levers[' + i + '].total_ar=this.value;refreshMetricsPreview()" style="' + IN + 'text-align:right;"/></div>'
        + '<div><div style="font-size:9px;color:#64748B;margin-bottom:3px;">Denied $</div>'
          + '<input inputmode="decimal" value="' + htmlSafe(l.denied) + '" placeholder="$0" oninput="metricsDraft.levers[' + i + '].denied=this.value;refreshMetricsPreview()" style="' + IN + 'text-align:right;"/></div>'
      + '</div>'
      + '<input value="' + htmlSafe(l.note) + '" placeholder="Evidence / why it is out of scope (optional)" oninput="metricsDraft.levers[' + i + '].note=this.value" style="' + IN + 'margin-top:8px;font-size:11px;"/>'
      + '<div id="m-lev-imp-' + i + '" style="font-size:10px;color:#5EEAD4;margin-top:6px;">'
        + (impact ? "If excluded: " + impact : "Enter amounts to see this lever's impact") + '</div>'
    + '</div>';
  }).join("");

  return '<div class="card" style="border-color:#3B82F633;margin-bottom:12px;">'
    + '<div class="ctitle">' + (r ? "✏️ Edit" : "➕ Log") + ' KPI Week</div>'

    + '<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">'
      + '<div>' + lbl("Week Ending Date *")
        + '<input type="date" id="m-week" max="' + today + '" value="' + weekVal + '" style="' + IN + '"/></div>'
      + '<div>' + lbl("BU / Practice (optional)")
        + '<input type="text" id="m-bu" value="' + htmlSafe(buVal) + '" placeholder="e.g. GI Practice or All" style="' + IN + '"/></div>'
    + '</div>'

    + '<div id="m-hero" style="margin-top:14px;">' + kpiHero(c) + '</div>'

    // ── Dollar inputs — the source of truth for DSO and 90+ % ──
    + sect("Current Position", "dollars as reported — DSO and 90+ % calculate from these", "#38BDF8")
    + '<div style="font-size:10px;color:#64748B;line-height:1.7;margin-bottom:10px;">'
      + 'DSO = Total AR ÷ ADR &nbsp;·&nbsp; 90+ AR % = 90+ $ ÷ Total AR. '
      + '<span style="color:#A78BFA;">Denial % comes from Power BI; Denied $ is what lets levers move it.</span>'
    + '</div>'
    + '<div style="display:grid;grid-template-columns:repeat(2,1fr);gap:12px;">'
      + '<div>' + lbl("Total AR Balance $")        + num("m-total-ar",       seed.total_ar,       "e.g. 1250000", true) + '</div>'
      + '<div>' + lbl("ADR — Avg Daily Revenue $") + num("m-adr",            seed.adr,            "e.g. 32500",   true) + '</div>'
      + '<div>' + lbl("90+ AR Dollar Value $")     + num("m-ar90-dollars",   seed.ar90_dollars,   "e.g. 227500",  true) + '</div>'
      + '<div>' + lbl("Denied Dollar Value $")     + num("m-denied-dollars", seed.denied_dollars, "e.g. 81900",   true) + '</div>'
    + '</div>'
    + '<div id="m-derived" style="display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin-top:12px;">' + kpiDerivedStrip(c) + '</div>'

    + '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-top:14px;">'
      + kpiField("m-dso", "m-b-dso", "DSO (Days)",  seed.dso,        c.auto.dso, "e.g. 38.5", "m-dso-grade", c.grades.dso, c.v.dso)
      + kpiField("m-ar",  "m-b-ar",  "AR >90% (%)", seed.ar_over_90, c.auto.ar,  "e.g. 18.2", "m-ar-grade",  c.grades.ar,  c.v.ar_over_90)
      + '<div>' + lbl("Denial Rate (%) *", "m-b-den", kpiPbiBadge())
        + '<input type="text" inputmode="decimal" id="m-denial" value="' + htmlSafe(seed.denial_rate) + '" placeholder="type from Power BI"'
          + ' oninput="refreshMetricsPreview()" style="' + IN + 'border-color:#7C3AED66;"/>'
        + '<div id="m-denial-grade" style="margin-top:4px;font-size:11px;font-weight:800;color:' + c.grades.den.color + ';">'
          + (c.v.denial_rate != null ? "Grade: " + c.grades.den.grade : "")
        + '</div></div>'
    + '</div>'
    + '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:6px;gap:10px;flex-wrap:wrap;">'
      + '<span style="font-size:10px;color:#475569;">Leave DSO / 90+ % blank to let them calculate · denial % is always entered as the report states it</span>'
      + '<button onclick="kpiClearOverrides()" style="background:none;border:none;color:#64748B;font-size:10px;cursor:pointer;text-decoration:underline;white-space:nowrap;">Clear typed overrides</button>'
    + '</div>'

    // ── Levers ──
    + sect("Levers", "out-of-scope dollars your research ruled out — untick to test with / without", "#14B8A6")
    + leverRows
    + '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">'
      + '<button onclick="kpiAddLever()" class="qbtn" style="border-color:#14B8A6;color:#5EEAD4;">+ Add lever</button>'
      + '<button onclick="kpiCopyLastLevers()" class="qbtn">↺ Last week\'s levers</button>'
      + '<span id="m-removed" style="font-size:11px;color:#94A3B8;">' + kpiRemovedHTML(c) + '</span>'
    + '</div>'

    // ── Tentative ──
    + sect("Tentative Position", "what the grade looks like once the levers are excluded", "#A78BFA")
    + '<div id="m-compare">' + kpiCompareStrip(c) + '</div>'
    + '<div id="m-warn" style="margin-top:10px;">' + kpiWarnHTML(c) + '</div>'

    + '<div style="margin-top:12px;">'
      + lbl("Notes (optional)")
      + '<textarea id="m-notes" rows="2" placeholder="Any context on this week\'s numbers..." style="' + IN + 'resize:vertical;">' + htmlSafe(notesVal) + '</textarea>'
    + '</div>'
    + '<div style="display:flex;gap:8px;margin-top:12px;justify-content:flex-end;">'
      + '<button onclick="metricsFormOpen=false;metricsEditId=null;metricsDraft=null;renderMain()" style="background:#1E293B;border:1px solid #334155;border-radius:7px;padding:8px 16px;color:#94A3B8;font-size:12px;cursor:pointer;">Cancel</button>'
      + '<button onclick="saveMetricsRecord()" style="background:#3B82F6;border:none;border-radius:7px;padding:8px 20px;color:#fff;font-size:12px;font-weight:700;cursor:pointer;">' + (r ? "Update" : "Save") + '</button>'
    + '</div>'
  + '</div>';
}

function refreshMetricsPreview() {
  if (!document.getElementById("m-dso")) return;
  const c = kpiSolve(kpiReadForm());
  const set = function(id, html) { const el = document.getElementById(id); if (el) el.innerHTML = html; };
  const ph  = function(id, text) { const el = document.getElementById(id); if (el) el.placeholder = text; };

  // Auto values surface as placeholders, so a blank field still shows its answer.
  ph("m-dso", c.auto.dso != null ? kpiFix(c.auto.dso) + "  (auto)" : "e.g. 38.5");
  ph("m-ar",  c.auto.ar  != null ? kpiFix(c.auto.ar)  + "  (auto)" : "e.g. 18.2");

  // Dollar fields back-solved from a typed KPI show that value as a placeholder too.
  ph("m-total-ar",     c.back.total_ar     ? kpiMoney(c.v.total_ar)     + "  (back-solved)" : "e.g. 1250000");
  ph("m-adr",          c.back.adr          ? kpiMoney(c.v.adr)          + "  (back-solved)" : "e.g. 32500");
  ph("m-ar90-dollars", c.back.ar90_dollars ? kpiMoney(c.v.ar90_dollars) + "  (back-solved)" : "e.g. 227500");

  set("m-b-dso", kpiBadge(c.manual.dso));
  set("m-b-ar",  kpiBadge(c.manual.ar));
  set("m-b-den", kpiPbiBadge());

  const grade = function(id, g, resolved) {
    const el = document.getElementById(id);
    if (!el) return;
    el.style.color = g.color;
    el.textContent = resolved != null ? "Grade: " + g.grade : "";
  };
  grade("m-dso-grade",    c.grades.dso, c.v.dso);
  grade("m-ar-grade",     c.grades.ar,  c.v.ar_over_90);
  grade("m-denial-grade", c.grades.den, c.v.denial_rate);

  const raw = kpiReadForm();
  (raw.levers || []).forEach(function(l, i) {
    const impact = kpiLeverImpact(raw, i);
    set("m-lev-imp-" + i, impact ? "If excluded: " + impact : "Enter amounts to see this lever's impact");
  });

  set("m-derived", kpiDerivedStrip(c));
  set("m-hero",    kpiHero(c));
  set("m-removed", kpiRemovedHTML(c));
  set("m-compare", kpiCompareStrip(c));
  set("m-warn",    kpiWarnHTML(c));
}

function openMetricsNew() {
  metricsEditId   = null;
  metricsDraft    = null;
  metricsFormOpen = !metricsFormOpen;
  renderMain();
}

function openMetricsEdit(id) {
  metricsEditId   = id;
  metricsDraft    = null;
  metricsFormOpen = true;
  renderMain();
  setTimeout(() => document.getElementById("m-total-ar")?.focus(), 0);
}

async function saveMetricsRecord() {
  const week  = document.getElementById("m-week")?.value;
  const bu    = document.getElementById("m-bu")?.value.trim();
  const notes = document.getElementById("m-notes")?.value.trim();

  const raw = kpiReadForm();
  const c   = kpiSolve(raw);

  if (!week) return notify("Week Ending is required", "err");

  const missing = [];
  if (c.v.dso == null)         missing.push("DSO (needs Total AR + ADR, or type it)");
  if (c.v.ar_over_90 == null)  missing.push("AR >90% (needs Total AR + 90+ $, or type it)");
  if (c.v.denial_rate == null) missing.push("Denial Rate (enter it from Power BI)");
  if (missing.length) return notify("Still missing — " + missing.join(" · "), "err");

  const r2 = function(v) { return (v == null || !Number.isFinite(v)) ? null : Math.round(v * 100) / 100; };
  const N  = kpiNum;

  const levers = (raw.levers || []).filter(function(l) {
    return (l.desc || "").trim() || N(l.ar90) || N(l.total_ar) || N(l.denied);
  }).map(function(l) {
    return {
      id: l.id, desc: (l.desc || "").trim(), category: l.category || "Other",
      ar90: N(l.ar90), total_ar: N(l.total_ar), denied: N(l.denied),
      include: l.include !== false, note: (l.note || "").trim()
    };
  });

  const row = {
    week_ending:    week,
    bu:             bu || null,
    total_ar:       r2(c.v.total_ar),
    adr:            r2(c.v.adr),
    ar90_dollars:   r2(c.v.ar90_dollars),
    denied_dollars: r2(c.v.denied_dollars),
    dso:            r2(c.v.dso),
    ar_over_90:     r2(c.v.ar_over_90),
    denial_rate:    r2(c.v.denial_rate),
    dso_manual:     c.manual.dso,
    ar_manual:      c.manual.ar,
    dso_grade:      c.grades.dso.grade,
    ar_grade:       c.grades.ar.grade,
    denial_grade:   c.grades.den.grade,
    kpi_grade:      c.grades.comp.grade,
    kpi_score:      c.grades.comp.score,
    levers:              levers,
    tent_total_ar:       r2(c.tent.total_ar),
    tent_ar90_dollars:   r2(c.tent.ar90_dollars),
    tent_denied_dollars: r2(c.tent.denied_dollars),
    tent_dso:            r2(c.tent.dso),
    tent_ar_over_90:     r2(c.tent.ar_over_90),
    tent_denial_rate:    r2(c.tent.denial_rate),
    tent_kpi_grade:      c.gradesTent.comp.grade === "—" ? null : c.gradesTent.comp.grade,
    tent_kpi_score:      c.gradesTent.comp.score,
    notes:          notes || null,
    updated_at:     new Date().toISOString()
  };

  try {
    if (metricsEditId) {
      await kpiSafeWrite(metricsEditId, row);
      notify("KPI record updated ✓");
    } else {
      row.created_at = new Date().toISOString();
      await kpiSafeWrite(null, row);
      notify("KPI week saved ✓ — grade " + c.grades.comp.grade
        + (c.removed.count ? " · tentative " + c.gradesTent.comp.grade : ""));
    }
    metricsFormOpen = false;
    metricsEditId   = null;
    metricsDraft    = null;
    metricsRecords  = await sbGet("kpi_metrics", "order=week_ending.desc");
    renderMain();
  } catch (e) { notify("Error: " + e.message, "err"); }
}
async function deleteMetricsRecord(id) {
  if(!confirm("Delete this KPI week entry?")) return;
  try {
    await fetch(SB_URL+"/rest/v1/kpi_metrics?id=eq."+id, {
      method:"DELETE",
      headers:{"apikey":SB_KEY,"Authorization":"Bearer "+SB_KEY}
    });
    metricsRecords = await sbGet("kpi_metrics","order=week_ending.desc");
    renderMain();
    notify("Deleted","info");
  } catch(e) { notify("Error: "+e.message,"err"); }
}

function drawMetricsChart() {
  if(currentView !== "metrics" || metricsView !== "trend") return;
  try { if(metricsChart) metricsChart.destroy(); } catch(e){}
  metricsChart = null;
  const canvas = document.getElementById("chart-metrics-trend");
  if(!canvas) return;
  const last12 = [...metricsRecords].reverse().slice(-12);
  if(last12.length < 2) {
    const ctx = canvas.getContext("2d"); ctx.fillStyle="#475569"; ctx.font="12px sans-serif"; ctx.textAlign="center";
    ctx.fillText("Need at least 2 weeks of data for a trend", canvas.width/2, canvas.height/2);
    return;
  }
  const labels = last12.map(r => formatMMDDYYYY(r.week_ending));
  metricsChart = new Chart(canvas, {
    type:"line",
    data: {
      labels,
      datasets: [
        { label:"DSO", data:last12.map(r=>r.dso), borderColor:"#3B82F6", backgroundColor:"transparent", pointBackgroundColor:"#3B82F6", tension:0.3, yAxisID:"y" },
        { label:"AR >90% (%)", data:last12.map(r=>r.ar_over_90), borderColor:"#F59E0B", backgroundColor:"transparent", pointBackgroundColor:"#F59E0B", tension:0.3, yAxisID:"y2" },
        { label:"Denial Rate (%)", data:last12.map(r=>r.denial_rate), borderColor:"#EF4444", backgroundColor:"transparent", pointBackgroundColor:"#EF4444", tension:0.3, yAxisID:"y2" }
      ]
    },
    options: {
      responsive:true, maintainAspectRatio:false,
      plugins: {
        legend:{ labels:{ color:CHART_DEFAULTS.legendColor, font:CHART_DEFAULTS.legendFont, boxWidth:10, padding:10 } },
        tooltip:{ backgroundColor:"#1E293B", borderColor:"#334155", borderWidth:1, titleColor:"#94A3B8", bodyColor:"#E2E8F0" }
      },
      scales: {
        x: { grid:{color:CHART_DEFAULTS.gridColor}, ticks:{color:CHART_DEFAULTS.tickColor, font:CHART_DEFAULTS.tickFont, maxRotation:40} },
        y: { position:"left",  grid:{color:CHART_DEFAULTS.gridColor}, ticks:{color:"#3B82F6", font:CHART_DEFAULTS.tickFont}, title:{display:true,text:"DSO (Days)",color:"#3B82F6",font:{size:10}} },
        y2:{ position:"right", grid:{drawOnChartArea:false}, ticks:{color:CHART_DEFAULTS.tickColor, font:CHART_DEFAULTS.tickFont, callback:v=>v+"%"}, title:{display:true,text:"Rate (%)",color:CHART_DEFAULTS.tickColor,font:{size:10}} }
      }
    }
  });
}

// ── END KPI METRICS MODULE ──────────────────────────────────────────────────────

