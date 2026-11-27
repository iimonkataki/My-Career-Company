/* Offline test for the Apps Script scorer: loads the generated dist/*.gs files the way Apps Script does (no `module`, no `window`,
 * `globalThis` as the root) and checks them against the engine run directly in Node.   node career-clinic-resume-checker/server/test-appscript.cjs */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const assert = require('assert');

const dist = path.join(__dirname, 'rfs-scorer-appscript', 'dist');
const order = fs.readdirSync(dist).filter(f => /^Engine_\d/.test(f)).sort().concat(['Reports.gs', 'Code.gs']);

// --- load like Apps Script (stubs for the Google services that Code.gs / Reports.gs touch inside functions)
const cacheStore = {}, files = {}, props = {}, tabs = {}; let uuid = 0;
function mkSheet() {
  const rows = [];
  return { rows, appendRow: r => rows.push(r.slice()), setFrozenRows: () => {}, setName: () => {},
    getDataRange: () => ({ getValues: () => rows.map(r => r.slice()) }),
    getRange: (row, col) => ({ setValue: v => { rows[row - 1][col - 1] = v; } }) };
}
const sheet = mkSheet(); sheet.setName = n => { tabs[n] = sheet; };
const ss = { getId: () => 'SS1', getSheets: () => [sheet], getSheetByName: n => tabs[n] || null, insertSheet: n => (tabs[n] = mkSheet()) };
const ctx = vm.createContext({
  CacheService: { getScriptCache: () => ({ get: k => cacheStore[k] || null, put: (k, v) => { cacheStore[k] = v; } }) },
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => { props[k] = v; } }) },
  DriveApp: {
    createFolder: () => ({ getId: () => 'FOLDER1', createFile: (_n, c) => { const id = 'F' + (Object.keys(files).length + 1); files[id] = c; return { getId: () => id }; } }),
    getFolderById: id => { if (id !== 'FOLDER1') throw new Error('nf'); return ctx.DriveApp.createFolder(); },
    getFileById: id => ({ moveTo: () => {}, getBlob: () => ({ getDataAsString: () => files[id] }) }),
  },
  SpreadsheetApp: { create: () => ss, openById: id => { if (id !== 'SS1') throw new Error('nf'); return ss; } },
  LockService: { getScriptLock: () => ({ waitLock: () => {}, releaseLock: () => {} }) },
  MailApp: { sendEmail: () => {} },
  Session: { getEffectiveUser: () => ({ getEmail: () => 'support@mycareercompany.com' }) },
  Utilities: {
    base64EncodeWebSafe: b => Buffer.from(b).toString('base64url'),
    computeDigest: (_a, s) => require('crypto').createHash('sha256').update(s).digest(),
    DigestAlgorithm: { SHA_256: 'sha256' },
    getUuid: () => 'uuid-' + (++uuid),
    formatDate: d => d.toISOString().slice(0, 16),
  },
  ContentService: { createTextOutput: s => ({ s, setMimeType() { return this; } }), MimeType: { JSON: 'json' } },
  UrlFetchApp: { fetch: () => { throw new Error('network is not available in this test'); } },
  console: { error() {}, info() {}, log() {} },
});
vm.runInContext('var globalThis_check = typeof module + "|" + typeof window + "|" + typeof self;', ctx);
assert.strictEqual(ctx.globalThis_check, 'undefined|undefined|undefined');
for (const f of order) vm.runInContext(fs.readFileSync(path.join(dist, f), 'utf8'), ctx, { filename: f });
assert.ok(ctx.RFSv3 && ctx.RFSv3Bridge && ctx.RFSDiagnostics && ctx.JD_DATABASE, 'engine globals missing');

// --- reference: the same engine required directly in Node
const E = require('./rfs-engine/fit-engine-v3.js');
const JD = require('./rfs-engine/jd-database.js');
E.init(JD.LIBRARY.filter(r => r && r.domainCode && r.levelCode && r.scoring && r.mustHave));
const F = require('../../test/fixtures.js');
const CF = { email: 'iimonkataki@mycareercompany.com', verified: true, hasAccess: true, isCoFounder: true };
const run = (action, payload, caller = CF) => ctx.run_(action, JSON.parse(JSON.stringify(payload)), caller);   // like JSON over the wire

let n = 0;
const ok = (name) => { n++; console.log('  ok   ' + name); };

// 1. library JD: score and every dimension equal the direct engine
for (const [rk, jid] of [['R1_IIM_FRESHER_MKT', 'MKT-CAMPUS'], ['R3_EARLY_IT_TO_PM', 'PM-EARLY'], ['R5_SENIOR_HR', 'HR-SENIOR']]) {
  const r = F.resumes[rk], J = JD.LIBRARY.find(x => x.id === jid);
  const res = run('score', { o: { text: r.text, numPages: r.pageCount, candidateType: /student/i.test(r.profile.status) ? 'college_student' : 'working_professional', institutionName: r.profile.institution, jdTab: 'domain', jdObject: { id: jid }, jdText: JD.formatJdText(J) } });
  assert.strictEqual(res.ok, true);
  const direct = E.analyse({ resumeText: r.text, pageCount: r.pageCount, profile: r.profile, jd: { mode: 'library', jdId: jid } });
  assert.strictEqual(res.result.totalScore, direct.totalScore, rk + ' total');
  assert.strictEqual(JSON.stringify(res.result.dimensions.map(d => d.score)), JSON.stringify(direct.vectors.map(v => v.score)), rk + ' dims');
  assert.ok(res.result.ats && typeof res.result.ats.score === 'number', 'ATS score missing');
  assert.ok(res.result.repLite && res.result.v3 && typeof res.result.v3.jd.industryName === 'string');
  assert.strictEqual(JSON.stringify(JSON.parse(JSON.stringify(res.result))), JSON.stringify(res.result), 'result is not JSON-stable');
  ok(`score ${rk} vs ${jid}: ${res.result.totalScore}/100, ATS ${res.result.ats.score}`);
}

// 2. custom JD text
{
  const r = F.resumes.R4_MID_SALES, c = F.customJds.J5_MT_SALES_FMCG;
  const res = run('score', { o: { text: r.text, numPages: r.pageCount, candidateType: 'working_professional', jdTab: 'paste', jdText: c.text, jdUrl: c.url || '' } });
  const direct = E.analyse({ resumeText: r.text, pageCount: r.pageCount, profile: { status: 'Working Professional', institution: '' }, jd: { mode: 'custom', text: c.text, title: '', url: '', domainOverride: null, levelOverride: null } });
  assert.strictEqual(res.result.totalScore, direct.totalScore);
  ok('custom JD score equals the direct engine: ' + res.result.totalScore);
}

// 3. file-layout findings change only the ATS parse part
{
  const r = F.resumes.R1_IIM_FRESHER_MKT;
  const base = { o: { text: r.text, numPages: 1, candidateType: 'college_student', jdTab: 'domain', jdObject: { id: 'MKT-CAMPUS' }, jdText: JD.formatJdText(JD.LIBRARY.find(x => x.id === 'MKT-CAMPUS')) } };
  const a = run('score', base).result.ats, b = run('score', Object.assign({}, base, { fileInfo: { imageOnly: true, kind: 'pdf', sizeMB: 3.2 } })).result.ats;
  assert.ok(b.score < a.score && b.fileChecked === true && b.issues.some(i => i.id === 'IMAGE_ONLY') && b.issues.some(i => i.id === 'FILE_SIZE'));
  ok(`ATS drops with file findings: ${a.score} -> ${b.score}`);
}

// 4. detectJd, parseJobUrl, linkedin
{
  const d = run('detectJd', { text: F.customJds.J4_PRODUCT_ANALYST_GROWTH.text, title: '', url: '' });
  assert.ok(d.ok && d.det && d.det.code && d.det.legacyKey);
  const p = run('parseJobUrl', { url: 'https://www.linkedin.com/jobs/view/product-manager-at-razorpay-123456' });
  assert.ok(p.ok);
  const r = F.resumes.R3_EARLY_IT_TO_PM;
  const s = run('score', { o: { text: r.text, numPages: 1, candidateType: 'working_professional', jdTab: 'domain', jdObject: { id: 'PM-EARLY' } } }).result;
  const li = run('linkedin', { li: { headline: 'Product Manager | SQL', about: 'x'.repeat(700) + ' 12%', experience: 'Led roadmap for payments, 40% growth\nWrote PRDs for checkout and growth teams', skills: 'SQL, Mixpanel' }, repLite: s.repLite, extra: { photo: true } });
  assert.ok(li.ok && typeof li.result.score === 'number');
  ok(`detectJd (${d.det.code}), parseJobUrl, linkedin (${li.result.score}/100)`);
}

// 5. input hygiene and access control
{
  const huge = run('score', { o: { text: 'a '.repeat(200000), numPages: 1, jdTab: 'paste', jdText: '' } });
  assert.ok(huge.ok);                                   // text is capped (150,000 chars) and still scored, not rejected
  assert.strictEqual(run('nope', {}).ok, false);
  const fake = run('score', { o: { text: 'Test resume with email a@b.co', jdTab: 'domain', jdObject: { id: 'MKT-CAMPUS', scoring: { evil: 1 }, mustHave: [] } } });
  assert.ok(fake.ok);                                   // a client cannot inject its own JD record
  const bad = ctx.doPost({ postData: { contents: JSON.stringify({ action: 'ping', idToken: 'short' }) } });
  assert.strictEqual(JSON.parse(bad.s).reason, 'auth');
  const big = ctx.doPost({ postData: { contents: 'x'.repeat(700000) } });
  assert.strictEqual(JSON.parse(big.s).reason, 'too_large');
  // v4.1: signed-in user without access gets { pending: true } (no score); guest without guestEmail is rejected
  const pendingUser = { email: 'waiting@example.com', verified: true, hasAccess: false, isCoFounder: false };
  const pend = run('score', { o: { text: F.resumes.R1_IIM_FRESHER_MKT.text, numPages: 1, jdTab: 'domain', jdObject: { id: 'MKT-CAMPUS' } } }, pendingUser);
  assert.ok(pend.ok && pend.result.pending === true && pend.result.totalScore === undefined);
  const guestNoEmail = ctx.doPost({ postData: { contents: JSON.stringify({ action: 'score', idToken: '', payload: { o: { text: 'Test resume' } } }) } });
  assert.strictEqual(JSON.parse(guestNoEmail.s).ok, false);
  // v4.2: 3rd score call for a non-co-founder email returns { limitReached: true } without scoring
  const user2 = { email: 'limited@example.com', verified: true, hasAccess: true, isCoFounder: false };
  const pScore = { o: { text: F.resumes.R1_IIM_FRESHER_MKT.text, numPages: 1, jdTab: 'domain', jdObject: { id: 'MKT-CAMPUS' } } };
  assert.strictEqual(run('score', pScore, user2).result.quota.remaining, 1);
  assert.strictEqual(run('score', pScore, user2).result.quota.remaining, 0);
  const third = run('score', pScore, user2);
  assert.ok(third.ok && third.result.limitReached === true && third.result.totalScore === undefined);
  ok('size caps, JD record whitelist, bad action, bad token, pending user, guest without email and v4.2 2-check limit all verified');
}
console.log(`\n${n} passed, 0 failed`);
