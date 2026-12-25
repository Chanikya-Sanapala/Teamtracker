// ══════════════════════════════════════════════════════════════════════════
// EXPORT BLOCKS (replace the earlier scorecard export helpers)
// ══════════════════════════════════════════════════════════════════════════
function gscDocxEsc(s) {
  return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}
function gscDocxPara(text, o) {
  o = o || {};
  return '<w:p><w:pPr><w:spacing w:before="' + (o.before || 0) + '" w:after="' + (o.after == null ? 60 : o.after) + '"/></w:pPr>'
    + '<w:r><w:rPr>' + (o.bold ? '<w:b/>' : '') + (o.italic ? '<w:i/>' : '') + (o.caps ? '<w:caps/>' : '')
    + (o.color ? '<w:color w:val="' + o.color + '"/>' : '') + '<w:sz w:val="' + ((o.size || 10) * 2) + '"/></w:rPr>'
    + '<w:t xml:space="preserve">' + gscDocxEsc(text) + '</w:t></w:r></w:p>';
}
function gscDocxCell(text, w, o) {
  o = o || {};
  return '<w:tc><w:tcPr><w:tcW w:w="' + w + '" w:type="dxa"/>'
    + (o.fill ? '<w:shd w:val="clear" w:color="auto" w:fill="' + o.fill + '"/>' : '')
    + '<w:tcMar><w:top w:w="50" w:type="dxa"/><w:left w:w="80" w:type="dxa"/><w:bottom w:w="50" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tcMar>'
    + '<w:vAlign w:val="center"/></w:tcPr>'
    + '<w:p><w:pPr><w:spacing w:before="0" w:after="0"/>' + (o.align ? '<w:jc w:val="' + o.align + '"/>' : '') + '</w:pPr>'
    + '<w:r><w:rPr>' + (o.bold ? '<w:b/>' : '') + (o.color ? '<w:color w:val="' + o.color + '"/>' : '')
    + '<w:sz w:val="' + ((o.size || 9) * 2) + '"/></w:rPr><w:t xml:space="preserve">' + gscDocxEsc(text) + '</w:t></w:r></w:p></w:tc>';
}
function gscDocxTable(widths, rows) {
  const total = widths.reduce(function(a, b) { return a + b; }, 0);
  const border = ["top", "left", "bottom", "right", "insideH", "insideV"].map(function(s) {
    return '<w:' + s + ' w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>';
  }).join("");
  return '<w:tbl><w:tblPr><w:tblW w:w="' + total + '" w:type="dxa"/><w:tblBorders>' + border + '</w:tblBorders><w:tblLayout w:type="fixed"/></w:tblPr>'
    + '<w:tblGrid>' + widths.map(function(w) { return '<w:gridCol w:w="' + w + '"/>'; }).join("") + '</w:tblGrid>'
    + rows.map(function(r) {
      return '<w:tr>' + r.map(function(cell, i) { return gscDocxCell(cell.t, widths[i], cell); }).join("") + '</w:tr>';
    }).join("")
    + '</w:tbl>';
}
function gscHex(color) { return String(color || "#475569").replace("#", "").toUpperCase(); }

function gscWordDetail(r) {
  const c = gscCompute(gscRecToForm(r));
  const gtxt = function(g) { return g.comp.grade + (g.comp.score != null ? " (" + g.comp.score.toFixed(1) + ")" : ""); };
  const ppl = [];
  if (String(r.client_id || "").trim()) ppl.push("Client ID: " + String(r.client_id).trim());
  if ((r.firm || "").trim()) ppl.push("Firm: " + r.firm.trim());
  if ((r.qoi_name || "").trim()) ppl.push("QOI: " + r.qoi_name.trim());
  if ((r.ca_name || "").trim()) ppl.push("CA: " + r.ca_name.trim());
  let x = gscDocxPara(gscName(r.practice_name) + "   —   Current " + gtxt(c.gCur) + "  →  Tentative " + gtxt(c.gTent),
    { bold: true, size: 12, color: "0F172A", before: 80, after: ppl.length ? 20 : 60 });
  if (ppl.length) x += gscDocxPara(ppl.join("   ·   "), { size: 9, color: "64748B", after: 60 });

  const H = { fill: "0F172A", color: "FFFFFF", bold: true, size: 9 };
  const grade = function(g) { return { t: g.grade, bold: true, color: gscHex(g.color), align: "center" }; };
  const W = [2200, 1700, 900, 1700, 900, 1960];
  const blank = { t: "" };
  const dMoney = function(a, b) { return (a != null && b != null) ? gscSignedMoney(b - a) : "—"; };
  const dNum = function(a, b, u) { return (a != null && b != null) ? gscSigned(b - a, 1, u) : "—"; };
  const F = { fill: "F1F5F9", bold: true };
  const rows = [
    [Object.assign({ t: "Metric" }, H), Object.assign({ t: "Current", align: "right" }, H), Object.assign({ t: "Grade", align: "center" }, H),
     Object.assign({ t: "Tentative", align: "right" }, H), Object.assign({ t: "Grade", align: "center" }, H), Object.assign({ t: "Change", align: "right" }, H)],
    [{ t: "Total AR Balance" }, { t: gscMoney(c.cur.total), align: "right" }, blank, { t: gscMoney(c.tent.total), align: "right" }, blank, { t: dMoney(c.cur.total, c.tent.total), align: "right" }],
    [{ t: "90+ AR Balance" }, { t: gscMoney(c.cur.ar90), align: "right" }, blank, { t: gscMoney(c.tent.ar90), align: "right" }, blank, { t: dMoney(c.cur.ar90, c.tent.ar90), align: "right" }],
    [{ t: "90+ AR %", bold: true }, { t: gscFix(c.cur.ar90pct) + "%", align: "right" }, grade(c.gCur.ar), { t: gscFix(c.tent.ar90pct) + "%", align: "right" }, grade(c.gTent.ar), { t: dNum(c.cur.ar90pct, c.tent.ar90pct, " pts"), align: "right" }],
    [{ t: "DSO (days)", bold: true }, { t: gscFix(c.cur.dso), align: "right" }, grade(c.gCur.dso), { t: gscFix(c.tent.dso), align: "right" }, grade(c.gTent.dso), { t: dNum(c.cur.dso, c.tent.dso, " days"), align: "right" }],
    [{ t: "Denial %", bold: true }, { t: gscFix(c.cur.denpct) + "%", align: "right" }, grade(c.gCur.den), { t: gscFix(c.tent.denpct) + "%", align: "right" }, grade(c.gTent.den), { t: dNum(c.cur.denpct, c.tent.denpct, " pts"), align: "right" }],
    [{ t: "Denied Dollar Value" }, { t: gscMoney(c.cur.denied), align: "right" }, blank, { t: gscMoney(c.tent.denied), align: "right" }, blank, { t: dMoney(c.cur.denied, c.tent.denied), align: "right" }],
    [Object.assign({ t: "KPI Composite" }, F),
     Object.assign({ t: c.gCur.comp.score != null ? c.gCur.comp.score.toFixed(1) : "—", align: "right" }, F),
     Object.assign(grade(c.gCur.comp), { fill: "F1F5F9" }),
     Object.assign({ t: c.gTent.comp.score != null ? c.gTent.comp.score.toFixed(1) : "—", align: "right" }, F),
     Object.assign(grade(c.gTent.comp), { fill: "F1F5F9" }),
     Object.assign({ t: (c.gCur.comp.score != null && c.gTent.comp.score != null) ? gscSigned(c.gTent.comp.score - c.gCur.comp.score, 1, "") : "—", align: "right" }, F)]
  ];
  x += gscDocxTable(W, rows);

  const levs = (Array.isArray(r.levers) ? r.levers : []).filter(function(l) { return l.include !== false; });
  if (levs.length) {
    x += gscDocxPara("LEVERS", { bold: true, size: 9, color: "64748B", caps: true, before: 140, after: 60 });
    const LW = [3160, 1900, 1400, 1500, 1400];
    const lrows = [[
      Object.assign({ t: "Issue" }, H), Object.assign({ t: "Category" }, H), Object.assign({ t: "90+ AR $", align: "right" }, H),
      Object.assign({ t: "Total AR $", align: "right" }, H), Object.assign({ t: "Denied $", align: "right" }, H)
    ]];
    let s90 = 0, sT = 0, sD = 0;
    levs.forEach(function(l) {
      const a = Number(l.ar90) || 0, t = Math.max(Number(l.total_ar) || 0, a), d = Number(l.denied) || 0;
      s90 += a; sT += t; sD += d;
      lrows.push([{ t: (l.desc || "(no description)") + (l.note ? " — " + l.note : "") }, { t: l.category || "Other" },
        { t: a ? gscMoney(a) : "—", align: "right" }, { t: t ? gscMoney(t) : "—", align: "right" }, { t: d ? gscMoney(d) : "—", align: "right" }]);
    });
    lrows.push([Object.assign({ t: "Total" }, F), Object.assign({ t: "" }, F),
      Object.assign({ t: gscMoney(s90), align: "right" }, F), Object.assign({ t: gscMoney(sT), align: "right" }, F), Object.assign({ t: gscMoney(sD), align: "right" }, F)]);
    x += gscDocxTable(LW, lrows);
  }
  const steps = gscPath(c).filter(function(p) { return !p.top; });
  if (steps.length) {
    x += gscDocxPara("PATH TO NEXT GRADE", { bold: true, size: 9, color: "64748B", caps: true, before: 140, after: 40 });
    steps.forEach(function(p) { x += gscDocxPara("▸  " + p.text, { size: 10, color: "1F2937", after: 30 }); });
  }
  if ((r.notes || "").trim()) x += gscDocxPara("Note: " + r.notes.trim(), { italic: true, size: 9, color: "64748B", before: 60 });
  return x + gscDocxPara("", { after: 120 });
}

function gscWordBlock(date, summaryItems) {
  const recs = gscInRange().filter(function(r) { return r.meeting_date === date; });
  const named = recs.filter(function(r) { return (r.practice_name || "").trim(); });
  let x = "";

  if (named.length) {
    const st = gmedSummaryStats(named.map(gscRecToForm));
    const gtxt = function(g) { return g.comp.grade + (g.comp.score != null ? " (" + g.comp.score.toFixed(1) + ")" : ""); };
    x += gscDocxPara("OVERALL SUMMARY — " + st.n + " PRACTICE" + (st.n === 1 ? "" : "S"), { bold: true, size: 11, color: "1E40AF", caps: true, before: 120, after: 60 });
    x += gscDocxPara("Overall grade " + gtxt(st.gCur) + (st.anyLevers ? "   →   tentative " + gtxt(st.gTent) + " after levers" : ""),
      { bold: true, size: 12, color: "0F172A", after: 80 });

    const H = { fill: "0F172A", color: "FFFFFF", bold: true, size: 8 };
    const W = [800, 1000, 1300, 850, 850, 1050, 680, 620, 680, 720, 810];
    const gcell = function(g, s) { return { t: g.grade + (s != null ? " " + s.toFixed(1) : ""), bold: true, color: gscHex(g.color), align: "center" }; };
    const rows = [[
      Object.assign({ t: "Client ID" }, H), Object.assign({ t: "Firm" }, H),
      Object.assign({ t: "Practice" }, H), Object.assign({ t: "QOI" }, H), Object.assign({ t: "CA" }, H),
      Object.assign({ t: "Total AR", align: "right" }, H), Object.assign({ t: "90+ %", align: "right" }, H),
      Object.assign({ t: "DSO", align: "right" }, H), Object.assign({ t: "Denial %", align: "right" }, H),
      Object.assign({ t: "Grade", align: "center" }, H), Object.assign({ t: "Tentative", align: "center" }, H)
    ]];
    st.per.forEach(function(p) {
      const f = p.form, c = p.c;
      rows.push([{ t: String(f.client_id || "").trim() || "—", size: 8 }, { t: f.firm || "—", size: 8 }, { t: p.name, bold: true, size: 8 }, { t: f.qoi_name || "—", size: 8 }, { t: f.ca_name || "—", size: 8 },
        { t: gscMoney(c.cur.total), align: "right" }, { t: gscFix(c.cur.ar90pct) + "%", align: "right", color: gscHex(c.gCur.ar.color) },
        { t: gscFix(c.cur.dso), align: "right", color: gscHex(c.gCur.dso.color) }, { t: gscFix(c.cur.denpct) + "%", align: "right", color: gscHex(c.gCur.den.color) },
        gcell(c.gCur.comp, c.gCur.comp.score), p.hasLev ? gcell(c.gTent.comp, c.gTent.comp.score) : { t: "—", align: "center", color: "94A3B8" }]);
    });
    const F = { fill: "F1F5F9", bold: true };
    rows.push([Object.assign({ t: "Overall" }, F), Object.assign({ t: "" }, F), Object.assign({ t: "" }, F), Object.assign({ t: "" }, F), Object.assign({ t: "" }, F),
      Object.assign({ t: gscMoney(st.cur.total), align: "right" }, F), Object.assign({ t: gscFix(st.cur.ar90pct) + "%", align: "right" }, F),
      Object.assign({ t: gscFix(st.cur.dso), align: "right" }, F), Object.assign({ t: gscFix(st.cur.denpct) + "%", align: "right" }, F),
      Object.assign(gcell(st.gCur.comp, st.gCur.comp.score), { fill: "F1F5F9" }),
      st.anyLevers ? Object.assign(gcell(st.gTent.comp, st.gTent.comp.score), { fill: "F1F5F9" }) : Object.assign({ t: "—", align: "center" }, F)]);
    x += gscDocxTable(W, rows);
    x += gscDocxPara("Grade mix: " + Object.keys(st.dist).map(function(k) { return k + " " + st.dist[k]; }).join("  ·  ")
      + (st.escalated.length ? "     Escalated (D/F): " + st.escalated.join(", ") : ""), { size: 9, color: "475569", before: 80, after: 40 });
    x += gscDocxPara("Total denied " + gscMoney(st.cur.denied) + "  ·  90+ balance " + gscMoney(st.cur.ar90)
      + "  ·  Grades on the KPI Metrics scale (DSO 40% / 90+ 40% / Denial 20%)", { size: 8, color: "94A3B8", after: 60 });
    (summaryItems || []).forEach(function(it) {
      if ((it.discussion_notes || "").trim()) x += gscDocxPara("Notes: " + it.discussion_notes.trim(), { size: 10, color: "1F2937", before: 40, after: 60 });
    });
    x += gscDocxPara("", { after: 80 });
  } else {
    (summaryItems || []).forEach(function(it) {
      x += gscDocxPara("OVERALL SUMMARY", { bold: true, size: 11, color: "1E40AF", caps: true, before: 120, after: 60 });
      x += gscDocxPara(it.agenda_points || "", { size: 10, color: "1F2937", after: 60 });
      if ((it.discussion_notes || "").trim()) x += gscDocxPara("Notes: " + it.discussion_notes.trim(), { size: 10, color: "1F2937", after: 60 });
    });
  }

  // Detailed scorecards only where there is something beyond the overview:
  // levers or manual overrides, or the unnamed all-practices scorecard.
  const detailed = recs.filter(function(r) {
    if (!(r.practice_name || "").trim()) return true;
    const c = gscCompute(gscRecToForm(r));
    return c.removed.count > 0 || Object.keys(c.manual).length > 0;
  });
  if (detailed.length) {
    x += gscDocxPara("PRACTICE SCORECARDS — LEVERS APPLIED", { bold: true, size: 11, color: "1E40AF", caps: true, before: 120, after: 80 });
    detailed.forEach(function(r) { x += gscWordDetail(r); });
  }
  return x;
}

function gscEmailBlock(from, to) {
  const recs = gscRecords.filter(function(r) { return r.meeting_date >= from && r.meeting_date <= to; })
    .sort(function(a, b) { return a.meeting_date.localeCompare(b.meeting_date) || gscName(a.practice_name).localeCompare(gscName(b.practice_name)); });
  if (!recs.length) return "";
  const chip = function(g) {
    return '<span style="display:inline-block;background:' + g.color + '22;color:' + g.color + ';border-radius:4px;padding:1px 7px;font-weight:800;">'
      + g.grade + (g.score != null ? ' <span style="font-weight:600;font-size:10px;">' + g.score.toFixed(1) + '</span>' : '') + '</span>';
  };
  const dates = Array.from(new Set(recs.map(function(r) { return r.meeting_date; }))).sort();
  let html = "";
  dates.forEach(function(d) {
    const dayRecs = recs.filter(function(r) { return r.meeting_date === d; });
    const named = dayRecs.filter(function(r) { return (r.practice_name || "").trim(); });
    const st = named.length ? gmedSummaryStats(named.map(gscRecToForm)) : null;
    const rows = dayRecs.map(function(r) {
      const c = gscCompute(gscRecToForm(r));
      const hasLev = c.removed.count > 0 || Object.keys(c.manual).length > 0;
      const ppl = htmlSafe(gmedIdentityLine(r, true));
      return `<tr>
        <td style="${emailTdStyle()}font-weight:700;">${htmlSafe(gscName(r.practice_name))}${ppl ? '<div style="font-size:10px;color:#64748B;font-weight:400;">' + ppl + '</div>' : ''}</td>
        <td style="${emailTdStyle()}">${gscFix(c.cur.ar90pct)}%</td>
        <td style="${emailTdStyle()}">${gscFix(c.cur.dso)}</td>
        <td style="${emailTdStyle()}">${gscFix(c.cur.denpct)}%</td>
        <td style="${emailTdStyle()}">${gscMoney(c.cur.denied)}</td>
        <td style="${emailTdStyle()}">${chip(c.gCur.comp)}</td>
        <td style="${emailTdStyle()}">${hasLev ? chip(c.gTent.comp) + '<div style="font-size:10px;color:#64748B;">' + (c.removed.count ? c.removed.count + " lever" + (c.removed.count > 1 ? "s" : "") : "manual") + '</div>' : "—"}</td>
      </tr>`;
    }).join("");
    const overall = st ? `<tr style="background:#F1F5F9;">
        <td style="${emailTdStyle()}font-weight:800;">Overall · ${st.n} practice${st.n === 1 ? "" : "s"}</td>
        <td style="${emailTdStyle()}font-weight:700;">${gscFix(st.cur.ar90pct)}%</td>
        <td style="${emailTdStyle()}font-weight:700;">${gscFix(st.cur.dso)}</td>
        <td style="${emailTdStyle()}font-weight:700;">${gscFix(st.cur.denpct)}%</td>
        <td style="${emailTdStyle()}font-weight:700;">${gscMoney(st.cur.denied)}</td>
        <td style="${emailTdStyle()}">${chip(st.gCur.comp)}</td>
        <td style="${emailTdStyle()}">${st.anyLevers ? chip(st.gTent.comp) : "—"}</td>
      </tr>` : "";
    const notes = gmedRecords.filter(function(g) { return g.meeting_date === d && g.section === GMED_SUMMARY_SECTION && (g.discussion_notes || "").trim(); })
      .map(function(g) { return '<div style="font-size:12px;color:#334155;margin:6px 0 2px;"><strong>Notes:</strong> ' + htmlSafe(g.discussion_notes.trim()) + '</div>'; }).join("");
    html += `<div style="font-size:11px;font-weight:700;color:#1E293B;margin:${html ? "18px" : "0"} 0 10px;text-transform:uppercase;letter-spacing:1px;">Overall Summary · ${formatMMDDYYYY(d)}${st && st.escalated.length ? ' <span style="color:#DC2626;font-weight:600;text-transform:none;letter-spacing:0;">· escalated: ' + st.escalated.map(htmlSafe).join(", ") + '</span>' : ''}</div>
      <table style="${emailTableStyle()}">
        <thead><tr style="background:#F1F5F9;">
          <th style="${emailThStyle()}">Practice</th>
          <th style="${emailThStyle()}">90+ AR %</th>
          <th style="${emailThStyle()}">DSO</th>
          <th style="${emailThStyle()}">Denial %</th>
          <th style="${emailThStyle()}">Denied $</th>
          <th style="${emailThStyle()}">Grade</th>
          <th style="${emailThStyle()}">Tentative</th>
        </tr></thead>
        <tbody>${rows}${overall}</tbody>
      </table>${notes}`;
  });
  return html + `<div style="font-size:9px;color:#94A3B8;margin:6px 0 4px;">Grades on the KPI Metrics scale — composite = DSO 40% + 90+ AR 40% + Denial 20%. Tentative = after levers.</div>`;
}

function gscPlainBlock(from, to) {
  const recs = gscRecords.filter(function(r) { return r.meeting_date >= from && r.meeting_date <= to; });
  if (!recs.length) return "";
  const dates = Array.from(new Set(recs.map(function(r) { return r.meeting_date; }))).sort();
  let out = "";
  dates.forEach(function(d) {
    const day = recs.filter(function(r) { return r.meeting_date === d; });
    const named = day.filter(function(r) { return (r.practice_name || "").trim(); });
    out += "\n" + "·".repeat(56) + "\nOVERALL SUMMARY · " + formatMMDDYYYY(d) + "\n" + "·".repeat(56) + "\n";
    if (named.length) out += gmedSummaryText(gmedSummaryStats(named.map(gscRecToForm))) + "\n";
    day.filter(function(r) {
      const c = gscCompute(gscRecToForm(r));
      return !(r.practice_name || "").trim() || c.removed.count > 0;
    }).forEach(function(r) { out += "\n" + gscSummaryText(r) + "\n"; });
  });
  return out;
}

function gscCsvBlocks(fromDate, toDate, empFilter) {
  let recs = gscRecords.filter(function(r) { return (!fromDate || r.meeting_date >= fromDate) && (!toDate || r.meeting_date <= toDate); });
  if (empFilter && empFilter !== "all") recs = recs.filter(function(r) { return r.employee === empFilter; });
  if (!recs.length) return { count: 0, lines: [] };
  recs.sort(function(a, b) { return a.meeting_date.localeCompare(b.meeting_date) || gscName(a.practice_name).localeCompare(gscName(b.practice_name)); });
  const NL = "\r\n";
  const n = function(v, d) { return v == null || !Number.isFinite(v) ? "" : v.toFixed(d); };
  const join = function(rows) { return rows.map(function(r) { return r.map(csvSafe).join(","); }).join(NL); };

  // Overall per meeting date
  const dates = Array.from(new Set(recs.map(function(r) { return r.meeting_date; }))).sort();
  const ohdr = ["Meeting Date", "Practices", "Total AR", "90+ AR Balance", "90+ AR %", "DSO", "Denial %", "Denied $",
    "Overall Grade", "Overall Score", "Tentative Grade", "Tentative Score", "A+", "A", "B", "C", "D", "F", "Escalated (D/F)"];
  const orows = [];
  dates.forEach(function(d) {
    const named = recs.filter(function(r) { return r.meeting_date === d && (r.practice_name || "").trim(); });
    if (!named.length) return;
    const st = gmedSummaryStats(named.map(gscRecToForm));
    orows.push([formatMMDDYYYY(d), st.n, n(st.cur.total, 0), n(st.cur.ar90, 0), n(st.cur.ar90pct, 1), n(st.cur.dso, 1), n(st.cur.denpct, 1), n(st.cur.denied, 0),
      st.gCur.comp.grade, st.gCur.comp.score != null ? st.gCur.comp.score.toFixed(1) : "",
      st.anyLevers ? st.gTent.comp.grade : "", st.anyLevers && st.gTent.comp.score != null ? st.gTent.comp.score.toFixed(1) : "",
      st.dist["A+"], st.dist.A, st.dist.B, st.dist.C, st.dist.D, st.dist.F, st.escalated.join("; ")]);
  });

  const hdr = ["Meeting Date", "Client ID", "Firm", "Practice", "QOI Name", "CA Name", "Presenter",
    "Total AR", "90+ AR Balance", "90+ AR %", "DSO", "Denial %", "Denied $",
    "DSO Grade", "90+ Grade", "Denial Grade", "Current Grade", "Current Score",
    "Levers", "Lever Total AR", "Lever 90+", "Lever Denied $",
    "Tent Total AR", "Tent 90+ Balance", "Tent 90+ %", "Tent DSO", "Tent Denial %", "Tent Denied $",
    "Tent DSO Grade", "Tent 90+ Grade", "Tent Denial Grade", "Tentative Grade", "Tentative Score", "Notes"];
  const rows = recs.map(function(r) {
    const c = gscCompute(gscRecToForm(r));
    return [formatMMDDYYYY(r.meeting_date), r.client_id || "", r.firm || "", gscName(r.practice_name), r.qoi_name || "", r.ca_name || "", r.employee || "",
      n(c.cur.total, 0), n(c.cur.ar90, 0), n(c.cur.ar90pct, 1), n(c.cur.dso, 1), n(c.cur.denpct, 1), n(c.cur.denied, 0),
      c.gCur.dso.grade, c.gCur.ar.grade, c.gCur.den.grade, c.gCur.comp.grade, c.gCur.comp.score != null ? c.gCur.comp.score.toFixed(1) : "",
      c.removed.count, n(c.removed.total, 0), n(c.removed.ar90, 0), n(c.removed.denied, 0),
      n(c.tent.total, 0), n(c.tent.ar90, 0), n(c.tent.ar90pct, 1), n(c.tent.dso, 1), n(c.tent.denpct, 1), n(c.tent.denied, 0),
      c.gTent.dso.grade, c.gTent.ar.grade, c.gTent.den.grade, c.gTent.comp.grade, c.gTent.comp.score != null ? c.gTent.comp.score.toFixed(1) : "",
      r.notes || ""];
  });

  const lhdr = ["Meeting Date", "Practice", "Issue", "Category", "90+ AR $", "Total AR $", "Denied $", "Included", "Note"];
  const lrows = [];
  recs.forEach(function(r) {
    (Array.isArray(r.levers) ? r.levers : []).forEach(function(l) {
      const a = Number(l.ar90) || 0;
      lrows.push([formatMMDDYYYY(r.meeting_date), gscName(r.practice_name), l.desc || "", l.category || "",
        a || "", Math.max(Number(l.total_ar) || 0, a) || "", Number(l.denied) || "", l.include === false ? "No" : "Yes", l.note || ""]);
    });
  });

  const lines = [];
  if (orows.length) { lines.push("=== OVERALL SUMMARY ==="); lines.push(join([ohdr].concat(orows))); lines.push(""); }
  lines.push("=== PRACTICE METRICS & GRADES (KPI Metrics scale: DSO 40% / 90+ AR 40% / Denial 20%) ===");
  lines.push(join([hdr].concat(rows)));
  lines.push("");
  if (lrows.length) { lines.push("=== LEVERS ==="); lines.push(join([lhdr].concat(lrows))); lines.push(""); }
  return { count: recs.length, lines: lines };
}

function openCSVModal(prefType) {
  if(!entries.length && !auditRecords.length && !agendaRecords.length && !appealRecords.length && !gmedRecords.length) return notify("No data yet","err");

  // populate employee dropdown
  const sel = document.getElementById("csv-emp");
  sel.innerHTML = '<option value="all">All Employees</option>'
    + employees.map(e=>'<option value="'+e+'">'+e+'</option>').join("");

  // set default dates
  const today = todayStr();
  csvFromDisplay = formatMMDDYYYY(firstDayOfMonth());
  csvToDisplay   = formatMMDDYYYY(today);
  const fromWrap = document.getElementById("csv-from-wrap");
  const toWrap = document.getElementById("csv-to-wrap");
  const _agendaLike = (prefType==="agenda" || prefType==="gmed");
  fromWrap.innerHTML = buildDateControl(csvFromDisplay, "updateCSVDateDisplay('from', this.value)", "commitCSVDate('from')", "csv-from", firstDayOfMonth(), "setCSVDateFromPicker('from', this.value)", _agendaLike ? "" : today, "modal-inp");
  toWrap.innerHTML = buildDateControl(csvToDisplay, "updateCSVDateDisplay('to', this.value)", "commitCSVDate('to')", "csv-to", today, "setCSVDateFromPicker('to', this.value)", _agendaLike ? "" : today, "modal-inp");

  // reset to requested report type
  selectRType(prefType || "util");
  document.getElementById("csv-modal").style.display = "flex";
}

function closeCSVModal() {
  document.getElementById("csv-modal").style.display = "none";
}

function selectRType(type) {
  csvRType = type;
  document.getElementById("btn-util").className = "rtype-btn "+(type==="util"?"active-util":"inactive");
  document.getElementById("btn-down").className = "rtype-btn "+(type==="down"?"active-down":"inactive");
  document.getElementById("btn-anal").className = "rtype-btn "+(type==="anal"?"active-anal":"inactive");
  document.getElementById("btn-audit").className = "rtype-btn "+(type==="audit"?"active-audit":"inactive");
  document.getElementById("btn-agenda").className = "rtype-btn "+(type==="agenda"?"active-agenda":"inactive");
  var _gb = document.getElementById("btn-gmed");
  if(_gb) _gb.className = "rtype-btn "+(type==="gmed"?"active-gmed":"inactive");
  document.getElementById("btn-appeal").className = "rtype-btn "+(type==="appeal"?"active-appeal":"inactive");
}

function quickCSVRange(range) {
  const today=todayStr();
  let from=today;
  if(range==="week"){ const d=new Date(); const day=d.getDay()||7; d.setDate(d.getDate()-day+1); from=d.toISOString().split("T")[0]; }
  else if(range==="mtd"){ from=firstDayOfMonth(); }
  else if(range==="all"){
    if(csvRType==="appeal") {
    let filteredAppeals = appealRecords.filter(a=>(!fromDate||a.appeal_date>=fromDate)&&(!toDate||a.appeal_date<=toDate));
    if(empFilter!=="all") filteredAppeals = filteredAppeals.filter(a=>a.employee===empFilter);
    if(!filteredAppeals.length) return notify("No appeal records in selected range","err");

    const NL = "\r\n";
    const label = (empFilter!=="all"?empFilter+"_":"")+(fromDate&&toDate?fromDate+"_to_"+toDate:"all");
    const total   = filteredAppeals.length;
    const approved = filteredAppeals.filter(a=>a.status==="Approved"||a.status==="Partially Approved").length;
    const denied   = filteredAppeals.filter(a=>a.status==="Denied").length;
    const pending  = filteredAppeals.filter(a=>a.status==="Pending").length;
    const totalAmt = filteredAppeals.reduce((s,a)=>s+(parseFloat(a.appeal_amount)||0),0);
    const wonAmt   = filteredAppeals.filter(a=>a.status==="Approved"||a.status==="Partially Approved").reduce((s,a)=>s+(parseFloat(a.appeal_amount)||0),0);
    const winRate  = total>0 ? ((approved/total)*100).toFixed(1)+"%" : "N/A";

    const hdr = ["Appeal Date","Employee","Practice Name","CA Name","Claim ID","Payer",
      "Denial Code","Denial Reason","Appeal Type","Appeal Method","Appeal Deadline",
      "Appeal Amount ($)","Jira Created","Jira Number","Status","Outcome Notes","Created At"];
    const rows = filteredAppeals
      .sort((a,b)=>a.appeal_date.localeCompare(b.appeal_date))
      .map(a=>[
        formatMMDDYYYY(a.appeal_date), csvSafe(a.employee), csvSafe(a.practice_name||""),
        csvSafe(a.ca_name||""), csvSafe(a.claim_id||""), csvSafe(a.payer||""),
        csvSafe(a.denial_code||""), csvSafe(a.denial_reason||""),
        csvSafe(a.appeal_type||""), csvSafe(a.appeal_method||""),
        a.appeal_deadline?formatMMDDYYYY(a.appeal_deadline):"",
        a.appeal_amount||"",
        a.jira_created?"Yes":"No", csvSafe(a.jira_number||""),
        csvSafe(a.status), csvSafe(a.outcome_notes||""),
        formatDateTimeUS(a.created_at)
      ]);

    const csv = [
      "Team EGO — Appeal Tracker Report ("+label+")",
      "",
      "=== SUMMARY ===",
      "Total Appeals,"+total,
      "Approved (Full or Partial),"+approved,
      "Denied,"+denied,
      "Pending,"+pending,
      "Win Rate,"+winRate,
      "Total $ Appealed,$"+totalAmt.toLocaleString(),
      "Total $ Recovered,$"+wonAmt.toLocaleString(),
      "",
      "=== APPEAL DETAILS ===",
      [hdr,...rows].map(r=>r.map(csvSafe).join(",")).join(NL)
    ].join(NL);

    download(csv, "TeamEGO_Appeals_"+label+".csv");
    return notify("Appeal report downloaded");
  }

  if(csvRType==="agenda") {
      const allD=agendaRecords.map(e=>e.meeting_date).sort();
      from=allD[0]||firstDayOfMonth();
    } else if(csvRType==="gmed") {
      const allD=gmedRecords.map(e=>e.meeting_date).sort();
      from=allD[0]||firstDayOfMonth();
    } else {
      const allD=entries.map(e=>e.date).sort();
      from=allD[0]||firstDayOfMonth();
    }
  }
  const toVal = csvRType==="agenda"
    ? ((agendaRecords.map(e=>e.meeting_date).sort().slice(-1)[0]) || today)
    : csvRType==="gmed"
    ? ((gmedRecords.map(e=>e.meeting_date).sort().slice(-1)[0]) || today)
    : today;
  document.getElementById("csv-from").value = from;
  document.getElementById("csv-to").value   = toVal;
  csvFromDisplay = formatMMDDYYYY(from);
  csvToDisplay = formatMMDDYYYY(toVal);
  const fromText = document.querySelector("#csv-from-wrap .date-text");
  const toText = document.querySelector("#csv-to-wrap .date-text");
  if(fromText) fromText.value = csvFromDisplay;
  if(toText) toText.value = csvToDisplay;
}

function runDownload() {
  const fromDate  = document.getElementById("csv-from").value;
  const toDate    = document.getElementById("csv-to").value;
  const empFilter = document.getElementById("csv-emp").value;
  closeCSVModal();

  if(csvRType==="gmed") {
    let rows0 = gmedRecords.filter(g => (!fromDate||g.meeting_date>=fromDate) && (!toDate||g.meeting_date<=toDate));
    if(empFilter!=="all") rows0 = rows0.filter(g=>g.employee===empFilter);
    const gscCsv = gscCsvBlocks(fromDate, toDate, empFilter);
    if(!rows0.length && !gscCsv.count) return notify("No GMED agenda items or scorecards in selected range","err");

    const NL = "\r\n";
    const label = (empFilter!=="all"?empFilter+"_":"")+(fromDate&&toDate?fromDate+"_to_"+toDate:"all");

    const total     = rows0.length;
    const completed = rows0.filter(g=>g.item_status==="Completed").length;
    const carried   = rows0.filter(g=>g.item_status==="Carried Forward").length;
    const blocked   = rows0.filter(g=>g.item_status==="Blocked").length;
    const openAct   = rows0.filter(g=>(g.action_items||"").trim() && g.item_status!=="Completed").length;
    const practices = [...new Set(rows0.map(g=>(g.practice_name||"").trim()).filter(Boolean))];
    const attach    = rows0.reduce((s,g)=>s+(Array.isArray(g.attachments)?g.attachments.length:0),0);

    // Section rollup
    const secRows = GMED_SECTIONS.map(sec => {
      const items = rows0.filter(g=>(g.section||"Other")===sec);
      if(!items.length) return null;
      return [sec, items.length,
        items.filter(i=>i.item_status==="Completed").length,
        items.filter(i=>(i.action_items||"").trim() && i.item_status!=="Completed").length];
    }).filter(Boolean);

    // Calendar view — one line per meeting date
    const dates = [...new Set(rows0.map(g=>g.meeting_date))].sort();
    const calendarRows = dates.map(date => {
      const dayItems = rows0
        .filter(g=>g.meeting_date===date)
        .sort((a,b)=>GMED_SECTIONS.indexOf(a.section||"Other")-GMED_SECTIONS.indexOf(b.section||"Other"))
        .map(g => [g.section||"Other", g.practice_name||"", g.agenda_title||"", g.item_status||""])
        .map(r => r.map(csvSafe).join(" | "))
        .join(" || ");
      return [formatMMDDYYYY(date), dayItems];
    });

    // Detail
    const detailHdr = ["Meeting Date","Section","Client ID","Firm","Practice","QOI Name","CA Name","Agenda Title","Agenda Points",
      "Discussion Notes","Action Items","Owner","Due Date","Priority","Status",
      "Presenter","Attachments","PDF Sources"];
    const detailRows = rows0
      .sort((a,b)=>a.meeting_date.localeCompare(b.meeting_date)
        || GMED_SECTIONS.indexOf(a.section||"Other")-GMED_SECTIONS.indexOf(b.section||"Other")
        || (a.id||0)-(b.id||0))
      .map(g => {
        const atts = Array.isArray(g.attachments)?g.attachments:[];
        const pdfs = [...new Set(atts.filter(a=>a.kind==="pdf"&&a.source).map(a=>a.source))];
        return [formatMMDDYYYY(g.meeting_date), g.section||"Other", g.client_id||"", g.firm||"", g.practice_name||"", g.qoi_name||"", g.ca_name||"",
          g.agenda_title||"", g.agenda_points||"", g.discussion_notes||"", g.action_items||"",
          g.owner||"", g.due_date?formatMMDDYYYY(g.due_date):"", g.priority||"", g.item_status||"",
          g.employee||"", atts.length, pdfs.join("; ")];
      });

    // Open actions worklist — the part people actually chase between calls
    const actHdr = ["Due Date","Action","Owner","Practice","Section","Priority","Status","Raised On"];
    const actRows = rows0
      .filter(g=>(g.action_items||"").trim() && g.item_status!=="Completed")
      .sort((a,b)=>(a.due_date||"9999-12-31").localeCompare(b.due_date||"9999-12-31"))
      .map(g => [g.due_date?formatMMDDYYYY(g.due_date):"No date", g.action_items||"", g.owner||"",
        g.practice_name||"", g.section||"Other", g.priority||"", g.item_status||"",
        formatMMDDYYYY(g.meeting_date)]);

    const csv = [
      "Team EGO - GMED Practices Agenda ("+label+")",
      "",
      "=== SUMMARY ===",
      "Agenda Items,"+total,
      "Completed,"+completed,
      "Carried Forward,"+carried,
      "Blocked,"+blocked,
      "Open Actions,"+openAct,
      "Practices Covered,"+practices.length,
      "Attachments,"+attach,
      "",
      ...gscCsv.lines,
      "=== BY SECTION ===",
      [["Section","Items","Completed","Open Actions"],...secRows].map(r=>r.map(csvSafe).join(",")).join(NL),
      "",
      "=== CALENDAR VIEW ===",
      [["Date","Agenda Items"],...calendarRows].map(r=>r.map(csvSafe).join(",")).join(NL),
      "",
      "=== OPEN ACTION ITEMS ===",
      [actHdr,...actRows].map(r=>r.map(csvSafe).join(",")).join(NL),
      "",
      "=== DETAILED AGENDA ===",
      [detailHdr,...detailRows].map(r=>r.map(csvSafe).join(",")).join(NL)
    ].join(NL);

    download(csv, "TeamEGO_GMED_Agenda_"+label+".csv");
    return notify("GMED agenda report downloaded");
  }

  if(csvRType==="agenda") {
    let filteredAgendas = agendaRecords.filter(a => (!fromDate||a.meeting_date>=fromDate) && (!toDate||a.meeting_date<=toDate));
    if(empFilter!=="all") filteredAgendas = filteredAgendas.filter(a=>a.employee===empFilter);
    if(!filteredAgendas.length) return notify("No agenda records in selected range","err");

    const NL = "\r\n";
    const label = (empFilter!=="all"?empFilter+"_":"")+(fromDate&&toDate?fromDate+"_to_"+toDate:"all");
    const dates = [...new Set(filteredAgendas.map(a=>a.meeting_date))].sort();
    const calendarRows = dates.map(date => {
      const dayItems = filteredAgendas
        .filter(a=>a.meeting_date===date)
        .sort((a,b)=>a.ca_name.localeCompare(b.ca_name))
        .map(a => [a.ca_name, a.practice_name||"", a.agenda_title, a.meeting_status, a.action_items||""])
        .map(r => r.map(csvSafe).join(" | "))
        .join(" || ");
      return [formatMMDDYYYY(date), dayItems];
    });
    const detailHdr = ["Meeting Date","Employee","CA Name","Practice","Agenda Title","Agenda Points","Action Items","Meeting Status"];
    const detailRows = filteredAgendas
      .sort((a,b)=>a.meeting_date.localeCompare(b.meeting_date)||a.ca_name.localeCompare(b.ca_name))
      .map(a => [formatMMDDYYYY(a.meeting_date), a.employee, a.ca_name, a.practice_name||"", a.agenda_title, a.agenda_points||"", a.action_items||"", a.meeting_status]);

    const csv = [
      "Team EGO - CA Agenda Calendar ("+label+")",
      "",
      "=== CALENDAR VIEW ===",
      [["Date","Meetings and Agendas"],...calendarRows].map(r=>r.map(csvSafe).join(",")).join(NL),
      "",
      "=== DETAILED AGENDA ===",
      [detailHdr,...detailRows].map(r=>r.map(csvSafe).join(",")).join(NL)
    ].join(NL);

    download(csv, "TeamEGO_CA_Agenda_"+label+".csv");
    return notify("CA agenda report downloaded");
  }

  if(csvRType==="audit") {
    let filteredAudits = auditRecords.filter(a => (!fromDate||a.audit_date>=fromDate) && (!toDate||a.audit_date<=toDate));
    if(empFilter!=="all") filteredAudits = filteredAudits.filter(a=>a.employee===empFilter);
    if(!filteredAudits.length) return notify("No audit records in selected range","err");

    const NL = "\r\n";
    const label = (empFilter!=="all"?empFilter+"_":"")+(fromDate&&toDate?fromDate+"_to_"+toDate:"all");
    const summary = getAuditSummary(filteredAudits);
    const practiceRows = getPracticeAuditSummary(filteredAudits).map(p => [
      p.name,
      p.count,
      p.stats.totalAudits,
      p.stats.totalErrors,
      p.stats.totalAcceptedRebuttals,
      p.stats.duplicates,
      p.stats.duplicatesRemoved,
      p.stats.efficiency.toFixed(1)+"%"
    ]);
    const detailHdr = [
      "Audit Date","Employee","Practice","Audits Performed","Errors Marked","Rebuttal",
      "Rebuttal Accepted","Efficiency %","Duplicate Audit","Duplicate Audit ID",
      "Request Sent To Quality","Duplicate Removed By Quality","Notes"
    ];
    const detailRows = filteredAudits.map(a => [
      formatMMDDYYYY(a.audit_date), a.employee, a.practice_name,
      parseInt(a.audits_performed||0),
      parseInt(a.errors_marked||0),
      auditYes(a.rebuttal) ? "Yes" : "No",
      auditYes(a.rebuttal) ? (auditYes(a.rebuttal_accepted) ? "Yes" : "No") : "N/A",
      calcAuditEfficiency(a).toFixed(1)+"%",
      auditYes(a.duplicate_audit) ? "Yes" : "No",
      auditYes(a.duplicate_audit) ? a.duplicate_audit_id : "",
      auditYes(a.duplicate_audit) ? (auditYes(a.request_sent_quality) ? "Yes" : "No") : "N/A",
      auditYes(a.duplicate_audit) ? (auditYes(a.duplicate_removed) ? "Yes" : "No") : "N/A",
      a.notes||""
    ]);

    const csv = [
      "Team EGO - Audit Tracker Report ("+label+")",
      "",
      "=== SUMMARY ===",
      "Total Audit Logs,"+summary.totalAudits,
      "Errors Marked,"+summary.totalErrors,
      "Accepted Rebuttals,"+summary.totalAcceptedRebuttals,
      "Duplicate Audits Flagged,"+summary.duplicates,
      "Duplicates Removed By Quality,"+summary.duplicatesRemoved,
      "Practice Efficiency,"+summary.efficiency.toFixed(1)+"%",
      "",
      "=== PRACTICE SUMMARY ===",
      [["Practice","Records","Audits","Errors","Accepted Rebuttals","Duplicates","Removed By Quality","Efficiency %"],...practiceRows].map(r=>r.map(csvSafe).join(",")).join(NL),
      "",
      "=== AUDIT DETAILS ===",
      [detailHdr,...detailRows].map(r=>r.map(csvSafe).join(",")).join(NL)
    ].join(NL);

    download(csv, "TeamEGO_AuditTracker_"+label+".csv");
    return notify("Audit tracker report downloaded");
  }

  let filtered = entries.filter(e => (!fromDate||e.date>=fromDate) && (!toDate||e.date<=toDate));
  if(empFilter!=="all") filtered = filtered.filter(e=>e.employee===empFilter);
  if(!filtered.length) return notify("No data in selected range","err");

  const NL    = "\r\n";
  const label = (empFilter!=="all"?empFilter+"_":"")+(fromDate&&toDate?fromDate+"_to_"+toDate:"all");

  if(csvRType==="down") {
    // ── DOWNTIME REPORT ──
    const dtEntries = filtered.filter(e=>e.task_type==="downtime");
    if(!dtEntries.length) return notify("No downtime entries in this range","err");

    const emps  = [...new Set(dtEntries.map(e=>e.employee))];
    const dates = [...new Set(dtEntries.map(e=>e.date))].sort();

    // Summary: 1 row per date, columns per employee
    const sumHdr = ["Date", ...emps, "Total Hours"];
    const sumRows = dates.map(d => {
      const row = [d]; let total=0;
      emps.forEach(emp => {
        const hrs = dtEntries.filter(e=>e.employee===emp&&e.date===d).reduce((s,e)=>s+(parseFloat(e.hours)||0),0);
        total += hrs;
        row.push(hrs>0 ? hrs.toFixed(2) : "");
      });
      row.push(total.toFixed(2));
      return row;
    });

    // Detail: every downtime entry
    const detHdr = ["Date","Employee","Hours","Description","Logged At"];
    const detRows = dtEntries.sort((a,b)=>a.date.localeCompare(b.date)||a.employee.localeCompare(b.employee)).map(e=>[
      e.date, e.employee,
      parseFloat(e.hours||0).toFixed(2),
      '"'+(e.description||"").replace(/"/g,"''")+'"',
      formatDateTimeUS(e.logged_at)
    ]);

    const csv = [
      "Team EGO — Downtime Report ("+label+")",
      "",
      "=== DAILY SUMMARY (hours per employee) ===",
      [sumHdr,...sumRows].map(r=>r.join(",")).join(NL),
      "",
      "=== DETAILED ENTRIES ===",
      [detHdr,...detRows].map(r=>r.join(",")).join(NL)
    ].join(NL);

    download(csv, "TeamEGO_Downtime_"+label+".csv");
    return notify("Downtime report downloaded");
  }

  // ── ANALYSIS DATA REPORT ──
  if(csvRType==="anal") {
    const ANAL_TASKS = ["payer","jira","research","others"];
    const analEntries = filtered.filter(e=>ANAL_TASKS.includes(e.task_type));
    if(!analEntries.length) return notify("No analysis entries in this range","err");

    const emps  = [...new Set(analEntries.map(e=>e.employee))];
    const dates = [...new Set(analEntries.map(e=>e.date))].sort();

    // Summary: 1 row per employee per date, columns per task type
    const sumHdr = ["Date","Employee","Payer Analysis (h)","Jira (h)","Research (h)","Others (h)","Total Hrs","Jira Numbers","Notes"];
    const sumRows = [];
    dates.forEach(d => {
      emps.forEach(emp => {
        const de = analEntries.filter(e=>e.employee===emp&&e.date===d);
        if(!de.length) return;
        const pay = de.filter(e=>e.task_type==="payer").reduce((s,e)=>s+(parseFloat(e.hours)||0),0);
        const jir = de.filter(e=>e.task_type==="jira").reduce((s,e)=>s+(parseFloat(e.hours)||0),0);
        const res = de.filter(e=>e.task_type==="research").reduce((s,e)=>s+(parseFloat(e.hours)||0),0);
        const oth = de.filter(e=>e.task_type==="others").reduce((s,e)=>s+(parseFloat(e.hours)||0),0);
        const total = pay+jir+res+oth;
        const jiraNums = de.filter(e=>e.jira_number).map(e=>e.jira_number).join(", ");
        const notes = de.filter(e=>e.description).map(e=>e.description).filter(Boolean).join(" | ");
        sumRows.push([
          formatMMDDYYYY(d), emp,
          pay>0?pay.toFixed(2):"",
          jir>0?jir.toFixed(2):"",
          res>0?res.toFixed(2):"",
          oth>0?oth.toFixed(2):"",
          total.toFixed(2),
          jiraNums?'"'+jiraNums+'"':"",
          notes?'"'+notes.replace(/"/g,"''")+'"':""
        ]);
      });
    });

    // Detail: every analysis entry
    const detHdr = ["Date","Employee","Task Type","Hours","Jira Number","Description","Logged At"];
    const detRows = analEntries
      .sort((a,b)=>a.date.localeCompare(b.date)||a.employee.localeCompare(b.employee))
      .map(e=>{
        const t = TASKS.find(x=>x.id===e.task_type)||{label:e.task_type};
        return [
          formatMMDDYYYY(e.date), e.employee, t.label,
          parseFloat(e.hours||0).toFixed(2),
          e.jira_number||"",
          '"'+(e.description||"").replace(/"/g,"''")+'"',
          formatDateTimeUS(e.logged_at)
        ];
      });

    const csv = [
      "Team EGO — Analysis Data Report ("+label+")",
      "Includes: Payer Based Analysis, Jira Requests, Research, Others",
      "",
      "=== SUMMARY (per employee per date) ===",
      [sumHdr,...sumRows].map(r=>r.join(",")).join(NL),
      "",
      "=== DETAILED ENTRIES ===",
      [detHdr,...detRows].map(r=>r.join(",")).join(NL)
    ].join(NL);

    download(csv, "TeamEGO_Analysis_"+label+".csv");
    return notify("Analysis report downloaded");
  }

  // ── UTILIZATION REPORT — 1 row per employee per date ──
  const emps  = [...new Set(filtered.map(e=>e.employee))];
  const dates = [...new Set(filtered.map(e=>e.date))].sort();

  const hdr = ["Date","Employee","MCS Count","MCS %","Audit Count","Audit %","Payer Hrs","Jira Hrs","Research Hrs","Others Hrs","Downtime Hrs","Total Util %","Notes"];
  const rows = [];

  dates.forEach(d => {
    emps.forEach(emp => {
      const de = filtered.filter(e=>e.employee===emp&&e.date===d);
      if(!de.length) return;
      const mcs = de.filter(e=>e.task_type==="mcs").reduce((s,e)=>s+(e.count||0),0);
      const aud = de.filter(e=>e.task_type==="audit").reduce((s,e)=>s+(e.count||0),0);
      const pay = de.filter(e=>e.task_type==="payer").reduce((s,e)=>s+(parseFloat(e.hours)||0),0);
      const jir = de.filter(e=>e.task_type==="jira").reduce((s,e)=>s+(parseFloat(e.hours)||0),0);
      const res = de.filter(e=>e.task_type==="research").reduce((s,e)=>s+(parseFloat(e.hours)||0),0);
      const oth = de.filter(e=>e.task_type==="others").reduce((s,e)=>s+(parseFloat(e.hours)||0),0);
      const dwn = de.filter(e=>e.task_type==="downtime").reduce((s,e)=>s+(parseFloat(e.hours)||0),0);
      const util = (((mcs/30)+(aud/30)+(pay+jir+res+oth+dwn)/8)*100).toFixed(1);
      const notes = de.filter(e=>e.jira_number||e.description)
        .map(e=>(e.jira_number?e.jira_number+": ":"")+e.description).filter(Boolean).join(" | ");
      rows.push([
        formatMMDDYYYY(d), emp,
        mcs||"", mcs?((mcs/30)*100).toFixed(1)+"%":"",
        aud||"", aud?((aud/30)*100).toFixed(1)+"%":"",
        pay>0?pay.toFixed(2):"",
        jir>0?jir.toFixed(2):"",
        res>0?res.toFixed(2):"",
        oth>0?oth.toFixed(2):"",
        dwn>0?dwn.toFixed(2):"",
        util+"%",
        notes?'"'+notes.replace(/"/g,"''")+'"':""
      ]);
    });
  });

  const csv = [
    "Team EGO — Utilization Report ("+label+")",
    "",
    [hdr,...rows].map(r=>r.join(",")).join(NL)
  ].join(NL);

  download(csv, "TeamEGO_Utilization_"+label+".csv");
  notify("Report downloaded");
}

function download(csv, filename) {
  const blob = new Blob([csv],{type:"text/csv;charset=utf-8;"});
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement("a");
  a.href=url; a.download=filename;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  setTimeout(()=>URL.revokeObjectURL(url),2000);
}

