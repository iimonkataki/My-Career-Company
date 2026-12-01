/* Offline test for Reports.gs with simulated Apps Script services. Run: node test-reports-gs.cjs */
'use strict';
const fs = require('fs'), vm = require('vm'), path = require('path');
const files = {}, props = {}, cache = {}, mails = []; let uuid = 0; let runningAs = 'support@mycareercompany.com'; const fsDocs = {};
const sandbox = {
  console, Date, JSON, Math, String, Number, Object, Array, Error, RegExp,
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => { props[k] = v; } }) },
  DriveApp: {
    createFolder: () => mkFolder('FOLDER1'),
    getFolderById: id => { if (id !== 'FOLDER1' && id !== 'FOLDER2') throw new Error('nf'); return mkFolder(id); },
    getFileById: id => ({ moveTo: () => {}, getBlob: () => { const f = files[id]; return f && f._bytes ? { getBytes: () => f._bytes, getContentType: () => f._mime, getDataAsString: () => '' } : { getDataAsString: () => f }; } })
  },
  SpreadsheetApp: {
    create: () => ss, openById: id => { if (id !== 'SS1') throw new Error('nf'); return ss; }
  },
  LockService: { getScriptLock: () => ({ waitLock: () => {}, releaseLock: () => {} }) },
  CacheService: { getScriptCache: () => ({ get: k => cache[k] || null, put: (k, v) => { cache[k] = v; } }) },
  MailApp: { sendEmail: m => mails.push(Object.assign({ from: runningAs }, m)) },
  Session: { getEffectiveUser: () => ({ getEmail: () => runningAs }) },
  UrlFetchApp: { fetch: (url, o) => { const id = decodeURIComponent(url.split('/').pop()); const d = fsDocs[id];
    if (d === 'ERR') return { getResponseCode: () => 500, getContentText: () => '' };
    if (!d) return { getResponseCode: () => 404, getContentText: () => '{}' };
    return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ fields: { status: { stringValue: d } } }) }; } },
  Utilities: { getUuid: () => 'uuid-' + (++uuid), formatDate: d => d.toISOString().slice(0, 16),
    base64Decode: b => Array.from(Buffer.from(b, 'base64')), base64Encode: a => Buffer.from(a).toString('base64'),
    newBlob: (bytes, mime, name) => ({ _bytes: bytes, _mime: mime, _name: name }) }
};
function mkFolder(id) { return { getId: () => id, createFolder: () => mkFolder('FOLDER2'),
  createFile: (n, c) => { const fid = 'F' + (Object.keys(files).length + 1); files[fid] = (n && n._bytes) ? n : c; return { getId: () => fid }; } }; }
function mkSheet() { const rows = []; return { rows: rows, appendRow: r => rows.push(r.slice()), setFrozenRows: () => {}, setName: () => {},
  getDataRange: () => ({ getValues: () => rows.map(r => r.slice()) }), getRange: (row, col) => ({ setValue: v => { rows[row - 1][col - 1] = v; } }) }; }
const tabs = {}; const sheet = mkSheet(); sheet.setName = n => { tabs[n] = sheet; };
const ss = { getId: () => 'SS1', getSheets: () => [sheet], getSheetByName: n => tabs[n] || null, insertSheet: n => (tabs[n] = mkSheet()) };
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(__dirname, 'rfs-scorer-appscript', 'Reports.gs'), 'utf8'), sandbox);
const R = n => sandbox[n];
let pass = 0, n = 0; const ok = (name, c, info) => { n++; if (c) pass++; console.log((c ? '✔ PASS  ' : '✘ FAIL  ') + name + (info ? '  →  ' + info : '')); };
const result = (score, title) => ({ totalScore: score, bandLabel: score >= 75 ? 'STRONG' : 'MODERATE', v3: { jd: { title: title, domainName: 'Finance', level: 'CAMPUS' } }, priorityFixes: [{ title: 'secret fix' }], rewrites: [{ before: 'my bullet' }] });
const A = { email: 'Approved@Gmail.com', verified: true, hasAccess: true, isCoFounder: false };
const P = { email: 'pending@gmail.com', verified: true, hasAccess: false, isCoFounder: false };
const CF = { email: 'iimonkataki@mycareercompany.com', verified: true, hasAccess: true, isCoFounder: true };

const r1 = R('RFS_REPORTS_handleScored_')(A, result(82, 'Finance · Campus benchmark'));
ok('User with access gets the full report back, plus a reportId', r1.totalScore === 82 && r1.reportId && r1.priorityFixes);
const r2 = R('RFS_REPORTS_handleScored_')(P, result(64, 'Deloitte IT M&A'));
ok('Signed in without access gets NO score or content, only "saved, pending"', r2.pending === true && r2.totalScore === undefined && !r2.priorityFixes && !JSON.stringify(r2).includes('64') && !JSON.stringify(r2).includes('secret'), r2.message);
const g = R('RFS_REPORTS_guestCheck_')({ guestEmail: ' Guest.User@Example.com ' });
const r3 = R('RFS_REPORTS_handleScored_')(g, result(51, 'Marketing · Campus benchmark'));
ok('Guest with an email: report saved as pending under that email (unverified)', r3.pending && r3.email === 'guest.user@example.com' && r3.verified === false);
ok('Receipt emails sent to waiting users and a team alert to support@', mails.filter(m => m.subject.includes('received')).length === 2 && mails.filter(m => m.to === 'support@mycareercompany.com').length === 2);
ok('Raw resume text is not stored, only the report object', Object.values(files).every(f => !f.includes('resumeText')));
let threw = null; try { R('RFS_REPORTS_guestCheck_')({ email: 'not-an-email' }); } catch (e) { threw = e.message; }
ok('Invalid guest email is rejected', !!threw, threw);
let lim = 0; for (let i = 0; i < 8; i++) { try { R('RFS_REPORTS_guestCheck_')({ email: 'spam@x.com' }); } catch (e) { lim++; } }
ok('Guest limit: 5 reports per email per hour', lim === 3, lim + ' of 8 blocked');
// pending user later gets access → My Reports shows the earlier report
const P2 = Object.assign({}, P, { hasAccess: true });
const lst = R('RFS_REPORTS_list_')(P2);
ok('After access is granted, the earlier pending report appears in My Reports', lst.reports.length === 1 && lst.reports[0].jdTitle === 'Deloitte IT M&A' && lst.reports[0].score === 64);
let t2 = null; try { R('RFS_REPORTS_list_')(P); } catch (e) { t2 = e.message; }
ok('Without access, My Reports is refused', t2 === 'Access required.');
const got = R('RFS_REPORTS_get_')(P2, { reportId: r2.reportId });
ok('Owner can open the full stored report', got.report.totalScore === 64 && got.report.priorityFixes.length === 1);
let t3 = null; try { R('RFS_REPORTS_get_')(Object.assign({}, A, { email: 'approved@gmail.com' }), { reportId: r2.reportId }); } catch (e) { t3 = e.message; }
ok('Another user cannot open someone else\'s report', t3 === 'This report belongs to another account.');
ok('Co-founders can open any report', R('RFS_REPORTS_get_')(CF, { reportId: r3.reportId }).report.totalScore === 51);
const pend = R('RFS_REPORTS_pending_')(CF);
ok('Waiting-for-access list groups by email (verified vs typed)', pend.waiting.length >= 2 && pend.waiting.some(w => w.email === 'pending@gmail.com' && w.verified) && pend.waiting.some(w => w.email === 'guest.user@example.com' && !w.verified));
let t4 = null; try { R('RFS_REPORTS_pending_')(A); } catch (e) { t4 = e.message; }
ok('Only co-founders see the waiting list', t4 === 'Co-founders only.');
const before = mails.length; const nt = R('RFS_REPORTS_notifyGranted_')(CF, { email: 'guest.user@example.com' });
const m = mails[mails.length - 1];
ok('Granting access emails "Your report is ready" with score and a My Reports link', nt.sent && mails.length === before + 1 && m.to === 'guest.user@example.com' && /My Reports/.test(m.htmlBody) && /51/.test(m.htmlBody));
ok('Person with no reports gets the "access approved" email instead of "reports ready"', R('RFS_REPORTS_notifyGranted_')(CF, { email: 'nobody@x.com' }).sent === true && /approved/.test(mails[mails.length - 1].subject));

// ---------------- v4.2 · check limits
const RQ = n => sandbox[n];
const U = { email: 'limit.user@gmail.com', verified: true, hasAccess: true, isCoFounder: false };
ok('v4.2  A new email has 2 checks available', RQ('RFS_REPORTS_quotaGate_')(U) === null && RQ('RFS_REPORTS_list_')(U).quota.allowed === 2);
const a1 = RQ('RFS_REPORTS_handleScored_')(U, result(70, 'JD one'));
ok('v4.2  1st check works and reports "1 of 2 used"', a1.totalScore === 70 && a1.quota.used === 1 && a1.quota.remaining === 1);
const a2 = RQ('RFS_REPORTS_handleScored_')(U, result(72, 'JD two'));
ok('v4.2  2nd check works ("2 of 2 used")', a2.totalScore === 72 && a2.quota.remaining === 0);
const g3 = RQ('RFS_REPORTS_quotaGate_')(U);
ok('v4.2  3rd check is stopped BEFORE scoring with a "limit reached" reply', g3 && g3.limitReached && g3.used === 2 && g3.allowed === 2 && !('totalScore' in g3), g3 && g3.message);
const raced = RQ('RFS_REPORTS_handleScored_')(U, result(99, 'JD three'));
ok('v4.2  Even if two checks run at the same moment, a 3rd report is never saved or returned', raced.limitReached === true && !('totalScore' in raced) && RQ('RFS_REPORTS_list_')(U).reports.length === 2);
ok('v4.2  Co-founders are unlimited', RQ('RFS_REPORTS_quotaGate_')(CF) === null && RQ('RFS_REPORTS_list_')(CF).quota.unlimited === true);
const G = RQ('RFS_REPORTS_guestCheck_')({ guestEmail: 'waiting.person@gmail.com' });
RQ('RFS_REPORTS_handleScored_')(G, result(50, 'g1')); RQ('RFS_REPORTS_handleScored_')(G, result(51, 'g2'));
ok('v4.2  Reports generated while waiting for access also count (2 per email)', !!(RQ('RFS_REPORTS_quotaGate_')(G) || {}).limitReached);
const req = RQ('RFS_REPORTS_requestMore_')(U, { message: 'Applying to 3 more roles this week' });
ok('v4.2  "Request more checks" is recorded and the team is emailed', req.requested && mails.some(m => /requests more checks/.test(m.subject) && /3 more roles/.test(m.htmlBody)));
const req2 = RQ('RFS_REPORTS_requestMore_')(U, {}); let t5 = null; try { RQ('RFS_REPORTS_requestMore_')(U, {}); } catch (e) { t5 = e.message; }
ok('v4.2  Repeat requests on the same day are limited (one open request per person)', req2.alreadyOpen === true && /already have your request/.test(t5 || ''));
const gr = RQ('RFS_REPORTS_requestMore_')({ verified: false }, { guestEmail: 'waiting.person@gmail.com' });
ok('v4.2  Guests can request more checks with their email', gr.requested && gr.email === 'waiting.person@gmail.com');
const pl = RQ('RFS_REPORTS_pending_')(CF);
ok('v4.2  Co-founders see "Requests for more checks" with usage', pl.moreChecks.length === 2 && pl.moreChecks.some(r => r.email === 'limit.user@gmail.com' && r.used === 2 && r.verified));
let t6 = null; try { RQ('RFS_REPORTS_grantChecks_')(U, { email: 'limit.user@gmail.com' }); } catch (e) { t6 = e.message; }
ok('v4.2  Only co-founders can add checks', t6 === 'Co-founders only.');
const gc = RQ('RFS_REPORTS_grantChecks_')(CF, { email: 'limit.user@gmail.com', add: 2 });
ok('v4.2  "Give 2 more checks" raises the limit to 4 and emails the person', gc.quota.allowed === 4 && gc.quota.remaining === 2 && mails[mails.length - 1].to === 'limit.user@gmail.com' && /2<\/b> more checks/.test(mails[mails.length - 1].htmlBody));
ok('v4.2  After the grant, the person can run checks again and the request is closed', RQ('RFS_REPORTS_quotaGate_')(U) === null && !RQ('RFS_REPORTS_pending_')(CF).moreChecks.some(r => r.email === 'limit.user@gmail.com'));
RQ('RFS_REPORTS_grantChecks_')(CF, { email: 'limit.user@gmail.com', add: 1 });
ok('v4.2  Further grants add up (2 + 2 + 1 = 5 allowed)', RQ('RFS_REPORTS_list_')(U).quota.allowed === 5);

// ---------------- v4.3 · access safety and support@ emails
const H = n => sandbox[n];
fsDocs['granted@gmail.com'] = 'active'; fsDocs['revoked@gmail.com'] = 'revoked'; fsDocs['requested@gmail.com'] = 'requested'; fsDocs['broken@gmail.com'] = 'ERR';
ok('v4.3  Access only when allowed_users has an active entry', H('RFS_REPORTS_hasAccess_')('granted@gmail.com', 'tok') === true);
ok('v4.3  Revoked / "requested" entries do NOT give access', H('RFS_REPORTS_hasAccess_')('revoked@gmail.com', 'tok') === false && H('RFS_REPORTS_hasAccess_')('requested@gmail.com', 'tok') === false);
ok('v4.3  No entry, server error, or no sign-in token → NO access (fail-closed)', H('RFS_REPORTS_hasAccess_')('stranger@gmail.com', 'tok') === false && H('RFS_REPORTS_hasAccess_')('broken@gmail.com', 'tok') === false && H('RFS_REPORTS_hasAccess_')('granted@gmail.com', '') === false);
ok('v4.3  A guest (typed email, no sign-in) never gets access', H('RFS_REPORTS_guestCheck_')({ guestEmail: 'granted@gmail.com' }).hasAccess === false);
const p43 = H('RFS_REPORTS_pending_')(CF);
ok('v4.3  Waiting list now includes every report owner (the Access tab hides people who currently have access)', p43.waiting.some(w => w.email === 'approved@gmail.com') && p43.emailHealth.ok === true);
const mBefore = mails.length;
const ag = H('RFS_REPORTS_accessGranted_')(CF, { email: 'brand.new@gmail.com', name: 'Riya' });
ok('v4.3  Granting access to someone with no reports sends ONE "access approved" email from support@', ag.sent === true && mails.length === mBefore + 1 && mails[mails.length - 1].from === 'support@mycareercompany.com' && /access to Resume Fit Score is approved/.test(mails[mails.length - 1].subject) && mails[mails.length - 1].replyTo === 'support@mycareercompany.com');
let t7 = null; try { H('RFS_REPORTS_accessGranted_')(A, { email: 'x@y.com' }); } catch (e) { t7 = e.message; }
ok('v4.3  Only co-founders can trigger the approval email', t7 === 'Co-founders only.');
ok('v4.3  Every email so far was sent from support@mycareercompany.com', mails.every(m => m.from === 'support@mycareercompany.com'), mails.length + ' emails');
runningAs = 'ibonkataki@gmail.com'; const m2 = mails.length;
const blocked = H('RFS_REPORTS_accessGranted_')(CF, { email: 'another.new@gmail.com' });
const h2 = H('RFS_REPORTS_pending_')(CF).emailHealth;
ok('v4.3  If the script runs as a personal Gmail, NO email is sent and the Access tab is warned', blocked.sent === false && mails.length === m2 && h2.ok === false && h2.runningAs === 'ibonkataki@gmail.com');
const log = tabs['Email log'].rows;
ok('v4.3  Every email attempt is recorded in the "Email log" tab (with the blocked one marked NOT SENT)', log.length >= 10 && /NOT SENT/.test(log[log.length - 1][4]));
runningAs = 'support@mycareercompany.com';

// ---------------- v4.4 · UPI payments
const PY = n => sandbox[n];
const shot = 'data:image/jpeg;base64,' + Buffer.alloc(4000, 7).toString('base64');
const guestPay = { verified: false };
const mails0 = mails.length;
const sp = PY('RFS_REPORTS_submitPayment_')(guestPay, { guestEmail: 'Payer.One@Gmail.com', name: 'Payer One', txnId: '4123 5678 9012', screenshot: shot });
const prow = tabs['Payments'].rows[tabs['Payments'].rows.length - 1];
ok('v4.4  Guest payment is recorded (email, name, transaction ID, ₹100, screenshot saved)', sp.submitted && prow[1] === 'payer.one@gmail.com' && prow[2] === 'Payer One' && prow[3] === '412356789012' && prow[4] === 100 && prow[10] === 'submitted' && files[prow[9]] && files[prow[9]]._bytes.length === 4000);
const newMails = mails.slice(mails0);
ok('v4.4  Team gets "payment to verify" and the person gets "payment details received" (both from support@)', newMails.length === 2 && newMails.some(m => m.to === 'support@mycareercompany.com' && /payment to verify/.test(m.subject) && /412356789012/.test(m.htmlBody)) && newMails.some(m => m.to === 'payer.one@gmail.com' && /payment details/.test(m.subject)) && newMails.every(m => m.from === 'support@mycareercompany.com'));
const bad = [[{ guestEmail: 'x@y.com', name: 'A', txnId: '412356789012', screenshot: shot }, 'full name'], [{ guestEmail: 'x@y.com', name: 'Abc Def', txnId: '12#', screenshot: shot }, 'transaction ID'],
  [{ guestEmail: 'x@y.com', name: 'Abc Def', txnId: '412356789012', screenshot: 'data:application/pdf;base64,AAAA' }, 'screenshot'], [{ guestEmail: 'bad', name: 'Abc Def', txnId: '412356789012', screenshot: shot }, 'valid email']];
ok('v4.4  Missing/invalid name, transaction ID, screenshot or email are rejected with a clear message', bad.every(([pl, word]) => { try { PY('RFS_REPORTS_submitPayment_')(guestPay, pl); return false; } catch (e) { return e.message.indexOf(word) >= 0; } }));
const payRowsBefore = tabs['Payments'].rows.length;
const again = PY('RFS_REPORTS_submitPayment_')(guestPay, { guestEmail: 'payer.one@gmail.com', name: 'Payer One', txnId: '412356789012', screenshot: shot });
ok('v4.4  Submitting the same payment twice does not create a second entry', again.alreadySubmitted === true && tabs['Payments'].rows.length === payRowsBefore);
const dup = PY('RFS_REPORTS_submitPayment_')(guestPay, { guestEmail: 'someone.else@gmail.com', name: 'Someone Else', txnId: '412356789012', screenshot: shot });
ok('v4.4  The same transaction ID from a different email is flagged as a duplicate', dup.duplicate === true && tabs['Payments'].rows[tabs['Payments'].rows.length - 1][11] === 'payer.one@gmail.com');
const m1 = mails.length;
const gPay = PY('RFS_REPORTS_guestCheck_')({ guestEmail: 'payer.one@gmail.com' });
const pr = PY('RFS_REPORTS_handleScored_')(gPay, result(66, 'Consulting · Campus benchmark'));
ok('v4.4  After paying, the report is saved as pending and no extra "request received" emails are sent', pr.pending && mails.length === m1);
const pl2 = PY('RFS_REPORTS_pending_')(CF), w = pl2.waiting.filter(x => x.email === 'payer.one@gmail.com')[0];
ok('v4.4  Waiting for access shows name, transaction ID, status and screenshot for the payer (listed first)', w && w.payment && w.payment.name === 'Payer One' && w.payment.txnId === '412356789012' && w.payment.status === 'submitted' && w.payment.hasProof && pl2.waiting[0].payment && pl2.waiting[0].payment.status === 'submitted');
ok('v4.4  Someone who paid but has no report yet is still listed', pl2.waiting.some(x => x.email === 'someone.else@gmail.com' && x.reports === 0 && x.payment.duplicateOf === 'payer.one@gmail.com'));
const proof = PY('RFS_REPORTS_getPaymentProof_')(CF, { paymentId: sp.paymentId });
ok('v4.4  Co-founders can view the screenshot', /^data:image\/jpeg;base64,/.test(proof.dataUrl) && Buffer.from(proof.dataUrl.split(',')[1], 'base64').length === 4000);
let t8 = null; try { PY('RFS_REPORTS_getPaymentProof_')(U, { paymentId: sp.paymentId }); } catch (e) { t8 = e.message; }
ok('v4.4  Nobody else can view payment screenshots', t8 === 'Co-founders only.');
PY('RFS_REPORTS_accessGranted_')(CF, { email: 'payer.one@gmail.com' });
ok('v4.4  Granting access marks the payment as approved', tabs['Payments'].rows.filter(r => r[1] === 'payer.one@gmail.com')[0][10] === 'approved');
const rj = PY('RFS_REPORTS_rejectPayment_')(CF, { paymentId: dup.paymentId, reason: 'Transaction ID already used' });
ok('v4.4  Rejecting a payment records the reason and emails the person', rj.rejected && tabs['Payments'].rows[tabs['Payments'].rows.length - 1][10] === 'rejected' && mails[mails.length - 1].to === 'someone.else@gmail.com' && /already used/.test(mails[mails.length - 1].htmlBody));
const UQ = { email: 'paid.more@gmail.com', verified: true, hasAccess: true, isCoFounder: false };
PY('RFS_REPORTS_submitPayment_')(UQ, { name: 'Paid More', txnId: '998877665544', screenshot: shot, purpose: 'moreChecks' });
const mc = PY('RFS_REPORTS_pending_')(CF).moreChecks.filter(x => x.email === 'paid.more@gmail.com')[0];
ok('v4.4  Paying for more checks shows up under "Requests for more checks" with the payment', mc && mc.payment && mc.payment.txnId === '998877665544');
PY('RFS_REPORTS_grantChecks_')(CF, { email: 'paid.more@gmail.com', add: 2 });
ok('v4.4  Adding checks marks that payment as approved', tabs['Payments'].rows.filter(r => r[1] === 'paid.more@gmail.com')[0][10] === 'approved');
let lim2 = 0; for (let i = 0; i < 5; i++) { try { PY('RFS_REPORTS_submitPayment_')(guestPay, { guestEmail: 'spammy@gmail.com', name: 'Spam Mer', txnId: '11112222333' + i, screenshot: shot }); } catch (e) { lim2++; } }
ok('v4.4  At most 3 payment submissions per email per day', lim2 === 2, lim2 + ' of 5 blocked');
console.log(pass + ' / ' + n + ' Reports.gs checks passed');
if (pass !== n) process.exitCode = 1;
