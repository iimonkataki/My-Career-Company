/* =====================================================================================================
 * Reports.gs · My Career Company · Resume Fit Score v4.4
 * Saves every generated report, returns it only to users with access, powers the "My Reports" tab,
 * the "Waiting for access" list (co-founders), and the related emails.
 *
 * Storage (free, inside the support@mycareercompany.com Google account that owns this Apps Script):
 *   • Google Drive folder  "RFS Reports (private)"  – one JSON file per report (the report object only;
 *     the raw resume text is NOT stored)
 *   • Google Sheet         "RFS Reports Index"      – one row per report (who, when, which JD, score)
 * Both are created automatically on first use; their IDs are kept in Script Properties.
 *
 * Code.gs calls these functions after it has verified the caller (see RFS_v4.1_UPDATE.md, Section 3):
 *   RFS_REPORTS_handleScored_(ctx, result)      → after any successful scoring call
 *   RFS_REPORTS_guestCheck_(payload)            → before scoring a guest ("scoreGuest")
 *   RFS_REPORTS_list_(ctx)                       → action "myReports"
 *   RFS_REPORTS_get_(ctx, payload)               → action "getReport"
 *   RFS_REPORTS_pending_(ctx)                    → action "pendingAccess"        (co-founders)
 *   RFS_REPORTS_notifyGranted_(ctx, payload)     → action "notifyAccessGranted"  (co-founders)
 *   v4.2 check limits:
 *   RFS_REPORTS_quotaGate_(ctx)                  → BEFORE scoring: returns null (go ahead) or a { limitReached } reply
 *   RFS_REPORTS_requestMore_(ctx, payload)       → action "requestMoreChecks"    (anyone; guests send guestEmail)
 *   RFS_REPORTS_grantChecks_(ctx, payload)       → action "grantChecks"          (co-founders)
 *   v4.3 access & email safety:
 *   RFS_REPORTS_hasAccess_(email, idToken)       → use in Code.gs to decide ctx.hasAccess (fail-closed Firestore check)
 *   RFS_REPORTS_accessGranted_(ctx, payload)     → action "accessGranted" (alias "notifyAccessGranted"), co-founders only:
 *                                                  ONE approval email from support@ (+ the person's saved reports)
 *   All emails go through rfsSend_(), which refuses to send unless this script runs as support@mycareercompany.com.
 *   v4.4 UPI payments (₹100 = access for 2 checks):
 *   RFS_REPORTS_submitPayment_(ctx, payload)     → action "submitPayment"   (anyone; guests send guestEmail)
 *   RFS_REPORTS_getPaymentProof_(ctx, payload)   → action "getPaymentProof" (co-founders: view the screenshot)
 *   RFS_REPORTS_rejectPayment_(ctx, payload)     → action "rejectPayment"   (co-founders)
 * ctx = { email: 'x@y.com', verified: true|false, hasAccess: true|false, isCoFounder: true|false }
 * ===================================================================================================== */

var RFS_REPORTS_CFG = {
  FOLDER_NAME: 'RFS Reports (private)',
  SHEET_NAME: 'RFS Reports Index',
  PORTAL_URL: 'https://www.mycareercompany.com/ResumeFitScore',
  TEAM_EMAIL: 'support@mycareercompany.com',
  SENDER_EMAIL: 'support@mycareercompany.com',   // v4.3: every email must come from this account (Execute as: this account)
  FIREBASE_PROJECT: 'my-career-company',
  CO_FOUNDERS: ['upam.patra@gmail.com', 'iimonkataki@mycareercompany.com', 'ibonkataki@mycareercompany.com', 'anirbanroy@mycareercompany.com'],
  SENDER_NAME: 'My Career Company · Resume Fit Score',
  GUEST_PER_EMAIL_PER_HOUR: 5,       // guests (no sign-in) per email address
  GUEST_GLOBAL_PER_HOUR: 200,        // all guests together
  RECEIPTS_PER_EMAIL_PER_DAY: 3,     // "we received your request" emails per address
  TEAM_ALERT_PER_EMAIL_PER_HOUR: 1,  // "new report waiting for access" alerts per address
  MAX_LIST: 100,
  // v4.2 · check limits
  CHECKS_PER_EMAIL: 2,               // free Resume Fit Score checks per email address (co-founders are unlimited)
  COUNT_RUNS_BEFORE_ACCESS: true,    // true: reports generated while waiting for access also count towards the 2
  REQUESTS_PER_EMAIL_PER_DAY: 2,     // "request more checks" messages per email per day
  // v4.4 · UPI payments
  UPI_ID: 'ibontkataki@oksbi',       // shown in emails; the QR code itself is in rfs-reports.js
  ACCESS_PRICE_INR: 100,
  PROOF_MAX_BYTES: 600000,           // screenshot size limit after the browser compresses it (normally 100–300 KB)
  PAYMENTS_PER_EMAIL_PER_DAY: 3,
  PROOF_FOLDER_NAME: 'RFS Payment proofs (private)'
};
var RFS_REPORT_COLS = ['reportId', 'ownerEmail', 'createdAt', 'source', 'statusAtCreation', 'score', 'band', 'jdTitle', 'domain', 'level', 'fileId', 'notifiedAt'];

/* ---------------------------------------------------------------- storage */
function rfsStore_() {
  var props = PropertiesService.getScriptProperties();
  var folderId = props.getProperty('RFS_REPORTS_FOLDER_ID'), sheetId = props.getProperty('RFS_REPORTS_SHEET_ID');
  var folder, ss;
  try { folder = folderId ? DriveApp.getFolderById(folderId) : null; } catch (e) { folder = null; }
  if (!folder) { folder = DriveApp.createFolder(RFS_REPORTS_CFG.FOLDER_NAME); props.setProperty('RFS_REPORTS_FOLDER_ID', folder.getId()); }
  try { ss = sheetId ? SpreadsheetApp.openById(sheetId) : null; } catch (e) { ss = null; }
  if (!ss) {
    ss = SpreadsheetApp.create(RFS_REPORTS_CFG.SHEET_NAME);
    props.setProperty('RFS_REPORTS_SHEET_ID', ss.getId());
    var sh0 = ss.getSheets()[0]; sh0.setName('Reports'); sh0.appendRow(RFS_REPORT_COLS); sh0.setFrozenRows(1);
    try { DriveApp.getFileById(ss.getId()).moveTo(folder); } catch (e) { /* stays in My Drive root */ }
  }
  return { folder: folder, ss: ss, sheet: ss.getSheetByName('Reports') || ss.getSheets()[0], quota: rfsTab_(ss, 'Quota', RFS_QUOTA_COLS), requests: rfsTab_(ss, 'Requests', RFS_REQUEST_COLS),
    emailLog: rfsTab_(ss, 'Email log', RFS_EMAILLOG_COLS), payments: rfsTab_(ss, 'Payments', RFS_PAYMENT_COLS) };
}
var RFS_QUOTA_COLS = ['email', 'extraChecks', 'updatedAt', 'updatedBy', 'note'];
var RFS_EMAILLOG_COLS = ['sentAt', 'to', 'subject', 'from', 'status'];
var RFS_PAYMENT_COLS = ['paymentId', 'email', 'name', 'txnId', 'amount', 'purpose', 'submittedAt', 'verified', 'reportId', 'proofFileId', 'status', 'duplicateOf', 'handledAt', 'handledBy', 'note'];
var RFS_REQUEST_COLS = ['requestId', 'email', 'requestedAt', 'verified', 'message', 'status', 'handledAt', 'handledBy'];
function rfsTab_(ss, name, cols) {   // creates the "Quota" / "Requests" tabs in the index sheet on first use
  var sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.appendRow(cols); sh.setFrozenRows(1); }
  return sh;
}
function rfsTable_(sheet, cols) {
  var v = sheet.getDataRange().getValues(), out = [];
  for (var i = 1; i < v.length; i++) { var o = { _row: i + 1 }; for (var j = 0; j < cols.length; j++) o[cols[j]] = v[i][j]; if (o[cols[0]]) out.push(o); }
  return out;
}
function rfsRows_(sheet) {
  var v = sheet.getDataRange().getValues(), out = [];
  for (var i = 1; i < v.length; i++) {
    var o = { _row: i + 1 }; for (var j = 0; j < RFS_REPORT_COLS.length; j++) o[RFS_REPORT_COLS[j]] = v[i][j];
    if (o.reportId) out.push(o);
  }
  return out;
}

/* ---------------------------------------------------------------- helpers */
function RFS_REPORTS_cleanEmail_(e) {
  var x = String(e || '').trim().toLowerCase();
  return /^[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}$/.test(x) && x.length <= 120 ? x : '';
}
function rfsHtml_(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function rfsSummary_(r) {
  r = r || {}; var v3 = r.v3 || {}, jd = v3.jd || {};
  return {
    score: typeof r.totalScore === 'number' ? r.totalScore : '',
    band: r.bandLabel || r.band || '',
    jdTitle: String(jd.title || r.jdTitle || 'Target JD').slice(0, 160),
    domain: jd.domainName || r.detectedDomain || '',
    level: jd.level || ''
  };
}
function rfsCount_(key, limit, seconds) {          // simple counter in CacheService; true = still within limit
  var c = CacheService.getScriptCache(), n = Number(c.get(key) || 0);
  if (n >= limit) return false;
  c.put(key, String(n + 1), seconds); return true;
}
function rfsDate_(d) { return Utilities.formatDate(d || new Date(), 'Asia/Kolkata', 'dd MMM yyyy, HH:mm'); }

/* ---------------------------------------------------------------- v4.3 · emails only from support@ */
function rfsRunningAs_() { try { return String(Session.getEffectiveUser().getEmail() || '').toLowerCase(); } catch (e) { return ''; } }
function RFS_REPORTS_emailHealth_() {
  var me = rfsRunningAs_(), want = RFS_REPORTS_CFG.SENDER_EMAIL;
  return { ok: me === want, runningAs: me || 'unknown', required: want };
}
/** The ONLY place emails are sent. Refuses (and logs) when the script is not running as support@. */
function rfsSend_(m) {
  var h = RFS_REPORTS_emailHealth_(), status;
  if (!h.ok) status = 'NOT SENT: script runs as ' + h.runningAs + ', must run as ' + h.required;
  else {
    try { MailApp.sendEmail({ to: m.to, subject: m.subject, htmlBody: m.htmlBody, name: RFS_REPORTS_CFG.SENDER_NAME, replyTo: RFS_REPORTS_CFG.SENDER_EMAIL }); status = 'sent'; }
    catch (e) { status = 'error: ' + String(e && e.message || e).slice(0, 120); }
  }
  try { rfsStore_().emailLog.appendRow([new Date().toISOString(), m.to, m.subject, h.runningAs, status]); } catch (e) { /* logging must never break a request */ }
  return status === 'sent';
}

/* ---------------------------------------------------------------- v4.3 · who has access (fail-closed) */
/** Use in Code.gs: ctx.hasAccess = isCoFounder || RFS_REPORTS_hasAccess_(email, idToken).
 *  Reads Firestore allowed_users/{email} with the caller's own Firebase ID token (your rules let signed-in users read it).
 *  Access = the document exists AND its status is not revoked/pending/requested. Any error → NO access. */
function RFS_REPORTS_hasAccess_(email, idToken) {
  var e = RFS_REPORTS_cleanEmail_(email); if (!e || !idToken) return false;
  if (RFS_REPORTS_CFG.CO_FOUNDERS.indexOf(e) >= 0) return true;
  var c = CacheService.getScriptCache(), k = 'rfsacc:' + e, hit = c.get(k);
  if (hit === '1' || hit === '0') return hit === '1';
  var ok = false;
  try {
    var url = 'https://firestore.googleapis.com/v1/projects/' + RFS_REPORTS_CFG.FIREBASE_PROJECT + '/databases/(default)/documents/allowed_users/' + encodeURIComponent(e);
    var res = UrlFetchApp.fetch(url, { method: 'get', headers: { Authorization: 'Bearer ' + idToken }, muteHttpExceptions: true });
    if (res.getResponseCode() === 200) {
      var f = (JSON.parse(res.getContentText()) || {}).fields || {}, st = String((f.status && f.status.stringValue) || 'active').toLowerCase();
      ok = ['revoked', 'pending', 'requested', 'disabled', 'inactive'].indexOf(st) < 0;
    }
  } catch (err) { ok = false; }
  c.put(k, ok ? '1' : '0', 120);   // 2 minutes, so a grant or revoke takes effect quickly
  return ok;
}

/* ---------------------------------------------------------------- 0. check limits (v4.2) */
function rfsQuotaFor_(store, email, isCoFounder) {
  if (isCoFounder) return { email: email, used: 0, allowed: null, remaining: null, unlimited: true };
  var used = rfsRows_(store.sheet).filter(function (r) {
    return String(r.ownerEmail).toLowerCase() === email && (RFS_REPORTS_CFG.COUNT_RUNS_BEFORE_ACCESS || r.statusAtCreation === 'available');
  }).length;
  var extra = 0;
  rfsTable_(store.quota, RFS_QUOTA_COLS).forEach(function (q) { if (String(q.email).toLowerCase() === email) extra += Number(q.extraChecks) || 0; });
  var allowed = RFS_REPORTS_CFG.CHECKS_PER_EMAIL + extra;
  return { email: email, used: used, allowed: allowed, remaining: Math.max(0, allowed - used), unlimited: false };
}
function rfsLimitReply_(q, verified) {
  return { limitReached: true, email: q.email, verified: !!verified, used: q.used, allowed: q.allowed,
    message: 'You have used all ' + q.allowed + ' of your Resume Fit Score checks for ' + q.email + '. You can request more from the My Career Company team.' };
}
/** Call BEFORE scoring. Returns null when the caller may run a check, or the reply to send back. */
function RFS_REPORTS_quotaGate_(ctx) {
  var email = RFS_REPORTS_cleanEmail_(ctx && ctx.email);
  if (!email || (ctx && ctx.isCoFounder)) return null;
  var q = rfsQuotaFor_(rfsStore_(), email, false);
  return q.remaining > 0 ? null : rfsLimitReply_(q, ctx.verified);
}

/* ---------------------------------------------------------------- 1. save after scoring */
function RFS_REPORTS_handleScored_(ctx, result) {
  var owner = RFS_REPORTS_cleanEmail_(ctx && ctx.email);
  if (!owner) throw new Error('A valid email is required to save the report.');
  var meta = rfsSummary_(result), store = rfsStore_(), id = Utilities.getUuid(), now = new Date();
  var status = ctx.hasAccess ? 'available' : 'pending', quota = null;
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    quota = rfsQuotaFor_(store, owner, !!ctx.isCoFounder);
    if (!quota.unlimited && quota.remaining <= 0) return rfsLimitReply_(quota, ctx.verified);   // re-check: parallel runs cannot exceed the limit
    var file = store.folder.createFile(id + '.json', JSON.stringify(result), 'application/json');
    store.sheet.appendRow([id, owner, now.toISOString(), ctx.verified ? 'google' : 'email', status, meta.score, meta.band, meta.jdTitle, meta.domain, meta.level, file.getId(), '']);
  } finally { lock.releaseLock(); }
  if (!quota.unlimited) { quota.used += 1; quota.remaining = Math.max(0, quota.allowed - quota.used); }
  if (ctx.hasAccess) { result.reportId = id; result.quota = quota; return result; }   // unchanged result shape + reportId + quota
  if (!rfsRecentPayment_(store, owner, 30)) {        // v4.4: a payment confirmation already covers these
    rfsSendReceipt_(owner, meta, ctx.verified);
    rfsTeamAlert_(owner, meta, ctx.verified);
  }
  // People without access get NO score, band or content: only confirmation that it is saved.
  return {
    pending: true, reportId: id, email: owner, verified: !!ctx.verified, createdAt: now.toISOString(),
    jdTitle: meta.jdTitle,
    message: 'Your Resume Fit Score report is ready and saved for ' + owner + '. It will unlock as soon as your access is approved.'
  };
}

/* ---------------------------------------------------------------- 2. guests (no sign-in) */
function RFS_REPORTS_guestCheck_(payload) {
  var email = RFS_REPORTS_cleanEmail_(payload && (payload.guestEmail || payload.email));   // the browser sends guestEmail
  if (!email) throw new Error('Please enter a valid email address.');
  var hour = Math.floor(Date.now() / 3600000);
  if (!rfsCount_('rfsg:all:' + hour, RFS_REPORTS_CFG.GUEST_GLOBAL_PER_HOUR, 3700)) throw new Error('Too many requests right now. Please try again in a little while.');
  if (!rfsCount_('rfsg:' + email + ':' + hour, RFS_REPORTS_CFG.GUEST_PER_EMAIL_PER_HOUR, 3700)) throw new Error('Too many reports for this email in the last hour. Please try again later.');
  return { email: email, verified: false, hasAccess: false, isCoFounder: false };
}

/* ---------------------------------------------------------------- 3. My Reports */
function RFS_REPORTS_list_(ctx) {
  if (!ctx || !ctx.verified || !ctx.hasAccess) throw new Error('Access required.');
  var email = RFS_REPORTS_cleanEmail_(ctx.email);
  var rows = rfsRows_(rfsStore_().sheet).filter(function (r) { return String(r.ownerEmail).toLowerCase() === email; });
  rows.sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); });
  return { email: email, quota: rfsQuotaFor_(rfsStore_(), email, !!ctx.isCoFounder), reports: rows.slice(0, RFS_REPORTS_CFG.MAX_LIST).map(function (r) {
    return { reportId: r.reportId, createdAt: String(r.createdAt), jdTitle: r.jdTitle, domain: r.domain, level: r.level, score: r.score, band: r.band, source: r.source };
  }) };
}
function RFS_REPORTS_get_(ctx, payload) {
  if (!ctx || !ctx.verified || !ctx.hasAccess) throw new Error('Access required.');
  var id = String((payload && payload.reportId) || '').replace(/[^a-zA-Z0-9\-]/g, '');
  var row = rfsRows_(rfsStore_().sheet).filter(function (r) { return r.reportId === id; })[0];
  if (!row) throw new Error('Report not found.');
  var owner = String(row.ownerEmail).toLowerCase();
  if (owner !== RFS_REPORTS_cleanEmail_(ctx.email) && !ctx.isCoFounder) throw new Error('This report belongs to another account.');
  var json = DriveApp.getFileById(row.fileId).getBlob().getDataAsString();
  return { reportId: id, createdAt: String(row.createdAt), ownerEmail: owner, report: JSON.parse(json) };
}

/* ---------------------------------------------------------------- 4. co-founders: who is waiting, and the "reports ready" email */
function RFS_REPORTS_pending_(ctx) {
  if (!ctx || !ctx.isCoFounder) throw new Error('Co-founders only.');
  var by = {};
  rfsRows_(rfsStore_().sheet).forEach(function (r) {
    // v4.3: every report owner is listed; the Access tab hides those who currently have access
    // (so anyone whose access is revoked, or was wrongly auto-granted and then revoked, appears here again)
    var e = String(r.ownerEmail).toLowerCase(), x = by[e] || (by[e] = { email: e, reports: 0, latest: '', latestJd: '', verified: false, notifiedAt: '' });
    x.reports++; if (String(r.createdAt) > x.latest) { x.latest = String(r.createdAt); x.latestJd = r.jdTitle; }
    if (r.source === 'google') x.verified = true;
    if (r.notifiedAt && String(r.notifiedAt) > x.notifiedAt) x.notifiedAt = String(r.notifiedAt);
  });
  var store = rfsStore_(), pays = rfsTable_(store.payments, RFS_PAYMENT_COLS);
  pays.forEach(function (pm) {                       // v4.4: latest "access" payment per person (people who paid but have no report yet are listed too)
    if (pm.purpose === 'moreChecks') return;
    var e = String(pm.email).toLowerCase(), x = by[e] || (by[e] = { email: e, reports: 0, latest: '', latestJd: '', verified: false, notifiedAt: '' });
    if (!x.payment || String(pm.submittedAt) > x.payment.submittedAt) x.payment = rfsPaymentView_(pm);
    if (String(pm.submittedAt) > x.latest) x.latest = String(pm.submittedAt);
    if (pm.verified === true || pm.verified === 'TRUE' || pm.verified === 'true') x.verified = true;
  });
  var list = Object.keys(by).map(function (k) { return by[k]; });
  list.sort(function (a, b) {
    var pa = a.payment && a.payment.status === 'submitted' ? 1 : 0, pb = b.payment && b.payment.status === 'submitted' ? 1 : 0;
    return (pb - pa) || b.latest.localeCompare(a.latest);   // people who paid and wait for verification first
  });
  var reqs = rfsTable_(store.requests, RFS_REQUEST_COLS).filter(function (q) { return q.status === 'open'; });
  reqs.sort(function (a, b) { return String(b.requestedAt).localeCompare(String(a.requestedAt)); });
  var moreChecks = reqs.map(function (q) {
    var e = String(q.email).toLowerCase(), qt = rfsQuotaFor_(store, e, false);
    var pm = pays.filter(function (x) { return String(x.email).toLowerCase() === e && x.purpose === 'moreChecks' && x.status === 'submitted'; })
      .sort(function (a, b) { return String(b.submittedAt).localeCompare(String(a.submittedAt)); })[0];
    return { requestId: q.requestId, email: e, requestedAt: String(q.requestedAt), verified: q.verified === true || q.verified === 'TRUE' || q.verified === 'true', message: q.message, used: qt.used, allowed: qt.allowed,
      payment: pm ? rfsPaymentView_(pm) : null };
  });
  return { waiting: list, moreChecks: moreChecks, emailHealth: RFS_REPORTS_emailHealth_() };   // the Access tab hides waiting people who already have access
}

/* ---------------------------------------------------------------- 4b. "request more checks" (v4.2) */
function RFS_REPORTS_requestMore_(ctx, payload) {
  var verified = !!(ctx && ctx.verified);
  var email = verified ? RFS_REPORTS_cleanEmail_(ctx.email) : RFS_REPORTS_cleanEmail_(payload && (payload.guestEmail || payload.email));
  if (!email) throw new Error('Please enter a valid email address.');
  if (!rfsCount_('rfsm:' + email + ':' + Math.floor(Date.now() / 86400000), RFS_REPORTS_CFG.REQUESTS_PER_EMAIL_PER_DAY, 86500)) throw new Error('We already have your request from today. We will get back to you soon.');
  var store = rfsStore_(), q = rfsQuotaFor_(store, email, false), msg = String((payload && payload.message) || '').replace(/\s+/g, ' ').trim().slice(0, 500);
  var open = rfsTable_(store.requests, RFS_REQUEST_COLS).filter(function (r) { return String(r.email).toLowerCase() === email && r.status === 'open'; })[0];
  if (!open) store.requests.appendRow([Utilities.getUuid(), email, new Date().toISOString(), verified, msg, 'open', '', '']);
  var html = '<div style="font-family:Arial,sans-serif"><p><b>' + rfsHtml_(email) + '</b> has used ' + q.used + ' of ' + q.allowed + ' Resume Fit Score checks and is asking for more.</p>' +
    (msg ? '<p>Message: ' + rfsHtml_(msg) + '</p>' : '') + '<p>Email: ' + (verified ? 'verified (signed in with Google)' : 'typed by a guest (not verified)') + '</p>' +
    '<p>Add checks in the portal: Access tab → "Requests for more checks".</p></div>';
  rfsSend_({ to: RFS_REPORTS_CFG.TEAM_EMAIL, subject: 'RFS: ' + email + ' requests more checks', htmlBody: html });
  return { requested: true, email: email, alreadyOpen: !!open };
}
/** Co-founders: add checks for an email (default 2). Closes that person's open requests and emails them. */
function RFS_REPORTS_grantChecks_(ctx, payload) {
  if (!ctx || !ctx.isCoFounder) throw new Error('Co-founders only.');
  var email = RFS_REPORTS_cleanEmail_(payload && payload.email); if (!email) throw new Error('Valid email required.');
  var add = Math.round(Number((payload && payload.add) || 2));
  if (!(add >= 1 && add <= 50)) throw new Error('Choose between 1 and 50 checks.');
  var store = rfsStore_(), now = new Date().toISOString(), by = RFS_REPORTS_cleanEmail_(ctx.email);
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var row = rfsTable_(store.quota, RFS_QUOTA_COLS).filter(function (q) { return String(q.email).toLowerCase() === email; })[0];
    if (row) { store.quota.getRange(row._row, 2).setValue((Number(row.extraChecks) || 0) + add); store.quota.getRange(row._row, 3).setValue(now); store.quota.getRange(row._row, 4).setValue(by); }
    else store.quota.appendRow([email, add, now, by, 'added from the Access tab']);
    rfsTable_(store.requests, RFS_REQUEST_COLS).forEach(function (r) {
      if (String(r.email).toLowerCase() === email && r.status === 'open') { store.requests.getRange(r._row, 6).setValue('done'); store.requests.getRange(r._row, 7).setValue(now); store.requests.getRange(r._row, 8).setValue(by); }
    });
  } finally { lock.releaseLock(); }
  rfsMarkPayments_(store, email, 'moreChecks', 'approved', ctx.email);   // v4.4
  var q = rfsQuotaFor_(store, email, false);
  var html = '<div style="font-family:Arial,sans-serif;color:#073D32;max-width:620px"><h2 style="margin:0 0 8px">More Resume Fit Score checks added</h2>' +
    '<p>We have added <b>' + add + '</b> more check' + (add > 1 ? 's' : '') + ' for <b>' + rfsHtml_(email) + '</b>. You now have <b>' + q.remaining + '</b> check' + (q.remaining === 1 ? '' : 's') + ' available.</p>' +
    '<p><a href="' + RFS_REPORTS_CFG.PORTAL_URL + '" style="background:#073D32;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none;font-weight:bold">Run a Resume Fit Score check</a></p></div>';
  rfsSend_({ to: email, subject: 'More Resume Fit Score checks have been added', htmlBody: html });
  return { granted: add, quota: q };
}
/** v4.3: ONE "access approved" email from support@ (with the person's saved reports, if any). Co-founders only.
 *  Replaces the old separate invitation webhook. Action "accessGranted"; "notifyAccessGranted" is an alias. */
function RFS_REPORTS_accessGranted_(ctx, payload) { return RFS_REPORTS_notifyGranted_(ctx, payload); }
function RFS_REPORTS_notifyGranted_(ctx, payload) {
  if (!ctx || !ctx.isCoFounder) throw new Error('Co-founders only.');
  var email = RFS_REPORTS_cleanEmail_(payload && payload.email); if (!email) throw new Error('Valid email required.');
  var store = rfsStore_(), rows = rfsRows_(store.sheet).filter(function (r) { return String(r.ownerEmail).toLowerCase() === email; });
  rfsMarkPayments_(store, email, 'access', 'approved', ctx.email);   // v4.4
  if (!rows.length) {
    var name = String((payload && payload.name) || '').trim().slice(0, 80);
    var inv = '<div style="font-family:Arial,sans-serif;color:#073D32;max-width:620px"><h2 style="margin:0 0 8px">Your access to Resume Fit Score is approved</h2>' +
      '<p>' + (name ? 'Hi ' + rfsHtml_(name) + ', ' : '') + 'you now have access to the My Career Company Resume Fit Score portal.</p>' +
      '<p><a href="' + RFS_REPORTS_CFG.PORTAL_URL + '" style="background:#073D32;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none;font-weight:bold">Open Resume Fit Score</a></p>' +
      '<p style="font-size:13px;color:#555">Sign in with Google using <b>' + rfsHtml_(email) + '</b>. You can run ' + RFS_REPORTS_CFG.CHECKS_PER_EMAIL + ' checks; your reports are saved in the <b>My Reports</b> tab.</p>' +
      '<p style="font-size:12px;color:#777">The Resume Fit Score is indicative and does not guarantee an interview or placement.</p></div>';
    var ok = rfsSend_({ to: email, subject: 'Your access to Resume Fit Score is approved', htmlBody: inv });
    return { sent: ok, reports: 0 };
  }
  rows.sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); });
  var items = rows.slice(0, 10).map(function (r) {
    return '<tr><td style="padding:6px 10px;border-bottom:1px solid #eee">' + rfsHtml_(rfsDate_(new Date(r.createdAt))) + '</td><td style="padding:6px 10px;border-bottom:1px solid #eee">' + rfsHtml_(r.jdTitle) +
      '</td><td style="padding:6px 10px;border-bottom:1px solid #eee"><b>' + rfsHtml_(r.score) + '</b> ' + rfsHtml_(r.band) + '</td></tr>'; }).join('');
  var html = '<div style="font-family:Arial,sans-serif;color:#073D32;max-width:620px">' +
    '<h2 style="margin:0 0 8px">Your Resume Fit Score report' + (rows.length > 1 ? 's are' : ' is') + ' ready</h2>' +
    '<p>Good news: your access to the My Career Company Resume Fit Score portal has been approved.</p>' +
    '<table style="border-collapse:collapse;font-size:14px;margin:12px 0"><tr><th align="left" style="padding:6px 10px">Generated</th><th align="left" style="padding:6px 10px">Target JD</th><th align="left" style="padding:6px 10px">Score</th></tr>' + items + '</table>' +
    '<p><a href="' + RFS_REPORTS_CFG.PORTAL_URL + '" style="background:#073D32;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none;font-weight:bold">Open My Reports</a></p>' +
    '<p style="font-size:13px;color:#555">Sign in with Google using <b>' + rfsHtml_(email) + '</b>, then open the <b>My Reports</b> tab to see the full diagnostic, priority fixes and rewrites.</p>' +
    '<p style="font-size:12px;color:#777">The Resume Fit Score is indicative and does not guarantee an interview or placement.</p></div>';
  var sent = rfsSend_({ to: email, subject: 'Your Resume Fit Score report is ready', htmlBody: html });
  if (!sent) return { sent: false, reason: 'email not sent (see the "Email log" tab)' };
  var col = RFS_REPORT_COLS.indexOf('notifiedAt') + 1, now = new Date().toISOString();
  rows.forEach(function (r) { store.sheet.getRange(r._row, col).setValue(now); });
  return { sent: true, reports: rows.length };
}

/* ---------------------------------------------------------------- 4c. UPI payments (v4.4) */
function rfsPaymentView_(pm) {
  return { paymentId: pm.paymentId, name: pm.name, txnId: pm.txnId, amount: pm.amount, purpose: pm.purpose, submittedAt: String(pm.submittedAt),
    status: pm.status, duplicateOf: pm.duplicateOf || '', hasProof: !!pm.proofFileId, note: pm.note || '' };
}
function rfsRecentPayment_(store, email, minutes) {
  var cutoff = new Date(Date.now() - minutes * 60000).toISOString();
  return rfsTable_(store.payments, RFS_PAYMENT_COLS).some(function (p) { return String(p.email).toLowerCase() === email && String(p.submittedAt) >= cutoff; });
}
function rfsMarkPayments_(store, email, purpose, status, by) {
  var now = new Date().toISOString();
  rfsTable_(store.payments, RFS_PAYMENT_COLS).forEach(function (p) {
    if (String(p.email).toLowerCase() !== email || p.purpose !== purpose || p.status !== 'submitted') return;
    store.payments.getRange(p._row, 11).setValue(status); store.payments.getRange(p._row, 13).setValue(now); store.payments.getRange(p._row, 14).setValue(RFS_REPORTS_cleanEmail_(by));
  });
}
function rfsProofFolder_(store) {
  var props = PropertiesService.getScriptProperties(), id = props.getProperty('RFS_PROOF_FOLDER_ID'), f = null;
  try { f = id ? DriveApp.getFolderById(id) : null; } catch (e) { f = null; }
  if (!f) { f = store.folder.createFolder(RFS_REPORTS_CFG.PROOF_FOLDER_NAME); props.setProperty('RFS_PROOF_FOLDER_ID', f.getId()); }
  return f;
}
/** Anyone: record a ₹100 UPI payment (name, transaction ID, screenshot). Guests send guestEmail; signed-in users use their Google email. */
function RFS_REPORTS_submitPayment_(ctx, payload) {
  payload = payload || {};
  var verified = !!(ctx && ctx.verified);
  var email = verified ? RFS_REPORTS_cleanEmail_(ctx.email) : RFS_REPORTS_cleanEmail_(payload.guestEmail || payload.email);
  if (!email) throw new Error('Please enter a valid email address.');
  var name = String(payload.name || '').replace(/\s+/g, ' ').trim();
  if (name.length < 2 || name.length > 80) throw new Error('Please enter your full name.');
  var txn = String(payload.txnId || '').toUpperCase().replace(/[\s\-]/g, '');
  if (!/^[A-Z0-9]{8,35}$/.test(txn)) throw new Error('Please enter the UPI transaction ID / UTR exactly as shown in your payment app (usually 12 digits).');
  var purpose = payload.purpose === 'moreChecks' ? 'moreChecks' : 'access';
  var m = /^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+\/=]+)$/.exec(String(payload.screenshot || ''));
  if (!m) throw new Error('Please upload a screenshot of the payment (JPG or PNG).');
  var bytes = Utilities.base64Decode(m[2]);
  if (bytes.length > RFS_REPORTS_CFG.PROOF_MAX_BYTES) throw new Error('The screenshot is too large. Please upload a smaller image.');
  if (bytes.length < 1500) throw new Error('The screenshot could not be read. Please upload it again.');
  var store = rfsStore_(), all = rfsTable_(store.payments, RFS_PAYMENT_COLS);
  var mineSame = all.filter(function (p) { return p.txnId === txn && String(p.email).toLowerCase() === email && p.status === 'submitted'; })[0];
  if (mineSame) return { submitted: true, paymentId: mineSame.paymentId, alreadySubmitted: true, email: email };
  if (!rfsCount_('rfsp:' + email + ':' + Math.floor(Date.now() / 86400000), RFS_REPORTS_CFG.PAYMENTS_PER_EMAIL_PER_DAY, 86500)) throw new Error('Too many payment submissions today for this email. Please contact support@mycareercompany.com.');
  var dup = all.filter(function (p) { return p.txnId === txn && String(p.email).toLowerCase() !== email; })[0];
  var id = Utilities.getUuid(), mime = m[1] === 'image/jpg' ? 'image/jpeg' : m[1], ext = mime === 'image/png' ? '.png' : mime === 'image/webp' ? '.webp' : '.jpg';
  var file = rfsProofFolder_(store).createFile(Utilities.newBlob(bytes, mime, id + ext));
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    store.payments.appendRow([id, email, name, txn, RFS_REPORTS_CFG.ACCESS_PRICE_INR, purpose, new Date().toISOString(), verified, String(payload.reportId || ''), file.getId(), 'submitted', dup ? String(dup.email) : '', '', '', '']);
    if (purpose === 'moreChecks') {   // make sure it appears under "Requests for more checks"
      var open = rfsTable_(store.requests, RFS_REQUEST_COLS).filter(function (r) { return String(r.email).toLowerCase() === email && r.status === 'open'; })[0];
      if (!open) store.requests.appendRow([Utilities.getUuid(), email, new Date().toISOString(), verified, 'Paid ₹' + RFS_REPORTS_CFG.ACCESS_PRICE_INR + ' (UPI ' + txn + ')', 'open', '', '']);
    }
  } finally { lock.releaseLock(); }
  var what = purpose === 'moreChecks' ? '2 more Resume Fit Score checks' : 'access to Resume Fit Score (2 checks)';
  rfsSend_({ to: RFS_REPORTS_CFG.TEAM_EMAIL, subject: 'RFS payment to verify: ' + name + ' (' + email + ')',
    htmlBody: '<div style="font-family:Arial,sans-serif"><p><b>' + rfsHtml_(name) + '</b> (' + rfsHtml_(email) + ') submitted a ₹' + RFS_REPORTS_CFG.ACCESS_PRICE_INR + ' UPI payment for ' + what + '.</p>' +
      '<p>Transaction ID / UTR: <b>' + rfsHtml_(txn) + '</b><br>Email: ' + (verified ? 'verified (signed in with Google)' : 'typed by a guest (not verified)') + '</p>' +
      (dup ? '<p style="color:#b00"><b>Warning:</b> this transaction ID was already submitted by ' + rfsHtml_(dup.email) + '.</p>' : '') +
      '<p>Check the payment in the UPI app of ' + rfsHtml_(RFS_REPORTS_CFG.UPI_ID) + ', then approve it in the portal: Access tab → "Waiting for access" (screenshot available there).</p></div>' });
  rfsSend_({ to: email, subject: 'We have received your Resume Fit Score payment details',
    htmlBody: '<div style="font-family:Arial,sans-serif;color:#073D32;max-width:620px"><h2 style="margin:0 0 8px">Payment details received</h2>' +
      '<p>Hi ' + rfsHtml_(name) + ', we have received your payment details for ' + what + '.</p>' +
      '<p>Amount: <b>₹' + RFS_REPORTS_CFG.ACCESS_PRICE_INR + '</b><br>UPI transaction ID: <b>' + rfsHtml_(txn) + '</b></p>' +
      '<p>Our team will verify the payment and email you as soon as ' + (purpose === 'moreChecks' ? 'the checks are added' : 'your access is approved') + '. Then sign in at ' +
      '<a href="' + RFS_REPORTS_CFG.PORTAL_URL + '">' + RFS_REPORTS_CFG.PORTAL_URL + '</a> with Google using <b>' + rfsHtml_(email) + '</b>.</p>' +
      '<p style="font-size:12px;color:#777">If you did not make this payment, please reply to this email.</p></div>' });
  return { submitted: true, paymentId: id, duplicate: !!dup, email: email };
}
/** Co-founders: the payment screenshot as a data URL. */
function RFS_REPORTS_getPaymentProof_(ctx, payload) {
  if (!ctx || !ctx.isCoFounder) throw new Error('Co-founders only.');
  var id = String((payload && payload.paymentId) || '').replace(/[^a-zA-Z0-9\-]/g, '');
  var p = rfsTable_(rfsStore_().payments, RFS_PAYMENT_COLS).filter(function (x) { return x.paymentId === id; })[0];
  if (!p || !p.proofFileId) throw new Error('Screenshot not found.');
  var blob = DriveApp.getFileById(p.proofFileId).getBlob();
  return { paymentId: id, name: p.name, email: p.email, txnId: p.txnId, dataUrl: 'data:' + (blob.getContentType() || 'image/jpeg') + ';base64,' + Utilities.base64Encode(blob.getBytes()) };
}
/** Co-founders: mark a payment as not verified and tell the person why. */
function RFS_REPORTS_rejectPayment_(ctx, payload) {
  if (!ctx || !ctx.isCoFounder) throw new Error('Co-founders only.');
  var id = String((payload && payload.paymentId) || '').replace(/[^a-zA-Z0-9\-]/g, ''), reason = String((payload && payload.reason) || '').trim().slice(0, 300);
  var store = rfsStore_(), p = rfsTable_(store.payments, RFS_PAYMENT_COLS).filter(function (x) { return x.paymentId === id; })[0];
  if (!p) throw new Error('Payment not found.');
  var now = new Date().toISOString();
  store.payments.getRange(p._row, 11).setValue('rejected'); store.payments.getRange(p._row, 13).setValue(now);
  store.payments.getRange(p._row, 14).setValue(RFS_REPORTS_cleanEmail_(ctx.email)); store.payments.getRange(p._row, 15).setValue(reason);
  rfsSend_({ to: String(p.email), subject: 'We could not verify your Resume Fit Score payment',
    htmlBody: '<div style="font-family:Arial,sans-serif;color:#073D32;max-width:620px"><h2 style="margin:0 0 8px">Payment not verified</h2>' +
      '<p>Hi ' + rfsHtml_(p.name) + ', we could not verify the UPI payment with transaction ID <b>' + rfsHtml_(p.txnId) + '</b>.</p>' +
      (reason ? '<p>Reason: ' + rfsHtml_(reason) + '</p>' : '') +
      '<p>Please check the transaction ID in your UPI app and submit it again from the portal, or reply to this email with your payment screenshot.</p></div>' });
  return { rejected: true };
}

/* ---------------------------------------------------------------- 5. emails while waiting */
function rfsSendReceipt_(email, meta, verified) {
  if (!rfsCount_('rfsr:' + email + ':' + Math.floor(Date.now() / 86400000), RFS_REPORTS_CFG.RECEIPTS_PER_EMAIL_PER_DAY, 86500)) return;
  var html = '<div style="font-family:Arial,sans-serif;color:#073D32;max-width:620px">' +
    '<h2 style="margin:0 0 8px">We have received your Resume Fit Score request</h2>' +
    '<p>Your diagnostic report for <b>' + rfsHtml_(meta.jdTitle) + '</b> has been generated and saved for this email address.</p>' +
    '<p>It will be unlocked once your access is approved by the My Career Company team. We will email you as soon as that happens.</p>' +
    '<p style="font-size:13px;color:#555">To view it later: open <a href="' + RFS_REPORTS_CFG.PORTAL_URL + '">' + RFS_REPORTS_CFG.PORTAL_URL + '</a>, sign in with Google using <b>' + rfsHtml_(email) + '</b>, and open <b>My Reports</b>.</p>' +
    (verified ? '' : '<p style="font-size:12px;color:#777">If you did not request this, you can ignore this email.</p>') + '</div>';
  rfsSend_({ to: email, subject: 'Your Resume Fit Score request has been received', htmlBody: html });
}
function rfsTeamAlert_(email, meta, verified) {
  if (!rfsCount_('rfst:' + email + ':' + Math.floor(Date.now() / 3600000), RFS_REPORTS_CFG.TEAM_ALERT_PER_EMAIL_PER_HOUR, 3700)) return;
  var html = '<div style="font-family:Arial,sans-serif">' + '<p><b>' + rfsHtml_(email) + '</b> generated a Resume Fit Score report and is waiting for access.</p>' +
    '<p>Target JD: ' + rfsHtml_(meta.jdTitle) + '<br>Email: ' + (verified ? 'verified (signed in with Google)' : 'typed by a guest (not verified)') + '</p>' +
    '<p>Grant access in the portal: Access tab → "Waiting for access".</p></div>';
  rfsSend_({ to: RFS_REPORTS_CFG.TEAM_EMAIL, subject: 'RFS: ' + email + ' is waiting for access', htmlBody: html });
}
