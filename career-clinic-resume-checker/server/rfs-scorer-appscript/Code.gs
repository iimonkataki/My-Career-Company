/**
 * My Career Company · Resume Fit Score™ scorer · Google Apps Script web app
 *
 * The scoring engine, the ATS score and the LinkedIn score run ONLY here. The website sends the extracted resume
 * text and receives the finished report. Nothing is stored: no Drive, no Sheets, no database writes, and the
 * resume text is never logged.
 *
 * Access: a valid Firebase sign-in (ID token) of a co-founder or of an active user in Firestore `allowed_users/{email}`
 * (same rule as the JD link reader). 30 calls per user per 10 minutes. Inputs are size-capped and whitelisted.
 *
 * Files in this project: Code.gs (this file) + the generated Engine_*.gs files (see README.md in the repo).
 */

var FIREBASE_API_KEY = 'AIzaSyC6DQ6wzXjRywCMhTBUXTiuIsRF-QWpLIg';   // public web API key (the same one the website uses)
var FIREBASE_PROJECT = 'my-career-company';
var CO_FOUNDERS = ['upam.patra@gmail.com', 'iimonkataki@mycareercompany.com', 'ibonkataki@mycareercompany.com', 'anirbanroy@mycareercompany.com'];
var RATE_LIMIT = 30, RATE_WINDOW_SECONDS = 600;
var MAX_BODY = 600000, MAX_TEXT = 150000, MAX_JD = 80000;

function doGet() {
  return out_({ ok: true, service: 'rfs-scorer' });
}

function doPost(e) {
  try {
    var body = (e && e.postData && e.postData.contents) || '';
    if (body.length > MAX_BODY) return out_({ ok: false, reason: 'too_large', error: 'That resume or job description is too long to score.', message: 'That resume or job description is too long to score.' });
    var req = JSON.parse(body);
    var ctx = { email: '', verified: false, hasAccess: false, isCoFounder: false };
    if (req.idToken) {
      var email = verifyToken_(req.idToken);
      if (!email) return out_({ ok: false, reason: 'auth', error: 'Your sign-in has expired. Please sign in again.', message: 'Your sign-in has expired. Please sign in again.' });
      ctx.email = email;
      ctx.verified = true;
      ctx.isCoFounder = RFS_REPORTS_CFG.CO_FOUNDERS.indexOf(email) >= 0;
      ctx.hasAccess = ctx.isCoFounder || RFS_REPORTS_hasAccess_(email, req.idToken);
    }
    return out_(run_(String(req.action || ''), req.payload || {}, ctx));
  } catch (err) {
    var msg = String((err && err.message) || err || 'Scoring failed. Please try again.');
    console.error('[rfs-scorer] ' + msg);                        // message only, never the resume text
    return out_({ ok: false, reason: 'error', error: msg, message: msg });
  }
}

/* ------------------------------------------------------------------ actions */

function run_(action, p, ctx) {
  var B = globalThis.RFSv3Bridge, D = globalThis.RFSDiagnostics;
  ctx = ctx || { email: '', verified: false, hasAccess: false, isCoFounder: false };
  if (action === 'ping') return { ok: true };
  if (action === 'detectJd' || action === 'parseJobUrl') {
    if (rateLimited_(ctx.email || 'guest-light', action)) return { ok: false, reason: 'rate_limited', error: 'Too many requests in a short time. Please wait a few minutes.', message: 'Too many requests in a short time. Please wait a few minutes.' };
    if (action === 'detectJd') return { ok: true, det: B.detectJd(str_(p.text, MAX_JD), str_(p.title, 300), str_(p.url, 2000)) };
    return { ok: true, parsed: B.parseJobUrl(str_(p.url, 2000)) };
  }
  if (action === 'score') {
    if (!ctx.verified) ctx = RFS_REPORTS_guestCheck_(p);
    else if (rateLimited_(ctx.email, 'score')) return { ok: false, reason: 'rate_limited', error: 'Too many requests in a short time. Please wait a few minutes.', message: 'Too many requests in a short time. Please wait a few minutes.' };
    var limit = RFS_REPORTS_quotaGate_(ctx);
    if (limit) return { ok: true, result: limit };
    var o = cleanScoreInput_(p.o || {});
    o.fileInfo = cleanFileInfo_(p.fileInfo);
    var result = B.score(o);
    return { ok: true, result: RFS_REPORTS_handleScored_(ctx, result) };
  }
  if (action === 'linkedin') {
    if (!ctx.hasAccess) return { ok: false, reason: 'auth', error: 'Access required.', message: 'Access required.' };
    if (rateLimited_(ctx.email, 'linkedin')) return { ok: false, reason: 'rate_limited', error: 'Too many requests in a short time. Please wait a few minutes.', message: 'Too many requests in a short time. Please wait a few minutes.' };
    var li = p.li || {}, ex = p.extra || {};
    return { ok: true, result: D.scoreLinkedIn({
      headline: str_(li.headline, 400), about: str_(li.about, 8000), experience: str_(li.experience, 20000), skills: str_(li.skills, 4000),
      education: str_(li.education, 2000), raw: str_(li.raw, 200), slug: str_(li.slug, 120), fromPdf: li.fromPdf === true
    }, p.repLite && typeof p.repLite === 'object' ? p.repLite : null, { url: str_(ex.url, 300), photo: ex.photo === true, banner: ex.banner === true, openToWork: ex.openToWork === true }) };
  }
  if (action === 'myReports') return { ok: true, data: RFS_REPORTS_list_(ctx) };
  if (action === 'getReport') return { ok: true, data: RFS_REPORTS_get_(ctx, p) };
  if (action === 'pendingAccess') return { ok: true, data: RFS_REPORTS_pending_(ctx) };
  if (action === 'accessGranted' || action === 'notifyAccessGranted') return { ok: true, data: RFS_REPORTS_accessGranted_(ctx, p) };
  if (action === 'requestMoreChecks') {
    if (rateLimited_(ctx.email || 'guest-light', action)) return { ok: false, reason: 'rate_limited', error: 'Too many requests in a short time. Please wait a few minutes.', message: 'Too many requests in a short time. Please wait a few minutes.' };
    return { ok: true, data: RFS_REPORTS_requestMore_(ctx, p) };
  }
  if (action === 'grantChecks') return { ok: true, data: RFS_REPORTS_grantChecks_(ctx, p) };
  if (action === 'submitPayment') {
    if (rateLimited_(ctx.email || 'guest-light', action)) return { ok: false, reason: 'rate_limited', error: 'Too many requests in a short time. Please wait a few minutes.', message: 'Too many requests in a short time. Please wait a few minutes.' };
    return { ok: true, data: RFS_REPORTS_submitPayment_(ctx, p) };
  }
  if (action === 'getPaymentProof') return { ok: true, data: RFS_REPORTS_getPaymentProof_(ctx, p) };
  if (action === 'rejectPayment') return { ok: true, data: RFS_REPORTS_rejectPayment_(ctx, p) };
  return { ok: false, reason: 'bad_action', error: 'Unknown request.', message: 'Unknown request.' };
}

function str_(v, max) {
  return (typeof v === 'string' ? v : '').slice(0, max);
}

function cleanScoreInput_(r) {
  var lib = globalThis.JD_DATABASE.LIBRARY, J = null;
  if (r.jdObject && typeof r.jdObject.id === 'string') J = lib.filter(function (x) { return x.id === r.jdObject.id; })[0] || null;   // always the server's own record
  var n = typeof r.numPages === 'number' && isFinite(r.numPages) ? Math.max(0, Math.min(50, Math.round(r.numPages))) : null;
  return {
    text: str_(r.text, MAX_TEXT), numPages: n,
    candidateType: r.candidateType === 'college_student' ? 'college_student' : 'working_professional',
    institutionName: str_(r.institutionName, 200),
    jdTab: /^[a-z]{1,12}$/.test(r.jdTab || '') ? r.jdTab : '',
    jdObject: J, jdText: str_(r.jdText, MAX_JD), jdTitle: str_(r.jdTitle, 300), jdUrl: str_(r.jdUrl, 2000),
    domainOverride: /^[A-Z]{2,4}$/.test(r.domainOverride || '') ? r.domainOverride : null
  };
}

function cleanFileInfo_(f) {
  if (!f || typeof f !== 'object') return null;
  var strs = function (a, n) { return (Array.isArray(a) ? a : []).slice(0, n).map(function (x) { return str_(String(x), 80); }); };
  return {
    imageOnly: f.imageOnly === true, multiColumnPages: Number(f.multiColumnPages) || 0, columns: f.columns === true, docxTables: f.docxTables === true,
    tableRows: Number(f.tableRows) || 0, textBoxes: f.textBoxes === true, headerFooterContact: f.headerFooterContact === true, images: f.images === true,
    privateUse: Number(f.privateUse) || 0, unsafeFonts: strs(f.unsafeFonts, 10), sizeMB: Number(f.sizeMB) || 0,
    kind: /^(pdf|docx|doc|other)$/.test(f.kind || '') ? f.kind : 'other', hiddenLinks: strs(f.hiddenLinks, 20), error: f.error ? true : false, checked: strs(f.checked, 20)
  };
}

/* ------------------------------------------------------------------ access control */

function sha_(s) {
  return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s)).slice(0, 43);
}

function verifyToken_(idToken) {
  if (typeof idToken !== 'string' || idToken.length < 20 || idToken.length > 4096) return '';
  var cache = CacheService.getScriptCache(), key = 'tok:' + sha_(idToken), hit = cache.get(key);
  if (hit) return hit;
  var r = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + FIREBASE_API_KEY, {
    method: 'post', contentType: 'application/json', payload: JSON.stringify({ idToken: idToken }), muteHttpExceptions: true
  });
  if (r.getResponseCode() !== 200) return '';
  var u = (JSON.parse(r.getContentText()).users || [])[0];
  var email = u && u.email ? String(u.email).toLowerCase().trim() : '';
  if (!email) return '';
  cache.put(key, email, 300);
  return email;
}

function rateLimited_(email, action) {
  var heavy = action === 'score' || action === 'linkedin';          // full scoring runs: 30 per 10 minutes; light look-ups: 120 (guests shared: 300)
  var max = heavy ? RATE_LIMIT : (email === 'guest-light' ? 300 : RATE_LIMIT * 4);
  var cache = CacheService.getScriptCache(), key = (heavy ? 'rlh:' : 'rll:') + email, n = Number(cache.get(key) || 0);
  if (n >= max) return true;
  cache.put(key, String(n + 1), RATE_WINDOW_SECONDS);
  return false;
}

function out_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
