// ── RENDER ALL ─────────────────────────────────────
function renderAll(){ renderSidebar(); renderMain(); if(typeof updateTodoNagBar === "function") updateTodoNagBar(); }

function dataFingerprint() {
  return entries.length + "|" + (entries[0]?.logged_at||"")
    + "|" + issues.length + "|" + (issues[0]?.updated_at||"")
    + "|" + auditRecords.length + "|" + (auditRecords[0]?.created_at||"")
    + "|" + agendaRecords.length + "|" + (agendaRecords[0]?.updated_at||"")
    + "|" + appealRecords.length + "|" + (appealRecords[0]?.updated_at||"")
    + "|" + evbvRecords.length + "|" + (evbvRecords[0]?.updated_at||"")
    + "|" + practiceAudits.length + "|" + (practiceAudits[0]?.updated_at||"")
    + "|" + todoItems.length + "|" + todoItems.map(t=>t.id+":"+(t.done?1:0)+":"+(t.updated_at||"")).join(",");
}
let lastFingerprint = "";

// ── AUTH ────────────────────────────────────────────
const SESSION_KEY = "teamego_session";

function getSession() {
  try { return JSON.parse(localStorage.getItem(SESSION_KEY)); } catch(e) { return null; }
}
function saveSession(data) {
  localStorage.setItem(SESSION_KEY, JSON.stringify(data));
}

async function logAuditEvent(eventType, username) {
  try {
    await fetch(SUPA_URL + "/rest/v1/audit_log", {
      method: "POST",
      headers: { ...SUPA_HEADERS, "Prefer": "return=minimal" },
      body: JSON.stringify({
        event_type: eventType,
        username: username,
        user_agent: navigator.userAgent.slice(0, 200),
        timestamp: new Date().toISOString()
      })
    });
  } catch(e) { /* silent fail — audit log shouldn't break the app */ }
}
function clearSession() {
  localStorage.removeItem(SESSION_KEY);
}

function showLogin() {
  document.getElementById("login-screen").style.display  = "flex";
  document.getElementById("loading-screen").style.display = "none";
  document.getElementById("app-screen").style.display    = "none";
  const nag = document.getElementById("todo-nag-bar");
  if(nag) nag.style.display = "none";
  initGoogleSignIn();
  setTimeout(() => { const u = document.getElementById("login-username"); if(u) u.focus(); }, 100);
}

let _googleBtnRendered = false;
function notifyGoogleNotConfigured() {
  const errEl = document.getElementById("login-err");
  if (errEl) {
    errEl.textContent = "Google Sign-In requires GOOGLE_CLIENT_ID in .env / Vercel Environment Variables.";
  }
}

async function initGoogleSignIn() {
  const btnContainer = document.getElementById("google-signin-btn");
  const fallbackBtn  = document.getElementById("google-fallback-btn");
  if (!btnContainer) return;

  try {
    await loadPublicConfig();
  } catch (e) { /* keep login visible even if config call fails */ }

  if (!GOOGLE_CLIENT_ID) {
    btnContainer.innerHTML = "";
    if (fallbackBtn) fallbackBtn.style.display = "flex";
    return;
  }

  if (fallbackBtn) fallbackBtn.style.display = "none";

  const renderBtn = () => {
    if (_googleBtnRendered) return;
    if (!(window.google && window.google.accounts && window.google.accounts.id)) {
      setTimeout(renderBtn, 250);
      return;
    }
    window.google.accounts.id.initialize({
      client_id: GOOGLE_CLIENT_ID,
      callback: handleGoogleCredential,
      hd: ALLOWED_EMAIL_DOMAIN || "infinx.com",
      auto_select: false,
      cancel_on_tap_outside: true,
    });
    window.google.accounts.id.renderButton(btnContainer, {
      type: "standard",
      theme: "outline",
      size: "large",
      text: "signin_with",
      shape: "rectangular",
      width: 294,
    });
    _googleBtnRendered = true;
  };
  renderBtn();
}

async function handleGoogleCredential(response) {
  const errEl = document.getElementById("login-err");
  if (errEl) errEl.textContent = "";

  if (!response || !response.credential) {
    if (errEl) errEl.textContent = "Google sign-in was cancelled or returned no credential.";
    return;
  }

  try {
    const resp = await fetch("/api/google-login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ credential: response.credential }),
    });
    const data = await resp.json();

    if (!resp.ok || !data.success) {
      if (errEl) {
        errEl.textContent = data.error || `Only @${ALLOWED_EMAIL_DOMAIN || "infinx.com"} company email accounts are allowed.`;
      }
      return;
    }

    saveSession({
      username: data.username,
      email: data.email || data.username,
      displayName: data.display_name || data.username,
      employeeName: data.employee_name || data.display_name || null,
      role: data.role || "Associate",
      authProvider: "google",
      loggedInAt: Date.now(),
    });
    logAuditEvent("LOGIN_GOOGLE", data.username);
    document.getElementById("login-screen").style.display = "none";
    await bootApp();
  } catch (e) {
    if (errEl) errEl.textContent = "Connection error during Google sign-in. Please try again.";
  }
}

function logoutUser() {
  if(!confirm("Sign out of Team EGO?")) return;
  const session = getSession();
  if(session) logAuditEvent("LOGOUT", session.username);
  clearTimeout(inactivityTimer);
  todoItems = [];
  clearSession();
  showLogin();
}

async function submitLogin() {
  const username = (document.getElementById("login-username").value || "").trim();
  const password = (document.getElementById("login-password").value || "").trim();
  const errEl    = document.getElementById("login-err");
  const btn      = document.getElementById("login-btn");

  errEl.textContent = "";
  if(!username || !password) { errEl.textContent = "Please enter username and password."; return; }

  btn.disabled    = true;
  btn.textContent = "Signing in...";

  try {
    const resp = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password })
    });
    const data = await resp.json();

    if (!resp.ok || !data.success) {
      errEl.textContent = data.error || "Invalid username or password.";
      btn.disabled = false; btn.textContent = "Sign In";
      return;
    }

    saveSession({ username: data.username, displayName: data.display_name, role: data.role, loggedInAt: Date.now() });
    logAuditEvent("LOGIN", data.username);
    document.getElementById("login-screen").style.display = "none";
    await bootApp();

  } catch(e) {
    errEl.textContent = "Connection error. Please try again.";
    btn.disabled = false; btn.textContent = "Sign In";
  }
}

// ── SESSION TIMEOUT ─────────────────────────────────
const INACTIVITY_LIMIT = 15 * 60 * 1000;  // 15 minutes
const SESSION_HARD_LIMIT = 8 * 60 * 60 * 1000; // 8 hours
let inactivityTimer = null;
let timeoutWarningShown = false;

function resetInactivityTimer() {
  clearTimeout(inactivityTimer);
  timeoutWarningShown = false;
  const warn = document.getElementById("session-warning");
  if(warn) warn.style.display = "none";
  inactivityTimer = setTimeout(showInactivityWarning, INACTIVITY_LIMIT - 60000); // warn 1 min before
}

function showInactivityWarning() {
  if(timeoutWarningShown) return;
  timeoutWarningShown = true;
  const warn = document.getElementById("session-warning");
  if(warn) warn.style.display = "flex";
  inactivityTimer = setTimeout(() => {
    clearSession();
    showLogin();
    notify("Session expired due to inactivity", "err");
  }, 60000); // 1 more minute then logout
}

function checkHardExpiry() {
  const session = getSession();
  if(!session) return;
  if(Date.now() - session.loggedInAt > SESSION_HARD_LIMIT) {
    clearSession();
    showLogin();
    notify("Session expired. Please sign in again.", "err");
  }
}

function initSessionWatcher() {
  ["mousemove","keydown","click","scroll","touchstart"].forEach(ev => {
    document.addEventListener(ev, resetInactivityTimer, { passive:true });
  });
  resetInactivityTimer();
  setInterval(checkHardExpiry, 60000);
}

async function bootApp() {
  document.getElementById("loading-screen").style.display = "flex";
  try {
    await loadPublicConfig();
    await loadAll();
    // Auto-select the signed-in employee when logging in via Google email
    const sess = getSession();
    if (sess && sess.authProvider === "google") {
      const matched = employees.find(e =>
        (sess.email && getEmpEmail(e) === sess.email.toLowerCase()) ||
        (sess.employeeName && e.toLowerCase() === sess.employeeName.toLowerCase())
      );
      if (matched) currentEmp = matched;
    }
    lastFingerprint = dataFingerprint();
    document.getElementById("loading-screen").style.display = "none";
    document.getElementById("app-screen").style.display = "flex";
    switchView("home");
    renderAll();
    initSessionWatcher();
    setInterval(async()=>{
      const active = document.activeElement;
      const isEditing = active && (active.tagName==="INPUT"||active.tagName==="TEXTAREA"||active.tagName==="SELECT"||active.isContentEditable);
      if(isEditing) return;
      await loadAll();
      const fp = dataFingerprint();
      if(fp === lastFingerprint) return;
      lastFingerprint = fp;
      renderAll();
    }, 15000);
  } catch(e) {
    document.getElementById("loading-screen").innerHTML = '<div style="color:#EF4444;font-size:14px;text-align:center;padding:20px">Connection failed:<br>'+e.message+'</div>';
  }
}

