// ══════════════════════════════════════════════════════════════════════════
// GMED PRACTICES AGENDA MODULE
// Bi-weekly practice-level agenda. Mirrors the CA Agenda architecture but is
// organised by agenda SECTION (metrics / denials / escalations / actions)
// instead of by CA, and accepts PDF attachments in addition to screenshots.
//
// PDF HANDLING
// A .docx cannot display a PDF inline. So an uploaded PDF is rendered page by
// page to JPEG via PDF.js and stored as ordinary attachments flagged
// kind:"pdf". They then flow through the agenda card, the Word export and the
// Supabase row exactly like a screenshot does — which is what makes a payer
// letter or an AR aging export "fit into the agenda" instead of sitting
// beside it as a separate file.
//
// ── SUPABASE TABLE ────────────────────────────────────────────────────────
//   CREATE TABLE gmed_agenda (
//     id               bigint generated always as identity primary key,
//     meeting_date     date not null,
//     employee         text not null,
//     practice_name    text,
//     section          text default 'Performance Metrics',
//     agenda_title     text not null,
//     agenda_points    text,
//     discussion_notes text,
//     action_items     text,
//     owner            text,
//     due_date         date,
//     priority         text default 'Medium',
//     item_status      text default 'Planned',
//     attachments      jsonb default '[]'::jsonb,
//     created_at       timestamptz default now(),
//     updated_at       timestamptz default now()
//   );
// ──────────────────────────────────────────────────────────────────────────

const GMED_SUMMARY_SECTION = "Summary of Practices";
const GMED_SECTIONS = [
  GMED_SUMMARY_SECTION,
  "Performance Metrics",
  "AR & Aging",
  "Denials",
  "Payer Escalations",
  "Operational Update",
  "Action Items",
  "Other"
];
const GMED_SECTION_COLORS = {
  "Summary of Practices": "#60A5FA",
  "Performance Metrics": "#38BDF8",
  "AR & Aging":          "#14B8A6",
  "Denials":             "#F59E0B",
  "Payer Escalations":   "#EF4444",
  "Operational Update":  "#A78BFA",
  "Action Items":        "#10B981",
  "Other":               "#94A3B8"
};
const GMED_MAX_ATTACH    = 12;   // total attachments per agenda item
const GMED_PDF_MAX_PAGES = 10;   // pages rendered from any one PDF

function blankGmedForm() {
  return {
    meeting_date: todayStr(),
    meeting_date_display: formatMMDDYYYY(todayStr()),
    employee: currentEmp || "",
    practice_name: "",
    client_id: "",
    firm: "",
    qoi_name: "",
    ca_name: "",
    section: "Performance Metrics",
    agenda_title: "",
    agenda_points: "",
    discussion_notes: "",
    action_items: "",
    owner: "",
    due_date: "",
    due_date_display: "",
    priority: "Medium",
    item_status: "Planned",
    attachments: []
  };
}

function resetGmedForm() {
  currentGmedEditId = "";
  gmedSumRows = []; gmedSumDate = ""; gmedSumDirty = false; gmedSumRemoved = [];
  gmedForm = blankGmedForm();
}

function commitGmedFormDate() {
  if (gmedForm.meeting_date_display) {
    const p = parseMMDDYYYY ? parseMMDDYYYY(gmedForm.meeting_date_display) : null;
    if (p) gmedForm.meeting_date = p;
  }
}

// ── ATTACHMENT PIPELINE ───────────────────────────────────────────────────
// Images: resized to max 1400px wide, JPEG q=0.82  (same as CA Agenda)
// PDFs:   each page rasterised to max 1240px wide, JPEG q=0.78

function gmedCompressImage(file) {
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

async function gmedRenderPdf(file) {
  if (typeof pdfjsLib === "undefined")
    throw new Error("PDF library not loaded yet — refresh the page and retry");

  const buf = await file.arrayBuffer();
  const doc = await pdfjsLib.getDocument({ data: buf }).promise;
  const total = doc.numPages;
  const take  = Math.min(total, GMED_PDF_MAX_PAGES);
  const out   = [];

  for (let p = 1; p <= take; p++) {
    const page = await doc.getPage(p);
    const base = page.getViewport({ scale: 1 });
    // Target ~1240px wide, but never magnify a page beyond 2.2x.
    const scale = Math.min(2.2, 1240 / base.width);
    const vp = page.getViewport({ scale: scale });
    const canvas = document.createElement("canvas");
    canvas.width  = Math.round(vp.width);
    canvas.height = Math.round(vp.height);
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport: vp }).promise;
    out.push({
      data: canvas.toDataURL("image/jpeg", 0.78),
      caption: "",
      kind: "pdf",
      source: file.name,
      page: p,
      pages: total
    });
  }
  return { pages: out, total: total, taken: take };
}

async function handleGmedFiles(fileList) {
  if (!fileList || !fileList.length) return;
  if (!Array.isArray(gmedForm.attachments)) gmedForm.attachments = [];

  const files = Array.from(fileList).filter(function(f) {
    if (!f || !f.type) return false;
    return f.type.indexOf("image/") === 0 || f.type === "application/pdf";
  });
  if (!files.length) return notify("Only images and PDF files are supported", "err");

  gmedPdfBusy = true;
  renderMain();

  let added = 0;
  let truncatedNote = "";

  try {
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      const room = GMED_MAX_ATTACH - gmedForm.attachments.length;
      if (room <= 0) {
        truncatedNote = "Attachment limit reached (" + GMED_MAX_ATTACH + ")";
        break;
      }

      if (f.type === "application/pdf") {
        notify("Reading " + f.name + "…", "info");
        const res = await gmedRenderPdf(f);
        const pages = res.pages.slice(0, room);
        pages.forEach(function(p) { gmedForm.attachments.push(p); });
        added += pages.length;
        if (res.taken < res.total)
          truncatedNote = f.name + ": first " + res.taken + " of " + res.total + " pages attached";
        else if (pages.length < res.pages.length)
          truncatedNote = f.name + ": only " + pages.length + " page(s) fit within the attachment limit";
      } else {
        const dataUrl = await gmedCompressImage(f);
        gmedForm.attachments.push({
          data: dataUrl, caption: "", kind: "image", source: f.name || "", page: 0, pages: 0
        });
        added++;
      }
    }
    gmedPdfBusy = false;
    renderMain();
    if (added) notify(added + " page" + (added > 1 ? "s" : "") + " attached" + (truncatedNote ? " — " + truncatedNote : ""));
    else if (truncatedNote) notify(truncatedNote, "err");
  } catch (e) {
    gmedPdfBusy = false;
    renderMain();
    notify("Attachment error: " + e.message, "err");
  }
}

function triggerGmedFilePicker() {
  var inp = document.getElementById("gmed-file-picker");
  if (inp) inp.click();
}
function removeGmedAttachment(index) {
  if (!Array.isArray(gmedForm.attachments)) return;
  gmedForm.attachments.splice(index, 1);
  renderMain();
}
function removeGmedPdfGroup(source) {
  if (!Array.isArray(gmedForm.attachments)) return;
  gmedForm.attachments = gmedForm.attachments.filter(function(a) {
    return !(a.kind === "pdf" && a.source === source);
  });
  renderMain();
}
function updateGmedAttachmentCaption(index, value) {
  if (!Array.isArray(gmedForm.attachments)) return;
  if (!gmedForm.attachments[index]) return;
  gmedForm.attachments[index].caption = value;
  // No renderMain — keeps the caption input focused while typing.
}

// Ctrl+V paste capture, active only while the GMED view is open.
function gmedPasteHandler(e) {
  if (typeof currentView !== "undefined" && currentView !== "gmed") return;
  if (typeof gmedTab !== "undefined" && gmedTab !== "agenda") return;
  if (!e.clipboardData || !e.clipboardData.items) return;
  var items = e.clipboardData.items;
  var grabbed = [];
  for (var i = 0; i < items.length; i++) {
    if (items[i].kind === "file" && items[i].type &&
        (items[i].type.indexOf("image/") === 0 || items[i].type === "application/pdf")) {
      var f = items[i].getAsFile();
      if (f) grabbed.push(f);
    }
  }
  if (grabbed.length) {
    e.preventDefault();
    handleGmedFiles(grabbed);
  }
}
if (typeof window !== "undefined" && !window.__gmedPasteBound) {
  window.addEventListener("paste", gmedPasteHandler);
  window.__gmedPasteBound = true;
}

// Drag-and-drop onto the attachment well.
function gmedDragOver(e) { e.preventDefault(); e.stopPropagation(); }
function gmedDrop(e) {
  e.preventDefault(); e.stopPropagation();
  if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length)
    handleGmedFiles(e.dataTransfer.files);
}

// ── FILTERS & CRUD ────────────────────────────────────────────────────────
function getFilteredGmed() {
  return gmedRecords.filter(function(g) {
    if (gmedFilter.emp !== "all" && g.employee !== gmedFilter.emp) return false;
    if (gmedFilter.section !== "all" && (g.section || "Other") !== gmedFilter.section) return false;
    if (gmedFilter.from && g.meeting_date < gmedFilter.from) return false;
    if (gmedFilter.to   && g.meeting_date > gmedFilter.to)   return false;
    if (gmedFilter.search) {
      const q = gmedFilter.search.toLowerCase();
      return (g.practice_name || "").toLowerCase().includes(q)
        || (g.agenda_title || "").toLowerCase().includes(q)
        || (g.agenda_points || "").toLowerCase().includes(q)
        || (g.discussion_notes || "").toLowerCase().includes(q)
        || (g.action_items || "").toLowerCase().includes(q)
        || (g.owner || "").toLowerCase().includes(q)
        || String(g.client_id || "").toLowerCase().includes(q)
        || (g.firm || "").toLowerCase().includes(q)
        || (g.qoi_name || "").toLowerCase().includes(q)
        || (g.ca_name || "").toLowerCase().includes(q);
    }
    return true;
  }).sort(function(a, b) {
    return a.meeting_date.localeCompare(b.meeting_date)
      || GMED_SECTIONS.indexOf(a.section || "Other") - GMED_SECTIONS.indexOf(b.section || "Other")
      || (a.id || 0) - (b.id || 0);
  });
}

function setGmedQuickRange(range) {
  const today = todayStr();
  if (range === "today")      { gmedFilter.from = today; gmedFilter.to = today; }
  else if (range === "cycle") { const d = new Date(); d.setDate(d.getDate() - 13);
                                gmedFilter.from = d.toISOString().split("T")[0]; gmedFilter.to = today; }
  else if (range === "mtd")   { gmedFilter.from = firstDayOfMonth(); gmedFilter.to = today; }
  else if (range === "next")  { const d = new Date(); const e = new Date(); e.setDate(e.getDate() + 21);
                                gmedFilter.from = d.toISOString().split("T")[0]; gmedFilter.to = e.toISOString().split("T")[0]; }
  else if (range === "all")   { gmedFilter.from = ""; gmedFilter.to = ""; }
  gmedFilter.from_display = gmedFilter.from ? formatMMDDYYYY(gmedFilter.from) : "";
  gmedFilter.to_display   = gmedFilter.to   ? formatMMDDYYYY(gmedFilter.to)   : "";
  renderMain();
}

function editGmed(id) {
  const rec = gmedRecords.find(function(g) { return g.id === id; });
  if (!rec) return;
  currentGmedEditId = id;
  gmedSumDate = ""; gmedSumDirty = false; gmedSumRemoved = [];
  gmedForm = {
    meeting_date: rec.meeting_date,
    meeting_date_display: formatMMDDYYYY(rec.meeting_date),
    employee: rec.employee || currentEmp || "",
    practice_name: rec.practice_name || "",
    client_id: rec.client_id == null ? "" : String(rec.client_id),
    firm: rec.firm || "",
    qoi_name: rec.qoi_name || "",
    ca_name: rec.ca_name || "",
    section: rec.section || "Performance Metrics",
    agenda_title: rec.agenda_title || "",
    agenda_points: rec.agenda_points || "",
    discussion_notes: rec.discussion_notes || "",
    action_items: rec.action_items || "",
    owner: rec.owner || "",
    due_date: rec.due_date || "",
    due_date_display: rec.due_date ? formatMMDDYYYY(rec.due_date) : "",
    priority: rec.priority || "Medium",
    item_status: rec.item_status || "Planned",
    attachments: Array.isArray(rec.attachments) ? rec.attachments.slice() : []
  };
  renderMain();
  const el = document.getElementById("main");
  if (el) el.scrollTop = 0;
}

async function deleteGmed(id) {
  try {
    await sbDelete("gmed_agenda", "id=eq." + id);
    if (currentGmedEditId === id) resetGmedForm();
    await loadAll();
    renderMain();
    notify("Agenda item removed", "info");
  } catch (e) { notify("Error: " + e.message, "err"); }
}

async function saveGmedRecord() {
  if (gmedForm.section === GMED_SUMMARY_SECTION) return saveGmedSummary();
  const wasEditing = !!currentGmedEditId;
  commitGmedFormDate();
  if (!gmedForm.meeting_date || !gmedForm.employee || !gmedForm.agenda_title.trim())
    return notify("Complete meeting date, employee and agenda title", "err");

  const row = {
    meeting_date:     gmedForm.meeting_date,
    employee:         gmedForm.employee,
    practice_name:    gmedForm.practice_name.trim(),
    client_id:        String(gmedForm.client_id || "").trim(),
    firm:             (gmedForm.firm || "").trim(),
    qoi_name:         (gmedForm.qoi_name || "").trim(),
    ca_name:          (gmedForm.ca_name || "").trim(),
    section:          gmedForm.section,
    agenda_title:     gmedForm.agenda_title.trim(),
    agenda_points:    gmedForm.agenda_points.trim(),
    discussion_notes: gmedForm.discussion_notes.trim(),
    action_items:     gmedForm.action_items.trim(),
    owner:            gmedForm.owner.trim(),
    due_date:         gmedForm.due_date || null,
    priority:         gmedForm.priority,
    item_status:      gmedForm.item_status,
    attachments:      Array.isArray(gmedForm.attachments) ? gmedForm.attachments : [],
    updated_at:       new Date().toISOString()
  };

  try {
    await gmedSafeWrite("gmed_agenda", currentGmedEditId || null, row);

    if (wasEditing) {
      resetGmedForm();
    } else {
      // Keep the meeting context so the next item for the same call is one click away.
      const keep = {
        meeting_date: gmedForm.meeting_date,
        meeting_date_display: gmedForm.meeting_date_display,
        employee: gmedForm.employee,
        practice_name: gmedForm.practice_name.trim(),
        client_id: String(gmedForm.client_id || "").trim(),
        firm: (gmedForm.firm || "").trim(),
        qoi_name: (gmedForm.qoi_name || "").trim(),
        ca_name: (gmedForm.ca_name || "").trim(),
        section: gmedForm.section
      };
      currentGmedEditId = "";
      gmedForm = Object.assign(blankGmedForm(), keep);
    }
    await loadAll();
    renderMain();
    notify(wasEditing ? "Agenda item updated" : "Agenda item saved");
  } catch (e) { notify("Error: " + e.message, "err"); }
}

// ── WORD EXPORT ───────────────────────────────────────────────────────────
// Produces a real .docx grouped by meeting date → section → item, with every
// attachment (screenshot or rendered PDF page) embedded inline beneath the
// item it belongs to.
async function runGmedWordDownload() {
  const filtered = getFilteredGmed();
  if (!filtered.length && !gscInRange().length) return notify("No GMED agenda items or scorecards in the selected range", "err");
  if (typeof JSZip === "undefined")
    return notify("Document library not loaded yet — refresh and retry", "err");

  const label = (gmedFilter.emp !== "all" ? gmedFilter.emp + "_" : "")
    + ((gmedFilter.from || "all") + "_" + (gmedFilter.to || "all")).replace(/[^\w-]/g, "_");

  notify("Building Word document…");

  function xmlEsc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&apos;");
  }
  function getImageDims(dataUrl) {
    return new Promise(function(resolve, reject) {
      const im = new Image();
      im.onload  = function() { resolve({ w: im.naturalWidth, h: im.naturalHeight }); };
      im.onerror = function() { reject(new Error("Image decode failed")); };
      im.src = dataUrl;
    });
  }
  function para(text, opts) {
    opts = opts || {};
    let rPr = "";
    if (opts.bold || opts.italic || opts.size || opts.color || opts.caps) {
      rPr = "<w:rPr>"
        + (opts.bold ? "<w:b/>" : "")
        + (opts.italic ? "<w:i/>" : "")
        + (opts.size ? '<w:sz w:val="' + (opts.size * 2) + '"/>' : "")
        + (opts.color ? '<w:color w:val="' + opts.color + '"/>' : "")
        + (opts.caps ? "<w:caps/>" : "")
        + "</w:rPr>";
    }
    const pParts = [];
    if (opts.before != null || opts.after != null)
      pParts.push('<w:spacing w:before="' + (opts.before || 0) + '" w:after="' + (opts.after || 0) + '"/>');
    if (opts.shading)
      pParts.push('<w:shd w:val="clear" w:color="auto" w:fill="' + opts.shading + '"/>');
    if (opts.borderLeft)
      pParts.push('<w:pBdr><w:left w:val="single" w:sz="24" w:space="6" w:color="' + opts.borderLeft + '"/></w:pBdr>');
    const pPr = pParts.length ? "<w:pPr>" + pParts.join("") + "</w:pPr>" : "";

    const lines = String(text || "").split(/\r?\n/);
    let content = "";
    for (let i = 0; i < lines.length; i++) {
      if (i > 0) content += "<w:br/>";
      content += '<w:t xml:space="preserve">' + xmlEsc(lines[i]) + "</w:t>";
    }
    return "<w:p>" + pPr + "<w:r>" + rPr + content + "</w:r></w:p>";
  }
  function imagePara(rId, picId, emuW, emuH) {
    return '<w:p><w:pPr><w:spacing w:before="120" w:after="60"/></w:pPr><w:r><w:drawing>'
      + '<wp:inline distT="0" distB="0" distL="0" distR="0">'
        + '<wp:extent cx="' + emuW + '" cy="' + emuH + '"/>'
        + '<wp:effectExtent l="0" t="0" r="0" b="0"/>'
        + '<wp:docPr id="' + picId + '" name="Picture ' + picId + '"/>'
        + '<wp:cNvGraphicFramePr>'
          + '<a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1"/>'
        + '</wp:cNvGraphicFramePr>'
        + '<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">'
          + '<a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">'
            + '<pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">'
              + '<pic:nvPicPr><pic:cNvPr id="' + picId + '" name="Picture ' + picId + '"/><pic:cNvPicPr/></pic:nvPicPr>'
              + '<pic:blipFill><a:blip r:embed="' + rId + '"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>'
              + '<pic:spPr>'
                + '<a:xfrm><a:off x="0" y="0"/><a:ext cx="' + emuW + '" cy="' + emuH + '"/></a:xfrm>'
                + '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>'
              + '</pic:spPr>'
            + '</pic:pic>'
          + '</a:graphicData>'
        + '</a:graphic>'
      + '</wp:inline>'
      + '</w:drawing></w:r></w:p>';
  }

  // Attachment manifest, keyed "<filteredIndex>:<attachmentIndex>"
  const MAX_EMU_W = 5500000;
  const MAX_EMU_H = 6400000;
  const PX_TO_EMU = 9525;
  const imageManifest = [];
  const imgByKey = {};
  let imgCounter = 0;

  try {
    for (let i = 0; i < filtered.length; i++) {
      const g = filtered[i];
      if (!Array.isArray(g.attachments) || !g.attachments.length) continue;
      for (let j = 0; j < g.attachments.length; j++) {
        const s = g.attachments[j];
        if (!s || !s.data) continue;
        const m = /^data:image\/([\w+\-.]+);base64,(.+)$/i.exec(String(s.data).trim());
        if (!m) continue;
        let ext = m[1].toLowerCase();
        if (ext === "jpg") ext = "jpeg";
        const dims = await getImageDims(s.data);
        let emuW = dims.w * PX_TO_EMU;
        let emuH = dims.h * PX_TO_EMU;
        const scale = Math.min(emuW > MAX_EMU_W ? MAX_EMU_W / emuW : 1,
                               emuH > MAX_EMU_H ? MAX_EMU_H / emuH : 1);
        emuW = Math.round(emuW * scale);
        emuH = Math.round(emuH * scale);
        imgCounter++;
        const rec = {
          rId: "rId" + (100 + imgCounter),
          picId: imgCounter,
          ext: ext,
          base64: m[2],
          emuW: emuW,
          emuH: emuH,
          caption: s.caption || "",
          kind: s.kind || "image",
          source: s.source || "",
          page: s.page || 0,
          pages: s.pages || 0,
          key: i + ":" + j
        };
        imageManifest.push(rec);
        imgByKey[rec.key] = rec;
      }
    }
  } catch (err) {
    return notify("Attachment processing failed: " + err.message, "err");
  }

  // Group: date → section → items (keeping the filtered index for attachments)
  const withIdx = filtered.map(function(g, idx) { return { g: g, idx: idx }; });
  const byDate = {};
  withIdx.forEach(function(f) {
    const d = f.g.meeting_date;
    const sec = f.g.section || "Other";
    if (!byDate[d]) byDate[d] = {};
    if (!byDate[d][sec]) byDate[d][sec] = [];
    byDate[d][sec].push(f);
  });
  gscInRange().forEach(function(r) { if (!byDate[r.meeting_date]) byDate[r.meeting_date] = {}; });
  const dates = Object.keys(byDate).sort();

  const statusColors = { "Planned": "B45309", "Discussed": "0F766E", "Completed": "047857", "Carried Forward": "6D28D9", "Blocked": "B91C1C" };
  const prioColors   = { "High": "B91C1C", "Medium": "B45309", "Low": "475569" };

  let body = "";
  body += para("GMED PRACTICES — BI-WEEKLY UPDATE", { bold: true, size: 18, color: "0F172A", after: 40 });
  body += para("Agenda & Discussion Record", { size: 11, color: "475569", after: 40 });
  body += para("Range: " + (gmedFilter.from ? formatMMDDYYYY(gmedFilter.from) : "All")
    + "  to  " + (gmedFilter.to ? formatMMDDYYYY(gmedFilter.to) : "All")
    + (gmedFilter.emp !== "all" ? "   ·   Presenter: " + gmedFilter.emp : "")
    + "   ·   Generated " + formatMMDDYYYY(todayStr()),
    { size: 9, color: "64748B", after: 240 });

  dates.forEach(function(date) {
    body += para(formatMMDDYYYY(date), {
      bold: true, size: 14, color: "FFFFFF", shading: "0F172A", before: 120, after: 120
    });
    body += gscWordBlock(date, (byDate[date][GMED_SUMMARY_SECTION] || []).map(function(f) { return f.g; }));

    const presentSections = GMED_SECTIONS.filter(function(s) { return s !== GMED_SUMMARY_SECTION && byDate[date][s] && byDate[date][s].length; });
    Object.keys(byDate[date]).forEach(function(s) {
      if (presentSections.indexOf(s) === -1 && s !== GMED_SUMMARY_SECTION) presentSections.push(s);
    });

    presentSections.forEach(function(sec) {
      const items = byDate[date][sec];
      body += para(sec.toUpperCase(), {
        bold: true, size: 11, color: "0F766E", caps: true,
        borderLeft: "14B8A6", before: 160, after: 80
      });

      items.forEach(function(f, n) {
        const g = f.g;
        const head = (n + 1) + ". " + (g.agenda_title || "(Untitled)")
          + (g.practice_name ? "   —   " + g.practice_name : "");
        body += para(head, { bold: true, size: 12, color: "0F172A", after: 30 });

        const metaBits = [];
        metaBits.push("Status: " + (g.item_status || "Planned"));
        if (g.priority) metaBits.push("Priority: " + g.priority);
        if (String(g.client_id || "").trim()) metaBits.push("Client ID: " + String(g.client_id).trim());
        if ((g.firm || "").trim()) metaBits.push("Firm: " + g.firm.trim());
        if ((g.qoi_name || "").trim()) metaBits.push("QOI: " + g.qoi_name.trim());
        if ((g.ca_name || "").trim()) metaBits.push("CA: " + g.ca_name.trim());
        if (g.owner) metaBits.push("Owner: " + g.owner);
        if (g.due_date) metaBits.push("Due: " + formatMMDDYYYY(g.due_date));
        body += para(metaBits.join("   |   "), {
          bold: true, size: 9, caps: true,
          color: statusColors[g.item_status] || prioColors[g.priority] || "475569",
          after: 80
        });

        if (g.agenda_points && g.agenda_points.trim()) {
          body += para("AGENDA POINTS", { bold: true, size: 9, color: "64748B", caps: true, after: 30 });
          body += para(g.agenda_points, { size: 11, color: "1F2937", after: 100 });
        }
        if (g.discussion_notes && g.discussion_notes.trim()) {
          body += para("DISCUSSION", { bold: true, size: 9, color: "64748B", caps: true, after: 30 });
          body += para(g.discussion_notes, { size: 11, color: "1F2937", after: 100 });
        }
        if (g.action_items && g.action_items.trim()) {
          body += para("ACTION ITEMS", { bold: true, size: 9, color: "64748B", caps: true, after: 30 });
          body += para(g.action_items, { size: 11, color: "1F2937", after: 100 });
        }

        if (Array.isArray(g.attachments) && g.attachments.length) {
          const pdfNames = Array.from(new Set(g.attachments
            .filter(function(a) { return a.kind === "pdf" && a.source; })
            .map(function(a) { return a.source; })));
          body += para(pdfNames.length ? "ATTACHMENTS  (" + pdfNames.join(", ") + ")" : "ATTACHMENTS",
            { bold: true, size: 9, color: "64748B", caps: true, after: 30 });

          for (let sIdx = 0; sIdx < g.attachments.length; sIdx++) {
            const im = imgByKey[f.idx + ":" + sIdx];
            if (!im) continue;
            body += imagePara(im.rId, im.picId, im.emuW, im.emuH);
            let cap = im.caption;
            if (im.kind === "pdf") {
              const src = im.source ? im.source + " — " : "";
              const pg  = "page " + im.page + (im.pages ? " of " + im.pages : "");
              cap = cap ? (cap + "   (" + src + pg + ")") : (src + pg);
            }
            if (cap) body += para(cap, { italic: true, size: 9, color: "64748B", after: 100 });
          }
        }
        body += para("", { after: 100 });
      });
    });
    body += para("", { after: 200 });
  });

  const documentXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
    + '<w:document '
      + 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" '
      + 'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" '
      + 'xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" '
      + 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" '
      + 'xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">'
    + '<w:body>' + body
    + '<w:sectPr><w:pgSz w:w="12240" w:h="15840"/>'
    + '<w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="720" w:footer="720" w:gutter="0"/>'
    + '</w:sectPr></w:body></w:document>';

  let docRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
    + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">';
  imageManifest.forEach(function(im) {
    docRels += '<Relationship Id="' + im.rId + '" '
      + 'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" '
      + 'Target="media/image' + im.picId + '.' + im.ext + '"/>';
  });
  docRels += '</Relationships>';

  const exts = {};
  imageManifest.forEach(function(im) { exts[im.ext] = true; });
  let contentTypes = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
    + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
    + '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
    + '<Default Extension="xml" ContentType="application/xml"/>';
  Object.keys(exts).forEach(function(ext) {
    let ct = "image/" + ext;
    if (ext === "jpg" || ext === "jpeg") ct = "image/jpeg";
    else if (ext === "png") ct = "image/png";
    else if (ext === "gif") ct = "image/gif";
    else if (ext === "bmp") ct = "image/bmp";
    contentTypes += '<Default Extension="' + ext + '" ContentType="' + ct + '"/>';
  });
  contentTypes += '<Override PartName="/word/document.xml" '
    + 'ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>';

  const rootRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
    + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
    + '<Relationship Id="rId1" '
      + 'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" '
      + 'Target="word/document.xml"/></Relationships>';

  try {
    const zip = new JSZip();
    zip.file("[Content_Types].xml", contentTypes);
    zip.folder("_rels").file(".rels", rootRels);
    const wordFolder = zip.folder("word");
    wordFolder.file("document.xml", documentXml);
    wordFolder.folder("_rels").file("document.xml.rels", docRels);
    if (imageManifest.length) {
      const media = wordFolder.folder("media");
      imageManifest.forEach(function(im) {
        media.file("image" + im.picId + "." + im.ext, im.base64, { base64: true });
      });
    }
    const blob = await zip.generateAsync({
      type: "blob",
      mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    });
    const url = URL.createObjectURL(blob);
    const aEl = document.createElement("a");
    aEl.href = url;
    aEl.download = "GMED_Practices_Agenda_" + label + ".docx";
    document.body.appendChild(aEl);
    aEl.click();
    document.body.removeChild(aEl);
    setTimeout(function() { URL.revokeObjectURL(url); }, 2000);
    notify("GMED agenda document downloaded — Google Drive ready");
  } catch (err) {
    notify("Document build failed: " + err.message, "err");
  }
}

// ── VIEW ──────────────────────────────────────────────────────────────────
function buildGmedAgenda() {
  if (gmedTab === "scorecard") return buildGmedScorecard();
  const isSummary = gmedForm.section === GMED_SUMMARY_SECTION;
  if (isSummary) gmedEnsureSummaryRows();
  if (!gmedFilter.from) gmedFilter.from = firstDayOfMonth();
  if (!gmedFilter.to)   gmedFilter.to   = todayStr();
  if (!gmedForm.employee) gmedForm.employee = currentEmp;
  if (!gmedFilter.from_display) gmedFilter.from_display = formatMMDDYYYY(gmedFilter.from);
  if (!gmedFilter.to_display)   gmedFilter.to_display   = formatMMDDYYYY(gmedFilter.to);
  if (!gmedForm.meeting_date_display) gmedForm.meeting_date_display = formatMMDDYYYY(gmedForm.meeting_date);

  const filtered   = getFilteredGmed();
  const total      = filtered.length;
  const openAct    = filtered.filter(function(g) {
    return (g.action_items || "").trim() && g.item_status !== "Completed";
  }).length;
  const practices  = Array.from(new Set(filtered.map(function(g) { return (g.practice_name || "").trim(); }).filter(Boolean))).length;
  const attachCnt  = filtered.reduce(function(s, g) { return s + (Array.isArray(g.attachments) ? g.attachments.length : 0); }, 0);

  // Group by date → section
  const byDate = {};
  filtered.forEach(function(g) {
    const sec = g.section || "Other";
    if (!byDate[g.meeting_date]) byDate[g.meeting_date] = {};
    if (!byDate[g.meeting_date][sec]) byDate[g.meeting_date][sec] = [];
    byDate[g.meeting_date][sec].push(g);
  });

  const statusBadge = function(st) {
    const map = { "Planned": "#F59E0B", "Discussed": "#14B8A6", "Completed": "#10B981",
                  "Carried Forward": "#A78BFA", "Blocked": "#EF4444" };
    const c = map[st] || "#94A3B8";
    return '<span class="cbadge" style="background:' + c + '22;color:' + c + ';font-size:9px;">' + (st || "Planned") + '</span>';
  };

  gscInRange().forEach(function(r) { if (!byDate[r.meeting_date]) byDate[r.meeting_date] = {}; });
  const agendaCards = Object.keys(byDate).sort().map(function(date) {
    const secs = GMED_SECTIONS.filter(function(s) { return byDate[date][s] && byDate[date][s].length; });
    Object.keys(byDate[date]).forEach(function(s) { if (secs.indexOf(s) === -1) secs.push(s); });

    const secBlocks = secs.map(function(sec) {
      const col = GMED_SECTION_COLORS[sec] || "#94A3B8";
      const items = byDate[date][sec];

      const itemRows = sec === GMED_SUMMARY_SECTION
        ? items.map(function(g) { return gmedSummaryItemHTML(g); }).join("")
        : items.map(function(g, idx) {
        const atts = Array.isArray(g.attachments) ? g.attachments : [];
        const pdfs = Array.from(new Set(atts.filter(function(a) { return a.kind === "pdf" && a.source; }).map(function(a) { return a.source; })));
        const imgs = atts.filter(function(a) { return a.kind !== "pdf"; }).length;
        const attLine = atts.length
          ? '<div style="font-size:9px;color:#5EEAD4;margin-top:5px;">'
              + (pdfs.length ? '📄 ' + pdfs.map(function(p) { return htmlSafe(p); }).join(", ")
                  + ' (' + atts.filter(function(a) { return a.kind === "pdf"; }).length + ' pages)' : '')
              + (pdfs.length && imgs ? '  ·  ' : '')
              + (imgs ? '📎 ' + imgs + ' screenshot' + (imgs > 1 ? 's' : '') : '')
            + '</div>'
          : '';

        return '<div style="background:#0F172A;border:1px solid #1F2D3D;border-radius:8px;padding:9px 11px;margin-top:' + (idx === 0 ? '0' : '6px') + ';">'
          + '<div style="display:flex;align-items:flex-start;gap:8px;">'
            + '<div style="flex:1;min-width:0;">'
              + '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">'
                + '<span style="font-size:9px;font-weight:700;color:#64748B;letter-spacing:.06em;">ITEM ' + (idx + 1) + ' / ' + items.length + '</span>'
                + statusBadge(g.item_status)
                + (g.priority === "High" ? '<span class="cbadge" style="background:#EF444422;color:#F87171;font-size:9px;">High</span>' : '')
                + ((g.practice_name || "").trim() ? '<span class="jbadge" style="background:#0F766E22;color:#5EEAD4;">' + htmlSafe(g.practice_name.trim()) + '</span>' : '')
                + gmedPeopleBadges(g)
              + '</div>'
              + '<div style="font-size:12px;color:#E2E8F0;margin-top:5px;font-weight:700;">' + htmlSafe(g.agenda_title || "(Untitled)") + '</div>'
              + (g.agenda_points ? '<div style="font-size:10px;color:#94A3B8;margin-top:4px;line-height:1.5;white-space:pre-wrap;">' + htmlSafe(g.agenda_points) + '</div>' : '')
              + (g.discussion_notes ? '<div style="font-size:10px;color:#64748B;margin-top:4px;line-height:1.5;white-space:pre-wrap;"><strong style="color:#94A3B8;">Discussion:</strong> ' + htmlSafe(g.discussion_notes) + '</div>' : '')
              + (g.action_items ? '<div style="font-size:10px;color:#64748B;margin-top:4px;"><strong style="color:#94A3B8;">Action:</strong> ' + htmlSafe(g.action_items)
                  + (g.owner ? ' <span style="color:#5EEAD4;">· ' + htmlSafe(g.owner) + '</span>' : '')
                  + (g.due_date ? ' <span style="color:#F59E0B;">· due ' + formatMMDDYYYY(g.due_date) + '</span>' : '')
                + '</div>' : '')
              + attLine
            + '</div>'
            + '<div style="display:flex;gap:6px;flex-shrink:0;">'
              + '<button class="qbtn" onclick="editGmed(' + g.id + ')">Edit</button>'
              + '<button class="qbtn" onclick="deleteGmed(' + g.id + ')">Delete</button>'
            + '</div>'
          + '</div>'
        + '</div>';
      }).join("");

      return '<div style="background:#0C1422;border:1px solid #1E293B;border-left:3px solid ' + col + ';border-radius:10px;padding:11px 13px;margin-bottom:10px;">'
        + '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">'
          + '<span style="font-size:13px;font-weight:800;color:' + col + ';">' + htmlSafe(sec) + '</span>'
          + '<span style="font-size:10px;color:#64748B;">· ' + items.length + ' item' + (items.length > 1 ? 's' : '') + '</span>'
        + '</div>'
        + itemRows
      + '</div>';
    }).join("");

    return '<div class="card"><div class="ctitle" style="margin-bottom:10px;">' + formatMMDDYYYY(date) + '</div>' + gscDateChips(date) + secBlocks + '</div>';
  }).join("") || '<div class="card"><div class="empty">No GMED agenda items in the selected range</div></div>';

  // ── Attachment well ──
  const atts = Array.isArray(gmedForm.attachments) ? gmedForm.attachments : [];
  const pdfGroups = {};
  atts.forEach(function(a, i) {
    if (a.kind === "pdf") {
      const k = a.source || "PDF";
      if (!pdfGroups[k]) pdfGroups[k] = [];
      pdfGroups[k].push(i);
    }
  });
  const pdfChips = Object.keys(pdfGroups).map(function(src) {
    return '<span style="display:inline-flex;align-items:center;gap:6px;background:#0F766E22;border:1px solid #0F766E;border-radius:20px;padding:3px 10px;font-size:10px;color:#5EEAD4;">'
      + '📄 ' + htmlSafe(src) + ' <span style="color:#64748B;">' + pdfGroups[src].length + 'p</span>'
      + '<button onclick="removeGmedPdfGroup(\'' + esc(src) + '\')" title="Remove all pages" style="background:none;border:none;color:#FCA5A5;cursor:pointer;font-size:12px;line-height:1;padding:0;">×</button>'
    + '</span>';
  }).join(" ");

  const attGrid = atts.length
    ? '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;">'
      + atts.map(function(s, idx) {
        const tag = s.kind === "pdf"
          ? '<span style="position:absolute;top:4px;left:4px;background:#0F766EEE;color:#5EEAD4;font-size:8px;font-weight:700;padding:2px 6px;border-radius:4px;">PDF p' + s.page + '</span>'
          : '';
        return '<div style="background:#101926;border:1px solid #334155;border-radius:8px;padding:6px;position:relative;">'
          + '<img src="' + s.data + '" alt="attachment" style="width:100%;height:90px;object-fit:cover;object-position:top;border-radius:5px;display:block;background:#fff;"/>'
          + tag
          + '<button onclick="removeGmedAttachment(' + idx + ')" title="Remove" style="position:absolute;top:4px;right:4px;background:#0F172AEE;border:1px solid #475569;color:#FCA5A5;font-size:11px;line-height:1;width:22px;height:22px;border-radius:50%;cursor:pointer;font-weight:700;">×</button>'
          + '<input value="' + htmlSafe(s.caption || "") + '" placeholder="Caption (optional)" oninput="updateGmedAttachmentCaption(' + idx + ', this.value)" style="width:100%;margin-top:6px;background:#0F172A;border:1px solid #334155;border-radius:5px;padding:5px 7px;color:#E2E8F0;font-size:10px;outline:none;box-sizing:border-box;"/>'
        + '</div>';
      }).join("")
      + '</div>'
    : '<div style="font-size:11px;color:#64748B;text-align:center;padding:6px 0;">Nothing attached yet — drop an AR aging PDF, a payer letter or a screenshot here</div>';

  return '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px;">'
    + '<div style="font-size:20px;font-weight:800;color:#F8FAFC;">🏛 GMED Practices Agenda</div>'
    + '<div style="font-size:11px;color:#64748B;">Bi-weekly practice update — metrics, denials, escalations and actions</div>'
  + '</div>'
  + gmedTabBar() + gmedLoadBanner()
  + '<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:18px;">'
    + '<div class="scard"><div class="sl">Agenda Items</div><div class="sv" style="color:#38BDF8;">' + total + '</div><div class="ss">selected range</div></div>'
    + '<div class="scard"><div class="sl">Open Actions</div><div class="sv" style="color:#F59E0B;">' + openAct + '</div><div class="ss">not yet completed</div></div>'
    + '<div class="scard"><div class="sl">Practices</div><div class="sv" style="color:#14B8A6;">' + practices + '</div><div class="ss">covered this range</div></div>'
    + '<div class="scard"><div class="sl">Attachments</div><div class="sv" style="color:#A78BFA;">' + attachCnt + '</div><div class="ss">pages &amp; screenshots</div></div>'
  + '</div>'
  + '<div class="card" style="padding:12px 16px;margin-bottom:12px;">'
    + '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">'
      + '<input type="text" value="' + gmedFilter.search + '" placeholder="Search practice, topic, owner or action" oninput="gmedFilter.search=this.value;renderMain()" style="flex:1;min-width:220px;background:#0F172A;border:1px solid #334155;border-radius:7px;padding:7px 11px;color:#E2E8F0;font-size:12px;outline:none;"/>'
      + '<select onchange="gmedFilter.section=this.value;renderMain()" style="background:#0F172A;border:1px solid #334155;border-radius:7px;padding:7px 10px;color:#E2E8F0;font-size:12px;outline:none;cursor:pointer;">'
        + '<option value="all"' + (gmedFilter.section === "all" ? ' selected' : '') + '>All Sections</option>'
        + GMED_SECTIONS.map(function(s) { return '<option value="' + s + '"' + (gmedFilter.section === s ? ' selected' : '') + '>' + s + '</option>'; }).join("")
      + '</select>'
      + '<select onchange="gmedFilter.emp=this.value;renderMain()" style="background:#0F172A;border:1px solid #334155;border-radius:7px;padding:7px 10px;color:#E2E8F0;font-size:12px;outline:none;cursor:pointer;">'
        + '<option value="all"' + (gmedFilter.emp === "all" ? ' selected' : '') + '>All Employees</option>'
        + employees.map(function(e) { return '<option value="' + e + '"' + (gmedFilter.emp === e ? ' selected' : '') + '>' + e + '</option>'; }).join("")
      + '</select>'
      + '<div style="display:flex;align-items:center;gap:6px;background:#0F172A;border:1px solid #334155;border-radius:7px;padding:0 8px;">'
        + '<span style="font-size:12px;color:#94A3B8;">📅</span>'
        + '<input type="date" value="' + gmedFilter.from + '" onchange="gmedFilter.from=this.value;gmedFilter.from_display=formatMMDDYYYY(this.value);renderMain()" style="background:transparent;border:none;padding:7px 0;color:#E2E8F0;font-size:12px;outline:none;min-width:130px;"/>'
      + '</div>'
      + '<div style="display:flex;align-items:center;gap:6px;background:#0F172A;border:1px solid #334155;border-radius:7px;padding:0 8px;">'
        + '<span style="font-size:12px;color:#94A3B8;">📅</span>'
        + '<input type="date" value="' + gmedFilter.to + '" onchange="gmedFilter.to=this.value;gmedFilter.to_display=formatMMDDYYYY(this.value);renderMain()" style="background:transparent;border:none;padding:7px 0;color:#E2E8F0;font-size:12px;outline:none;min-width:130px;"/>'
      + '</div>'
      + '<button class="qbtn" onclick="setGmedQuickRange(\'today\')">Today</button>'
      + '<button class="qbtn" onclick="setGmedQuickRange(\'cycle\')">Cycle</button>'
      + '<button class="qbtn" onclick="setGmedQuickRange(\'mtd\')">MTD</button>'
      + '<button class="qbtn" onclick="setGmedQuickRange(\'next\')">Upcoming</button>'
      + '<button class="qbtn" onclick="setGmedQuickRange(\'all\')">All</button>'
      + '<button class="qbtn" onclick="openCSVModal(\'gmed\')" style="border-color:#10B981;color:#10B981;">CSV</button>'
      + '<button class="qbtn" onclick="runGmedWordDownload()" style="border-color:#14B8A6;color:#5EEAD4;">Word</button>'
    + '</div>'
  + '</div>'
  + '<div ' + (isSummary ? 'style="display:block;"' : 'class="two-col"') + '>'
    + '<div class="card"' + (isSummary ? ' style="margin-bottom:14px;"' : '') + '><div class="ctitle">' + (isSummary ? 'Summary of Practices — Metrics' : (currentGmedEditId ? 'Edit Agenda Item' : 'Add Agenda Item')) + '</div>'
      + ((!isSummary && !currentGmedEditId && gmedForm.meeting_date && gmedRecords.some(function(r) { return r.meeting_date === gmedForm.meeting_date; }))
        ? '<div style="background:#0F172A;border:1px dashed #14B8A6;border-radius:8px;padding:8px 12px;margin-bottom:12px;font-size:11px;color:#5EEAD4;line-height:1.5;">Adding another item to the <strong>' + htmlSafe(formatMMDDYYYY(gmedForm.meeting_date)) + '</strong> agenda. It will be grouped under its section. Click <em style="color:#94A3B8;">Reset</em> to start fresh.</div>'
        : '')
      + '<div class="g2">'
        + '<div><label class="flbl" style="margin-top:0">Meeting Date</label><div style="display:flex;align-items:center;gap:10px;background:linear-gradient(180deg,#101926 0%,#0C1520 100%);border:1px solid #334155;border-radius:10px;padding:0 12px;min-height:44px;"><span style="font-size:14px;color:#5EEAD4;">📅</span><input class="finp" type="date" value="' + gmedForm.meeting_date + '" onchange="gmedForm.meeting_date=this.value;gmedForm.meeting_date_display=formatMMDDYYYY(this.value);renderMain()" style="background:transparent;border:none;padding:10px 0;color:#E2E8F0;font-size:13px;outline:none;min-width:170px;"/><span style="margin-left:auto;font-size:10px;color:#64748B;white-space:nowrap;">Bi-weekly cycle</span></div></div>'
        + '<div><label class="flbl" style="margin-top:0">Presenter</label><select class="fsel" onchange="gmedForm.employee=this.value">' + employees.map(function(e) { return '<option value="' + e + '"' + (gmedForm.employee === e ? ' selected' : '') + '>' + e + '</option>'; }).join("") + '</select></div>'
      + '</div>'
      + '<div class="g2">'
        + '<div><label class="flbl">Section</label><select class="fsel" onchange="gmedForm.section=this.value;renderMain()">' + GMED_SECTIONS.map(function(s) { return '<option value="' + s + '"' + (gmedForm.section === s ? ' selected' : '') + '>' + s + '</option>'; }).join("") + '</select></div>'
        + (isSummary
          ? '<div><label class="flbl">Scope</label><div class="finp" style="display:flex;align-items:center;color:#7DD3FC;min-height:38px;box-sizing:border-box;">All practices · metrics only</div></div>'
          : '<div><label class="flbl">Client ID</label><input class="finp" list="gmed-client-list" value="' + htmlSafe(gmedForm.client_id || "") + '" placeholder="Client ID — fills the rest if known" oninput="gmedForm.client_id=this.value" onchange="gmedAutofillFromClient();renderMain()"/></div>')
      + '</div>'
      + (isSummary ? gmedSummaryFormHTML() : (gmedPeopleFieldsHTML()
      + gscAgendaHint()
      + '<label class="flbl">Agenda Title</label><input class="finp" value="' + htmlSafe(gmedForm.agenda_title) + '" placeholder="e.g. AR &gt; 90 trending up at Practice C" oninput="gmedForm.agenda_title=this.value"/>'
      + '<label class="flbl">Agenda Points</label><textarea class="finp" rows="4" style="resize:vertical;min-height:90px;" placeholder="Bullet-style points to raise on the call" oninput="gmedForm.agenda_points=this.value">' + htmlSafe(gmedForm.agenda_points) + '</textarea>'
      + '<label class="flbl">Discussion Notes</label><textarea class="finp" rows="3" style="resize:vertical;min-height:70px;" placeholder="Filled in during or after the call" oninput="gmedForm.discussion_notes=this.value">' + htmlSafe(gmedForm.discussion_notes) + '</textarea>'
      + '<label class="flbl">Action Items</label><textarea class="finp" rows="3" style="resize:vertical;min-height:70px;" placeholder="Follow-ups agreed on the call" oninput="gmedForm.action_items=this.value">' + htmlSafe(gmedForm.action_items) + '</textarea>'
      + '<div class="g2">'
        + '<div><label class="flbl">Action Owner</label><input class="finp" value="' + htmlSafe(gmedForm.owner) + '" placeholder="Who owns the follow-up" oninput="gmedForm.owner=this.value"/></div>'
        + '<div><label class="flbl">Due Date</label><div style="display:flex;align-items:center;gap:10px;background:linear-gradient(180deg,#101926 0%,#0C1520 100%);border:1px solid #334155;border-radius:10px;padding:0 12px;min-height:44px;"><span style="font-size:14px;color:#F59E0B;">⏳</span><input class="finp" type="date" value="' + (gmedForm.due_date || "") + '" onchange="gmedForm.due_date=this.value;gmedForm.due_date_display=this.value?formatMMDDYYYY(this.value):\'\'" style="background:transparent;border:none;padding:10px 0;color:#E2E8F0;font-size:13px;outline:none;min-width:150px;"/></div></div>'
      + '</div>'
      + '<label class="flbl">Attachments — PDF or screenshot</label>'
      + '<div ondragover="gmedDragOver(event)" ondrop="gmedDrop(event)" style="background:#0F172A;border:1px dashed ' + (gmedPdfBusy ? '#14B8A6' : '#334155') + ';border-radius:10px;padding:12px;">'
        + '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:' + (atts.length || pdfChips ? "10px" : "0") + ';">'
          + '<input type="file" id="gmed-file-picker" accept="image/*,application/pdf" multiple style="display:none;" onchange="handleGmedFiles(this.files); this.value=\'\';"/>'
          + '<button class="qbtn" style="border-color:#14B8A6;color:#5EEAD4;" onclick="triggerGmedFilePicker()">📎 Attach PDF or image</button>'
          + '<span style="font-size:11px;color:#94A3B8;">drag &amp; drop, or press <strong style="color:#5EEAD4;">Ctrl + V</strong> to paste a snip</span>'
          + '<span style="font-size:10px;color:#64748B;margin-left:auto;">' + atts.length + ' / ' + GMED_MAX_ATTACH + '</span>'
        + '</div>'
        + (gmedPdfBusy ? '<div style="font-size:11px;color:#5EEAD4;text-align:center;padding:10px 0;">⏳ Rendering PDF pages…</div>' : '')
        + (pdfChips ? '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;">' + pdfChips + '</div>' : '')
        + attGrid
        + '<div style="font-size:9px;color:#475569;margin-top:8px;line-height:1.5;">Each PDF page is rendered into the agenda as an image, so it lands inside the Word export under this item. Up to ' + GMED_PDF_MAX_PAGES + ' pages per PDF.</div>'
      + '</div>'
      + '<div class="g2">'
        + '<div><label class="flbl">Priority</label><select class="fsel" onchange="gmedForm.priority=this.value">'
          + ["High", "Medium", "Low"].map(function(p) { return '<option value="' + p + '"' + (gmedForm.priority === p ? ' selected' : '') + '>' + p + '</option>'; }).join("")
        + '</select></div>'
        + '<div><label class="flbl">Status</label><select class="fsel" onchange="gmedForm.item_status=this.value">'
          + ["Planned", "Discussed", "Completed", "Carried Forward", "Blocked"].map(function(s) { return '<option value="' + s + '"' + (gmedForm.item_status === s ? ' selected' : '') + '>' + s + '</option>'; }).join("")
        + '</select></div>'
      + '</div>'
      ))
      + '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px;">'
        + '<button class="modal-cancel" onclick="resetGmedForm();renderMain()">Reset</button>'
        + '<button class="sub-btn" style="margin-top:0;" onclick="saveGmedRecord()"' + (isSummary ? ' id="gsum-save"' : '') + '>' + (isSummary ? 'Save Summary · ' + gmedSumNamedForms().length + ' practice' + (gmedSumNamedForms().length === 1 ? '' : 's') : (currentGmedEditId ? 'Update Item' : 'Save Item')) + '</button>'
      + '</div>'
    + '</div>'
    + '<div>' + agendaCards + '</div>'
  + '</div>';
}

