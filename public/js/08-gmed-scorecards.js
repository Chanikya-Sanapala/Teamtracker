// ══════════════════════════════════════════════════════════════════════════
// GMED LEVERS & PRACTICE GRADE
// Uses the KPI Metrics engine directly — getKpiGrade(), calcKpiComposite(),
// KPI_GRADES — so a GMED grade is always the same grade KPI Metrics would give.
//
// CURRENT   : Total AR, 90+ AR balance, 90+ % (auto from balances unless typed),
//             DSO, Denial %, Denied $
// LEVERS    : out-of-scope issues found during research. Each removes 90+ $,
//             total AR $ and/or denied $ from the tentative position.
// TENTATIVE : recalculated position + grade. Every tentative field can be
//             typed over; blank means "calculate it".
//
// Maths
//   90+ removed also leaves Total AR   → 90+% = (90+ − x) / (Total − x)
//   DSO = Total AR ÷ avg daily charges → charges unchanged, DSO scales with AR
//   Denial % scales with denied $      → exact for a dollar-based denial rate
// ──────────────────────────────────────────────────────────────────────────
//   create table if not exists gmed_scorecards ( … )   — see gmed_scorecards.sql
// ══════════════════════════════════════════════════════════════════════════

const GSC_CATEGORIES = [
  "Credentialing / Enrollment",
  "Practice / Front Desk",
  "Coding / Documentation",
  "Payer Issue",
  "Patient Responsibility",
  "Timely Filing / Legacy",
  "Other"
];

function gscNumOrNull(v) {
  if (v === null || v === undefined) return null;
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  const s = String(v).replace(/[^0-9.\-]/g, "");
  if (s === "" || s === "-" || s === "." || s === "-.") return null;
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : null;
}
function gscMoney(n) {
  if (n == null || !Number.isFinite(n)) return "—";
  return (n < 0 ? "-" : "") + "$" + Math.round(Math.abs(n)).toLocaleString("en-US");
}
function gscFix(n, d) {
  if (n == null || !Number.isFinite(n)) return "—";
  return n.toFixed(d == null ? 1 : d);
}
function gscSigned(n, d, unit) {
  if (n == null || !Number.isFinite(n)) return "—";
  const dd = d == null ? 1 : d;
  const r = Number(n.toFixed(dd));
  return (r > 0 ? "+" : r < 0 ? "−" : "±") + Math.abs(r).toFixed(dd) + (unit || "");
}
function gscSignedMoney(n) {
  if (n == null || !Number.isFinite(n)) return "—";
  if (Math.round(n) === 0) return "±$0";
  return (n > 0 ? "+" : "−") + "$" + Math.round(Math.abs(n)).toLocaleString("en-US");
}

function blankGscForm() {
  return {
    meeting_date: todayStr(),
    meeting_date_display: formatMMDDYYYY(todayStr()),
    employee: currentEmp || "",
    practice_name: "",
    client_id: "", firm: "",
    qoi_name: "", ca_name: "",
    total_ar: "", ar90_balance: "", ar90_pct: "",
    dso: "", denial_pct: "", denied_dollars: "",
    levers: [],
    tent: { ar90_balance: "", ar90_pct: "", dso: "", denial_pct: "", denied_dollars: "" },
    notes: ""
  };
}
function blankGscLever() {
  return {
    id: "L" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    desc: "", category: "Payer Issue",
    ar90: "", total_ar: "", denied: "",
    include: true, note: ""
  };
}
function resetGscForm() {
  currentGscEditId = "";
  gscForm = blankGscForm();
}

// ── CORE CALCULATION ──────────────────────────────────────────────────────
// onlyLeverIdx: when set, apply ONLY that lever and ignore tentative
// overrides — used to show each issue's individual impact.
function gscCompute(sc, onlyLeverIdx) {
  const N = gscNumOrNull;
  const total  = N(sc.total_ar);
  const ar90   = N(sc.ar90_balance);
  const dso    = N(sc.dso);
  const denpct = N(sc.denial_pct);
  const denied = N(sc.denied_dollars);
  const ar90pctManual = N(sc.ar90_pct);

  const ratioC = (total != null && total > 0 && ar90 != null) ? ar90 / total : null;
  const curAr90pct = ar90pctManual != null ? ar90pctManual : (ratioC != null ? ratioC * 100 : null);
  const cur = { total: total, ar90: ar90, ar90pct: curAr90pct, ar90pctManual: ar90pctManual != null,
                dso: dso, denpct: denpct, denied: denied };

  const levers = Array.isArray(sc.levers) ? sc.levers : [];
  let r90 = 0, rTot = 0, rDen = 0, used = 0;
  levers.forEach(function(l, i) {
    if (onlyLeverIdx != null) { if (i !== onlyLeverIdx) return; }
    else if (l.include === false) return;
    const a = Math.max(0, N(l.ar90) || 0);
    const t = Math.max(0, N(l.total_ar) || 0);
    const d = Math.max(0, N(l.denied) || 0);
    r90 += a;
    rTot += Math.max(t, a);        // 90+ removed always leaves Total AR too
    rDen += d;
    if (a || t || d) used++;
  });

  const warn = [];
  if (onlyLeverIdx == null) {
    if (total != null && ar90 != null && ar90 > total) warn.push("90+ balance is larger than Total AR");
    if (total == null && rTot > 0)   warn.push("Enter Total AR so the AR adjustments can apply");
    if (ar90 == null && r90 > 0)     warn.push("Enter the 90+ balance so the 90+ adjustments can apply");
    if (denied == null && rDen > 0)  warn.push("Enter Denied $ so the denial adjustments can apply");
    if (total != null && rTot > total)   warn.push("Out-of-scope AR is more than Total AR");
    if (ar90 != null && r90 > ar90)      warn.push("Out-of-scope 90+ is more than the 90+ balance");
    if (denied != null && rDen > denied) warn.push("Out-of-scope denials are more than Denied $");
  }

  const tt = total  != null ? Math.max(0, total  - rTot) : null;
  const ta = ar90   != null ? Math.max(0, ar90   - r90)  : null;
  const td = denied != null ? Math.max(0, denied - rDen) : null;

  let aAr90pct = curAr90pct;
  if (ratioC != null && tt != null && ta != null) {
    const ratioT = tt > 0 ? Math.min(1, ta / tt) : 0;
    aAr90pct = (ar90pctManual != null && ratioC > 0) ? ar90pctManual * (ratioT / ratioC) : ratioT * 100;
  }
  const aDso    = (dso != null && total != null && total > 0 && tt != null) ? dso * (tt / total) : dso;
  const aDenpct = (denpct != null && denied != null && denied > 0 && td != null) ? denpct * (td / denied) : denpct;
  const auto = { total: tt, ar90: ta, ar90pct: aAr90pct, dso: aDso, denpct: aDenpct, denied: td };

  const tent = Object.assign({}, auto);
  const manual = {};
  if (onlyLeverIdx == null) {
    const ov = sc.tent || {};
    const oAr90 = N(ov.ar90_balance), oPct = N(ov.ar90_pct), oDso = N(ov.dso),
          oDenP = N(ov.denial_pct), oDen = N(ov.denied_dollars);
    if (oAr90 != null) {
      tent.ar90 = oAr90; manual.ar90 = true;
      if (oPct == null && tt != null && tt > 0) tent.ar90pct = Math.min(100, oAr90 / tt * 100);
    }
    if (oPct != null) { tent.ar90pct = oPct; manual.ar90pct = true; }
    if (oDso != null) { tent.dso = oDso; manual.dso = true; }
    if (oDen != null) {
      tent.denied = oDen; manual.denied = true;
      if (oDenP == null && denpct != null && denied != null && denied > 0) tent.denpct = denpct * (oDen / denied);
    }
    if (oDenP != null) { tent.denpct = oDenP; manual.denpct = true; }
  }

  const grades = function(v) {
    return {
      dso:  getKpiGrade("DSO", v.dso),
      ar:   getKpiGrade("AR", v.ar90pct),
      den:  getKpiGrade("DENIAL", v.denpct),
      comp: calcKpiComposite(v.dso, v.ar90pct, v.denpct)
    };
  };
  return {
    cur: cur, auto: auto, tent: tent, manual: manual,
    gCur: grades(cur), gTent: grades(tent),
    removed: { ar90: r90, total: rTot, denied: rDen, count: used },
    warn: warn
  };
}

// Next-better tier for a metric. Grades are "value >= tier.min", so the next
// grade needs the value strictly below the current tier's min.
function gscNextStep(type, value) {
  const v = parseFloat(value);
  if (!Number.isFinite(v)) return null;
  const tiers = KPI_GRADES[type];
  for (let i = 0; i < tiers.length; i++) {
    if (v >= tiers[i].min) {
      if (i === tiers.length - 1) return { top: true, curGrade: tiers[i].grade };
      return { top: false, target: tiers[i].min, curGrade: tiers[i].grade,
               nextGrade: tiers[i + 1].grade, nextColor: tiers[i + 1].color };
    }
  }
  return null;
}

// Path to the next grade, measured from the TENTATIVE position.
function gscPath(c) {
  const t = c.tent, out = [];

  const comp = c.gTent.comp;
  if (comp.score != null) {
    const bands = [["A+", 4.5], ["A", 3.5], ["B", 2.5], ["C", 1.5], ["D", 0.5]];
    const nb = bands.slice().reverse().find(function(b) { return comp.score < b[1]; });
    out.push({
      metric: "Composite", weight: null, top: !nb,
      text: nb ? "Composite " + comp.grade + " (" + comp.score.toFixed(1) + ") — " + nb[0] + " needs " + nb[1].toFixed(1)
                 + ". One grade step on DSO or 90+ is worth +0.4; on Denial +0.2."
               : "Composite A+ (" + comp.score.toFixed(1) + ") — top grade",
      short: nb ? "composite " + nb[0] + " at " + nb[1].toFixed(1) : "composite at A+"
    });
  }

  const nA = gscNextStep("AR", t.ar90pct);
  if (nA && nA.top) out.push({ metric: "90+ AR %", weight: 0.4, top: true, text: "90+ AR " + gscFix(t.ar90pct) + "% — already A+", short: "" });
  else if (nA) {
    let need = null;
    if (t.total != null && t.total > 0 && t.ar90 != null) {
      const r = nA.target / 100;
      need = Math.max(0, Math.ceil((t.ar90 - r * t.total) / (1 - r)) + 1);
    }
    out.push({
      metric: "90+ AR %", weight: 0.4, top: false,
      text: "90+ AR " + gscFix(t.ar90pct) + "% (" + nA.curGrade + ") → under " + nA.target + "% for " + nA.nextGrade
            + (need != null ? ": clear or exclude ≈ " + gscMoney(need) + " more of 90+" : ""),
      short: "90+ under " + nA.target + "%" + (need != null ? " needs ≈" + gscMoney(need) : "")
    });
  }

  const nD = gscNextStep("DSO", t.dso);
  if (nD && nD.top) out.push({ metric: "DSO", weight: 0.4, top: true, text: "DSO " + gscFix(t.dso) + " days — already A+", short: "" });
  else if (nD) {
    let need = null;
    if (t.total != null && t.total > 0 && t.dso > 0) need = Math.max(0, Math.ceil(t.total * (1 - nD.target / t.dso)) + 1);
    out.push({
      metric: "DSO", weight: 0.4, top: false,
      text: "DSO " + gscFix(t.dso) + " (" + nD.curGrade + ") → under " + nD.target + " days for " + nD.nextGrade
            + ": ≈ " + gscFix(t.dso - nD.target) + " days" + (need != null ? ", about " + gscMoney(need) + " less AR" : ""),
      short: "DSO under " + nD.target + (need != null ? " needs ≈" + gscMoney(need) + " less AR" : "")
    });
  }

  const nN = gscNextStep("DENIAL", t.denpct);
  if (nN && nN.top) out.push({ metric: "Denial %", weight: 0.2, top: true, text: "Denial " + gscFix(t.denpct) + "% — already A+", short: "" });
  else if (nN) {
    let need = null;
    if (t.denied != null && t.denied > 0 && t.denpct > 0) need = Math.max(0, Math.ceil(t.denied * (1 - nN.target / t.denpct)) + 1);
    out.push({
      metric: "Denial %", weight: 0.2, top: false,
      text: "Denial " + gscFix(t.denpct) + "% (" + nN.curGrade + ") → under " + nN.target + "% for " + nN.nextGrade
            + (need != null ? ": ≈ " + gscMoney(need) + " fewer denied dollars" : ""),
      short: "denial under " + nN.target + "%" + (need != null ? " needs ≈" + gscMoney(need) : "")
    });
  }
  return out;
}

function gscLeverImpact(sc, i) {
  const c = gscCompute(sc, i);
  const d90 = (c.auto.ar90pct != null && c.cur.ar90pct != null) ? c.auto.ar90pct - c.cur.ar90pct : null;
  const dDs = (c.auto.dso != null && c.cur.dso != null) ? c.auto.dso - c.cur.dso : null;
  const dDn = (c.auto.denpct != null && c.cur.denpct != null) ? c.auto.denpct - c.cur.denpct : null;
  const parts = [];
  if (d90 != null && Math.abs(d90) >= 0.05) parts.push("90+ " + gscSigned(d90, 1, " pts"));
  if (dDs != null && Math.abs(dDs) >= 0.05) parts.push("DSO " + gscSigned(dDs, 1, " days"));
  if (dDn != null && Math.abs(dDn) >= 0.05) parts.push("Denial " + gscSigned(dDn, 1, " pts"));
  return { d90: d90, dDso: dDs, dDen: dDn, text: parts.join(" · ") };
}

// Saved row → form-shaped object, so exports use the exact same maths as the live form.
function gscRecToForm(rec) {
  const s = function(v) { return v == null ? "" : String(v); };
  const ov = rec.tent_overrides || {};
  return {
    meeting_date: rec.meeting_date,
    meeting_date_display: formatMMDDYYYY(rec.meeting_date),
    employee: rec.employee || currentEmp || "",
    practice_name: rec.practice_name || "",
    client_id: rec.client_id == null ? "" : String(rec.client_id), firm: rec.firm || "",
    qoi_name: rec.qoi_name || "", ca_name: rec.ca_name || "",
    total_ar: s(rec.total_ar), ar90_balance: s(rec.ar90_balance),
    ar90_pct: rec.ar90_pct_manual ? s(rec.ar90_pct) : "",
    dso: s(rec.dso), denial_pct: s(rec.denial_pct), denied_dollars: s(rec.denied_dollars),
    levers: (Array.isArray(rec.levers) ? rec.levers : []).map(function(l) {
      return Object.assign(blankGscLever(), {
        id: l.id || blankGscLever().id, desc: l.desc || "", category: l.category || "Other",
        ar90: s(l.ar90), total_ar: s(l.total_ar), denied: s(l.denied),
        include: l.include !== false, note: l.note || ""
      });
    }),
    tent: { ar90_balance: s(ov.ar90_balance), ar90_pct: s(ov.ar90_pct), dso: s(ov.dso),
            denial_pct: s(ov.denial_pct), denied_dollars: s(ov.denied_dollars) },
    notes: rec.notes || ""
  };
}
function gscName(p) { return (p || "").trim() || "All GMED practices"; }

function gscInRange() {
  const q = (gmedFilter.search || "").toLowerCase();
  return gscRecords.filter(function(r) {
    if (gmedFilter.from && r.meeting_date < gmedFilter.from) return false;
    if (gmedFilter.to   && r.meeting_date > gmedFilter.to)   return false;
    if (gmedFilter.emp !== "all" && r.employee !== gmedFilter.emp) return false;
    if (q && !(gscName(r.practice_name) + " " + (r.client_id || "") + " " + (r.firm || "") + " " + (r.qoi_name || "") + " " + (r.ca_name || "")).toLowerCase().includes(q)) return false;
    return true;
  }).sort(function(a, b) {
    return a.meeting_date.localeCompare(b.meeting_date) || gscName(a.practice_name).localeCompare(gscName(b.practice_name));
  });
}

// Plain-text summary — used for "Insert into agenda" and the plain email.
function gscSummaryText(rec) {
  const c = gscCompute(gscRecToForm(rec));
  const line = function(v, g) {
    return "DSO " + gscFix(v.dso) + " (" + g.dso.grade + ") · 90+ " + gscFix(v.ar90pct) + "% (" + g.ar.grade
      + ") · Denial " + gscFix(v.denpct) + "% (" + g.den.grade + ")";
  };
  const gtxt = function(g) { return g.comp.grade + (g.comp.score != null ? " (" + g.comp.score.toFixed(1) + ")" : ""); };
  let t = gscName(rec.practice_name) + " — KPI scorecard\n";
  t += "Current: " + line(c.cur, c.gCur) + " → Grade " + gtxt(c.gCur) + "\n";
  if (c.removed.count) {
    t += "Out of scope: " + c.removed.count + " issue" + (c.removed.count > 1 ? "s" : "") + " — "
      + gscMoney(c.removed.total) + " AR (" + gscMoney(c.removed.ar90) + " in 90+)"
      + (c.removed.denied ? ", " + gscMoney(c.removed.denied) + " denied" : "") + "\n";
  }
  t += "Tentative: " + line(c.tent, c.gTent) + " → Grade " + gtxt(c.gTent);
  const steps = gscPath(c).filter(function(p) { return !p.top && p.metric !== "Composite" && p.short; })
    .sort(function(a, b) { return (b.weight || 0) - (a.weight || 0); }).slice(0, 3);
  if (steps.length) t += "\nNext grade: " + steps.map(function(p) { return p.short; }).join("; ");
  return t;
}

// ── SMALL RENDER HELPERS ──────────────────────────────────────────────────
function gscChip(g, score, big) {
  const col = g && g.color ? g.color : "#64748B";
  const grade = g && g.grade ? g.grade : "—";
  return '<span style="display:inline-flex;align-items:baseline;gap:5px;background:' + col + '22;border:1px solid ' + col + '66;color:' + col
    + ';border-radius:' + (big ? '10px' : '6px') + ';padding:' + (big ? '6px 14px' : '1px 7px') + ';font-weight:900;font-size:' + (big ? '26px' : '11px') + ';line-height:1.2;">'
    + grade + (score != null ? '<span style="font-size:' + (big ? '12px' : '9px') + ';font-weight:700;opacity:.85;">' + score.toFixed(1) + '</span>' : '')
    + '</span>';
}

function gscStrip(g, v) {
  const cell = function(label, val, gr) {
    return '<div style="background:#0F172A;border:1px solid #1F2D3D;border-left:3px solid ' + gr.color + ';border-radius:8px;padding:8px 10px;">'
      + '<div style="font-size:9px;color:#64748B;font-weight:700;letter-spacing:.06em;text-transform:uppercase;">' + label + '</div>'
      + '<div style="display:flex;align-items:baseline;justify-content:space-between;gap:6px;margin-top:3px;">'
        + '<span style="font-size:15px;font-weight:800;color:#E2E8F0;">' + val + '</span>' + gscChip(gr, null, false)
      + '</div></div>';
  };
  return '<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;">'
    + cell("DSO · 40%", gscFix(v.dso), g.dso)
    + cell("90+ AR · 40%", gscFix(v.ar90pct) + (v.ar90pct != null ? "%" : ""), g.ar)
    + cell("Denial · 20%", gscFix(v.denpct) + (v.denpct != null ? "%" : ""), g.den)
    + cell("Composite", g.comp.score != null ? g.comp.score.toFixed(1) : "—", g.comp)
  + '</div>';
}

function gscHero(c) {
  const a = c.gCur.comp, b = c.gTent.comp;
  const delta = (a.score != null && b.score != null) ? b.score - a.score : null;
  return '<div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;background:linear-gradient(135deg,#0C1422 0%,#101c2e 100%);border:1px solid #1E3A5F;border-radius:12px;padding:12px 16px;">'
    + '<div style="font-size:9px;color:#64748B;font-weight:800;letter-spacing:.1em;line-height:1.5;">PRACTICE<br>GRADE</div>'
    + '<div style="text-align:center;"><div style="font-size:9px;color:#64748B;margin-bottom:4px;">CURRENT</div>' + gscChip(a, a.score, true) + '</div>'
    + '<div style="font-size:22px;color:#475569;">→</div>'
    + '<div style="text-align:center;"><div style="font-size:9px;color:#64748B;margin-bottom:4px;">TENTATIVE</div>' + gscChip(b, b.score, true) + '</div>'
    + '<div style="margin-left:auto;text-align:right;font-size:11px;line-height:1.6;">'
      + (delta != null ? '<div style="color:' + (delta > 0 ? '#10B981' : delta < 0 ? '#EF4444' : '#94A3B8') + ';font-weight:800;">' + gscSigned(delta, 1, "") + ' composite</div>' : '<div style="color:#64748B;">Enter current metrics</div>')
      + (c.removed.count ? '<div style="color:#94A3B8;">' + c.removed.count + ' out-of-scope issue' + (c.removed.count > 1 ? 's' : '') + '</div>' : '<div style="color:#475569;">No issues excluded yet</div>')
    + '</div>'
  + '</div>';
}

function gscRemovedHTML(c) {
  if (!c.removed.count) return '<span style="color:#475569;">Nothing excluded yet — add the issues your research ruled out of scope.</span>';
  return 'Excluding <strong style="color:#E2E8F0;">' + c.removed.count + '</strong> issue' + (c.removed.count > 1 ? 's' : '')
    + ': <strong style="color:#5EEAD4;">' + gscMoney(c.removed.total) + '</strong> AR'
    + ' (<strong style="color:#5EEAD4;">' + gscMoney(c.removed.ar90) + '</strong> in 90+)'
    + (c.removed.denied ? ' · <strong style="color:#F59E0B;">' + gscMoney(c.removed.denied) + '</strong> denied' : '');
}

function gscPathHTML(c) {
  const p = gscPath(c);
  if (!p.length) return '<div style="font-size:11px;color:#64748B;">Enter the current metrics to see what it takes to reach the next grade.</div>';
  return p.map(function(x) {
    const col = x.top ? "#10B981" : (x.metric === "Composite" ? "#38BDF8" : "#F59E0B");
    return '<div style="display:flex;gap:8px;align-items:flex-start;font-size:11px;color:#CBD5E1;line-height:1.5;padding:4px 0;border-bottom:1px solid #1E293B;">'
      + '<span style="color:' + col + ';font-weight:900;flex-shrink:0;">' + (x.top ? "✓" : "▸") + '</span>'
      + '<span>' + htmlSafe(x.text) + '</span></div>';
  }).join("");
}

function gscWarnHTML(c) {
  if (!c.warn.length) return "";
  return '<div style="background:#7F1D1D33;border:1px solid #7F1D1D;border-radius:8px;padding:8px 12px;font-size:11px;color:#FCA5A5;line-height:1.6;">'
    + c.warn.map(function(w) { return "⚠ " + htmlSafe(w); }).join("<br>") + '</div>';
}

function gscAutoBadge(isManual) {
  return isManual
    ? '<span style="font-size:8px;font-weight:800;color:#F59E0B;background:#F59E0B22;border-radius:4px;padding:1px 5px;letter-spacing:.05em;">MANUAL</span>'
    : '<span style="font-size:8px;font-weight:800;color:#5EEAD4;background:#14B8A622;border-radius:4px;padding:1px 5px;letter-spacing:.05em;">AUTO</span>';
}

// ── LIVE UPDATE (no re-render, keeps focus while typing) ──────────────────
function gscLive() {
  if (typeof currentView !== "undefined" && currentView !== "gmed") return;
  if (gmedTab !== "scorecard") return;
  const c = gscCompute(gscForm);
  const set = function(id, html) { const el = document.getElementById(id); if (el) el.innerHTML = html; };
  const ph  = function(id, text) { const el = document.getElementById(id); if (el) el.placeholder = text; };

  set("gsc-hero", gscHero(c));
  set("gsc-cur-strip", gscStrip(c.gCur, c.cur));
  ph("gsc-c-ar90pct", c.cur.ar90pct != null && !c.cur.ar90pctManual ? gscFix(c.cur.ar90pct) + "  (auto)" : "auto from balances");
  set("gsc-cb-ar90pct", gscAutoBadge(c.cur.ar90pctManual));

  (gscForm.levers || []).forEach(function(l, i) {
    const imp = gscLeverImpact(gscForm, i);
    set("gsc-imp-" + i, imp.text ? "If excluded: " + imp.text : "Enter amounts to see this issue's impact");
  });
  set("gsc-removed", gscRemovedHTML(c));

  set("gsc-t-total", gscMoney(c.tent.total));
  ph("gsc-t-ar90",    c.auto.ar90    != null ? gscMoney(c.auto.ar90) + "  (auto)" : "auto");
  ph("gsc-t-ar90pct", c.auto.ar90pct != null ? gscFix(c.auto.ar90pct) + "  (auto)" : "auto");
  ph("gsc-t-dso",     c.auto.dso     != null ? gscFix(c.auto.dso) + "  (auto)" : "auto");
  ph("gsc-t-denpct",  c.auto.denpct  != null ? gscFix(c.auto.denpct) + "  (auto)" : "auto");
  ph("gsc-t-denied",  c.auto.denied  != null ? gscMoney(c.auto.denied) + "  (auto)" : "auto");
  set("gsc-tb-ar90",    gscAutoBadge(!!c.manual.ar90));
  set("gsc-tb-ar90pct", gscAutoBadge(!!c.manual.ar90pct));
  set("gsc-tb-dso",     gscAutoBadge(!!c.manual.dso));
  set("gsc-tb-denpct",  gscAutoBadge(!!c.manual.denpct));
  set("gsc-tb-denied",  gscAutoBadge(!!c.manual.denied));

  set("gsc-tent-strip", gscStrip(c.gTent, c.tent));
  set("gsc-path", gscPathHTML(c));
  set("gsc-warn", gscWarnHTML(c));
}

// ── ACTIONS ───────────────────────────────────────────────────────────────
function gscAddLever() {
  if (!Array.isArray(gscForm.levers)) gscForm.levers = [];
  gscForm.levers.push(blankGscLever());
  renderMain();
}
function gscRemoveLever(i) {
  gscForm.levers.splice(i, 1);
  renderMain();
}
function gscToggleLever(i, on) {
  if (!gscForm.levers[i]) return;
  gscForm.levers[i].include = !!on;
  renderMain();
}
function gscClearOverrides() {
  gscForm.tent = { ar90_balance: "", ar90_pct: "", dso: "", denial_pct: "", denied_dollars: "" };
  renderMain();
}

function gscLoadLastLevers() {
  const p = (gscForm.practice_name || "").trim().toLowerCase();
  const prev = gscRecords.filter(function(r) {
    return (r.practice_name || "").trim().toLowerCase() === p
      && r.meeting_date < gscForm.meeting_date && r.id !== currentGscEditId;
  }).sort(function(a, b) { return b.meeting_date.localeCompare(a.meeting_date); })[0];
  if (!prev) return notify("No earlier scorecard for " + gscName(gscForm.practice_name), "err");
  const levs = Array.isArray(prev.levers) ? prev.levers : [];
  if (!levs.length) return notify("The " + formatMMDDYYYY(prev.meeting_date) + " scorecard had no out-of-scope issues", "info");
  const have = new Set((gscForm.levers || []).map(function(l) { return (l.desc || "").trim().toLowerCase(); }));
  const s = function(v) { return v == null ? "" : String(v); };
  let added = 0;
  levs.forEach(function(l) {
    const k = (l.desc || "").trim().toLowerCase();
    if (k && have.has(k)) return;
    gscForm.levers.push(Object.assign(blankGscLever(), {
      desc: l.desc || "", category: l.category || "Other",
      ar90: s(l.ar90), total_ar: s(l.total_ar), denied: s(l.denied),
      include: l.include !== false, note: l.note || ""
    }));
    added++;
  });
  renderMain();
  notify(added ? added + " issue" + (added > 1 ? "s" : "") + " carried forward from " + formatMMDDYYYY(prev.meeting_date) + " — refresh the amounts"
               : "Those issues are already listed", added ? undefined : "info");
}

// Turn one lever into a pre-filled agenda item.
function gscLeverToAgenda(i) {
  const l = gscForm.levers[i];
  if (!l) return;
  const N = gscNumOrNull;
  const a = N(l.ar90) || 0, t = Math.max(N(l.total_ar) || 0, a), d = N(l.denied) || 0;
  const section = l.category === "Payer Issue" ? "Payer Escalations"
                : (d > 0 && !a && !t) ? "Denials" : "AR & Aging";
  const pts = ["Category: " + (l.category || "Other")];
  if (a) pts.push("90+ AR out of scope: " + gscMoney(a));
  if (t && t !== a) pts.push("Total AR out of scope: " + gscMoney(t));
  if (d) pts.push("Denied $ out of scope: " + gscMoney(d));
  const imp = gscLeverImpact(gscForm, i);
  if (imp.text) pts.push("Grade impact if excluded: " + imp.text);
  if ((l.note || "").trim()) pts.push(l.note.trim());

  currentGmedEditId = "";
  gmedForm = Object.assign(blankGmedForm(), {
    meeting_date: gscForm.meeting_date,
    meeting_date_display: formatMMDDYYYY(gscForm.meeting_date),
    employee: gscForm.employee,
    practice_name: gscForm.practice_name,
    section: section,
    agenda_title: "Out of scope: " + ((l.desc || "").trim() || l.category || "issue"),
    agenda_points: pts.map(function(p) { return "• " + p; }).join("\n"),
    priority: "High"
  });
  gmedTab = "agenda";
  renderMain();
  const el = document.getElementById("main"); if (el) el.scrollTop = 0;
  notify("Issue copied into a new agenda item — review and save it");
}

function editGsc(id) {
  const rec = gscRecords.find(function(r) { return r.id === id; });
  if (!rec) return;
  currentGscEditId = id;
  gscForm = gscRecToForm(rec);
  gmedTab = "scorecard";
  renderMain();
  const el = document.getElementById("main"); if (el) el.scrollTop = 0;
}

async function deleteGsc(id) {
  try {
    await sbDelete("gmed_scorecards", "id=eq." + id);
    if (currentGscEditId === id) resetGscForm();
    await loadAll();
    renderMain();
    notify("Scorecard removed", "info");
  } catch (e) { notify("Error: " + e.message, "err"); }
}

async function saveGscRecord() {
  const N = gscNumOrNull;
  if (!gscForm.meeting_date || !gscForm.employee) return notify("Pick the meeting date and presenter", "err");
  const c = gscCompute(gscForm);
  if (c.cur.dso == null && c.cur.ar90pct == null && c.cur.denpct == null)
    return notify("Enter the current DSO, 90+ and denial figures first", "err");

  const practice = (gscForm.practice_name || "").trim();
  const row = gscBuildRow(gscForm);

  // One scorecard per practice per meeting date — update instead of duplicating.
  let targetId = currentGscEditId;
  if (!targetId) {
    const dup = gscRecords.find(function(r) {
      return r.meeting_date === row.meeting_date && (r.practice_name || "").trim().toLowerCase() === practice.toLowerCase();
    });
    if (dup) targetId = dup.id;
  }
  const mergedIntoExisting = !currentGscEditId && !!targetId;

  try {
    await gmedSafeWrite("gmed_scorecards", targetId || null, row);
    const keep = { meeting_date: gscForm.meeting_date, meeting_date_display: gscForm.meeting_date_display, employee: gscForm.employee };
    currentGscEditId = "";
    gscForm = Object.assign(blankGscForm(), keep);
    await loadAll();
    renderMain();
    notify(mergedIntoExisting ? "Updated the existing " + gscName(practice) + " scorecard for this date" : "Scorecard saved");
  } catch (e) { notify("Error: " + e.message, "err"); }
}

function gscInsertSummary(id) {
  const rec = gscRecords.find(function(r) { return r.id === id; });
  if (!rec) return;
  const txt = gscSummaryText(rec);
  gmedForm.agenda_points = (gmedForm.agenda_points && gmedForm.agenda_points.trim() ? gmedForm.agenda_points.trim() + "\n\n" : "") + txt;
  if (!gmedForm.agenda_title.trim()) gmedForm.agenda_title = gscName(rec.practice_name) + " — KPI position";
  if (gmedForm.section === "Other") gmedForm.section = "Performance Metrics";
  renderMain();
  notify("Scorecard summary added to Agenda Points");
}

// ── AGENDA-TAB HOOKS ──────────────────────────────────────────────────────
function gmedTabBar() {
  const b = function(k, label) {
    const on = gmedTab === k;
    return '<button onclick="gmedTab=\'' + k + '\';renderMain()" style="background:' + (on ? '#14B8A6' : '#0F172A')
      + ';border:1px solid ' + (on ? '#14B8A6' : '#334155') + ';color:' + (on ? '#04201D' : '#94A3B8')
      + ';border-radius:8px;padding:8px 14px;font-size:12px;font-weight:' + (on ? '800' : '600') + ';cursor:pointer;">' + label + '</button>';
  };
  return '<div style="display:flex;gap:6px;margin-bottom:14px;">' + b("agenda", "📋 Agenda") + b("scorecard", "🎚 Levers &amp; Practice Grade") + '</div>';
}

function gmedLoadBanner() {
  const msgs = [];
  if (gmedLoadError) msgs.push("GMED agenda table: " + gmedLoadError);
  if (gscLoadError)  msgs.push("Scorecard table: " + gscLoadError);
  if (!msgs.length) return "";
  return '<div style="background:#7F1D1D33;border:1px solid #7F1D1D;border-radius:10px;padding:10px 14px;margin-bottom:12px;font-size:11px;color:#FCA5A5;line-height:1.6;">'
    + '<strong>Database not reachable.</strong> ' + msgs.map(htmlSafe).join("<br>")
    + '<br><span style="color:#94A3B8;">Run the setup SQL for the missing table (it includes the grants), then refresh. The rest of the tool keeps working.</span></div>';
}

function gscDateChips(date) {
  const recs = gscRecords.filter(function(r) { return r.meeting_date === date; })
    .filter(function(r) { return gmedFilter.emp === "all" || r.employee === gmedFilter.emp; });
  if (!recs.length) return "";
  return '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;">'
    + recs.map(function(r) {
      const c = gscCompute(gscRecToForm(r));
      return '<span onclick="editGsc(' + r.id + ')" title="Open scorecard" style="cursor:pointer;display:inline-flex;align-items:center;gap:6px;background:#0F172A;border:1px solid #1E3A5F;border-radius:20px;padding:4px 10px;font-size:11px;color:#CBD5E1;">'
        + '📊 ' + htmlSafe(gscName(r.practice_name)) + ' ' + gscChip(c.gCur.comp, null, false)
        + '<span style="color:#475569;">→</span>' + gscChip(c.gTent.comp, null, false) + '</span>';
    }).join("") + '</div>';
}

function gscAgendaHint() {
  if (!gmedForm.meeting_date) return "";
  const p = (gmedForm.practice_name || "").trim().toLowerCase();
  const rec = gscRecords.find(function(r) {
    return r.meeting_date === gmedForm.meeting_date && (r.practice_name || "").trim().toLowerCase() === p;
  });
  if (!rec) return "";
  const c = gscCompute(gscRecToForm(rec));
  return '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;background:#0C1422;border:1px dashed #1E3A5F;border-radius:8px;padding:8px 12px;margin-top:10px;font-size:11px;color:#CBD5E1;">'
    + '📊 <strong>' + htmlSafe(gscName(rec.practice_name)) + '</strong> scorecard '
    + gscChip(c.gCur.comp, c.gCur.comp.score, false) + '<span style="color:#475569;">→</span>' + gscChip(c.gTent.comp, c.gTent.comp.score, false)
    + '<button class="qbtn" style="margin-left:auto;border-color:#38BDF8;color:#7DD3FC;" onclick="gscInsertSummary(' + rec.id + ')">Insert summary into points</button>'
  + '</div>';
}

// ── SCORECARD TAB VIEW ────────────────────────────────────────────────────
function buildGmedScorecard() {
  if (!gmedFilter.from) gmedFilter.from = firstDayOfMonth();
  if (!gmedFilter.to)   gmedFilter.to   = todayStr();
  if (!gscForm.employee) gscForm.employee = currentEmp;

  const c = gscCompute(gscForm);
  const list = gscInRange();

  // Summary tiles
  const curScores  = list.map(function(r) { return r.current_score; }).filter(function(v) { return v != null; });
  const tentScores = list.map(function(r) { return r.tentative_score; }).filter(function(v) { return v != null; });
  const avg = function(a) { return a.length ? a.reduce(function(s, v) { return s + Number(v); }, 0) / a.length : null; };
  const outAR = list.reduce(function(s, r) {
    return s + (Array.isArray(r.levers) ? r.levers.filter(function(l) { return l.include !== false; })
      .reduce(function(t, l) { return t + Math.max(Number(l.total_ar) || 0, Number(l.ar90) || 0); }, 0) : 0);
  }, 0);

  const practices = Array.from(new Set(
    gscRecords.map(function(r) { return (r.practice_name || "").trim(); })
      .concat(gmedRecords.map(function(g) { return (g.practice_name || "").trim(); }))
      .filter(Boolean))).sort();

  const inp = function(id, val, handler, ph, extraStyle) {
    return '<input id="' + id + '" class="finp" inputmode="decimal" value="' + htmlSafe(val == null ? "" : val) + '" placeholder="' + htmlSafe(ph || "") + '" oninput="' + handler + '" style="' + (extraStyle || "") + '"/>';
  };
  const lbl = function(text, badgeId, badgeHTML) {
    return '<label class="flbl" style="display:flex;align-items:center;gap:6px;">' + text
      + (badgeId ? '<span id="' + badgeId + '" style="margin-left:auto;">' + badgeHTML + '</span>' : '') + '</label>';
  };
  const secHead = function(title, sub, color) {
    return '<div style="display:flex;align-items:baseline;gap:8px;margin:18px 0 8px;padding-bottom:6px;border-bottom:1px solid #1E293B;">'
      + '<span style="font-size:13px;font-weight:800;color:' + color + ';letter-spacing:.02em;">' + title + '</span>'
      + '<span style="font-size:10px;color:#64748B;">' + sub + '</span></div>';
  };
  const grid3 = 'display:grid;grid-template-columns:repeat(3,1fr);gap:10px;';

  // Levers
  const leverRows = (gscForm.levers || []).map(function(l, i) {
    const imp = gscLeverImpact(gscForm, i);
    const off = l.include === false;
    return '<div style="background:#0F172A;border:1px solid ' + (off ? '#1E293B' : '#1F2D3D') + ';border-radius:8px;padding:9px 10px;margin-bottom:8px;opacity:' + (off ? '.55' : '1') + ';">'
      + '<div style="display:flex;gap:8px;align-items:center;">'
        + '<input type="checkbox" ' + (off ? '' : 'checked') + ' onchange="gscToggleLever(' + i + ', this.checked)" title="Include in tentative" style="width:16px;height:16px;cursor:pointer;accent-color:#14B8A6;"/>'
        + '<input class="finp" value="' + htmlSafe(l.desc) + '" placeholder="Issue, e.g. Dr. Patel credentialing hold — BCBS" oninput="gscForm.levers[' + i + '].desc=this.value" style="flex:1;min-width:0;"/>'
        + '<select class="fsel" onchange="gscForm.levers[' + i + '].category=this.value" style="max-width:190px;">'
          + GSC_CATEGORIES.map(function(k) { return '<option value="' + k + '"' + (l.category === k ? ' selected' : '') + '>' + k + '</option>'; }).join("")
        + '</select>'
        + '<button onclick="gscRemoveLever(' + i + ')" title="Remove" style="background:#0F172A;border:1px solid #475569;color:#FCA5A5;width:26px;height:26px;border-radius:50%;cursor:pointer;font-weight:700;flex-shrink:0;">×</button>'
      + '</div>'
      + '<div style="display:grid;grid-template-columns:repeat(3,1fr) auto;gap:8px;margin-top:8px;align-items:end;">'
        + '<div><div style="font-size:9px;color:#64748B;margin-bottom:3px;">90+ AR $</div>' + inp("gsc-l90-" + i, l.ar90, "gscForm.levers[" + i + "].ar90=this.value;gscLive()", "$0") + '</div>'
        + '<div><div style="font-size:9px;color:#64748B;margin-bottom:3px;">Total AR $ <span style="color:#475569;">(if more than 90+)</span></div>' + inp("gsc-lta-" + i, l.total_ar, "gscForm.levers[" + i + "].total_ar=this.value;gscLive()", "= 90+ if blank") + '</div>'
        + '<div><div style="font-size:9px;color:#64748B;margin-bottom:3px;">Denied $</div>' + inp("gsc-lden-" + i, l.denied, "gscForm.levers[" + i + "].denied=this.value;gscLive()", "$0") + '</div>'
        + '<button class="qbtn" onclick="gscLeverToAgenda(' + i + ')" title="Create an agenda item from this issue" style="border-color:#38BDF8;color:#7DD3FC;white-space:nowrap;">→ Agenda</button>'
      + '</div>'
      + '<input class="finp" value="' + htmlSafe(l.note) + '" placeholder="Evidence / why it is out of scope (optional)" oninput="gscForm.levers[' + i + '].note=this.value" style="margin-top:8px;font-size:11px;"/>'
      + '<div id="gsc-imp-' + i + '" style="font-size:10px;color:#5EEAD4;margin-top:6px;">' + (imp.text ? "If excluded: " + imp.text : "Enter amounts to see this issue's impact") + '</div>'
    + '</div>';
  }).join("");

  const tv = gscForm.tent || {};

  const form = '<div class="card">'
    + '<div class="ctitle">' + (currentGscEditId ? 'Edit Scorecard' : 'New Scorecard') + '</div>'
    + '<div class="g2">'
      + '<div><label class="flbl" style="margin-top:0">Meeting Date</label><div style="display:flex;align-items:center;gap:10px;background:linear-gradient(180deg,#101926 0%,#0C1520 100%);border:1px solid #334155;border-radius:10px;padding:0 12px;min-height:44px;"><span style="font-size:14px;color:#5EEAD4;">📅</span><input class="finp" type="date" value="' + gscForm.meeting_date + '" onchange="gscForm.meeting_date=this.value;gscForm.meeting_date_display=formatMMDDYYYY(this.value)" style="background:transparent;border:none;padding:10px 0;color:#E2E8F0;font-size:13px;outline:none;min-width:170px;"/></div></div>'
      + '<div><label class="flbl" style="margin-top:0">Presenter</label><select class="fsel" onchange="gscForm.employee=this.value">' + employees.map(function(e) { return '<option value="' + e + '"' + (gscForm.employee === e ? ' selected' : '') + '>' + e + '</option>'; }).join("") + '</select></div>'
    + '</div>'
    + '<div class="g2">'
      + '<div><label class="flbl">Client ID</label><input class="finp" list="gmed-client-list" value="' + htmlSafe(gscForm.client_id || "") + '" placeholder="Client ID — fills the rest if known" oninput="gscForm.client_id=this.value" onchange="gscAutofillFromClient()"/></div>'
      + '<div><label class="flbl">Firm</label><input class="finp" list="gmed-firm-list" value="' + htmlSafe(gscForm.firm || "") + '" placeholder="Firm" oninput="gscForm.firm=this.value"/></div>'
    + '</div>'
    + '<label class="flbl">Practice</label>'
    + '<div style="display:flex;gap:8px;">'
      + '<input class="finp" list="gsc-practices" value="' + htmlSafe(gscForm.practice_name) + '" placeholder="Practice or BU — blank means all GMED practices" oninput="gscForm.practice_name=this.value" onchange="gscAutofillPeople()" style="flex:1;"/>'
      + '<datalist id="gsc-practices">' + practices.map(function(p) { return '<option value="' + htmlSafe(p) + '">'; }).join("") + '</datalist>'
      + '<button class="qbtn" onclick="gscLoadLastLevers()" title="Copy the out-of-scope issues from this practice\'s previous scorecard" style="white-space:nowrap;">↺ Last cycle\'s issues</button>'
    + '</div>'
    + '<div class="g2">'
      + '<div><label class="flbl">QOI Name</label><input class="finp" list="gmed-qoi-list" value="' + htmlSafe(gscForm.qoi_name || "") + '" placeholder="QOI for this practice" oninput="gscForm.qoi_name=this.value"/></div>'
      + '<div><label class="flbl">CA Name</label><input class="finp" list="gmed-ca-list" value="' + htmlSafe(gscForm.ca_name || "") + '" placeholder="CA for this practice" oninput="gscForm.ca_name=this.value"/></div>'
    + '</div>' + gmedPeopleDatalists()
    + '<div id="gsc-hero" style="margin-top:14px;">' + gscHero(c) + '</div>'

    // CURRENT
    + secHead("Current Position", "as reported — grades use the KPI Metrics scale", "#38BDF8")
    + '<div style="' + grid3 + '">'
      + '<div>' + lbl("Total AR Balance $") + inp("gsc-c-total", gscForm.total_ar, "gscForm.total_ar=this.value;gscLive()", "$0") + '</div>'
      + '<div>' + lbl("90+ AR Balance $") + inp("gsc-c-ar90", gscForm.ar90_balance, "gscForm.ar90_balance=this.value;gscLive()", "$0") + '</div>'
      + '<div>' + lbl("90+ AR %", "gsc-cb-ar90pct", gscAutoBadge(c.cur.ar90pctManual))
        + inp("gsc-c-ar90pct", gscForm.ar90_pct, "gscForm.ar90_pct=this.value;gscLive()",
              c.cur.ar90pct != null && !c.cur.ar90pctManual ? gscFix(c.cur.ar90pct) + "  (auto)" : "auto from balances") + '</div>'
      + '<div>' + lbl("DSO (days)") + inp("gsc-c-dso", gscForm.dso, "gscForm.dso=this.value;gscLive()", "0.0") + '</div>'
      + '<div>' + lbl("Denial %") + inp("gsc-c-denpct", gscForm.denial_pct, "gscForm.denial_pct=this.value;gscLive()", "0.0") + '</div>'
      + '<div>' + lbl("Denied Dollar Value $") + inp("gsc-c-denied", gscForm.denied_dollars, "gscForm.denied_dollars=this.value;gscLive()", "$0") + '</div>'
    + '</div>'
    + '<div id="gsc-cur-strip" style="margin-top:10px;">' + gscStrip(c.gCur, c.cur) + '</div>'

    // LEVERS
    + secHead("Levers", "out-of-scope issues your research ruled out — untick to test with / without", "#14B8A6")
    + leverRows
    + '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">'
      + '<button class="qbtn" onclick="gscAddLever()" style="border-color:#14B8A6;color:#5EEAD4;">+ Add issue</button>'
      + '<span id="gsc-removed" style="font-size:11px;color:#94A3B8;">' + gscRemovedHTML(c) + '</span>'
    + '</div>'

    // TENTATIVE
    + secHead("Tentative Position", "recalculated — type in any field to override it", "#A78BFA")
    + '<div style="' + grid3 + '">'
      + '<div>' + lbl("Total AR (after exclusions)") + '<div id="gsc-t-total" class="finp" style="display:flex;align-items:center;color:#94A3B8;min-height:38px;box-sizing:border-box;">' + gscMoney(c.tent.total) + '</div></div>'
      + '<div>' + lbl("90+ AR Balance $", "gsc-tb-ar90", gscAutoBadge(!!c.manual.ar90))
        + inp("gsc-t-ar90", tv.ar90_balance, "gscForm.tent.ar90_balance=this.value;gscLive()", c.auto.ar90 != null ? gscMoney(c.auto.ar90) + "  (auto)" : "auto") + '</div>'
      + '<div>' + lbl("90+ AR %", "gsc-tb-ar90pct", gscAutoBadge(!!c.manual.ar90pct))
        + inp("gsc-t-ar90pct", tv.ar90_pct, "gscForm.tent.ar90_pct=this.value;gscLive()", c.auto.ar90pct != null ? gscFix(c.auto.ar90pct) + "  (auto)" : "auto") + '</div>'
      + '<div>' + lbl("DSO (days)", "gsc-tb-dso", gscAutoBadge(!!c.manual.dso))
        + inp("gsc-t-dso", tv.dso, "gscForm.tent.dso=this.value;gscLive()", c.auto.dso != null ? gscFix(c.auto.dso) + "  (auto)" : "auto") + '</div>'
      + '<div>' + lbl("Denial %", "gsc-tb-denpct", gscAutoBadge(!!c.manual.denpct))
        + inp("gsc-t-denpct", tv.denial_pct, "gscForm.tent.denial_pct=this.value;gscLive()", c.auto.denpct != null ? gscFix(c.auto.denpct) + "  (auto)" : "auto") + '</div>'
      + '<div>' + lbl("Denied Dollar Value $", "gsc-tb-denied", gscAutoBadge(!!c.manual.denied))
        + inp("gsc-t-denied", tv.denied_dollars, "gscForm.tent.denied_dollars=this.value;gscLive()", c.auto.denied != null ? gscMoney(c.auto.denied) + "  (auto)" : "auto") + '</div>'
    + '</div>'
    + '<div style="display:flex;justify-content:flex-end;margin-top:6px;"><button onclick="gscClearOverrides()" style="background:none;border:none;color:#64748B;font-size:10px;cursor:pointer;text-decoration:underline;">Clear manual overrides</button></div>'
    + '<div id="gsc-tent-strip" style="margin-top:6px;">' + gscStrip(c.gTent, c.tent) + '</div>'

    // PATH
    + secHead("Path to Next Grade", "from the tentative position", "#F59E0B")
    + '<div id="gsc-path">' + gscPathHTML(c) + '</div>'
    + '<div id="gsc-warn" style="margin-top:10px;">' + gscWarnHTML(c) + '</div>'

    + '<label class="flbl">Notes</label><textarea class="finp" rows="2" style="resize:vertical;min-height:54px;" placeholder="Context for the call — data source, as-of date, caveats" oninput="gscForm.notes=this.value">' + htmlSafe(gscForm.notes) + '</textarea>'
    + '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px;">'
      + '<button class="modal-cancel" onclick="resetGscForm();renderMain()">Reset</button>'
      + '<button class="sub-btn" style="margin-top:0;" onclick="saveGscRecord()">' + (currentGscEditId ? 'Update Scorecard' : 'Save Scorecard') + '</button>'
    + '</div>'
    + '<div style="font-size:9px;color:#475569;margin-top:12px;line-height:1.7;border-top:1px solid #1E293B;padding-top:8px;">'
      + 'Same scale as KPI Metrics · Composite = DSO 40% + 90+ AR 40% + Denial 20%<br>'
      + 'DSO: A+ &lt;25 · A 25–30 · B 30–35 · C 35–40 · D 40–50 · F ≥50 &nbsp;|&nbsp; '
      + '90+: A+ &lt;5 · A 5–10 · B 10–15 · C 15–20 · D 20–30 · F ≥30 &nbsp;|&nbsp; '
      + 'Denial: A+ &lt;2 · A 2–3 · B 3–6 · C 6–10 · D 10–15 · F ≥15'
    + '</div>'
  + '</div>';

  // Saved scorecards
  const cards = list.map(function(r) {
    const cc = gscCompute(gscRecToForm(r));
    const row = function(label, a, b) {
      return '<tr><td style="padding:3px 6px 3px 0;color:#64748B;">' + label + '</td>'
        + '<td style="padding:3px 6px;color:#CBD5E1;text-align:right;">' + a + '</td>'
        + '<td style="padding:3px 4px;color:#475569;">→</td>'
        + '<td style="padding:3px 0 3px 6px;color:#E2E8F0;text-align:right;font-weight:700;">' + b + '</td></tr>';
    };
    return '<div class="card" style="padding:12px 14px;margin-bottom:10px;">'
      + '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">'
        + '<span style="font-size:10px;color:#64748B;">' + formatMMDDYYYY(r.meeting_date) + '</span>'
        + '<span style="font-size:13px;font-weight:800;color:#E2E8F0;">' + htmlSafe(gscName(r.practice_name)) + '</span>' + gmedPeopleBadges(r)
        + '<span style="margin-left:auto;display:flex;gap:6px;">'
          + '<button class="qbtn" onclick="editGsc(' + r.id + ')">Edit</button>'
          + '<button class="qbtn" onclick="deleteGsc(' + r.id + ')">Delete</button>'
        + '</span>'
      + '</div>'
      + '<div style="display:flex;align-items:center;gap:8px;margin:10px 0;">'
        + gscChip(cc.gCur.comp, cc.gCur.comp.score, false) + '<span style="color:#475569;">→</span>' + gscChip(cc.gTent.comp, cc.gTent.comp.score, false)
        + (cc.removed.count ? '<span style="font-size:10px;color:#5EEAD4;margin-left:6px;">' + cc.removed.count + ' excluded · ' + gscMoney(cc.removed.total) + ' AR</span>' : '')
      + '</div>'
      + '<table style="width:100%;border-collapse:collapse;font-size:11px;">'
        + row("DSO", gscFix(cc.cur.dso), gscFix(cc.tent.dso))
        + row("90+ AR %", gscFix(cc.cur.ar90pct) + "%", gscFix(cc.tent.ar90pct) + "%")
        + row("Denial %", gscFix(cc.cur.denpct) + "%", gscFix(cc.tent.denpct) + "%")
        + row("Denied $", gscMoney(cc.cur.denied), gscMoney(cc.tent.denied))
      + '</table>'
    + '</div>';
  }).join("") || '<div class="card"><div class="empty">No scorecards in the selected range</div></div>';

  const filterBar = '<div class="card" style="padding:12px 16px;margin-bottom:12px;">'
    + '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">'
      + '<input type="text" value="' + htmlSafe(gmedFilter.search) + '" placeholder="Search practice" oninput="gmedFilter.search=this.value;renderMain()" style="flex:1;min-width:180px;background:#0F172A;border:1px solid #334155;border-radius:7px;padding:7px 11px;color:#E2E8F0;font-size:12px;outline:none;"/>'
      + '<div style="display:flex;align-items:center;gap:6px;background:#0F172A;border:1px solid #334155;border-radius:7px;padding:0 8px;"><span style="font-size:12px;color:#94A3B8;">📅</span><input type="date" value="' + gmedFilter.from + '" onchange="gmedFilter.from=this.value;gmedFilter.from_display=formatMMDDYYYY(this.value);renderMain()" style="background:transparent;border:none;padding:7px 0;color:#E2E8F0;font-size:12px;outline:none;min-width:130px;"/></div>'
      + '<div style="display:flex;align-items:center;gap:6px;background:#0F172A;border:1px solid #334155;border-radius:7px;padding:0 8px;"><span style="font-size:12px;color:#94A3B8;">📅</span><input type="date" value="' + gmedFilter.to + '" onchange="gmedFilter.to=this.value;gmedFilter.to_display=formatMMDDYYYY(this.value);renderMain()" style="background:transparent;border:none;padding:7px 0;color:#E2E8F0;font-size:12px;outline:none;min-width:130px;"/></div>'
      + '<button class="qbtn" onclick="setGmedQuickRange(\'cycle\')">Cycle</button>'
      + '<button class="qbtn" onclick="setGmedQuickRange(\'mtd\')">MTD</button>'
      + '<button class="qbtn" onclick="setGmedQuickRange(\'all\')">All</button>'
      + '<button class="qbtn" onclick="openCSVModal(\'gmed\')" style="border-color:#10B981;color:#10B981;">CSV</button>'
      + '<button class="qbtn" onclick="runGmedWordDownload()" style="border-color:#14B8A6;color:#5EEAD4;">Word</button>'
    + '</div>'
  + '</div>';

  return '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px;">'
      + '<div style="font-size:20px;font-weight:800;color:#F8FAFC;">🏛 GMED Practices Agenda</div>'
      + '<div style="font-size:11px;color:#64748B;">Exclude out-of-scope issues to see the practice grade you are really accountable for</div>'
    + '</div>'
    + gmedTabBar() + gmedLoadBanner()
    + '<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:18px;">'
      + '<div class="scard"><div class="sl">Scorecards</div><div class="sv" style="color:#38BDF8;">' + list.length + '</div><div class="ss">selected range</div></div>'
      + '<div class="scard"><div class="sl">Avg Current</div><div class="sv" style="color:#F59E0B;">' + (avg(curScores) != null ? avg(curScores).toFixed(1) : "—") + '</div><div class="ss">composite score</div></div>'
      + '<div class="scard"><div class="sl">Avg Tentative</div><div class="sv" style="color:#10B981;">' + (avg(tentScores) != null ? avg(tentScores).toFixed(1) : "—") + '</div><div class="ss">after exclusions</div></div>'
      + '<div class="scard"><div class="sl">AR Excluded</div><div class="sv" style="color:#A78BFA;font-size:20px;">' + gscMoney(outAR) + '</div><div class="ss">out of scope</div></div>'
    + '</div>'
    + filterBar
    + '<div class="two-col">' + form + '<div>' + cards + '</div></div>';
}

// ══════════════════════════════════════════════════════════════════════════
// GMED — SUMMARY OF PRACTICES  +  QOI / CA NAMES
// Picking "Summary of Practices" as the agenda section turns the form into a
// metrics grid for every practice. Each row is saved as that practice's
// scorecard for the meeting date (the same record the Levers tab edits), so
// numbers are entered once and both views stay in step. One agenda item per
// date holds the summary notes; its figures are always drawn live.
//
// Consolidation (no charge or billed figures needed):
//   90+ %   = Σ 90+ ÷ Σ Total AR
//   DSO     = Σ AR ÷ Σ (AR ÷ DSO)          — each practice's daily charges
//   Denial% = Σ denied ÷ Σ (denied ÷ rate) — each practice's billed dollars
//   Falls back to a simple average when a practice is missing the inputs.
// ══════════════════════════════════════════════════════════════════════════

// ── safe writes: survive the QOI / CA columns not existing yet ────────────
async function gmedSafeWrite(table, id, row) {
  // Optional columns are stripped one at a time, only when Supabase names
  // them as missing — so a half-run migration loses only what is missing.
  const OPTIONAL = { client_id: "Client ID", firm: "Firm", qoi_name: "QOI", ca_name: "CA" };
  const go = function(r) { return id ? sbPatch(table, "id=eq." + id, r) : sbPost(table, r); };
  const r = Object.assign({}, row);
  const skipped = [];
  for (let attempt = 0; attempt <= Object.keys(OPTIONAL).length; attempt++) {
    try {
      const out = await go(r);
      if (skipped.length) {
        gmedPeopleColsMissing = true;
        notify("Saved, but " + skipped.join(" / ") + " " + (skipped.length > 1 ? "were" : "was") + " skipped — run the new SQL to store " + (skipped.length > 1 ? "them" : "it"), "err");
      }
      return out;
    } catch (e) {
      const m = String((e && e.message) || "");
      const col = Object.keys(OPTIONAL).find(function(c) { return c in r && (m.indexOf("'" + c + "'") !== -1 || new RegExp("\\b" + c + "\\b").test(m)); });
      if (!col) throw e;
      delete r[col];
      skipped.push(OPTIONAL[col]);
    }
  }
  throw new Error("Save failed after removing optional columns");
}

// ── scorecard row builder (shared by the Levers tab and the summary grid) ─
function gscBuildRow(form) {
  const N = gscNumOrNull;
  const c = gscCompute(form);
  const r2 = function(v) { return v == null || !Number.isFinite(v) ? null : Math.round(v * 100) / 100; };
  const levers = (form.levers || []).filter(function(l) {
    return (l.desc || "").trim() || N(l.ar90) || N(l.total_ar) || N(l.denied);
  }).map(function(l) {
    return { id: l.id, desc: (l.desc || "").trim(), category: l.category || "Other",
             ar90: N(l.ar90), total_ar: N(l.total_ar), denied: N(l.denied),
             include: l.include !== false, note: (l.note || "").trim() };
  });
  const tv = form.tent || {};
  return {
    meeting_date: form.meeting_date,
    employee: form.employee,
    practice_name: (form.practice_name || "").trim(),
    client_id: String(form.client_id || "").trim(),
    firm: (form.firm || "").trim(),
    qoi_name: (form.qoi_name || "").trim(),
    ca_name: (form.ca_name || "").trim(),
    total_ar: N(form.total_ar),
    ar90_balance: N(form.ar90_balance),
    ar90_pct: r2(c.cur.ar90pct),
    ar90_pct_manual: !!c.cur.ar90pctManual,
    dso: N(form.dso),
    denial_pct: N(form.denial_pct),
    denied_dollars: N(form.denied_dollars),
    levers: levers,
    tent_overrides: { ar90_balance: N(tv.ar90_balance), ar90_pct: N(tv.ar90_pct), dso: N(tv.dso),
                      denial_pct: N(tv.denial_pct), denied_dollars: N(tv.denied_dollars) },
    tent_total_ar: r2(c.tent.total),
    tent_ar90_balance: r2(c.tent.ar90),
    tent_ar90_pct: r2(c.tent.ar90pct),
    tent_dso: r2(c.tent.dso),
    tent_denial_pct: r2(c.tent.denpct),
    tent_denied_dollars: r2(c.tent.denied),
    current_grade: c.gCur.comp.grade === "—" ? null : c.gCur.comp.grade,
    current_score: c.gCur.comp.score,
    tentative_grade: c.gTent.comp.grade === "—" ? null : c.gTent.comp.grade,
    tentative_score: c.gTent.comp.score,
    notes: (form.notes || "").trim(),
    updated_at: new Date().toISOString()
  };
}

// ── QOI / CA names ────────────────────────────────────────────────────────
function gmedKnownPeople() {
  const qoi = new Set(), ca = new Set(), firms = new Set(), practices = new Set();
  const byPractice = {}, byClient = {};
  const rows = []
    .concat(gmedRecords.map(function(g) { return { p: g.practice_name, q: g.qoi_name, c: g.ca_name, id: g.client_id, f: g.firm, d: g.meeting_date }; }))
    .concat(gscRecords.map(function(r) { return { p: r.practice_name, q: r.qoi_name, c: r.ca_name, id: r.client_id, f: r.firm, d: r.meeting_date }; }))
    .sort(function(a, b) { return String(a.d || "").localeCompare(String(b.d || "")); });
  const keep = function(obj, key, val) { if (val) obj[key] = val; };      // latest non-empty wins
  rows.forEach(function(x) {
    const p = (x.p || "").trim(), q = (x.q || "").trim(), c = (x.c || "").trim(),
          id = String(x.id == null ? "" : x.id).trim(), f = (x.f || "").trim();
    if (q) qoi.add(q);
    if (c) ca.add(c);
    if (f) firms.add(f);
    if (p) {
      practices.add(p);
      const k = p.toLowerCase();
      if (!byPractice[k]) byPractice[k] = { practice: p, qoi: "", ca: "", client_id: "", firm: "" };
      keep(byPractice[k], "qoi", q); keep(byPractice[k], "ca", c); keep(byPractice[k], "client_id", id); keep(byPractice[k], "firm", f);
    }
    if (id) {
      const k = id.toLowerCase();
      if (!byClient[k]) byClient[k] = { client_id: id, practice: "", qoi: "", ca: "", firm: "" };
      keep(byClient[k], "practice", p); keep(byClient[k], "qoi", q); keep(byClient[k], "ca", c); keep(byClient[k], "firm", f);
    }
  });
  (typeof agendaRecords !== "undefined" ? agendaRecords : []).forEach(function(a) {
    if (a && a.ca_name) ca.add(String(a.ca_name).trim());
  });
  const sorted = function(s) { return Array.from(s).filter(Boolean).sort(function(a, b) { return a.localeCompare(b); }); };
  const clients = Object.keys(byClient).map(function(k) { return byClient[k]; })
    .sort(function(a, b) { return a.client_id.localeCompare(b.client_id, undefined, { numeric: true }); });
  return { qoi: sorted(qoi), ca: sorted(ca), firms: sorted(firms), practices: sorted(practices),
           clients: clients, byPractice: byPractice, byClient: byClient };
}

function gmedPeopleDatalists() {
  const k = gmedKnownPeople();
  const opts = function(list) { return list.map(function(v) { return '<option value="' + htmlSafe(v) + '">'; }).join(""); };
  return '<datalist id="gmed-client-list">' + k.clients.map(function(c) {
      const hint = [c.practice, c.firm].filter(Boolean).join(" — ");
      return '<option value="' + htmlSafe(c.client_id) + '">' + htmlSafe(hint) + '</option>';
    }).join("") + '</datalist>'
    + '<datalist id="gmed-firm-list">' + opts(k.firms) + '</datalist>'
    + '<datalist id="gmed-practice-list">' + opts(k.practices) + '</datalist>'
    + '<datalist id="gmed-qoi-list">' + opts(k.qoi) + '</datalist>'
    + '<datalist id="gmed-ca-list">' + opts(k.ca) + '</datalist>';
}

// Fill blank fields on `target` from history. mode "client" looks up by
// Client ID; mode "practice" looks up by Practice Name. Never overwrites.
function gmedAutofillTarget(target, mode) {
  const k = gmedKnownPeople();
  const info = mode === "client"
    ? k.byClient[String(target.client_id == null ? "" : target.client_id).trim().toLowerCase()]
    : k.byPractice[(target.practice_name || "").trim().toLowerCase()];
  if (!info) return false;
  const fill = function(field, val) { if (!String(target[field] == null ? "" : target[field]).trim() && val) target[field] = val; };
  if (mode === "client") fill("practice_name", info.practice);
  else fill("client_id", info.client_id);
  fill("firm", info.firm);
  fill("qoi_name", info.qoi);
  fill("ca_name", info.ca);
  return true;
}

function gmedAutofillPeople()     { gmedAutofillTarget(gmedForm, "practice"); }
function gmedAutofillFromClient() { gmedAutofillTarget(gmedForm, "client"); }
function gscAutofillPeople()     { gmedAutofillTarget(gscForm, "practice"); renderMain(); }
function gscAutofillFromClient() { gmedAutofillTarget(gscForm, "client"); renderMain(); }

function gmedPeopleBadges(r) {
  const id = String(r.client_id == null ? "" : r.client_id).trim(), f = (r.firm || "").trim(),
        q = (r.qoi_name || "").trim(), c = (r.ca_name || "").trim();
  return (id ? '<span class="jbadge" style="background:#33415566;color:#E2E8F0;">#' + htmlSafe(id) + '</span>' : '')
       + (f ? '<span class="jbadge" style="background:#B4530922;color:#FCD34D;">' + htmlSafe(f) + '</span>' : '')
       + (q ? '<span class="jbadge" style="background:#7C3AED22;color:#C4B5FD;">QOI · ' + htmlSafe(q) + '</span>' : '')
       + (c ? '<span class="jbadge" style="background:#0369A122;color:#7DD3FC;">CA · ' + htmlSafe(c) + '</span>' : '');
}

// One-line identity used in tables and text exports: "#12345 · Firm · QOI x · CA y"
function gmedIdentityLine(r, withPeople) {
  const parts = [];
  const id = String(r.client_id == null ? "" : r.client_id).trim();
  if (id) parts.push("#" + id);
  if ((r.firm || "").trim()) parts.push(r.firm.trim());
  if (withPeople) {
    if ((r.qoi_name || "").trim()) parts.push("QOI " + r.qoi_name.trim());
    if ((r.ca_name || "").trim()) parts.push("CA " + r.ca_name.trim());
  }
  return parts.join(" · ");
}

function gmedPeopleFieldsHTML() {
  return '<div class="g2">'
    + '<div><label class="flbl">Firm</label><input class="finp" list="gmed-firm-list" value="' + htmlSafe(gmedForm.firm || "") + '" placeholder="Firm" oninput="gmedForm.firm=this.value"/></div>'
    + '<div><label class="flbl">Practice Name</label><input class="finp" list="gmed-practice-list" value="' + htmlSafe(gmedForm.practice_name) + '" placeholder="Practice or BU (blank = all practices)" oninput="gmedForm.practice_name=this.value" onchange="gmedAutofillPeople();renderMain()"/></div>'
  + '</div>'
  + '<div class="g2">'
    + '<div><label class="flbl">QOI Name</label><input class="finp" list="gmed-qoi-list" value="' + htmlSafe(gmedForm.qoi_name || "") + '" placeholder="QOI for this practice" oninput="gmedForm.qoi_name=this.value"/></div>'
    + '<div><label class="flbl">CA Name</label><input class="finp" list="gmed-ca-list" value="' + htmlSafe(gmedForm.ca_name || "") + '" placeholder="CA for this practice" oninput="gmedForm.ca_name=this.value"/></div>'
  + '</div>' + gmedPeopleDatalists();
}

// ── consolidation ─────────────────────────────────────────────────────────
function gmedConsolidate(vals) {
  let sAR = 0, s90 = 0, nBal = 0, pctSum = 0, pctN = 0, allBal = true;
  let dsoAR = 0, charges = 0, dsoSum = 0, dsoN = 0, allDsoW = true;
  let denSumW = 0, billed = 0, denPctSum = 0, denPctN = 0, allDenW = true;
  let sDen = 0, anyDen = false, sARall = 0, anyAR = false;

  vals.forEach(function(v) {
    if (v.total != null) { sARall += v.total; anyAR = true; }
    if (v.denied != null) { sDen += v.denied; anyDen = true; }

    if (v.ar90pct != null) {
      pctSum += v.ar90pct; pctN++;
      if (v.total != null && v.total > 0 && v.ar90 != null) { sAR += v.total; s90 += v.ar90; nBal++; }
      else allBal = false;
    }
    if (v.dso != null) {
      dsoSum += v.dso; dsoN++;
      if (v.total != null && v.total > 0 && v.dso > 0) { dsoAR += v.total; charges += v.total / v.dso; }
      else allDsoW = false;
    }
    if (v.denpct != null) {
      denPctSum += v.denpct; denPctN++;
      if (v.denied != null && v.denied > 0 && v.denpct > 0) { denSumW += v.denied; billed += v.denied / (v.denpct / 100); }
      else if (v.denpct === 0 && v.denied === 0) { /* contributes 0 at unknown weight */ allDenW = false; }
      else allDenW = false;
    }
  });

  const ar90pct = pctN ? ((allBal && sAR > 0) ? s90 / sAR * 100 : pctSum / pctN) : null;
  const dso     = dsoN ? ((allDsoW && charges > 0) ? dsoAR / charges : dsoSum / dsoN) : null;
  const denpct  = denPctN ? ((allDenW && billed > 0) ? denSumW / billed * 100 : denPctSum / denPctN) : null;
  return {
    total: anyAR ? sARall : null,
    ar90: nBal ? s90 : null,
    ar90pct: ar90pct, dso: dso, denpct: denpct,
    denied: anyDen ? sDen : null,
    method: {
      ar:  pctN ? ((allBal && sAR > 0) ? "weighted" : "average") : null,
      dso: dsoN ? ((allDsoW && charges > 0) ? "weighted" : "average") : null,
      den: denPctN ? ((allDenW && billed > 0) ? "weighted" : "average") : null
    }
  };
}

// forms: gsc form-like objects (gscRecToForm(rec) or a summary row form)
function gmedSummaryStats(forms) {
  const per = forms.map(function(f) {
    const c = gscCompute(f);
    return { form: f, c: c, name: gscName(f.practice_name), hasLev: c.removed.count > 0 || Object.keys(c.manual).length > 0 };
  });
  const cur  = gmedConsolidate(per.map(function(p) { return p.c.cur; }));
  const tent = gmedConsolidate(per.map(function(p) { return p.c.tent; }));
  const g = function(v) { return { dso: getKpiGrade("DSO", v.dso), ar: getKpiGrade("AR", v.ar90pct), den: getKpiGrade("DENIAL", v.denpct), comp: calcKpiComposite(v.dso, v.ar90pct, v.denpct) }; };
  const dist = { "A+": 0, "A": 0, "B": 0, "C": 0, "D": 0, "F": 0 };
  const escalated = [];
  per.forEach(function(p) {
    const gr = p.c.gCur.comp.grade;
    if (dist[gr] != null) dist[gr]++;
    if (gr === "D" || gr === "F") escalated.push(p.name);
  });
  return { n: per.length, per: per, cur: cur, tent: tent, gCur: g(cur), gTent: g(tent),
           dist: dist, escalated: escalated, anyLevers: per.some(function(p) { return p.hasLev; }) };
}

function gmedSummaryText(st) {
  const gtxt = function(g) { return g.comp.grade + (g.comp.score != null ? " (" + g.comp.score.toFixed(1) + ")" : ""); };
  const line = function(v) {
    return "Total AR " + gscMoney(v.total) + " · 90+ " + gscMoney(v.ar90) + " (" + gscFix(v.ar90pct) + "%)"
      + " · DSO " + gscFix(v.dso) + " · Denial " + gscFix(v.denpct) + "% · Denied " + gscMoney(v.denied);
  };
  const out = [];
  out.push("Practices: " + st.n);
  out.push("Overall: " + line(st.cur) + " → Grade " + gtxt(st.gCur));
  if (st.anyLevers) out.push("Tentative overall (after levers): " + line(st.tent) + " → Grade " + gtxt(st.gTent));
  out.push("Grade mix: " + Object.keys(st.dist).map(function(k) { return k + " " + st.dist[k]; }).join(" · "));
  if (st.escalated.length) out.push("Escalated (D/F): " + st.escalated.join(", "));
  out.push("");
  st.per.forEach(function(p) {
    const f = p.form, c = p.c;
    const ppl = [];
    if (String(f.client_id || "").trim()) ppl.push("#" + String(f.client_id).trim());
    if ((f.firm || "").trim()) ppl.push(f.firm.trim());
    if ((f.qoi_name || "").trim()) ppl.push("QOI: " + f.qoi_name.trim());
    if ((f.ca_name || "").trim()) ppl.push("CA: " + f.ca_name.trim());
    out.push("• " + p.name + (ppl.length ? " (" + ppl.join(", ") + ")" : "")
      + ": 90+ " + gscFix(c.cur.ar90pct) + "% · DSO " + gscFix(c.cur.dso) + " · Denial " + gscFix(c.cur.denpct) + "% → "
      + gtxt(c.gCur) + (p.hasLev ? "  |  tentative " + gtxt(c.gTent) : ""));
  });
  return out.join("\n");
}

function gmedOverallHTML(st) {
  const tile = function(label, val, sub, color) {
    return '<div style="background:#0F172A;border:1px solid #1F2D3D;border-radius:8px;padding:8px 10px;min-width:0;">'
      + '<div style="font-size:9px;color:#64748B;font-weight:700;letter-spacing:.06em;text-transform:uppercase;">' + label + '</div>'
      + '<div style="font-size:15px;font-weight:800;color:' + (color || "#E2E8F0") + ';margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + val + '</div>'
      + (sub ? '<div style="font-size:9px;color:#64748B;margin-top:2px;">' + sub + '</div>' : '')
    + '</div>';
  };
  const m = st.cur.method;
  const mix = Object.keys(st.dist).filter(function(k) { return st.dist[k]; }).map(function(k) {
    const col = k === "A+" ? "#34D399" : k === "A" ? "#10B981" : k === "B" ? "#3B82F6" : k === "C" ? "#F59E0B" : k === "D" ? "#F97316" : "#EF4444";
    return '<span style="background:' + col + '22;color:' + col + ';border-radius:5px;padding:1px 7px;font-weight:800;">' + k + ' × ' + st.dist[k] + '</span>';
  }).join(" ");
  return '<div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:10px;">'
      + '<div style="font-size:9px;color:#64748B;font-weight:800;letter-spacing:.1em;line-height:1.5;">OVERALL<br>GRADE</div>'
      + gscChip(st.gCur.comp, st.gCur.comp.score, true)
      + (st.anyLevers ? '<span style="color:#475569;font-size:20px;">→</span>' + gscChip(st.gTent.comp, st.gTent.comp.score, true)
          + '<span style="font-size:10px;color:#64748B;">tentative<br>after levers</span>' : '')
      + '<div style="margin-left:auto;font-size:11px;color:#94A3B8;text-align:right;line-height:1.7;">'
        + (mix || '<span style="color:#475569;">no grades yet</span>')
        + (st.escalated.length ? '<br><span style="color:#F87171;">Escalated: ' + st.escalated.map(htmlSafe).join(", ") + '</span>' : '')
      + '</div>'
    + '</div>'
    + '<div style="display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px;">'
      + tile("Practices", st.n, "in this summary", "#38BDF8")
      + tile("Total AR", gscMoney(st.cur.total), "sum")
      + tile("90+ AR", gscFix(st.cur.ar90pct) + (st.cur.ar90pct != null ? "%" : ""), (st.cur.ar90 != null ? gscMoney(st.cur.ar90) + " · " : "") + (m.ar || ""), st.gCur.ar.color)
      + tile("DSO", gscFix(st.cur.dso), m.dso ? m.dso + " by AR" : "", st.gCur.dso.color)
      + tile("Denial %", gscFix(st.cur.denpct) + (st.cur.denpct != null ? "%" : ""), m.den ? m.den + " by $" : "", st.gCur.den.color)
      + tile("Denied $", gscMoney(st.cur.denied), "sum")
    + '</div>';
}

// ── summary grid state helpers ────────────────────────────────────────────
function gmedBlankSumRow(p) {
  return Object.assign({
    key: "S" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    id: null, client_id: "", firm: "", practice_name: "", qoi_name: "", ca_name: "",
    total_ar: "", ar90_balance: "", ar90_pct: "", dso: "", denial_pct: "", denied_dollars: ""
  }, p || {});
}

function gmedSumRowRec(r) {
  const d = gmedForm.meeting_date;
  if (r.id) {
    const byId = gscRecords.find(function(x) { return x.id === r.id; });
    if (byId && byId.meeting_date === d) return byId;
  }
  const k = (r.practice_name || "").trim().toLowerCase();
  if (!k) return null;
  return gscRecords.find(function(x) { return x.meeting_date === d && (x.practice_name || "").trim().toLowerCase() === k; }) || null;
}

function gmedSumRowForm(r) {
  const rec = gmedSumRowRec(r);
  const base = rec ? gscRecToForm(rec) : blankGscForm();
  return Object.assign(base, {
    meeting_date: gmedForm.meeting_date,
    meeting_date_display: formatMMDDYYYY(gmedForm.meeting_date),
    employee: gmedForm.employee || (rec && rec.employee) || currentEmp,
    client_id: r.client_id, firm: r.firm,
    practice_name: r.practice_name, qoi_name: r.qoi_name, ca_name: r.ca_name,
    total_ar: r.total_ar, ar90_balance: r.ar90_balance, ar90_pct: r.ar90_pct,
    dso: r.dso, denial_pct: r.denial_pct, denied_dollars: r.denied_dollars
  });
}

function gmedEnsureSummaryRows(force) {
  const d = gmedForm.meeting_date;
  if (!force && gmedSumDate === d) return;
  if (!force && gmedSumDirty && gmedSumRows.length) { gmedSumDate = d; return; }   // keep typed rows if only the date moved
  const s = function(v) { return v == null ? "" : String(v); };
  const recs = gscRecords.filter(function(r) { return r.meeting_date === d && (r.practice_name || "").trim(); })
    .sort(function(a, b) { return gscName(a.practice_name).localeCompare(gscName(b.practice_name)); });
  gmedSumRows = recs.length
    ? recs.map(function(r) {
        return gmedBlankSumRow({ id: r.id, client_id: r.client_id == null ? "" : String(r.client_id), firm: r.firm || "", practice_name: r.practice_name.trim(), qoi_name: r.qoi_name || "", ca_name: r.ca_name || "",
          total_ar: s(r.total_ar), ar90_balance: s(r.ar90_balance), ar90_pct: r.ar90_pct_manual ? s(r.ar90_pct) : "",
          dso: s(r.dso), denial_pct: s(r.denial_pct), denied_dollars: s(r.denied_dollars) });
      })
    : [gmedBlankSumRow()];
  gmedSumDate = d; gmedSumDirty = false; gmedSumRemoved = [];
  const item = gmedRecords.find(function(g) { return g.meeting_date === d && g.section === GMED_SUMMARY_SECTION; });
  if (item && !currentGmedEditId) {
    gmedForm.discussion_notes = item.discussion_notes || "";
    gmedForm.item_status = item.item_status || "Planned";
  }
}

function gmedSumSet(i, field, value) {
  const r = gmedSumRows[i];
  if (!r) return;
  r[field] = value;
  gmedSumDirty = true;
  gmedSumLive();
}
function gmedSumAutofill(i) {
  const r = gmedSumRows[i];
  if (!r) return;
  gmedAutofillTarget(r, "practice");
  renderMain();
}
function gmedSumAutofillClient(i) {
  const r = gmedSumRows[i];
  if (!r) return;
  gmedAutofillTarget(r, "client");
  renderMain();
}
function gmedSumAddRow() { gmedSumRows.push(gmedBlankSumRow()); gmedSumDirty = true; renderMain(); }
function gmedSumRemoveRow(i) {
  const r = gmedSumRows[i];
  if (!r) return;
  const rec = gmedSumRowRec(r);
  if (rec) {
    const nLev = Array.isArray(rec.levers) ? rec.levers.length : 0;
    if (!confirm("Remove " + gscName(r.practice_name) + " from the " + formatMMDDYYYY(gmedForm.meeting_date) + " summary?\n\n"
      + "Its saved metrics" + (nLev ? " and " + nLev + " lever" + (nLev > 1 ? "s" : "") : "") + " for this date will be deleted when you save.")) return;
    gmedSumRemoved.push(rec.id);
  }
  gmedSumRows.splice(i, 1);
  if (!gmedSumRows.length) gmedSumRows.push(gmedBlankSumRow());
  gmedSumDirty = true;
  renderMain();
}
function gmedSumLastCycle() {
  const d = gmedForm.meeting_date;
  const prevDate = gscRecords.filter(function(r) { return r.meeting_date < d && (r.practice_name || "").trim(); })
    .map(function(r) { return r.meeting_date; }).sort().pop();
  if (!prevDate) return notify("No earlier practice metrics to copy the list from", "err");
  gmedSumRows = gmedSumRows.filter(function(r) {
    return (r.practice_name || "").trim() || r.total_ar || r.ar90_balance || r.dso || r.denial_pct || r.denied_dollars || r.ar90_pct;
  });
  const have = new Set(gmedSumRows.map(function(r) { return (r.practice_name || "").trim().toLowerCase(); }).filter(Boolean));
  let added = 0;
  gscRecords.filter(function(r) { return r.meeting_date === prevDate && (r.practice_name || "").trim(); })
    .sort(function(a, b) { return gscName(a.practice_name).localeCompare(gscName(b.practice_name)); })
    .forEach(function(r) {
      const k = r.practice_name.trim().toLowerCase();
      if (have.has(k)) return;
      gmedSumRows.push(gmedBlankSumRow({ client_id: r.client_id == null ? "" : String(r.client_id), firm: r.firm || "", practice_name: r.practice_name.trim(), qoi_name: r.qoi_name || "", ca_name: r.ca_name || "" }));
      added++;
    });
  if (!gmedSumRows.length) gmedSumRows.push(gmedBlankSumRow());
  gmedSumDirty = true;
  renderMain();
  notify(added ? added + " practice" + (added > 1 ? "s" : "") + " listed from " + formatMMDDYYYY(prevDate) + " — enter this cycle's numbers"
               : "Every practice from " + formatMMDDYYYY(prevDate) + " is already listed", added ? undefined : "info");
}

function gmedSumNamedForms() {
  return gmedSumRows.filter(function(r) { return (r.practice_name || "").trim(); }).map(gmedSumRowForm);
}

function gmedSumLive() {
  if (typeof currentView !== "undefined" && currentView !== "gmed") return;
  if (gmedTab !== "agenda" || gmedForm.section !== GMED_SUMMARY_SECTION) return;
  gmedSumRows.forEach(function(r, i) {
    const c = gscCompute(gmedSumRowForm(r));
    const ph = document.getElementById("gsum-pct-" + i);
    if (ph) ph.placeholder = (c.cur.ar90pct != null && !c.cur.ar90pctManual) ? gscFix(c.cur.ar90pct) + " auto" : "auto";
    const gc = document.getElementById("gsum-g-" + i);
    if (gc) gc.innerHTML = gmedSumGradeCell(c);
  });
  const ov = document.getElementById("gsum-overall");
  if (ov) ov.innerHTML = gmedOverallHTML(gmedSummaryStats(gmedSumNamedForms()));
  const sv = document.getElementById("gsum-save");
  if (sv) { const n = gmedSumNamedForms().length; sv.textContent = "Save Summary · " + n + " practice" + (n === 1 ? "" : "s"); }
}

function gmedSumGradeCell(c) {
  const hasLev = c.removed.count > 0 || Object.keys(c.manual).length > 0;
  return gscChip(c.gCur.comp, c.gCur.comp.score, false)
    + (hasLev ? ' <span style="color:#475569;">→</span> ' + gscChip(c.gTent.comp, c.gTent.comp.score, false) : '');
}

// ── summary form (replaces the normal agenda fields) ──────────────────────
function gmedSummaryFormHTML() {
  const cell = 'padding:4px 3px;';
  const inStyle = 'width:100%;box-sizing:border-box;background:#0F172A;border:1px solid #334155;border-radius:6px;padding:7px 8px;color:#E2E8F0;font-size:12px;outline:none;';
  const numIn = function(i, field, val, ph, idAttr) {
    return '<input ' + (idAttr ? 'id="' + idAttr + '" ' : '') + 'inputmode="decimal" value="' + htmlSafe(val) + '" placeholder="' + htmlSafe(ph) + '" oninput="gmedSumSet(' + i + ',\'' + field + '\',this.value)" style="' + inStyle + 'text-align:right;"/>';
  };
  const txtIn = function(i, field, val, ph, list, onchange) {
    return '<input ' + (list ? 'list="' + list + '" ' : '') + 'value="' + htmlSafe(val) + '" placeholder="' + htmlSafe(ph) + '" oninput="gmedSumSet(' + i + ',\'' + field + '\',this.value)"' + (onchange ? ' onchange="' + onchange + '"' : '') + ' style="' + inStyle + '"/>';
  };
  const rows = gmedSumRows.map(function(r, i) {
    const c = gscCompute(gmedSumRowForm(r));
    const linked = !!gmedSumRowRec(r);
    return '<tr>'
      + '<td style="' + cell + '">' + txtIn(i, "client_id", r.client_id, "Client ID", "gmed-client-list", "gmedSumAutofillClient(" + i + ")") + '</td>'
      + '<td style="' + cell + '">' + txtIn(i, "firm", r.firm, "Firm", "gmed-firm-list") + '</td>'
      + '<td style="' + cell + '">' + txtIn(i, "practice_name", r.practice_name, "Practice", "gmed-practice-list", "gmedSumAutofill(" + i + ")") + '</td>'
      + '<td style="' + cell + '">' + txtIn(i, "qoi_name", r.qoi_name, "QOI", "gmed-qoi-list") + '</td>'
      + '<td style="' + cell + '">' + txtIn(i, "ca_name", r.ca_name, "CA", "gmed-ca-list") + '</td>'
      + '<td style="' + cell + '">' + numIn(i, "total_ar", r.total_ar, "$0") + '</td>'
      + '<td style="' + cell + '">' + numIn(i, "ar90_balance", r.ar90_balance, "$0") + '</td>'
      + '<td style="' + cell + '">' + numIn(i, "ar90_pct", r.ar90_pct, (c.cur.ar90pct != null && !c.cur.ar90pctManual) ? gscFix(c.cur.ar90pct) + " auto" : "auto", "gsum-pct-" + i) + '</td>'
      + '<td style="' + cell + '">' + numIn(i, "dso", r.dso, "0.0") + '</td>'
      + '<td style="' + cell + '">' + numIn(i, "denial_pct", r.denial_pct, "0.0") + '</td>'
      + '<td style="' + cell + '">' + numIn(i, "denied_dollars", r.denied_dollars, "$0") + '</td>'
      + '<td id="gsum-g-' + i + '" style="' + cell + 'white-space:nowrap;">' + gmedSumGradeCell(c) + '</td>'
      + '<td style="' + cell + 'white-space:nowrap;">'
        + (linked ? '<button class="qbtn" title="Open this practice\'s levers" onclick="gmedSumOpenLevers(' + i + ')" style="padding:4px 8px;">🎚</button> ' : '')
        + '<button onclick="gmedSumRemoveRow(' + i + ')" title="Remove" style="background:#0F172A;border:1px solid #475569;color:#FCA5A5;width:26px;height:26px;border-radius:50%;cursor:pointer;font-weight:700;">×</button>'
      + '</td>'
    + '</tr>';
  }).join("");

  const th = function(t, right) { return '<th style="padding:6px 4px;font-size:9px;color:#64748B;font-weight:800;letter-spacing:.05em;text-transform:uppercase;text-align:' + (right ? 'right' : 'left') + ';white-space:nowrap;">' + t + '</th>'; };
  const st = gmedSummaryStats(gmedSumNamedForms());

  return '<div style="background:#0C1422;border:1px dashed #1E3A5F;border-radius:8px;padding:8px 12px;margin-top:10px;font-size:11px;color:#94A3B8;line-height:1.6;">'
      + 'Metrics only — one row per practice for <strong style="color:#E2E8F0;">' + htmlSafe(formatMMDDYYYY(gmedForm.meeting_date)) + '</strong>. '
      + 'Each row is saved as that practice\'s scorecard, so the Levers tab picks the numbers up and any levers already there are kept.'
    + '</div>'
    + '<div style="display:flex;gap:8px;flex-wrap:wrap;margin:12px 0 8px;">'
      + '<button class="qbtn" onclick="gmedSumAddRow()" style="border-color:#14B8A6;color:#5EEAD4;">+ Add practice</button>'
      + '<button class="qbtn" onclick="gmedSumLastCycle()">↺ Practices from last cycle</button>'
      + (gmedSumDirty ? '<span style="font-size:10px;color:#F59E0B;align-self:center;">Unsaved changes</span>' : '')
    + '</div>'
    + '<div style="overflow-x:auto;border:1px solid #1E293B;border-radius:8px;">'
      + '<table style="width:100%;min-width:1420px;border-collapse:collapse;">'
        + '<thead><tr style="background:#0F172A;border-bottom:1px solid #1E293B;">'
          + th("Client ID") + th("Firm") + th("Practice") + th("QOI Name") + th("CA Name") + th("Total AR $", 1) + th("90+ AR $", 1) + th("90+ %", 1)
          + th("DSO", 1) + th("Denial %", 1) + th("Denied $", 1) + th("Grade") + th("")
        + '</tr></thead>'
        + '<colgroup>' + [7, 9, 12, 8, 8, 8, 8, 6, 5, 6, 7, 10, 6].map(function(w) { return '<col style="width:' + w + '%">'; }).join('') + '</colgroup>'
        + '<tbody>' + rows + '</tbody>'
      + '</table>'
    + '</div>'
    + '<div style="font-size:11px;font-weight:900;color:#38BDF8;letter-spacing:.06em;margin:16px 0 8px;">OVERALL SUMMARY</div>'
    + '<div id="gsum-overall">' + gmedOverallHTML(st) + '</div>'
    + '<div style="font-size:9px;color:#475569;margin-top:6px;">Overall 90+ % uses summed balances; DSO is weighted by AR and Denial % by denied dollars when every practice has those inputs, otherwise a simple average. Grades use the KPI Metrics scale.</div>'
    + '<label class="flbl">Summary Notes</label><textarea class="finp" rows="3" style="resize:vertical;min-height:64px;" placeholder="Headline for the call — what moved, what needs attention" oninput="gmedForm.discussion_notes=this.value">' + htmlSafe(gmedForm.discussion_notes) + '</textarea>'
    + '<div class="g2"><div><label class="flbl">Status</label><select class="fsel" onchange="gmedForm.item_status=this.value">'
      + ["Planned", "Discussed", "Completed", "Carried Forward", "Blocked"].map(function(s) { return '<option value="' + s + '"' + (gmedForm.item_status === s ? ' selected' : '') + '>' + s + '</option>'; }).join("")
    + '</select></div><div></div></div>'
    + gmedPeopleDatalists();
}

function gmedSumOpenLevers(i) {
  const rec = gmedSumRowRec(gmedSumRows[i]);
  if (!rec) return;
  if (gmedSumDirty && !confirm("You have unsaved summary changes. Open the Levers tab anyway? (Your typed rows stay here until you leave the date.)")) return;
  editGsc(rec.id);
}

async function saveGmedSummary() {
  commitGmedFormDate();
  if (!gmedForm.meeting_date || !gmedForm.employee) return notify("Pick the meeting date and presenter", "err");
  const named = gmedSumRows.filter(function(r) { return (r.practice_name || "").trim(); });
  const stray = gmedSumRows.filter(function(r) {
    return !(r.practice_name || "").trim() && (r.total_ar || r.ar90_balance || r.ar90_pct || r.dso || r.denial_pct || r.denied_dollars);
  });
  if (stray.length) return notify("Every row with numbers needs a practice name", "err");
  if (!named.length) return notify("Add at least one practice", "err");
  const keys = named.map(function(r) { return r.practice_name.trim().toLowerCase(); });
  const dupe = keys.find(function(k, i) { return keys.indexOf(k) !== i; });
  if (dupe) return notify("A practice is listed twice: " + named[keys.indexOf(dupe)].practice_name.trim(), "err");
  const empty = named.filter(function(r) {
    const c = gscCompute(gmedSumRowForm(r));
    return c.cur.dso == null && c.cur.ar90pct == null && c.cur.denpct == null;
  });
  if (empty.length) return notify("Enter metrics for: " + empty.map(function(r) { return r.practice_name.trim(); }).join(", "), "err");

  const date = gmedForm.meeting_date;
  let done = 0;
  try {
    for (let k = 0; k < gmedSumRemoved.length; k++) await sbDelete("gmed_scorecards", "id=eq." + gmedSumRemoved[k]);
    gmedSumRemoved = [];
    for (let k = 0; k < named.length; k++) {
      const r = named[k];
      const rec = gmedSumRowRec(r);
      await gmedSafeWrite("gmed_scorecards", rec ? rec.id : null, gscBuildRow(gmedSumRowForm(r)));
      done++;
    }
    const st = gmedSummaryStats(named.map(gmedSumRowForm));
    const itemRow = {
      meeting_date: date,
      employee: gmedForm.employee,
      practice_name: "", client_id: "", firm: "", qoi_name: "", ca_name: "",
      section: GMED_SUMMARY_SECTION,
      agenda_title: "Overall summary — " + st.n + " practice" + (st.n === 1 ? "" : "s"),
      agenda_points: gmedSummaryText(st),
      discussion_notes: (gmedForm.discussion_notes || "").trim(),
      action_items: "", owner: "", due_date: null,
      priority: "Medium",
      item_status: gmedForm.item_status || "Planned",
      attachments: [],
      updated_at: new Date().toISOString()
    };
    const existing = (currentGmedEditId && gmedRecords.find(function(g) { return g.id === currentGmedEditId && g.section === GMED_SUMMARY_SECTION; }))
      || gmedRecords.find(function(g) { return g.meeting_date === date && g.section === GMED_SUMMARY_SECTION; });
    await gmedSafeWrite("gmed_agenda", existing ? existing.id : null, itemRow);

    const keep = { meeting_date: date, meeting_date_display: formatMMDDYYYY(date), employee: gmedForm.employee, section: GMED_SUMMARY_SECTION };
    currentGmedEditId = "";
    gmedForm = Object.assign(blankGmedForm(), keep);
    await loadAll();
    gmedSumDate = ""; gmedSumDirty = false;
    renderMain();
    notify("Summary saved — " + named.length + " practice" + (named.length === 1 ? "" : "s"));
  } catch (e) {
    try { await loadAll(); } catch (e2) {}
    renderMain();
    notify("Saved " + done + " of " + named.length + " practices, then: " + e.message + " — fix and save again (saved rows will update, not duplicate)", "err");
  }
}

// Agenda card for a saved summary item — figures drawn live from scorecards.
function gmedSummaryItemHTML(g) {
  const recs = gscRecords.filter(function(r) { return r.meeting_date === g.meeting_date && (r.practice_name || "").trim(); })
    .sort(function(a, b) { return gscName(a.practice_name).localeCompare(gscName(b.practice_name)); });
  const buttons = '<div style="display:flex;gap:6px;flex-shrink:0;">'
      + '<button class="qbtn" onclick="editGmed(' + g.id + ')">Edit</button>'
      + '<button class="qbtn" onclick="deleteGmed(' + g.id + ')">Delete</button>'
    + '</div>';
  const head = '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">'
      + '<span style="font-size:12px;font-weight:800;color:#E2E8F0;">' + htmlSafe(g.agenda_title || "Overall summary") + '</span>'
      + '<span class="cbadge" style="background:#14B8A622;color:#5EEAD4;font-size:9px;">' + htmlSafe(g.item_status || "Planned") + '</span>'
      + '<span style="margin-left:auto;">' + buttons + '</span>'
    + '</div>';

  if (!recs.length) {
    return '<div style="background:#0F172A;border:1px solid #1F2D3D;border-radius:8px;padding:9px 11px;">' + head
      + '<div style="font-size:10px;color:#94A3B8;white-space:pre-wrap;line-height:1.5;">' + htmlSafe(g.agenda_points || "") + '</div></div>';
  }
  const st = gmedSummaryStats(recs.map(gscRecToForm));
  const rows = st.per.map(function(p) {
    const f = p.form, c = p.c;
    return '<tr style="border-top:1px solid #1E293B;">'
      + '<td style="padding:4px 6px 4px 0;color:#E2E8F0;font-weight:700;">' + htmlSafe(p.name) + (gmedIdentityLine(f, false) ? '<div style="font-size:9px;color:#64748B;font-weight:400;">' + htmlSafe(gmedIdentityLine(f, false)) + '</div>' : '') + '</td>'
      + '<td style="padding:4px 6px;color:#C4B5FD;">' + htmlSafe(f.qoi_name || "—") + '</td>'
      + '<td style="padding:4px 6px;color:#7DD3FC;">' + htmlSafe(f.ca_name || "—") + '</td>'
      + '<td style="padding:4px 6px;text-align:right;color:#CBD5E1;">' + gscFix(c.cur.ar90pct) + '%</td>'
      + '<td style="padding:4px 6px;text-align:right;color:#CBD5E1;">' + gscFix(c.cur.dso) + '</td>'
      + '<td style="padding:4px 6px;text-align:right;color:#CBD5E1;">' + gscFix(c.cur.denpct) + '%</td>'
      + '<td style="padding:4px 0 4px 6px;white-space:nowrap;">' + gmedSumGradeCell(c) + '</td>'
    + '</tr>';
  }).join("");
  return '<div style="background:#0F172A;border:1px solid #1F2D3D;border-radius:8px;padding:10px 12px;">' + head
    + gmedOverallHTML(st)
    + '<div style="overflow-x:auto;margin-top:10px;"><table style="width:100%;border-collapse:collapse;font-size:11px;">'
      + '<thead><tr>'
        + ['Practice', 'QOI', 'CA', '90+ %', 'DSO', 'Denial %', 'Grade'].map(function(h, i) {
            return '<th style="padding:3px 6px;font-size:9px;color:#64748B;font-weight:800;text-transform:uppercase;letter-spacing:.05em;text-align:' + (i >= 3 && i <= 5 ? 'right' : 'left') + ';">' + h + '</th>';
          }).join("")
      + '</tr></thead><tbody>' + rows + '</tbody></table></div>'
    + (g.discussion_notes ? '<div style="font-size:10px;color:#94A3B8;margin-top:8px;line-height:1.5;white-space:pre-wrap;"><strong style="color:#CBD5E1;">Notes:</strong> ' + htmlSafe(g.discussion_notes) + '</div>' : '')
  + '</div>';
}

