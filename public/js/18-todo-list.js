// ══════════════════════════════════════════════════════════════════════════
// TO-DO LIST — Supabase-backed, deadline date + time, escalating scoldings
//
// ── SUPABASE TABLE ────────────────────────────────────────────────────────
//   CREATE TABLE todos (
//     id            bigint generated always as identity primary key,
//     owner         text not null,
//     title         text not null,
//     description   text,
//     priority      text default 'medium',
//     category      text default 'Work',
//     deadline      date not null,
//     deadline_time time,
//     done          boolean default false,
//     completed_at  timestamptz,
//     created_at    timestamptz default now(),
//     updated_at    timestamptz default now()
//   );
//   CREATE INDEX todos_owner_deadline_idx ON todos (owner, deadline);
//   GRANT ALL ON TABLE todos TO anon, authenticated;
//   GRANT USAGE, SELECT ON SEQUENCE todos_id_seq TO anon, authenticated;
//   ALTER TABLE todos DISABLE ROW LEVEL SECURITY;
//
// deadline_time is OPTIONAL. When blank, the task is treated as due at
// 23:59 local time on the deadline date — so every task has a hard moment
// it can be measured against, which is what the scolding engine runs on.
// ══════════════════════════════════════════════════════════════════════════

let todoFilter = "all";      // "all" | "active" | "done" | "high" | "medium" | "low" | "overdue"
let todoSort   = "deadline"; // "deadline" | "priority" | "created"
let todoScope  = "mine";     // "mine" | "all"
let todoModalDeadlineISO = "";
let todoBusy   = false;

// Priority order map for sorting
const PRIO_ORDER = { high: 0, medium: 1, low: 2 };

function todoOwner() {
  const s = getSession();
  const raw = (s && (s.email || s.username)) ? String(s.email || s.username).trim().toLowerCase() : "guest";
  return raw || "guest";
}

function todoVisible() {
  const me = todoOwner();
  return todoItems.filter(t => String(t.owner || "").trim().toLowerCase() === me);
}

// "14:30:00" / "14:30" → "2:30 PM"
function fmtTime12(hhmm) {
  if(!hhmm) return "";
  const p = String(hhmm).split(":");
  let h = parseInt(p[0], 10);
  const m = (p[1] || "00").slice(0,2);
  if(Number.isNaN(h)) return "";
  const ap = h >= 12 ? "PM" : "AM";
  h = h % 12; if(h === 0) h = 12;
  return h + ":" + m + " " + ap;
}

function todoTimeHHMM(t) {
  return t && t.deadline_time ? String(t.deadline_time).slice(0,5) : "";
}

// The exact moment a task is due. No time set → 23:59 that day.
function todoDeadlineAt(t) {
  if(!t || !t.deadline) return null;
  const time = todoTimeHHMM(t) || "23:59";
  const d = new Date(t.deadline + "T" + time + ":00");
  return Number.isNaN(d.getTime()) ? null : d;
}

// Minutes remaining. Negative = overdue by that many minutes.
function todoMinutesLeft(t) {
  const d = todoDeadlineAt(t);
  if(!d) return null;
  return Math.round((d - new Date()) / 60000);
}

function todoIsOverdue(t) {
  if(t.done) return false;
  const m = todoMinutesLeft(t);
  return m !== null && m < 0;
}

// Compact duration, e.g. "45m", "6h 10m", "3d 4h"
function todoDur(mins) {
  const a = Math.abs(mins);
  if(a < 60) return a + "m";
  if(a < 1440) { const h = Math.floor(a/60), m = a%60; return h + "h" + (m ? " " + m + "m" : ""); }
  const d = Math.floor(a/1440), h = Math.floor((a%1440)/60);
  return d + "d" + (h ? " " + h + "h" : "");
}

// Severity of an overdue task — drives colour, wording and nag volume.
// 0 = not overdue · 1 = <2h · 2 = <24h · 3 = <72h · 4 = 3+ days
function todoSeverity(t) {
  const m = todoMinutesLeft(t);
  if(t.done || m === null || m >= 0) return 0;
  const over = -m;
  if(over < 120)  return 1;
  if(over < 1440) return 2;
  if(over < 4320) return 3;
  return 4;
}

// ── THE SCOLDINGS ─────────────────────────────────────────────────────────
// Firm, a bit funny, escalating. Picked deterministically per task so the
// wording stays stable while you look at it instead of reshuffling.
const TODO_SCOLDS = {
  1: [
    "That deadline just walked straight past you. Wave goodbye.",
    "It was due. Not 'due soon'. DUE. {over} ago.",
    "You set this time yourself, {who}. Then ignored it.",
    "Missed it by {over}. Still fixable — move.",
    "The clock did its job. Your turn."
  ],
  2: [
    "{over} late and counting. This isn't aging like wine.",
    "A whole working session has gone by and this is still sitting here.",
    "Still open after {over}. The task is starting to take it personally.",
    "{over} overdue. Either finish it or stop pretending it's a priority.",
    "You've had {over}. Close this before someone asks about it."
  ],
  3: [
    "{over} overdue. At this point it isn't a task, it's a tenant.",
    "{over} late. Pick it up today or kill it — limbo helps nobody.",
    "This has outlived your excuses by {over}, {who}.",
    "{over}. Be honest: is this getting done, or is it getting deleted?",
    "Three days of snoozing doesn't make work disappear. {over} overdue."
  ],
  4: [
    "{over} OVERDUE. This is no longer a delay, it's a decision.",
    "{over}. Finish it, hand it off, or delete it — but stop carrying it.",
    "{over} late, {who}. If it still mattered, it would be done.",
    "{over} overdue. This task has seen things. End its suffering.",
    "{over}. Hall of shame material. Close it out today."
  ]
};

function todoScoldFor(t) {
  const sev = todoSeverity(t);
  if(!sev) return "";
  const pool = TODO_SCOLDS[sev];
  // Stable pick: hash the id so the same task keeps the same line.
  const seed = String(t.id || t.title || "").split("").reduce((a,c) => a + c.charCodeAt(0), 0);
  const line = pool[seed % pool.length];
  const over = todoDur(todoMinutesLeft(t));
  const who  = (t.owner || todoOwner()).split(/[\s@._]/)[0] || "you";
  return line.replace(/\{over\}/g, over).replace(/\{who\}/g, who);
}

const SEV_META = {
  1: { color:"#F59E0B", icon:"⏰", title:"You just missed one" },
  2: { color:"#F97316", icon:"😑", title:"Still not done" },
  3: { color:"#EF4444", icon:"😠", title:"This is getting embarrassing" },
  4: { color:"#DC2626", icon:"🔥", title:"Seriously?" }
};

function deadlineLabel(t) {
  if(!t.deadline) return "";
  const fmt  = formatMMDDYYYY(t.deadline);
  const time = todoTimeHHMM(t);
  const when = fmt + (time ? " · " + fmtTime12(time) : "");
  if(t.done) return '<span class="todo-deadline">📅 ' + when + '</span>';
  const mins = todoMinutesLeft(t);
  if(mins === null) return '<span class="todo-deadline">📅 ' + when + '</span>';
  if(mins < 0)    return '<span class="todo-deadline overdue">🔴 ' + todoDur(mins) + ' OVERDUE (' + when + ')</span>';
  if(mins < 60)   return '<span class="todo-deadline overdue">🚨 Due in ' + mins + ' min (' + fmtTime12(time || "23:59") + ')</span>';
  if(mins < 1440) return '<span class="todo-deadline warn">🟡 Due in ' + todoDur(mins) + ' (' + when + ')</span>';
  if(mins < 4320) return '<span class="todo-deadline warn">⚠️ Due in ' + todoDur(mins) + ' (' + when + ')</span>';
  return '<span class="todo-deadline">📅 ' + when + ' (in ' + todoDur(mins) + ')</span>';
}

function priorityBadge(p) {
  const map = { high:'🔴 High', medium:'🟡 Medium', low:'🟢 Low' };
  const cls  = { high:'badge-high', medium:'badge-medium', low:'badge-low' };
  return '<span class="todo-badge ' + (cls[p]||'badge-medium') + '">' + (map[p]||p) + '</span>';
}

function buildTodoView() {
  const todos = todoVisible();

  // ── Scolding banner — grouped by severity, worst first ──
  const overdue = todos.filter(todoIsOverdue).sort((a,b) => todoMinutesLeft(a) - todoMinutesLeft(b));
  const soon    = todos.filter(t => { const m = todoMinutesLeft(t); return !t.done && m !== null && m >= 0 && m < 1440; });

  let banner = "";
  if(overdue.length) {
    const worst = Math.max.apply(null, overdue.map(todoSeverity));
    const meta  = SEV_META[worst];
    const headline = worst >= 4
      ? "You have " + overdue.length + " task" + (overdue.length===1?"":"s") + " rotting past the deadline. This is a pattern now, not an accident."
      : worst === 3
        ? overdue.length + " task" + (overdue.length===1?" is":"s are") + " days past due. Clear " + (overdue.length===1?"it":"them") + " or admit " + (overdue.length===1?"it":"they") + " won't happen."
        : worst === 2
          ? overdue.length + " deadline" + (overdue.length===1?"":"s") + " blew past you today. Still salvageable — go."
          : "You just missed " + overdue.length + " deadline" + (overdue.length===1?"":"s") + ". Fix it before it becomes a habit.";

    banner += '<div class="scold-banner scold-sev-' + worst + '">'
      + '<div class="scold-hdr">'
        + '<span style="font-size:20px;">' + meta.icon + '</span>'
        + '<span class="scold-ttl" style="color:' + meta.color + ';">' + meta.title + '</span>'
        + '<span style="margin-left:auto;font-size:11px;font-weight:800;color:' + meta.color + ';">' + overdue.length + ' overdue</span>'
      + '</div>'
      + '<div class="scold-line" style="color:' + meta.color + ';">' + headline + '</div>'
      + overdue.slice(0, 6).map(t => {
          const m2 = SEV_META[todoSeverity(t)];
          return '<div class="scold-row">'
            + '<span style="flex-shrink:0;">' + m2.icon + '</span>'
            + '<span><b>' + htmlSafe(t.title) + '</b> — ' + todoDur(todoMinutesLeft(t)) + ' overdue'
            + ' <span style="color:#94A3B8;">(was due ' + formatMMDDYYYY(t.deadline)
            + (todoTimeHHMM(t) ? " at " + fmtTime12(todoTimeHHMM(t)) : " EOD") + ')</span>'
            + ' <span style="color:' + m2.color + ';">[' + String(t.priority||"medium").toUpperCase() + ']</span></span>'
          + '</div>';
        }).join("")
      + (overdue.length > 6 ? '<div class="scold-row" style="color:#94A3B8;">…and ' + (overdue.length - 6) + ' more you are also ignoring.</div>' : '')
      + '</div>';
  }
  if(soon.length) {
    banner += '<div class="deadline-banner">'
      + '<div style="font-size:20px;flex-shrink:0;">⏳</div>'
      + '<div class="deadline-banner-items">'
      + '<div style="font-size:11px;font-weight:800;color:#FCA5A5;margin-bottom:6px;text-transform:uppercase;letter-spacing:1px;">Due within 24 hours</div>'
      + soon.sort((a,b) => todoMinutesLeft(a) - todoMinutesLeft(b)).map(t =>
          '<div class="deadline-banner-item">• <strong>' + htmlSafe(t.title) + '</strong> — in ' + todoDur(todoMinutesLeft(t))
          + (todoTimeHHMM(t) ? ' (by ' + fmtTime12(todoTimeHHMM(t)) + ')' : ' (end of day)')
          + ' [' + String(t.priority||"medium").toUpperCase() + ']</div>'
        ).join("")
      + '</div></div>';
  }

  // ── Filter ──
  let filtered = todos.filter(t => {
    if(todoFilter==="active")  return !t.done;
    if(todoFilter==="done")    return t.done;
    if(todoFilter==="overdue") return todoIsOverdue(t);
    if(todoFilter==="high")    return t.priority==="high";
    if(todoFilter==="medium")  return t.priority==="medium";
    if(todoFilter==="low")     return t.priority==="low";
    return true;
  });

  // ── Sort ── overdue always floats to the top of a deadline sort
  filtered.sort((a, b) => {
    if(todoSort==="priority") return (PRIO_ORDER[a.priority]||1) - (PRIO_ORDER[b.priority]||1);
    if(todoSort==="created")  return String(b.created_at||"").localeCompare(String(a.created_at||""));
    if(a.done !== b.done) return a.done ? 1 : -1;
    const da = todoMinutesLeft(a), db = todoMinutesLeft(b);
    return (da === null ? 9e9 : da) - (db === null ? 9e9 : db);
  });

  const fBtn = (f, label) => '<button class="todo-filter-btn' + (todoFilter===f?' active':'') + '" onclick="setTodoFilter(\'' + f + '\')">' + label + '</button>';

  const counts = {
    all: todos.length,
    active: todos.filter(t=>!t.done).length,
    done: todos.filter(t=>t.done).length,
    overdue: overdue.length
  };

  let html = '<div class="page-hdr"><div><div class="page-name">✅ My To-Do List</div>'
    + '<div class="page-date">' + counts.active + ' active · ' + counts.done + ' done'
    + (counts.overdue ? ' · <span style="color:#EF4444;font-weight:700;">' + counts.overdue + ' overdue</span>' : '')
    + ' · <span style="color:#10B981;">☁ private &amp; synced</span></div></div>'
    + '<button class="sub-btn" style="width:auto;padding:9px 18px;margin-top:0;" onclick="openTodoModal()">+ Add Task</button>'
    + '</div>';

  if(todoLoadError) {
    html += '<div style="background:#7F1D1D33;border:1px solid #7F1D1D;border-radius:10px;padding:10px 14px;margin-bottom:12px;font-size:11px;color:#FCA5A5;line-height:1.6;">'
      + '<strong>To-do table not reachable.</strong> ' + htmlSafe(todoLoadError)
      + '<br><span style="color:#94A3B8;">Run the <code>todos</code> setup SQL in Supabase (it is in the comment block above this module), then refresh.</span></div>';
  }

  html += banner;

  html += '<div class="todo-filter-bar">'
    + fBtn("all",     "All (" + counts.all + ")")
    + fBtn("active",  "Active (" + counts.active + ")")
    + fBtn("done",    "Done (" + counts.done + ")")
    + fBtn("overdue", "🔴 Overdue (" + counts.overdue + ")")
    + fBtn("high",    "🔴 High")
    + fBtn("medium",  "🟡 Medium")
    + fBtn("low",     "🟢 Low")
    + '<span style="background:#0F172A;border:1px solid #334155;border-radius:7px;padding:6px 10px;font-size:11px;color:#94A3B8;">🔒 Private: <b style="color:#E2E8F0;">' + htmlSafe(todoOwner()) + '</b></span>'
    + '<select class="todo-sort-sel" onchange="setTodoSort(this.value)">'
    + '<option value="deadline"'  + (todoSort==="deadline"?"  selected":"") + '>Sort: Deadline</option>'
    + '<option value="priority"'  + (todoSort==="priority"?"  selected":"") + '>Sort: Priority</option>'
    + '<option value="created"'   + (todoSort==="created"?"   selected":"") + '>Sort: Newest</option>'
    + '</select>'
    + todoMigrateButton()
    + '</div>';

  if(!filtered.length) {
    html += '<div class="empty" style="padding:40px 0;">'
      + (todos.length ? '🎉 No tasks match this filter.' : '📋 No tasks yet. Click "+ Add Task" to get started!')
      + '</div>';
  } else {
    filtered.forEach(t => {
      const sev = todoSeverity(t);
      const cls = sev >= 3 ? ' overdue-bad' : sev >= 1 ? ' overdue' : '';
      const scold = todoScoldFor(t);
      html += '<div class="todo-item' + (t.done?' done':'') + cls + '">'
        + '<div class="todo-check' + (t.done?' checked':'') + '" onclick="toggleTodoDone(' + t.id + ')" title="' + (t.done?'Mark as active':'Mark as done') + '">'
        + (t.done ? '✓' : '')
        + '</div>'
        + '<div style="flex:1;min-width:0;">'
          + '<div class="todo-title">' + htmlSafe(t.title) + '</div>'
          + (t.description ? '<div class="todo-desc">' + htmlSafe(t.description) + '</div>' : '')
          + '<div class="todo-meta">'
            + priorityBadge(t.priority)
            + '<span class="todo-badge" style="background:rgba(99,102,241,0.12);color:#818CF8;border:1px solid rgba(99,102,241,0.25);">🏷 ' + htmlSafe(t.category||'Other') + '</span>'
            + (todoTimeHHMM(t) ? '<span class="todo-time">🕐 ' + fmtTime12(todoTimeHHMM(t)) + '</span>' : '<span class="todo-time">🕐 EOD</span>')
            + deadlineLabel(t)
          + '</div>'
          + (scold ? '<div class="todo-scold sev-' + sev + '">' + SEV_META[sev].icon + ' ' + htmlSafe(scold) + '</div>' : '')
        + '</div>'
        + '<div class="todo-actions">'
          + '<button class="todo-act-btn" onclick="openTodoEdit(' + t.id + ')" title="Edit">✏️</button>'
          + '<button class="todo-act-btn" onclick="deleteTodo(' + t.id + ')" title="Delete" style="color:#EF4444;">🗑</button>'
        + '</div>'
      + '</div>';
    });
  }
  return html;
}

function setTodoFilter(f) { todoFilter = f; if(currentView==="todo") renderMain(); }
function setTodoSort(s)   { todoSort   = s; if(currentView==="todo") renderMain(); }
function setTodoScope()   { todoScope = "mine"; if(currentView==="todo") renderMain(); }

// Refresh just the current user's todos — strictly isolated per login owner.
async function reloadTodos() {
  try {
    const me = todoOwner();
    todoItems = await sbGet("todos","owner=eq."+encodeURIComponent(me)+"&order=deadline.asc,deadline_time.asc");
    todoLoadError = "";
  } catch(e) { todoLoadError = e.message; }
  updateTodoNagBar();
}

async function toggleTodoDone(id) {
  const t = todoItems.find(x => String(x.id) === String(id)); if(!t) return;
  if(String(t.owner || "").trim().toLowerCase() !== todoOwner()) {
    return notify("You can only update your own To-Do list.", "warn");
  }
  const nowDone = !t.done;
  const wasLate = nowDone && todoIsOverdue(t);
  const lateBy  = wasLate ? todoDur(todoMinutesLeft(t)) : "";
  try {
    await sbPatch("todos","id=eq."+id+"&owner=eq."+encodeURIComponent(todoOwner()), {
      done: nowDone,
      completed_at: nowDone ? new Date().toISOString() : null,
      updated_at: new Date().toISOString()
    });
    await reloadTodos();
    renderMain();
    notify(nowDone
      ? (wasLate ? "Done — " + lateBy + " late. Noted. 📝" : "Task marked done ✓")
      : "Task reopened", nowDone ? (wasLate ? "warn" : "") : "info");
  } catch(e) { notify("Error: " + e.message, "err"); }
}

async function deleteTodo(id) {
  const t = todoItems.find(x => String(x.id) === String(id));
  if(t && String(t.owner || "").trim().toLowerCase() !== todoOwner()) {
    return notify("You can only delete items from your own To-Do list.", "warn");
  }
  if(!confirm("Delete \"" + (t ? t.title : "this task") + "\"?")) return;
  try {
    await sbDelete("todos","id=eq."+id+"&owner=eq."+encodeURIComponent(todoOwner()));
    await reloadTodos();
    renderMain();
    notify("Task deleted", "info");
  } catch(e) { notify("Error: " + e.message, "err"); }
}

// ── ONE-TIME MIGRATION from the old localStorage store ────────────────────
function legacyTodoKey() {
  const s = getSession();
  return s ? "ego_todos_" + s.username : "ego_todos_guest";
}
function legacyTodos() {
  try { return JSON.parse(localStorage.getItem(legacyTodoKey()) || "[]"); } catch(e) { return []; }
}
function todoMigrateButton() {
  const legacy = legacyTodos();
  if(!legacy.length || localStorage.getItem(legacyTodoKey() + "_migrated")) return "";
  return '<button class="todo-filter-btn" style="border-color:#10B981;color:#10B981;" onclick="migrateLegacyTodos()">'
    + '⬆ Import ' + legacy.length + ' local task' + (legacy.length===1?'':'s') + ' to cloud</button>';
}
async function migrateLegacyTodos() {
  const legacy = legacyTodos();
  if(!legacy.length) return;
  if(!confirm("Copy " + legacy.length + " task(s) from this browser into Supabase?\n\nThey will then sync across all your devices.")) return;
  const owner = todoOwner();
  const rows = legacy.map(t => ({
    owner: owner,
    title: t.title || "(untitled)",
    description: t.desc || null,
    priority: t.priority || "medium",
    category: t.category || "Work",
    deadline: t.deadline || todayStr(),
    deadline_time: null,
    done: !!t.done,
    completed_at: t.done ? new Date().toISOString() : null,
    created_at: t.createdAt ? new Date(t.createdAt).toISOString() : new Date().toISOString(),
    updated_at: new Date().toISOString()
  }));
  try {
    await sbPost("todos", rows);
    localStorage.setItem(legacyTodoKey() + "_migrated", "1");
    await reloadTodos();
    renderMain();
    notify("✅ " + rows.length + " task(s) moved to the cloud");
  } catch(e) { notify("Import failed: " + e.message, "err"); }
}

// ── TODO MODAL ─────────────────────────────────────
function openTodoModal() {
  document.getElementById("todo-modal-title").textContent = "➕ Add Task";
  document.getElementById("todo-edit-id").value = "";
  document.getElementById("todo-title").value = "";
  document.getElementById("todo-desc").value = "";
  document.getElementById("todo-priority").value = "medium";
  document.getElementById("todo-category").value = "Work";
  document.getElementById("todo-deadline-display").value = "";
  document.getElementById("todo-deadline-native").value = "";
  document.getElementById("todo-deadline-time").value = "";
  todoModalDeadlineISO = "";
  document.getElementById("todo-modal").style.display = "flex";
  setTimeout(()=>document.getElementById("todo-title").focus(), 80);
}

function openTodoEdit(id) {
  const t = todoItems.find(x => String(x.id) === String(id)); if(!t) return;
  if(String(t.owner || "").trim().toLowerCase() !== todoOwner()) {
    return notify("You can only edit your own To-Do list.", "warn");
  }
  document.getElementById("todo-modal-title").textContent = "✏️ Edit Task";
  document.getElementById("todo-edit-id").value = t.id;
  document.getElementById("todo-title").value = t.title || "";
  document.getElementById("todo-desc").value = t.description || "";
  document.getElementById("todo-priority").value = t.priority || "medium";
  document.getElementById("todo-category").value = t.category || "Work";
  todoModalDeadlineISO = t.deadline || "";
  document.getElementById("todo-deadline-display").value = t.deadline ? formatMMDDYYYY(t.deadline) : "";
  document.getElementById("todo-deadline-native").value = t.deadline || "";
  document.getElementById("todo-deadline-time").value = todoTimeHHMM(t);
  document.getElementById("todo-modal").style.display = "flex";
}

function setTodoQuickTime(hhmm) {
  const el = document.getElementById("todo-deadline-time");
  if(el) el.value = hhmm || "";
}

function closeTodoModal() {
  document.getElementById("todo-modal").style.display = "none";
}

function syncTodoDeadlineFromText(val) {
  const iso = parseMMDDYYYY(val);
  todoModalDeadlineISO = iso;
  document.getElementById("todo-deadline-native").value = iso;
}

function blurTodoDeadline() {
  if(todoModalDeadlineISO)
    document.getElementById("todo-deadline-display").value = formatMMDDYYYY(todoModalDeadlineISO);
}

function syncTodoDeadlineFromNative(val) {
  todoModalDeadlineISO = val;
  document.getElementById("todo-deadline-display").value = val ? formatMMDDYYYY(val) : "";
}

async function saveTodoItem() {
  if(todoBusy) return;
  const title = (document.getElementById("todo-title").value || "").trim();
  if(!title) { notify("Please enter a task title", "err"); return; }
  if(!todoModalDeadlineISO) { notify("Please set a deadline date", "err"); return; }

  const editId   = document.getElementById("todo-edit-id").value;
  const priority = document.getElementById("todo-priority").value;
  const category = document.getElementById("todo-category").value;
  const desc     = (document.getElementById("todo-desc").value || "").trim();
  const timeVal  = (document.getElementById("todo-deadline-time").value || "").trim();

  const row = {
    title: title,
    description: desc || null,
    priority: priority,
    category: category,
    deadline: todoModalDeadlineISO,
    deadline_time: timeVal ? timeVal : null,
    updated_at: new Date().toISOString()
  };

  todoBusy = true;
  try {
    if(editId) {
      const existing = todoItems.find(x => String(x.id) === String(editId));
      if(existing && String(existing.owner || "").trim().toLowerCase() !== todoOwner()) {
        return notify("You can only update your own To-Do list.", "warn");
      }
      await sbPatch("todos","id=eq."+editId+"&owner=eq."+encodeURIComponent(todoOwner()), row);
    } else {
      row.owner      = todoOwner();
      row.done       = false;
      row.created_at = new Date().toISOString();
      await sbPost("todos", row);
    }
    await reloadTodos();
    closeTodoModal();
    if(currentView==="todo") renderMain();
    // Reset the "already nagged" memory for this task so a changed deadline re-arms the warnings.
    if(editId) Object.keys(_todoReminderShown).forEach(k => { if(k.indexOf(editId + "_") === 0) delete _todoReminderShown[k]; });
    notify(editId ? "Task updated ✓" : "Task added 🎉 — the clock is running", "");
  } catch(e) {
    notify("Error: " + e.message, "err");
  } finally { todoBusy = false; }
}

// ── DEADLINE WATCHER + SCOLDING ENGINE ────────────────────────────────────
// Runs app-wide, not just on the To-Do view, so an overdue task follows you
// into every module until you deal with it.
//   · toasts  — fire once per escalation tier per task
//   · nag bar — a persistent red bar across the top while anything is overdue
// Checks every 60s so a deadline TIME (not just a date) lands on the minute.

let _todoReminderShown = {};
let _todoNagSnoozeUntil = 0;

function ensureTodoNagBar() {
  let bar = document.getElementById("todo-nag-bar");
  if(bar) return bar;
  bar = document.createElement("div");
  bar.id = "todo-nag-bar";
  bar.innerHTML = '<span class="nag-txt" id="todo-nag-txt"></span>'
    + '<button class="nag-btn" onclick="switchView(\'todo\');">Deal with it</button>'
    + '<button class="nag-btn ghost" onclick="snoozeTodoNag()">Snooze 30m</button>';
  document.body.appendChild(bar);
  return bar;
}

function snoozeTodoNag() {
  _todoNagSnoozeUntil = Date.now() + 30 * 60 * 1000;
  const bar = document.getElementById("todo-nag-bar");
  if(bar) bar.style.display = "none";
  notify("Snoozed for 30 minutes. The deadline is not snoozed.", "warn");
}

function updateTodoNagBar() {
  const bar = ensureTodoNagBar();
  const app = document.getElementById("app-screen");
  const loggedIn = app && app.style.display !== "none";
  const mine = todoItems.filter(t => String(t.owner||"").trim().toLowerCase() === todoOwner());
  const overdue = mine.filter(todoIsOverdue);

  // Red count badge on the sidebar nav item, so it nags from every module.
  const navBtn = document.getElementById("nav-todo");
  if(navBtn) {
    navBtn.innerHTML = "✅ To-Do List" + (overdue.length
      ? ' <span style="background:#EF4444;color:#fff;border-radius:999px;padding:0 6px;font-size:9px;font-weight:800;margin-left:4px;">' + overdue.length + '</span>'
      : "");
  }

  if(!loggedIn || !overdue.length || Date.now() < _todoNagSnoozeUntil) {
    bar.style.display = "none";
    return;
  }
  const worst = overdue.slice().sort((a,b) => todoMinutesLeft(a) - todoMinutesLeft(b))[0];
  const sev   = todoSeverity(worst);
  const meta  = SEV_META[sev];
  const txt = document.getElementById("todo-nag-txt");
  if(txt) {
    txt.innerHTML = meta.icon + ' <strong>' + overdue.length + ' overdue task' + (overdue.length===1?'':'s') + '</strong> — '
      + htmlSafe(todoScoldFor(worst))
      + (overdue.length > 1 ? ' <span style="opacity:.8;">(worst: "' + htmlSafe(worst.title) + '")</span>' : '');
  }
  bar.style.background = sev >= 4 ? "linear-gradient(90deg,#7F1D1D,#DC2626)"
                       : sev === 3 ? "linear-gradient(90deg,#991B1B,#EF4444)"
                       : sev === 2 ? "linear-gradient(90deg,#9A3412,#F97316)"
                       : "linear-gradient(90deg,#92400E,#F59E0B)";
  bar.style.display = "flex";
}

function checkTodoDeadlines() {
  updateTodoNagBar();
  const mine = todoItems.filter(t => !t.done && t.deadline && String(t.owner||"").trim().toLowerCase() === todoOwner());
  const queue = [];

  mine.forEach(t => {
    const mins = todoMinutesLeft(t);
    if(mins === null) return;
    let tier, msg, type;

    if(mins < 0) {
      tier = "od" + todoSeverity(t);
      msg  = '🔴 "' + t.title + '" — ' + todoScoldFor(t);
      type = "err";
    } else if(mins <= 15) {
      tier = "t15";
      msg  = '🚨 ' + mins + ' MINUTES left on "' + t.title + '". Now or never.';
      type = "err";
    } else if(mins <= 60) {
      tier = "t60";
      msg  = '⏰ Under an hour on "' + t.title + '" (due ' + fmtTime12(todoTimeHHMM(t) || "23:59") + '). Wrap it up.';
      type = "warn";
    } else if(mins <= 240) {
      tier = "t240";
      msg  = '🟠 "' + t.title + '" is due in ' + todoDur(mins) + '. Start it before it starts scolding you.';
      type = "warn";
    } else if(mins <= 1440) {
      tier = "t1d";
      msg  = '🟡 Due in ' + todoDur(mins) + ': "' + t.title + '"';
      type = "warn";
    } else if(mins <= 2880) {
      tier = "t2d";
      msg  = '📅 Heads up — "' + t.title + '" is due in ' + todoDur(mins) + '.';
      type = "warn";
    } else return;

    const key = t.id + "_" + tier;
    if(_todoReminderShown[key]) return;
    _todoReminderShown[key] = true;
    queue.push({ msg: msg, type: type });
  });

  // Stagger toasts so each one is actually readable instead of overwriting the last.
  queue.slice(0, 4).forEach((q, i) => setTimeout(() => notify(q.msg, q.type), i * 3400));
  if(queue.length > 4) {
    setTimeout(() => notify('…plus ' + (queue.length - 4) + ' more deadline warnings. Open the To-Do list.', "err"), 4 * 3400);
  }
}

setInterval(checkTodoDeadlines, 60 * 1000);
// Also run once shortly after boot
setTimeout(checkTodoDeadlines, 4000);

