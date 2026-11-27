/* =====================================================================================================
 * rfs-reports.js · My Career Company · Resume Fit Score v4.3 (browser)
 *  1. Report gate: anyone can use the portal; when "Run Diagnostic" scores a resume, people without access
 *     are asked to sign in with Google or leave an email. Their report is saved and unlocks once access is
 *     approved. People with access see the report straight away (unchanged).
 *  2. "My Reports" tab (only for people with access): every report generated with their email.
 *  3. Access tab (co-founders): "Waiting for access" list with a one-click "Grant access".
 *  4. v4.2 check limits: 2 checks per email (co-founders unlimited). The 3rd attempt shows a
 *     "Request more checks" dialog; co-founders add checks from the Access tab.
 *  5. v4.3: access is granted ONLY by a co-founder from the Access tab (never automatically). The Access tab shows
 *     whether emails go out from support@mycareercompany.com, and lists anyone who has access without a co-founder
 *     having granted it, with a Revoke button.
 * Needs: auth-guard.js v4.1 (window.AuthGuard), rfs-client.js (window.RFSClient, window.RFSv3Bridge),
 *        and script.js exposing window.RFSShowStoredReport(report) (see RFS_v4.1_UPDATE.md).
 * Load order in index.html: … rfs-client.js → rfs-reports.js → script.js
 * ===================================================================================================== */
(function () {
  'use strict';
  var doc = document;
  var S = { guestEmail: '', wrapped: false, myReportsLoaded: false };

  /* ---------------------------------------------------------------- helpers */
  function $(id) { return doc.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function status() {
    var A = window.AuthGuard;
    if (A && typeof A.authStatus === 'function') return A.authStatus();
    return { signedIn: !!(A && A.isAuthorized && A.isAuthorized()), hasAccess: !!(A && A.isAuthorized && A.isAuthorized()), isCoFounder: !!(A && A.isCoFounder && A.isCoFounder()), email: '' };
  }
  function validEmail(e) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(e || '').trim()); }
  async function callServer(action, payload) {   // tolerant of the RFSClient response envelope
    if (!window.RFSClient || typeof window.RFSClient.call !== 'function') throw new Error('The report service is not available. Please refresh the page.');
    var r = await window.RFSClient.call(action, payload || {});
    if (r && r.ok === false) throw new Error(r.error || r.message || 'Request failed');
    return r && r.data !== undefined && r.ok !== undefined ? r.data : r;
  }
  function fmtDate(iso) { try { return new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch (e) { return String(iso || ''); } }

  /* ---------------------------------------------------------------- styles (brand: forest green #073D32, champagne gold #D4AF7C) */
  var CSS = '' +
    '.rfsr-overlay{position:fixed;inset:0;background:rgba(3,24,19,.72);z-index:100000;display:flex;align-items:center;justify-content:center;padding:18px}' +
    '.rfsr-modal{background:#0B4F43;color:#fff;border:1px solid rgba(212,175,124,.45);border-radius:16px;max-width:520px;width:100%;padding:28px 28px 22px;box-shadow:0 24px 60px rgba(0,0,0,.45);font-family:Montserrat,Arial,sans-serif}' +
    '.rfsr-modal h3{margin:0 0 8px;font-size:22px;color:#fff}.rfsr-eyebrow{font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#D4AF7C;font-weight:700;margin-bottom:6px}' +
    '.rfsr-modal p{margin:0 0 14px;line-height:1.55;font-size:14px;opacity:.92}.rfsr-btn{display:block;width:100%;box-sizing:border-box;padding:12px 16px;border-radius:10px;font-weight:700;font-size:15px;cursor:pointer;margin:8px 0;border:1px solid #D4AF7C;font-family:inherit}' +
    '.rfsr-btn-primary{background:#D4AF7C;color:#073D32}.rfsr-btn-ghost{background:transparent;color:#fff;border-color:rgba(255,255,255,.35)}.rfsr-btn:disabled{opacity:.6;cursor:wait}' +
    '.rfsr-or{display:flex;align-items:center;gap:10px;margin:14px 0 6px;font-size:12px;opacity:.7}.rfsr-or:before,.rfsr-or:after{content:"";flex:1;height:1px;background:rgba(255,255,255,.25)}' +
    '.rfsr-in{width:100%;box-sizing:border-box;padding:11px 12px;border-radius:9px;border:1px solid rgba(255,255,255,.3);background:rgba(0,0,0,.2);color:#fff;font:inherit;font-size:14px}' +
    '.rfsr-err{color:#ffb4b4;font-size:13px;min-height:18px;margin:4px 0 0}.rfsr-note{font-size:12px;opacity:.7;margin-top:10px}.rfsr-steps{margin:6px 0 14px 18px;padding:0;font-size:14px;line-height:1.6}' +
    '.rfsr-section{max-width:1100px;margin:28px auto;padding:0 18px}.rfsr-card{background:rgba(255,255,255,.04);border:1px solid rgba(212,175,124,.3);border-radius:14px;padding:22px 24px;margin-bottom:16px}' +
    '.rfsr-h2{font-size:26px;margin:0 0 6px}.rfsr-sub{opacity:.8;margin:0 0 18px;font-size:14px}.rfsr-table{width:100%;border-collapse:collapse;font-size:14px}' +
    '.rfsr-table th{text-align:left;font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:#D4AF7C;padding:10px 8px;border-bottom:1px solid rgba(255,255,255,.15)}' +
    '.rfsr-table td{padding:12px 8px;border-bottom:1px solid rgba(255,255,255,.08);vertical-align:middle}.rfsr-chip{display:inline-block;padding:3px 10px;border-radius:999px;font-size:12px;font-weight:700;border:1px solid rgba(212,175,124,.55);color:#D4AF7C}' +
    '.rfsr-view{padding:7px 14px;border-radius:8px;border:1px solid #D4AF7C;background:#D4AF7C;color:#073D32;font-weight:700;cursor:pointer;font-family:inherit}' +
    '.rfsr-tag{font-size:11px;padding:2px 8px;border-radius:6px;background:rgba(255,255,255,.1);margin-left:6px}.rfsr-warn{background:rgba(229,160,83,.25);color:#f5d0a0}.rfsr-ok{background:rgba(120,200,160,.2);color:#bfead3}' +
    '@media (max-width:640px){.rfsr-table thead{display:none}.rfsr-table tr{display:block;padding:10px 0;border-bottom:1px solid rgba(255,255,255,.1)}.rfsr-table td{display:block;border:0;padding:4px 0}}';
  CSS += '.rfsr-toast{position:fixed;right:18px;bottom:18px;z-index:100001;background:#0B4F43;color:#fff;border:1px solid rgba(212,175,124,.6);border-radius:12px;padding:12px 16px;font:14px Montserrat,Arial,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.35);max-width:340px}' +
    '.rfsr-usage{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:-6px 0 16px;font-size:14px}.rfsr-num{width:64px;padding:6px 8px;border-radius:7px;border:1px solid rgba(255,255,255,.3);background:rgba(0,0,0,.2);color:#fff;font:inherit}' +
    '.rfsr-textarea{min-height:70px;resize:vertical}';
  function toast(msg) { injectCss(); var t = doc.createElement('div'); t.className = 'rfsr-toast'; t.textContent = msg; doc.body.appendChild(t); setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 6000); }
  function quotaLine(q) {
    if (!q || q.unlimited) return '';
    return q.remaining > 0 ? 'You have ' + q.remaining + ' of ' + q.allowed + ' Resume Fit Score check' + (q.allowed === 1 ? '' : 's') + ' left.'
      : 'You have used all ' + q.allowed + ' of your Resume Fit Score checks.';
  }
  function injectCss() { if ($('rfsr-css')) return; var st = doc.createElement('style'); st.id = 'rfsr-css'; st.textContent = CSS; doc.head.appendChild(st); }

  /* ---------------------------------------------------------------- modal */
  function modal(html) {
    closeModal(); injectCss();
    var o = doc.createElement('div'); o.className = 'rfsr-overlay'; o.id = 'rfsrOverlay'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true');
    o.innerHTML = '<div class="rfsr-modal">' + html + '</div>'; doc.body.appendChild(o); return o;
  }
  function closeModal() { var o = $('rfsrOverlay'); if (o && o.parentNode) o.parentNode.removeChild(o); }

  /* ---------------------------------------------------------------- 1. report gate (runs when the diagnostic asks the server to score) */
  function gate() {
    return new Promise(function (resolve) {
      var st = status();
      if (st.hasAccess) { resolve({ mode: 'access' }); return; }
      var signedInLine = st.signedIn
        ? '<p>You are signed in as <b>' + esc(st.email) + '</b>. Your access is not approved yet, so this report will be <b>saved to your account</b> and unlocked as soon as access is granted. We will email you.</p>' +
          '<button type="button" class="rfsr-btn rfsr-btn-primary" id="rfsrSave">Generate &amp; save my report</button>' +
          '<button type="button" class="rfsr-btn rfsr-btn-ghost" id="rfsrSwitch">Use a different Google account</button>'
        : '<p>Reports are available to approved users. Sign in with Google to continue. If your account is already approved, you will see the report straight away; if not, it is saved and unlocked as soon as access is granted.</p>' +
          '<button type="button" class="rfsr-btn rfsr-btn-primary" id="rfsrGoogle">Continue with Google</button>' +
          '<div class="rfsr-or">or get it on your email</div>' +
          '<input type="email" class="rfsr-in" id="rfsrEmail" placeholder="you@example.com" autocomplete="email" value="' + esc(S.guestEmail) + '">' +
          '<button type="button" class="rfsr-btn rfsr-btn-ghost" id="rfsrEmailBtn">Save my report for this email</button>' +
          '<div class="rfsr-err" id="rfsrErr"></div>';
      var o = modal('<div class="rfsr-eyebrow">Your diagnostic is ready to generate</div><h3>Sign in to see your report</h3>' + signedInLine +
        '<button type="button" class="rfsr-btn rfsr-btn-ghost" id="rfsrCancel" style="border:0;opacity:.75">Cancel</button>' +
        '<p class="rfsr-note">Your resume is analysed securely. We save only the generated report, tagged to your email.</p>');
      var done = function (v) { closeModal(); resolve(v); };
      var on = function (id, fn) { var b = $(id); if (b) b.addEventListener('click', fn); };
      on('rfsrCancel', function () { done({ mode: 'cancel' }); });
      on('rfsrSave', function () { done({ mode: 'pending' }); });
      var google = async function () {
        var b = $('rfsrGoogle') || $('rfsrSwitch'); if (b) b.disabled = true;
        try {
          if (st.signedIn && window.AuthGuard && window.AuthGuard.signOut) await window.AuthGuard.signOut();
          var res = window.AuthGuard && window.AuthGuard.signInWithGoogle ? await window.AuthGuard.signInWithGoogle() : null;
          var now = status();
          if (res && res.cancelled && !now.signedIn) { if (b) b.disabled = false; return; }
          if (now.hasAccess) done({ mode: 'access' });
          else if (now.signedIn) done({ mode: 'pending' });
          else if (b) b.disabled = false;
        } catch (e) { if (b) b.disabled = false; var er = $('rfsrErr'); if (er) er.textContent = 'Sign-in could not be completed. Please try again.'; }
      };
      on('rfsrGoogle', google); on('rfsrSwitch', google);
      on('rfsrEmailBtn', function () {
        var v = ($('rfsrEmail').value || '').trim().toLowerCase();
        if (!validEmail(v)) { $('rfsrErr').textContent = 'Please enter a valid email address.'; return; }
        S.guestEmail = v; done({ mode: 'guest', email: v });
      });
      var em = $('rfsrEmail'); if (em) em.addEventListener('keydown', function (e) { if (e.key === 'Enter') $('rfsrEmailBtn').click(); });
      if (o) { var first = o.querySelector('.rfsr-btn-primary'); if (first) first.focus(); }
    });
  }

  // Wrap RFSv3Bridge.score: ask for sign-in / email first; guests send their email with the request.
  function wrapScore() {
    if (S.wrapped || !window.RFSv3Bridge || typeof window.RFSv3Bridge.score !== 'function') return;
    var orig = window.RFSv3Bridge.score;
    window.RFSv3Bridge.score = async function (opts) {
      var g = await gate();
      if (g.mode === 'cancel') return { cancelled: true };
      var o = Object.assign({}, opts || {});
      if (g.mode === 'guest') o.guestEmail = g.email;               // server saves it under this email (pending)
      var r = await orig.call(this, o);
      if (r && r.quota && !r.quota.unlimited && !r.pending && !r.limitReached) setTimeout(function () { toast(quotaLine(r.quota)); }, 800);
      return r;
    };
    S.wrapped = true;
  }

  /** Called by script.js right after scoring. Returns true when there is no report to render. */
  function handleNonReport(res) {
    if (!res) return false;
    if (res.cancelled) return true;
    if (res.limitReached) { showLimitDialog(res); return true; }
    if (!res.pending) return false;
    var st = status(), guest = !res.verified;
    modal('<div class="rfsr-eyebrow">Report saved</div><h3>Your report is ready, waiting for access</h3>' +
      '<p>' + esc(res.message || 'Your report has been generated and saved.') + '</p>' +
      '<ol class="rfsr-steps"><li>Our team reviews your request (you will get an email at <b>' + esc(res.email) + '</b>).</li>' +
      '<li>Once access is approved, sign in with Google using <b>' + esc(res.email) + '</b>.</li>' +
      '<li>Open the <b>My Reports</b> tab to see this report and every report you generate.</li></ol>' +
      (guest && !st.signedIn ? '<button type="button" class="rfsr-btn rfsr-btn-ghost" id="rfsrSignInNow">Sign in with Google now</button>' : '') +
      '<button type="button" class="rfsr-btn rfsr-btn-primary" id="rfsrOk">OK</button>');
    var ok = $('rfsrOk'); if (ok) ok.addEventListener('click', closeModal);
    var si = $('rfsrSignInNow'); if (si) si.addEventListener('click', async function () { closeModal(); if (window.AuthGuard) await window.AuthGuard.signInWithGoogle(); });
    return true;
  }

  /** v4.2: the 3rd check (or beyond the person's limit) */
  function showLimitDialog(res) {
    var st = status(), em = res.email || st.email || S.guestEmail;
    modal('<div class="rfsr-eyebrow">Check limit reached</div><h3>You have used your ' + esc(res.allowed || 2) + ' free checks</h3>' +
      '<p>Each email address can run ' + esc(res.allowed || 2) + ' Resume Fit Score checks. ' + (st.hasAccess ? 'Your earlier reports are in <b>My Reports</b>.' : '') + ' Need more? Send us a request and we will add checks for <b>' + esc(em) + '</b>.</p>' +
      '<textarea class="rfsr-in rfsr-textarea" id="rfsrMsg" maxlength="500" placeholder="Optional: tell us why (e.g. applying to 3 more roles this month)"></textarea>' +
      '<button type="button" class="rfsr-btn rfsr-btn-primary" id="rfsrReq">Request more checks</button>' +
      (st.hasAccess ? '<button type="button" class="rfsr-btn rfsr-btn-ghost" id="rfsrGoReports">Open My Reports</button>' : '') +
      '<button type="button" class="rfsr-btn rfsr-btn-ghost" id="rfsrClose" style="border:0;opacity:.75">Close</button><div class="rfsr-err" id="rfsrErr"></div>');
    $('rfsrClose').addEventListener('click', closeModal);
    var go = $('rfsrGoReports'); if (go) go.addEventListener('click', function () { closeModal(); showMyReports(); });
    $('rfsrReq').addEventListener('click', function () { requestMore(em, ($('rfsrMsg').value || '').trim()); });
  }
  async function requestMore(email, message) {
    var b = $('rfsrReq'); if (b) { b.disabled = true; b.textContent = 'Sending…'; }
    try {
      var payload = { message: message || '' }; if (!status().signedIn) payload.guestEmail = email;
      await callServer('requestMoreChecks', payload);
      modal('<div class="rfsr-eyebrow">Request sent</div><h3>We have received your request</h3><p>Our team will review it and email <b>' + esc(email) + '</b> as soon as more checks are added.</p>' +
        '<button type="button" class="rfsr-btn rfsr-btn-primary" id="rfsrOk2">OK</button>');
      $('rfsrOk2').addEventListener('click', closeModal);
    } catch (e) {
      if (b) { b.disabled = false; b.textContent = 'Request more checks'; }
      var er = $('rfsrErr'); if (er) er.textContent = e.message;
    }
  }

  /* ---------------------------------------------------------------- 2. My Reports tab */
  function ensureTab() {
    injectCss();
    var nav = $('headerNav'), diagBtn = $('navBtnDiagnostic');
    if (nav && !$('navBtnMyReports')) {
      var b = doc.createElement('button'); b.type = 'button'; b.className = 'nav-tab'; b.id = 'navBtnMyReports'; b.style.display = 'none';
      b.innerHTML = '<span class="nav-icon">📄</span><span class="nav-text">My Reports</span><span class="repo-count-pill" id="headerMyReportsCount" style="display:none">0</span>';
      if (diagBtn && diagBtn.nextSibling) nav.insertBefore(b, diagBtn.nextSibling); else nav.appendChild(b);
      b.addEventListener('click', showMyReports);
      ['navBtnDiagnostic', 'navBtnRepository', 'navBtnAccess'].forEach(function (id) {   // leaving My Reports
        var x = $(id); if (x) x.addEventListener('click', hideMyReports, true);
      });
    }
    var main = $('mainApp');
    if (main && !$('myReportsSection')) {
      var sec = doc.createElement('section'); sec.className = 'rfsr-section'; sec.id = 'myReportsSection'; sec.style.display = 'none';
      sec.innerHTML = '<div class="rfsr-card"><div class="rfsr-eyebrow">Resume Fit Score™</div><h2 class="rfsr-h2">My Reports</h2>' +
        '<p class="rfsr-sub" id="myReportsSub">All diagnostic reports generated with your email.</p><div class="rfsr-usage" id="myReportsUsage"></div><div id="myReportsBody"></div></div>';
      var repo = $('repositorySection'); if (repo) main.insertBefore(sec, repo); else main.appendChild(sec);
    }
  }
  function setTabVisibility() {
    var st = status(), b = $('navBtnMyReports'), nav = $('headerNav');
    if (!b) return;
    b.style.display = st.hasAccess ? 'inline-flex' : 'none';
    if (nav && st.hasAccess) nav.classList.remove('single-tab');
    if (!st.hasAccess) { hideMyReports(); S.myReportsLoaded = false; }
    else if (!S.myReportsLoaded) loadCount();
  }
  function showMyReports() {
    if (!status().hasAccess) return;
    ['heroSection', 'diagnosticInputPanel', 'diagnosticResults', 'repositorySection', 'accessSection'].forEach(function (id) { var x = $(id); if (x) x.style.display = 'none'; });
    ['navBtnDiagnostic', 'navBtnRepository', 'navBtnAccess'].forEach(function (id) { var x = $(id); if (x) x.classList.remove('active'); });
    var b = $('navBtnMyReports'); if (b) b.classList.add('active');
    var sec = $('myReportsSection'); if (sec) sec.style.display = 'block';
    loadMyReports(); try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { /* ignore */ }
  }
  function hideMyReports() {
    var sec = $('myReportsSection'); if (sec) sec.style.display = 'none';
    var b = $('navBtnMyReports'); if (b) b.classList.remove('active');
  }
  async function loadCount() {
    try { var d = await callServer('myReports', {}); S.myReportsLoaded = true; var p = $('headerMyReportsCount'); if (p && d && d.reports) { p.textContent = String(d.reports.length); p.style.display = d.reports.length ? '' : 'none'; } } catch (e) { /* silent */ }
  }
  async function loadMyReports() {
    var body = $('myReportsBody'), sub = $('myReportsSub'); if (!body) return;
    body.innerHTML = '<p class="rfsr-sub">Loading your reports…</p>';
    try {
      var d = await callServer('myReports', {}), list = (d && d.reports) || [];
      if (sub) sub.textContent = 'All diagnostic reports generated with ' + (d.email || status().email) + '.';
      var us = $('myReportsUsage'), q = d && d.quota;
      if (us) {
        us.innerHTML = q && !q.unlimited ? '<span class="rfsr-chip">Checks used: ' + esc(q.used) + ' of ' + esc(q.allowed) + '</span>' +
          (q.remaining > 0 ? '<span style="opacity:.8">' + esc(quotaLine(q)) + '</span>' : '<button type="button" class="rfsr-view" id="rfsrMoreBtn">Request more checks</button>') : '';
        var mb = $('rfsrMoreBtn'); if (mb) mb.addEventListener('click', function () { showLimitDialog({ email: d.email, allowed: q.allowed, used: q.used }); });
      }
      var p = $('headerMyReportsCount'); if (p) { p.textContent = String(list.length); p.style.display = list.length ? '' : 'none'; }
      if (!list.length) { body.innerHTML = '<p>No reports yet. Go to <b>Diagnostic Engine</b>, upload your resume, choose your target role and click <b>Run Diagnostic</b>. Every report you generate will appear here.</p>'; return; }
      body.innerHTML = '<table class="rfsr-table"><thead><tr><th>Generated</th><th>Target JD</th><th>Score</th><th></th></tr></thead><tbody>' +
        list.map(function (r) {
          return '<tr><td>' + esc(fmtDate(r.createdAt)) + '</td><td>' + esc(r.jdTitle) + (r.domain ? '<br><span style="opacity:.7;font-size:12px">' + esc(r.domain) + (r.level ? ' · ' + esc(r.level) : '') + '</span>' : '') + '</td>' +
            '<td><b style="font-size:18px">' + esc(r.score) + '</b> <span class="rfsr-chip">' + esc(r.band) + '</span></td>' +
            '<td style="text-align:right"><button type="button" class="rfsr-view" data-id="' + esc(r.reportId) + '">View report</button></td></tr>';
        }).join('') + '</tbody></table>';
      Array.prototype.forEach.call(body.querySelectorAll('.rfsr-view'), function (b) { b.addEventListener('click', function () { openReport(b.getAttribute('data-id'), b); }); });
    } catch (e) { body.innerHTML = '<p class="rfsr-err">Could not load your reports: ' + esc(e.message) + '</p>'; }
  }
  async function openReport(id, btn) {
    if (btn) { btn.disabled = true; btn.textContent = 'Opening…'; }
    try {
      var d = await callServer('getReport', { reportId: id });
      if (typeof window.RFSShowStoredReport !== 'function') throw new Error('Report viewer not available. Please refresh the page.');
      hideMyReports();
      window.RFSShowStoredReport(d.report, { reportId: d.reportId, createdAt: d.createdAt });
    } catch (e) { alert('Could not open this report: ' + e.message); }
    finally { if (btn) { btn.disabled = false; btn.textContent = 'View report'; } }
  }

  /* ---------------------------------------------------------------- 3. Access tab: waiting for access (co-founders) */
  async function loadWaitingList() {
    if (!status().isCoFounder) return;
    var acc = $('accessSection'); if (!acc) return;
    var box = $('rfsrWaiting');
    if (!box) { box = doc.createElement('div'); box.id = 'rfsrWaiting'; box.className = 'rfsr-card'; box.style.margin = '0 auto 18px'; box.style.maxWidth = '1100px'; acc.insertBefore(box, acc.firstChild); }
    box.innerHTML = '<div class="rfsr-eyebrow">Resume Fit Score requests</div><h3 style="margin:0 0 6px">Waiting for access</h3><p class="rfsr-sub">People who generated a report but cannot see it yet. Granting access sends the invitation and a "your report is ready" email.</p><p>Loading…</p>';
    try {
      var d = await callServer('pendingAccess', {}), list = (d && d.waiting) || [];
      var allowed = window.AuthGuard && window.AuthGuard.fetchAllowedUsers ? await window.AuthGuard.fetchAllowedUsers() : [];
      var cofs = ((window.AuthGuard && window.AuthGuard.coFounderEmails) || []).map(function (e) { return String(e).toLowerCase(); });
      var has = {}; (allowed || []).forEach(function (u) { var st = String(u.status || 'active').toLowerCase(); if (['revoked', 'pending', 'requested', 'disabled', 'inactive'].indexOf(st) < 0) has[String(u.email || u.id || '').toLowerCase()] = 1; });
      cofs.forEach(function (e) { has[e] = 1; });
      // v4.3: people who have access although no co-founder granted it (e.g. the earlier automatic-access bug)
      var review = (allowed || []).filter(function (u) {
        var e = String(u.email || u.id || '').toLowerCase(), by = String(u.grantedBy || '').toLowerCase();
        return e && has[e] && cofs.indexOf(e) < 0 && cofs.indexOf(by) < 0;
      });
      list = list.filter(function (w) { return !has[w.email]; });
      var html = list.length ? '<table class="rfsr-table"><thead><tr><th>Email</th><th>Reports</th><th>Latest request</th><th></th></tr></thead><tbody>' + list.map(function (w) {
        return '<tr><td>' + esc(w.email) + (w.verified ? '<span class="rfsr-tag rfsr-ok">Google-verified</span>' : '<span class="rfsr-tag rfsr-warn">typed by a guest</span>') + '</td><td>' + esc(w.reports) + '</td>' +
          '<td>' + esc(fmtDate(w.latest)) + '<br><span style="opacity:.7;font-size:12px">' + esc(w.latestJd) + '</span></td>' +
          '<td style="text-align:right"><button type="button" class="rfsr-view" data-email="' + esc(w.email) + '">Grant access</button></td></tr>'; }).join('') + '</tbody></table>' +
        '<p class="rfsr-note">"Typed by a guest" means the email was entered without signing in. The report only becomes visible to whoever signs in with Google as that email.</p>'
        : '<p>No one is waiting right now.</p>';
      var more = (d && d.moreChecks) || [];
      var moreHtml = '<h3 style="margin:22px 0 6px">Requests for more checks (' + more.length + ')</h3><p class="rfsr-sub">People who used their checks (2 per email) and asked for more. Adding checks emails them.</p>' +
        (more.length ? '<table class="rfsr-table"><thead><tr><th>Email</th><th>Used</th><th>Message</th><th></th></tr></thead><tbody>' + more.map(function (r) {
          return '<tr><td>' + esc(r.email) + (r.verified ? '<span class="rfsr-tag rfsr-ok">Google-verified</span>' : '<span class="rfsr-tag rfsr-warn">typed by a guest</span>') + '<br><span style="opacity:.7;font-size:12px">' + esc(fmtDate(r.requestedAt)) + '</span></td>' +
            '<td>' + esc(r.used) + ' of ' + esc(r.allowed) + '</td><td>' + esc(r.message || '—') + '</td>' +
            '<td style="text-align:right;white-space:nowrap"><input type="number" class="rfsr-num" min="1" max="50" value="2" data-n="' + esc(r.email) + '"> <button type="button" class="rfsr-view" data-more="' + esc(r.email) + '">Add checks</button></td></tr>'; }).join('') + '</tbody></table>'
          : '<p>No requests right now.</p>') +
        '<div class="rfsr-usage" style="margin-top:14px"><span>Add checks for any email:</span><input type="email" class="rfsr-in" id="rfsrAddEmail" placeholder="name@example.com" style="max-width:260px">' +
        '<input type="number" class="rfsr-num" id="rfsrAddN" min="1" max="50" value="2"><button type="button" class="rfsr-view" id="rfsrAddBtn">Add checks</button></div>';
      var eh = d && d.emailHealth;
      var healthHtml = !eh ? '' : eh.ok ? '<p class="rfsr-note" style="margin:0 0 12px">✓ Automated emails are sent from <b>' + esc(eh.required) + '</b>.</p>'
        : '<p class="rfsr-err" style="margin:0 0 12px;padding:10px 12px;border:1px solid #e57373;border-radius:8px">⚠ Emails are NOT being sent: the scoring backend runs as <b>' + esc(eh.runningAs) + '</b>. Redeploy the Apps Script web app while signed in as <b>' + esc(eh.required) + '</b> (Execute as: Me). See the update guide, Part C.</p>';
      var reviewHtml = review.length ? '<h3 style="margin:22px 0 6px">Review: access not granted by a co-founder (' + review.length + ')</h3><p class="rfsr-sub">These emails have access, but no co-founder granted it. Revoke anyone who should not have access; they will then appear under "Waiting for access".</p>' +
        '<table class="rfsr-table"><thead><tr><th>Email</th><th>Granted by</th><th>Granted at</th><th></th></tr></thead><tbody>' + review.map(function (u) {
          var e = String(u.email || u.id || '').toLowerCase();
          return '<tr><td>' + esc(e) + '</td><td>' + esc(u.grantedBy || 'unknown') + '</td><td>' + esc(u.grantedAt ? fmtDate(u.grantedAt) : '—') + '</td>' +
            '<td style="text-align:right"><button type="button" class="rfsr-view" data-revoke="' + esc(e) + '">Revoke</button></td></tr>'; }).join('') + '</tbody></table>' : '';
      box.innerHTML = '<div class="rfsr-eyebrow">Resume Fit Score requests</div>' + healthHtml + '<h3 style="margin:0 0 6px">Waiting for access (' + list.length + ')</h3><p class="rfsr-sub">People who generated a report but cannot see it. Only you (co-founders) can grant access; granting sends one "access approved" email from support@mycareercompany.com.</p>' + html + reviewHtml + moreHtml;
      Array.prototype.forEach.call(box.querySelectorAll('[data-revoke]'), function (b) {
        b.addEventListener('click', async function () {
          var em = b.getAttribute('data-revoke'); if (!confirm('Revoke access for ' + em + '?')) return;
          b.disabled = true; b.textContent = 'Revoking…';
          try { await window.AuthGuard.revokeUserAccess(em); b.textContent = 'Revoked ✓'; setTimeout(loadWaitingList, 1000); }
          catch (e) { b.disabled = false; b.textContent = 'Revoke'; alert('Could not revoke: ' + e.message); }
        });
      });
      var addChecks = async function (email, n, btn) {
        if (!validEmail(email)) { alert('Please enter a valid email.'); return; }
        btn.disabled = true; btn.textContent = 'Adding…';
        try { var g2 = await callServer('grantChecks', { email: email, add: Number(n) || 2 }); btn.textContent = 'Added ✓ (' + g2.quota.remaining + ' left)'; setTimeout(loadWaitingList, 1500); }
        catch (e) { btn.disabled = false; btn.textContent = 'Add checks'; alert('Could not add checks: ' + e.message); }
      };
      Array.prototype.forEach.call(box.querySelectorAll('[data-more]'), function (b) {
        b.addEventListener('click', function () { var em = b.getAttribute('data-more'), inp = box.querySelector('input[data-n="' + em + '"]'); addChecks(em, inp ? inp.value : 2, b); });
      });
      var ab = $('rfsrAddBtn'); if (ab) ab.addEventListener('click', function () { addChecks(($('rfsrAddEmail').value || '').trim().toLowerCase(), $('rfsrAddN').value, ab); });
      Array.prototype.forEach.call(box.querySelectorAll('[data-email]'), function (b) {
        b.addEventListener('click', async function () {
          var em = b.getAttribute('data-email'); b.disabled = true; b.textContent = 'Granting…';
          try {
            var gr = await window.AuthGuard.grantUserAccess(em, { role: 'Evaluator / Candidate', source: 'Resume Fit Score request' });
            b.textContent = gr && gr.emailResult && gr.emailResult.sent ? 'Access granted ✓ · email sent' : 'Access granted ✓ · email NOT sent';
            setTimeout(loadWaitingList, 1500);
          }
          catch (e) { b.disabled = false; b.textContent = 'Grant access'; alert('Could not grant access: ' + e.message); }
        });
      });
    } catch (e) { box.innerHTML = '<p class="rfsr-err">Could not load the waiting list: ' + esc(e.message) + '</p>'; }
  }

  /* ---------------------------------------------------------------- init */
  function init() {
    ensureTab(); wrapScore(); setTabVisibility();
    var acc = $('navBtnAccess'); if (acc) acc.addEventListener('click', function () { setTimeout(loadWaitingList, 60); });
  }
  window.addEventListener('cc-auth-changed', function () { ensureTab(); setTabVisibility(); });
  wrapScore();                                   // as early as possible (rfs-client.js is already loaded)
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init); else init();

  window.RFSReports = { gate: gate, handleNonReport: handleNonReport, showMyReports: showMyReports, loadMyReports: loadMyReports, loadWaitingList: loadWaitingList, VERSION: 'reports-4.3.0' };
})();
