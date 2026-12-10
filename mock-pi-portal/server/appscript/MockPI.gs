/**
 * MockPI Portal · private backend (Google Apps Script web app)
 * Owner + deployer: support@mycareercompany.com · Execute as: Me · Who has access: Anyone
 * Every request must carry a Firebase ID token; access = co-founder or an active row in the Access tab.
 * Storage (support@ My Drive): folder "MockPI Portal (private)" + Google Sheet "MockPI Index".
 * Script Properties to set once: FIREBASE_WEB_API_KEY, ANTHROPIC_API_KEY, (optional) AI_MODEL.
 */
var MOCKPI = {
  VERSION: 'mockpi-backend-1.0',
  OWNER: 'support@mycareercompany.com',
  CO_FOUNDERS: ['support@mycareercompany.com', 'anirbanroy@mycareercompany.com', 'iimonkataki@mycareercompany.com',
                'ibonkataki@mycareercompany.com', 'upam.patra@gmail.com'],
  ROOT_NAME: 'MockPI Portal (private)',
  SHEET_NAME: 'MockPI Index',
  MAX_BODY: 40 * 1024 * 1024,          // characters
  MAX_FILE_B64: 14 * 1024 * 1024,      // about 10 MB per file
  AI_URL: 'https://api.anthropic.com/v1/messages',
  AI_MODEL_DEFAULT: 'claude-sonnet-5-5',
  AI_VERSION: '2023-06-01',
  TABS: {
    Reports: ['reportId', 'student', 'college', 'domain', 'panelist', 'interviewDate', 'score', 'verdict', 'status', 'assumptions',
              'createdAt', 'createdBy', 'updatedAt', 'updatedBy', 'jsonFileId', 'htmlFileId', 'resumeFileId', 'transcriptFileId', 'excelFileId', 'archived'],
    Institutional: ['instId', 'college', 'students', 'reportIds', 'createdAt', 'createdBy', 'jsonFileId', 'htmlFileId', 'archived'],
    Evaluations: ['key', 'source', 'savedAt', 'savedBy', 'student', 'college', 'domain', 'panelist', 'interviewDate', 'timestamp', 'ratings', 'overallImpression',
                  'strengths', 'improvements', 'recommendation', 'excelFileId'],
    Access: ['email', 'status', 'note', 'grantedBy', 'grantedAt', 'revokedBy', 'revokedAt'],
    Log: ['time', 'email', 'action', 'detail']
  }
};

// ============================================================ entry points
function doGet() { return mpJson_({ ok: true, service: 'MockPI', version: MOCKPI.VERSION }); }

function doPost(e) {
  try {
    var raw = (e && e.postData && e.postData.contents) || '';
    if (raw.length > MOCKPI.MAX_BODY) return mpJson_({ ok: false, error: 'The upload is too large.' });
    var body = JSON.parse(raw || '{}'), action = String(body.action || ''), payload = body.payload || {};
    if (action === 'ping') return mpJson_({ ok: true, version: MOCKPI.VERSION });
    var email = mpVerifyToken_(body.idToken);
    if (!email) return mpJson_({ ok: false, error: 'Please sign in again.', code: 'AUTH' });
    var ctx = { email: email, isCoFounder: MOCKPI.CO_FOUNDERS.indexOf(email) >= 0 };
    ctx.hasAccess = ctx.isCoFounder || mpHasAccess_(email);
    if (action === 'whoami') return mpJson_({ ok: true, email: email, isCoFounder: ctx.isCoFounder, hasAccess: ctx.hasAccess, backend: mpHealth_() });
    if (!ctx.hasAccess) return mpJson_({ ok: false, error: 'Your account does not have access to MockPI. Ask a co-founder.', code: 'NOACCESS' });
    var fn = MP_ROUTES_[action];
    if (!fn) return mpJson_({ ok: false, error: 'Unknown action: ' + action });
    if (fn.coFounder && !ctx.isCoFounder) return mpJson_({ ok: false, error: 'Only co-founders can do this.', code: 'FORBIDDEN' });
    if (fn.write) mpRequireOwner_();
    var out = fn.run(ctx, payload) || {};
    out.ok = true;
    return mpJson_(out);
  } catch (err) {
    return mpJson_({ ok: false, error: String(err && err.message || err) });
  }
}

var MP_ROUTES_ = {
  listAccess:      { coFounder: true,  run: function (c, p) { return mpListAccess_(); } },
  grantAccess:     { coFounder: true,  write: true, run: function (c, p) { return mpGrant_(c, p); } },
  revokeAccess:    { coFounder: true,  write: true, run: function (c, p) { return mpRevoke_(c, p); } },
  uploadFile:      { write: true, run: function (c, p) { return mpUpload_(c, p); } },
  saveEvaluations: { write: true, run: function (c, p) { return mpSaveEvals_(c, p); } },
  aiStudent:       { run: function (c, p) { return mpAiStudent_(c, p); } },
  aiInstitutional: { run: function (c, p) { return mpAiInstitutional_(c, p); } },
  saveReport:      { write: true, run: function (c, p) { return mpSaveReport_(c, p); } },
  saveReportHtml:  { write: true, run: function (c, p) { return mpSaveReportHtml_(c, p); } },
  listReports:     { run: function (c, p) { return mpListReports_(c, p); } },
  getReport:       { run: function (c, p) { return mpGetReport_(c, p); } },
  getReportHtml:   { run: function (c, p) { return mpGetHtml_('Reports', 'reportId', p.reportId); } },
  getReports:      { run: function (c, p) { return mpGetReports_(c, p); } },
  archiveReport:   { coFounder: true, write: true, run: function (c, p) { return mpArchive_(c, 'Reports', 'reportId', p.reportId); } },
  saveInstitutional: { write: true, run: function (c, p) { return mpSaveInst_(c, p); } },
  listInstitutional: { run: function (c, p) { return mpListInst_(c, p); } },
  getInstitutional:  { run: function (c, p) { return mpGetInst_(c, p); } },
  getInstitutionalHtml: { run: function (c, p) { return mpGetHtml_('Institutional', 'instId', p.instId); } },
  archiveInstitutional: { coFounder: true, write: true, run: function (c, p) { return mpArchive_(c, 'Institutional', 'instId', p.instId); } }
};

// ============================================================ helpers
function mpJson_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function mpProps_() { return PropertiesService.getScriptProperties(); }
function mpNow_() { return new Date().toISOString(); }
function mpRunAs_() { try { return String(Session.getEffectiveUser().getEmail() || '').toLowerCase(); } catch (e) { return ''; } }
function mpHealth_() {
  var p = mpProps_();
  return { runsAs: mpRunAs_(), ownerOk: mpRunAs_() === MOCKPI.OWNER, aiKey: !!p.getProperty('ANTHROPIC_API_KEY'),
           firebaseKey: !!p.getProperty('FIREBASE_WEB_API_KEY'), model: p.getProperty('AI_MODEL') || MOCKPI.AI_MODEL_DEFAULT, version: MOCKPI.VERSION };
}
function mpRequireOwner_() {
  if (mpRunAs_() !== MOCKPI.OWNER) throw new Error('The backend is not running as ' + MOCKPI.OWNER + ' (it runs as ' + (mpRunAs_() || 'unknown') +
    '). Deploy it from the support@ account so that every file is saved in its Google Drive.');
}
function mpEmail_(s) {
  var e = String(s || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) throw new Error('Please enter a valid email address.');
  return e;
}
function mpSafe_(s) { return String(s || '').replace(/[^A-Za-z0-9 _.-]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'file'; }

// ------------------------------------------------------------ Firebase ID token check (Identity Toolkit), cached 5 min
function mpVerifyToken_(idToken) {
  if (!idToken || typeof idToken !== 'string' || idToken.length > 4000) return '';
  var cache = CacheService.getScriptCache();
  var key = 'mpt:' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, idToken)).slice(0, 40);
  var hit = cache.get(key); if (hit) return hit;
  var apiKey = mpProps_().getProperty('FIREBASE_WEB_API_KEY');
  if (!apiKey) throw new Error('Backend setup incomplete: Script Property FIREBASE_WEB_API_KEY is missing.');
  var res = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + encodeURIComponent(apiKey), {
    method: 'post', contentType: 'application/json', payload: JSON.stringify({ idToken: idToken }), muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) return '';
  var u = (JSON.parse(res.getContentText()).users || [])[0];
  if (!u || !u.email || u.emailVerified !== true) return '';
  var email = String(u.email).toLowerCase();
  cache.put(key, email, 300);
  return email;
}

// ------------------------------------------------------------ storage: folders + index sheet (created on first use)
function mpRoot_() {
  var p = mpProps_(), id = p.getProperty('MOCKPI_ROOT_ID');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  var it = DriveApp.getFoldersByName(MOCKPI.ROOT_NAME), f = it.hasNext() ? it.next() : DriveApp.createFolder(MOCKPI.ROOT_NAME);
  p.setProperty('MOCKPI_ROOT_ID', f.getId());
  return f;
}
function mpSub_(parent, name) { var it = parent.getFoldersByName(name); return it.hasNext() ? it.next() : parent.createFolder(name); }
function mpFolder_(path) { var f = mpRoot_(); path.forEach(function (n) { f = mpSub_(f, mpSafe_(n)); }); return f; }
function mpBook_() {
  var p = mpProps_(), id = p.getProperty('MOCKPI_SHEET_ID'), ss = null;
  if (id) { try { ss = SpreadsheetApp.openById(id); } catch (e) { ss = null; } }
  if (!ss) {
    ss = SpreadsheetApp.create(MOCKPI.SHEET_NAME);
    try { DriveApp.getFileById(ss.getId()).moveTo(mpRoot_()); } catch (e) {}
    p.setProperty('MOCKPI_SHEET_ID', ss.getId());
  }
  Object.keys(MOCKPI.TABS).forEach(function (t) {
    var sh = ss.getSheetByName(t);
    if (!sh) { sh = ss.insertSheet(t); sh.getRange(1, 1, 1, MOCKPI.TABS[t].length).setValues([MOCKPI.TABS[t]]); sh.setFrozenRows(1); }
  });
  var def = ss.getSheetByName('Sheet1'); if (def && ss.getSheets().length > 1) { try { ss.deleteSheet(def); } catch (e) {} }
  return ss;
}
function mpTab_(name) { return mpBook_().getSheetByName(name); }
function mpRows_(name) {
  var sh = mpTab_(name), v = sh.getDataRange().getValues(), h = MOCKPI.TABS[name], out = [];
  for (var i = 1; i < v.length; i++) { var o = { _row: i + 1 }; h.forEach(function (k, j) { o[k] = v[i][j]; }); out.push(o); }
  return out;
}
function mpUpsert_(name, keyField, obj) {
  var sh = mpTab_(name), h = MOCKPI.TABS[name], rows = mpRows_(name), row = h.map(function (k) { return obj[k] == null ? '' : obj[k]; });
  var hit = rows.filter(function (r) { return String(r[keyField]) === String(obj[keyField]); })[0];
  if (hit) sh.getRange(hit._row, 1, 1, h.length).setValues([row]); else sh.appendRow(row);
}
function mpLog_(email, action, detail) { try { mpTab_('Log').appendRow([mpNow_(), email, action, String(detail || '').slice(0, 500)]); } catch (e) {} }
function mpWithLock_(fn) { var l = LockService.getScriptLock(); l.waitLock(30000); try { return fn(); } finally { l.releaseLock(); } }
function mpWriteFile_(folder, name, content, mime, fileId) {
  if (fileId) { try { var f = DriveApp.getFileById(fileId); f.setContent(content); return f.getId(); } catch (e) {} }
  return folder.createFile(name, content, mime).getId();
}
function mpReadFile_(id) { return DriveApp.getFileById(id).getBlob().getDataAsString('UTF-8'); }

// ------------------------------------------------------------ access
function mpHasAccess_(email) {
  var c = CacheService.getScriptCache(), k = 'mpa:' + email, hit = c.get(k);
  if (hit) return hit === '1';
  var ok = mpRows_('Access').some(function (r) { return String(r.email).toLowerCase() === email && r.status === 'active'; });
  c.put(k, ok ? '1' : '0', 60);
  return ok;
}
function mpListAccess_() {
  return { coFounders: MOCKPI.CO_FOUNDERS, members: mpRows_('Access').map(function (r) { delete r._row; return r; }), backend: mpHealth_() };
}
function mpGrant_(ctx, p) {
  var email = mpEmail_(p.email);
  if (MOCKPI.CO_FOUNDERS.indexOf(email) >= 0) return { email: email, note: 'Co-founders always have access.' };
  mpWithLock_(function () { mpUpsert_('Access', 'email', { email: email, status: 'active', note: String(p.note || '').slice(0, 200), grantedBy: ctx.email, grantedAt: mpNow_(), revokedBy: '', revokedAt: '' }); });
  CacheService.getScriptCache().remove('mpa:' + email);
  mpLog_(ctx.email, 'grantAccess', email);
  return { email: email, status: 'active' };
}
function mpRevoke_(ctx, p) {
  var email = mpEmail_(p.email);
  if (MOCKPI.CO_FOUNDERS.indexOf(email) >= 0) throw new Error('Co-founder access cannot be removed.');
  var row = mpRows_('Access').filter(function (r) { return String(r.email).toLowerCase() === email; })[0];
  if (!row) throw new Error(email + ' is not on the access list.');
  mpWithLock_(function () { row.status = 'revoked'; row.revokedBy = ctx.email; row.revokedAt = mpNow_(); mpUpsert_('Access', 'email', row); });
  CacheService.getScriptCache().remove('mpa:' + email);
  mpLog_(ctx.email, 'revokeAccess', email);
  return { email: email, status: 'revoked' };
}

// ------------------------------------------------------------ uploads + evaluations
function mpUpload_(ctx, p) {
  var b64 = String(p.base64 || '');
  if (!b64) throw new Error('Empty file.');
  if (b64.length > MOCKPI.MAX_FILE_B64) throw new Error('File too large (max about 10 MB): ' + p.name);
  var kind = ['resume', 'transcript', 'excel'].indexOf(p.kind) >= 0 ? p.kind : 'other';
  var folder = mpFolder_(['Inputs', p.batchId || mpNow_().slice(0, 10), kind === 'excel' ? 'Evaluation forms' : (p.college || 'Unknown college')]);
  var blob = Utilities.newBlob(Utilities.base64Decode(b64), p.mimeType || 'application/octet-stream', mpSafe_(p.name));
  var id = folder.createFile(blob).getId();
  mpLog_(ctx.email, 'uploadFile', kind + ' ' + p.name);
  return { fileId: id };
}
function mpSaveEvals_(ctx, p) {
  var saved = 0, skipped = 0;
  mpWithLock_(function () {
    var have = {}; mpRows_('Evaluations').forEach(function (r) { have[r.key] = true; });
    (p.rows || []).forEach(function (e) {
      var key = String(e.sheetName || '').toLowerCase() + '|' + String(e.timestamp || '') + '|' + String(e.college || '');
      if (have[key]) { skipped++; return; }
      mpTab_('Evaluations').appendRow([key, String(p.source || ''), mpNow_(), ctx.email, e.sheetName, e.college, e.domain, e.panelistSheet, e.dateSheet || '', e.timestamp || '',
        JSON.stringify(e.ratings || {}), e.oiText, (e.strengths || []).join(', '), (e.improve || []).join(', '), e.rec, String(p.excelFileId || '')]);
      have[key] = true; saved++;
    });
  });
  return { saved: saved, skipped: skipped };
}

// ------------------------------------------------------------ reports
function mpReportSummary_(rec) {
  var R = (rec.eval && rec.eval.ratings) || {}, vals = Object.keys(R).map(function (k) { return +R[k]; });
  var score = vals.length ? Math.round(vals.reduce(function (a, b) { return a + b; }, 0) / vals.length * 20 * 10) / 10 : '';
  return { student: rec.student.displayName, college: rec.student.institute || rec.eval.college, domain: rec.eval.domain,
           panelist: (rec.overrides && rec.overrides.panelist) || rec.eval.panelistSheet, interviewDate: (rec.overrides && rec.overrides.date) || rec.eval.dateSheet,
           score: score, verdict: (rec.overrides && rec.overrides.verdict) || rec.eval.rec, status: rec.status || 'final', assumptions: (rec.assumptions || []).length };
}
function mpSaveReport_(ctx, p) {
  var rec = p.record;
  if (!rec || !rec.student || !rec.eval || !rec.narrative) throw new Error('Incomplete report.');
  if (!rec.id) rec.id = (mpSafe_(rec.student.institute || rec.eval.college || 'MCC').replace(/ /g, '') + '-' + String((rec.overrides && rec.overrides.date) || '').replace(/-/g, '') + '-' +
    String(rec.student.displayName).toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '')).slice(0, 120);
  return mpWithLock_(function () {
    var existing = mpRows_('Reports').filter(function (r) { return r.reportId === rec.id; })[0];
    if (existing && p.mode === 'new') throw new Error('A report for ' + rec.student.displayName + ' on this date already exists. Open it from the repository to edit it.');
    var folder = mpFolder_(['Reports', rec.student.institute || rec.eval.college || 'Unknown college']);
    rec.updatedAt = mpNow_(); rec.updatedBy = ctx.email;
    if (!existing) { rec.createdAt = rec.createdAt || mpNow_(); rec.createdBy = rec.createdBy || ctx.email; }
    var base = mpSafe_(rec.student.displayName).replace(/ /g, '_');
    var jsonId = mpWriteFile_(folder, base + '.json', JSON.stringify(rec), 'application/json', existing && existing.jsonFileId);
    var htmlId = existing && existing.htmlFileId;
    if (p.html) htmlId = mpWriteFile_(folder, 'MCC_Mock_PI_Report_' + base + '.html', p.html, 'text/html', htmlId);
    var s = mpReportSummary_(rec), inp = rec.inputs || {};
    mpUpsert_('Reports', 'reportId', { reportId: rec.id, student: s.student, college: s.college, domain: s.domain, panelist: s.panelist, interviewDate: s.interviewDate,
      score: s.score, verdict: s.verdict, status: s.status, assumptions: s.assumptions, createdAt: rec.createdAt, createdBy: rec.createdBy, updatedAt: rec.updatedAt,
      updatedBy: ctx.email, jsonFileId: jsonId, htmlFileId: htmlId || '', resumeFileId: inp.resumeFileId || '', transcriptFileId: inp.transcriptFileId || '',
      excelFileId: inp.excelFileId || '', archived: '' });
    mpLog_(ctx.email, existing ? 'updateReport' : 'saveReport', rec.id);
    return { reportId: rec.id, jsonFileId: jsonId, htmlFileId: htmlId || '', updated: !!existing };
  });
}
function mpSaveReportHtml_(ctx, p) {
  var row = mpRows_('Reports').filter(function (r) { return r.reportId === p.reportId; })[0];
  if (!row) throw new Error('Report not found.');
  var folder = mpFolder_(['Reports', row.college || 'Unknown college']);
  var id = mpWriteFile_(folder, 'MCC_Mock_PI_Report_' + mpSafe_(row.student).replace(/ /g, '_') + '.html', p.html, 'text/html', row.htmlFileId);
  row.htmlFileId = id; mpWithLock_(function () { mpUpsert_('Reports', 'reportId', row); });
  return { htmlFileId: id };
}
function mpListReports_(ctx, p) {
  var rows = mpRows_('Reports').filter(function (r) { return !r.archived && (!p.college || r.college === p.college); });
  return { reports: rows.map(function (r) { delete r._row; return r; }) };
}
function mpGetReport_(ctx, p) {
  var row = mpRows_('Reports').filter(function (r) { return r.reportId === p.reportId; })[0];
  if (!row) throw new Error('Report not found.');
  return { record: JSON.parse(mpReadFile_(row.jsonFileId)), htmlFileId: row.htmlFileId };
}
function mpGetReports_(ctx, p) {
  var ids = (p.reportIds || []).slice(0, 300), rows = mpRows_('Reports'), out = [], missing = [];
  ids.forEach(function (id) {
    var row = rows.filter(function (r) { return r.reportId === id; })[0];
    if (row) out.push(JSON.parse(mpReadFile_(row.jsonFileId))); else missing.push(id);
  });
  return { records: out, missing: missing };
}
function mpGetHtml_(tab, key, id) {
  var row = mpRows_(tab).filter(function (r) { return String(r[key]) === String(id); })[0];
  if (!row || !row.htmlFileId) return { html: '' };
  return { html: mpReadFile_(row.htmlFileId) };
}
function mpArchive_(ctx, tab, key, id) {
  var row = mpRows_(tab).filter(function (r) { return String(r[key]) === String(id); })[0];
  if (!row) throw new Error('Not found.');
  mpWithLock_(function () { row.archived = mpNow_() + ' by ' + ctx.email; mpUpsert_(tab, key, row); });
  mpLog_(ctx.email, 'archive' + tab, id);
  return { archived: id };
}

// ------------------------------------------------------------ institutional reports
function mpSaveInst_(ctx, p) {
  var rec = p.record;
  if (!rec || !rec.reportIds || !rec.reportIds.length) throw new Error('Select at least one report.');
  rec.id = rec.id || ('INST-' + mpSafe_(rec.college).replace(/ /g, '') + '-' + mpNow_().replace(/[^0-9]/g, '').slice(0, 14));
  return mpWithLock_(function () {
    var existing = mpRows_('Institutional').filter(function (r) { return r.instId === rec.id; })[0];
    var folder = mpFolder_(['Institutional', rec.college || 'Unknown college']);
    rec.createdAt = rec.createdAt || mpNow_(); rec.createdBy = rec.createdBy || ctx.email;
    var base = 'MCC_' + mpSafe_(rec.college).replace(/ /g, '_') + '_Institutional_Report_' + rec.createdAt.slice(0, 10);
    var jsonId = mpWriteFile_(folder, base + '.json', JSON.stringify(rec), 'application/json', existing && existing.jsonFileId);
    var htmlId = existing && existing.htmlFileId;
    if (p.html) htmlId = mpWriteFile_(folder, base + '.html', p.html, 'text/html', htmlId);
    mpUpsert_('Institutional', 'instId', { instId: rec.id, college: rec.college, students: rec.reportIds.length, reportIds: rec.reportIds.join(','),
      createdAt: rec.createdAt, createdBy: rec.createdBy, jsonFileId: jsonId, htmlFileId: htmlId || '', archived: '' });
    mpLog_(ctx.email, 'saveInstitutional', rec.id);
    return { instId: rec.id, htmlFileId: htmlId || '' };
  });
}
function mpListInst_(ctx, p) {
  return { items: mpRows_('Institutional').filter(function (r) { return !r.archived && (!p.college || r.college === p.college); }).map(function (r) { delete r._row; return r; }) };
}
function mpGetInst_(ctx, p) {
  var row = mpRows_('Institutional').filter(function (r) { return r.instId === p.instId; })[0];
  if (!row) throw new Error('Institutional report not found.');
  return { record: JSON.parse(mpReadFile_(row.jsonFileId)), htmlFileId: row.htmlFileId };
}

// ============================================================ AI (Claude API) · text only; all numbers are computed in the portal
function mpAiKey_() {
  var k = mpProps_().getProperty('ANTHROPIC_API_KEY');
  if (!k) throw new Error('AI is not set up: add the Script Property ANTHROPIC_API_KEY (support@ Apps Script → Project Settings). You can still paste or edit the report text by hand.');
  return k;
}
/** requests: [{ system, user, maxTokens }] → array of parsed JSON objects (parallel; one retry for failures). */
function mpAiParallel_(requests) {
  var key = mpAiKey_(), model = mpProps_().getProperty('AI_MODEL') || MOCKPI.AI_MODEL_DEFAULT;
  function req(r) {
    return { url: MOCKPI.AI_URL, method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { 'x-api-key': key, 'anthropic-version': MOCKPI.AI_VERSION },
      payload: JSON.stringify({ model: model, max_tokens: r.maxTokens || 8000, system: r.system, messages: [{ role: 'user', content: r.user }] }) };
  }
  function parse(res) {
    var code = res.getResponseCode(), txt = res.getContentText();
    if (code !== 200) { var m = ''; try { m = JSON.parse(txt).error.message; } catch (e) { m = txt.slice(0, 200); } return { error: 'AI error ' + code + ': ' + m, retry: code === 429 || code >= 500 }; }
    var data = JSON.parse(txt), text = (data.content || []).filter(function (b) { return b.type === 'text'; }).map(function (b) { return b.text; }).join('');
    var s = text.replace(/```json|```/g, ''), a = s.indexOf('{'), b = s.lastIndexOf('}');
    if (a < 0 || b < a) return { error: 'AI reply was not JSON.', retry: true };
    try { return { value: JSON.parse(s.slice(a, b + 1)), usage: data.usage || {} }; } catch (e) { return { error: 'AI reply was not valid JSON.', retry: true }; }
  }
  var results = UrlFetchApp.fetchAll(requests.map(req)).map(parse);
  results = results.map(function (r, i) { return (r.error && r.retry) ? parse(UrlFetchApp.fetch(MOCKPI.AI_URL, req(requests[i]))) : r; });
  var bad = results.filter(function (r) { return r.error; });
  if (bad.length) throw new Error(bad[0].error + ' Try again, or set AI_MODEL to a faster model in Script Properties.');
  return { values: results.map(function (r) { return r.value; }), model: model };
}
function mpClip_(s, n) { s = String(s || ''); return s.length > n ? s.slice(0, n) + '\n[...truncated...]' : s; }
function mpAiStudent_(ctx, p) {
  if (!p.facts) throw new Error('Missing facts.');
  var common = MP_PROMPTS.studentContext(p.facts, mpClip_(p.resumeText, 30000), mpClip_(p.transcriptText, 60000));
  var parts = (p.parts && p.parts.length ? p.parts : ['profile', 'interview', 'resume']);
  var reqs = parts.map(function (k) { return { system: MP_PROMPTS.STUDENT_SYSTEM, user: common + '\n\n' + MP_PROMPTS.studentTask(k, p.facts), maxTokens: 8000 }; });
  var out = mpAiParallel_(reqs), narrative = {}, assumptions = [];
  out.values.forEach(function (v) {
    Object.keys(v).forEach(function (k) { if (k === 'assumptions') assumptions = assumptions.concat(v[k] || []); else narrative[k] = v[k]; });
  });
  mpLog_(ctx.email, 'aiStudent', p.facts.sheetName + ' · ' + out.model);
  return { narrative: narrative, assumptions: assumptions, model: out.model };
}
function mpAiInstitutional_(ctx, p) {
  if (!p.digest) throw new Error('Missing cohort digest.');
  var out = mpAiParallel_([{ system: MP_PROMPTS.INST_SYSTEM, user: MP_PROMPTS.instTask(p.digest), maxTokens: 6000 }]);
  var v = out.values[0], assumptions = v.assumptions || []; delete v.assumptions;
  mpLog_(ctx.email, 'aiInstitutional', (p.digest.college || '') + ' · ' + out.model);
  return { narrative: v, assumptions: assumptions, model: out.model };
}

// ============================================================ setup helpers (run from the Apps Script editor as support@)
/** Run once after pasting the code: creates the Drive folder and the index sheet, and checks the Script Properties. */
function MOCKPI_setup() {
  var h = mpHealth_();
  mpRoot_(); mpBook_();
  Logger.log('Runs as: ' + h.runsAs + (h.ownerOk ? '  ✓' : '  ✗ must be ' + MOCKPI.OWNER));
  Logger.log('FIREBASE_WEB_API_KEY set: ' + h.firebaseKey + ' · ANTHROPIC_API_KEY set: ' + h.aiKey + ' · model: ' + h.model);
  Logger.log('Drive folder: ' + mpRoot_().getUrl());
  Logger.log('Index sheet: ' + mpBook_().getUrl());
}
