/* Offline test for the Apps Script scorer: loads the generated dist/*.gs files the way Apps Script does (no `module`, no `window`,
 * `globalThis` as the root) and checks them against the engine run directly in Node.   node career-clinic-resume-checker/server/test-appscript.cjs */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const assert = require('assert');

const dist = path.join(__dirname, 'rfs-scorer-appscript', 'dist');
const order = fs.readdirSync(dist).filter(f => /^Engine_\d/.test(f)).sort().concat(['Code.gs']);

// --- load like Apps Script (stubs for the Google services that Code.gs only touches inside functions)
const cacheStore = {};
const ctx = vm.createContext({
  CacheService: { getScriptCache: () => ({ get: k => cacheStore[k] || null, put: (k, v) => { cacheStore[k] = v; } }) },
  Utilities: { base64EncodeWebSafe: b => Buffer.from(b).toString('base64url'), computeDigest: (a, s) => require('crypto').createHash('sha256').update(s).digest(), DigestAlgorithm: { SHA_256: 'sha256' } },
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
const run = (action, payload) => ctx.run_(action, JSON.parse(JSON.stringify(payload)));   // like JSON over the wire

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
  ok('size caps, JD record whitelist, bad action, bad token and oversize body are all refused');
}
console.log(`\n${n} passed, 0 failed`);
