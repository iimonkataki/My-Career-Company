// node mock-pi-portal/test/test-backend.cjs  → runs the real Apps Script files (MockPI.gs, Prompts.gs, SeedData.gs) against in-memory Google services.
'use strict';
const path = require('path');
const { createEnv, seedAi } = require('./mock-gas.cjs');
const Core = require(path.join(__dirname, '..', 'js', 'mockpi-core.js'));
let pass = 0, fail = 0;
function ok(cond, name, extra) { if (cond) { pass++; } else { fail++; console.log('FAIL  ' + name + (extra ? '  → ' + JSON.stringify(extra).slice(0, 300) : '')); } }
const TOK = { cf: 'tok-support', cf2: 'tok-ibon', mem: 'tok-member', str: 'tok-stranger' };
const tokens = { 'tok-support': 'support@mycareercompany.com', 'tok-ibon': 'ibonkataki@mycareercompany.com', 'tok-member': 'mentor.one@gmail.com', 'tok-stranger': 'random.person@gmail.com', 'tok-upam': 'upam.patra@gmail.com' };
const base = createEnv({ tokens });
const SEED = base.sandbox.MP_SEED_REPORTS, SEED_INST = base.sandbox.MP_SEED_INST;
const env = createEnv({ tokens, ai: seedAi(SEED, SEED_INST) });
const call = env.call;

// ---------- auth + access
ok(call('ping').ok === true, 'ping works without sign-in');
ok(call('whoami', {}, '').code === 'AUTH', 'no token is refused');
ok(call('whoami', {}, 'forged').code === 'AUTH', 'invalid token is refused');
let w = call('whoami', {}, TOK.cf);
ok(w.ok && w.isCoFounder && w.hasAccess && w.backend.ownerOk, 'support@ is a co-founder with access, backend runs as support@', w);
ok(call('whoami', {}, 'tok-upam').isCoFounder === true, 'upam.patra@gmail.com is a co-founder');
ok(call('whoami', {}, TOK.cf2).isCoFounder === true, 'ibonkataki@ is a co-founder');
const before = env.state.fetches.length; call('whoami', {}, TOK.cf);
ok(env.state.fetches.length === before, 'token check is cached (no second Firebase lookup)');
w = call('whoami', {}, TOK.str);
ok(w.ok && !w.hasAccess && !w.isCoFounder, 'stranger signs in but has no access');
ok(call('listReports', {}, TOK.str).code === 'NOACCESS', 'stranger cannot list reports');
ok(call('getReport', { reportId: 'x' }, TOK.str).code === 'NOACCESS', 'stranger cannot open a report');
ok(call('grantAccess', { email: 'a@b.com' }, TOK.str).code === 'NOACCESS', 'stranger cannot grant access');
ok(call('grantAccess', { email: 'not-an-email' }, TOK.cf).ok === false, 'invalid email is rejected');
let g = call('grantAccess', { email: 'Mentor.One@gmail.com', note: 'panelist' }, TOK.cf);
ok(g.ok && g.email === 'mentor.one@gmail.com', 'co-founder grants access (email lower-cased)', g);
ok(call('whoami', {}, TOK.mem).hasAccess === true, 'granted member now has access');
ok(call('listReports', {}, TOK.mem).ok === true, 'member can list reports');
ok(call('grantAccess', { email: 'x@y.com' }, TOK.mem).code === 'FORBIDDEN', 'member cannot grant access');
ok(call('listAccess', {}, TOK.mem).code === 'FORBIDDEN', 'member cannot see the access list');
const la = call('listAccess', {}, TOK.cf);
ok(la.ok && la.coFounders.length === 5 && la.members.some(m => m.email === 'mentor.one@gmail.com' && m.status === 'active' && m.grantedBy === 'support@mycareercompany.com'), 'access list shows the member and who granted it', la);
ok(call('revokeAccess', { email: 'ibonkataki@mycareercompany.com' }, TOK.cf).ok === false, 'co-founder access cannot be revoked');
ok(call('revokeAccess', { email: 'mentor.one@gmail.com' }, TOK.cf2).ok === true, 'another co-founder revokes the member');
ok(call('whoami', {}, TOK.mem).hasAccess === false && call('listReports', {}, TOK.mem).code === 'NOACCESS', 'revoked member loses access immediately');
ok(call('grantAccess', { email: 'mentor.one@gmail.com' }, TOK.cf).ok && call('whoami', {}, TOK.mem).hasAccess, 'access can be granted again');

// ---------- seed import + repository
const n = env.sandbox.MOCKPI_importSeed();
ok(n === 13, 'seed import loads 13 reports');
let lr = call('listReports', {}, TOK.cf);
ok(lr.ok && lr.reports.length === 13, '13 reports in the repository', lr.reports && lr.reports.length);
ok(call('listReports', { college: 'BVIMSR' }, TOK.cf).reports.length === 13 && call('listReports', { college: 'OTHER' }, TOK.cf).reports.length === 0, 'college filter works');
const aditi = lr.reports.find(r => r.student === 'Aditi Maheshkumar Vaidhya');
ok(aditi && aditi.score === 88.3 && aditi.verdict === 'Ready' && aditi.college === 'BVIMSR' && aditi.panelist === 'Ibon Tarun Kataki', 'index row: score, verdict, college, panelist', aditi);
const gr = call('getReport', { reportId: aditi.reportId }, TOK.mem);
ok(gr.ok && JSON.stringify(gr.record.narrative) === JSON.stringify(SEED[0].narrative), 'stored report text round-trips exactly');
env.sandbox.MOCKPI_importSeed();
ok(call('listReports', {}, TOK.cf).reports.length === 13, 're-running the seed import does not duplicate reports');
const dup = call('saveReport', { record: JSON.parse(JSON.stringify(SEED[1])), mode: 'new' }, TOK.cf);
ok(dup.ok === false && /already exists/.test(dup.error), 'saving a duplicate as new is refused', dup);
const upd = call('saveReport', { record: Object.assign(JSON.parse(JSON.stringify(SEED[1])), { status: 'review' }), html: '<html>x</html>' }, TOK.mem);
ok(upd.ok && upd.updated && upd.htmlFileId, 'member can update a report and attach the HTML copy', upd);
ok(call('getReportHtml', { reportId: SEED[1].id }, TOK.cf).html === '<html>x</html>', 'HTML copy is stored and returned');
ok(call('listReports', {}, TOK.cf).reports.find(r => r.reportId === SEED[1].id).status === 'review', 'status change is indexed');
ok(call('archiveReport', { reportId: SEED[2].id }, TOK.mem).code === 'FORBIDDEN', 'member cannot archive');
ok(call('archiveReport', { reportId: SEED[2].id }, TOK.cf).ok && call('listReports', {}, TOK.cf).reports.length === 12, 'co-founder archives a report (hidden from the list, file kept)');

// ---------- uploads + evaluations
const pdf = Buffer.from('%PDF-1.4 test file').toString('base64');
const up = call('uploadFile', { kind: 'resume', name: 'Aditi_Vaidhya_Resume.pdf', mimeType: 'application/pdf', base64: pdf, batchId: 'B1', college: 'BVIMSR' }, TOK.mem);
ok(up.ok && env.state.files[up.fileId] && env.state.files[up.fileId].content.toString() === '%PDF-1.4 test file', 'uploaded file is stored byte-for-byte', up);
const fld = env.state.folders[env.state.files[up.fileId].parent];
ok(fld.name === 'BVIMSR' && env.state.folders[fld.parent].name === 'B1' && env.state.folders[env.state.folders[fld.parent].parent].name === 'Inputs', 'uploads go to Inputs/<batch>/<college>');
ok(call('uploadFile', { kind: 'resume', name: 'big.pdf', base64: 'A'.repeat(15 * 1024 * 1024) }, TOK.cf).ok === false, 'files over the limit are refused');
const ev = [{ sheetName: 'Aditi Vaidhya', timestamp: '2026-12-06T14:04:00Z', college: 'BVIMSR', domain: 'Marketing', ratings: { a: 5 }, strengths: ['x'], improve: ['y'], rec: 'Ready' }];
ok(call('saveEvaluations', { rows: ev, source: 'f.xlsx' }, TOK.cf).saved === 1 && call('saveEvaluations', { rows: ev, source: 'f.xlsx' }, TOK.cf).skipped === 1, 'evaluation rows are stored once (duplicates skipped)');

// ---------- AI: student narrative
const rec = SEED[0], view = Core.studentView(rec), e = Core.evalFromRecord(rec);
const facts = Core.aiFacts(e, view.facts, { pronoun: 'she', panelist: view.panelist, date: view.date, knownCompanies: ['Dixit Infotech', 'Pioneer Infotech'] });
env.state.aiCalls.length = 0;
const ai = call('aiStudent', { facts, resumeText: 'RESUME TEXT', transcriptText: 'INTERVIEW TEXT' }, TOK.mem);
ok(ai.ok && env.state.aiCalls.length === 3, 'AI text is written in 3 parallel calls', { ok: ai.ok, err: ai.error, calls: env.state.aiCalls.length });
ok(env.state.aiCalls.every(c => c.model === 'claude-sonnet-5-5' && c.max_tokens === 8000 && /Never mention or hint at the sources/.test(c.system)), 'calls use the default model and the MCC rules');
ok(env.state.aiCalls.every(c => /Overall score: 88\.3\/100/.test(c.messages[0].content) && /RESUME TEXT/.test(c.messages[0].content) && /INTERVIEW TEXT/.test(c.messages[0].content)), 'each call gets the facts, resume and interview');
const merged = Object.assign({}, ai.narrative);
const val = Core.validateNarrative(merged, view.facts);
ok(val.ok, 'merged AI narrative passes the report checks', val.errors);
ok(merged.display_name === 'Aditi Maheshkumar Vaidhya' && merged.programme === 'MMS (Marketing), Year 2', 'profile fields returned');
// retry on 429, then success
let flip = 0; env.state.ai = body => (flip++ === 0 ? { httpError: 429, message: 'rate limit' } : seedAi(SEED, SEED_INST)(body));
env.state.aiCalls.length = 0;
const r2 = call('aiStudent', { facts, resumeText: 'R', transcriptText: 'T', parts: ['profile'] }, TOK.cf);
ok(r2.ok && env.state.aiCalls.length === 2, 'a rate-limited AI call is retried once', { ok: r2.ok, err: r2.error, calls: env.state.aiCalls.length });
env.state.ai = () => 'Sorry, I cannot do that.';
const r3 = call('aiStudent', { facts, parts: ['profile'] }, TOK.cf);
ok(r3.ok === false && /not JSON/.test(r3.error), 'a non-JSON AI reply gives a clear error', r3);
env.state.ai = seedAi(SEED, SEED_INST);
env.state.props.ANTHROPIC_API_KEY = undefined;
const r4 = call('aiStudent', { facts }, TOK.cf);
ok(r4.ok === false && /ANTHROPIC_API_KEY/.test(r4.error), 'missing AI key gives a setup message', r4);
env.state.props.ANTHROPIC_API_KEY = 'test-ai-key';
env.state.props.AI_MODEL = 'claude-haiku-5-5'; env.state.aiCalls.length = 0;
call('aiStudent', { facts, parts: ['resume'] }, TOK.cf);
ok(env.state.aiCalls[0].model === 'claude-haiku-5-5', 'AI_MODEL property switches the model');
delete env.state.props.AI_MODEL;

// ---------- institutional
const rows = SEED.map(Core.cohortRow), C = Core.computeCohort(rows);
const digest = Core.cohortDigest(C, rows, { code: 'BVIMSR' });
ok(digest.students === 13 && digest.averageScore === '65' && digest.specGroups.join() === 'Marketing & Sales,Finance' && !JSON.stringify(digest).match(/Aditi|Vaidhya|Sanap/), 'cohort digest is anonymised and correct', digest.specGroups);
const ia = call('aiInstitutional', { digest }, TOK.cf);
ok(ia.ok && ia.narrative.kva.length === 4 && ia.narrative.capability_rows.length === 5, 'institutional AI text returned', ia.error);
const si = call('saveInstitutional', { record: { college: 'BVIMSR', reportIds: SEED.map(r => r.id), inst: { code: 'BVIMSR', narrative: ia.narrative } }, html: '<html>inst</html>' }, TOK.mem);
ok(si.ok && si.instId, 'institutional report saved', si);
const li = call('listInstitutional', { college: 'BVIMSR' }, TOK.cf);
ok(li.ok && li.items.length === 2 && li.items.some(x => x.instId === si.instId && x.students === 13), 'institutional list (seed + new)', li.items && li.items.length);
ok(call('getInstitutionalHtml', { instId: si.instId }, TOK.cf).html === '<html>inst</html>', 'institutional HTML stored');
ok(call('getInstitutional', { instId: 'INST-BVIMSR-20261206' }, TOK.cf).record.reportIds.length === 13, 'seed institutional record has 13 report ids');
const gb = call('getReports', { reportIds: [SEED[0].id, SEED[5].id, 'nope'] }, TOK.mem);
ok(gb.ok && gb.records.length === 2 && gb.missing[0] === 'nope', 'batch fetch of reports (missing ids reported)', gb.missing);

// ---------- owner check + setup
const other = createEnv({ tokens, runAs: 'ibonkataki@mycareercompany.com', ai: seedAi(SEED, SEED_INST) });
const wo = other.call('whoami', {}, TOK.cf);
ok(wo.ok && wo.backend.ownerOk === false && wo.backend.runsAs === 'ibonkataki@mycareercompany.com', 'whoami reports the wrong owner');
const so = other.call('saveReport', { record: JSON.parse(JSON.stringify(SEED[0])) }, TOK.cf);
ok(so.ok === false && /support@mycareercompany.com/.test(so.error), 'saving is refused unless the backend runs as support@', so);
ok(other.call('listReports', {}, TOK.cf).ok === true, 'reading still works on a wrong owner (nothing written)');
const nokey = createEnv({ tokens, props: { FIREBASE_WEB_API_KEY: undefined } });
ok(/FIREBASE_WEB_API_KEY/.test(nokey.call('whoami', {}, TOK.cf).error || ''), 'missing Firebase key gives a setup message');
env.sandbox.MOCKPI_setup();
ok(env.state.logs.some(l => /Runs as: support@mycareercompany.com {2}✓/.test(l)), 'MOCKPI_setup reports the owner check');
const book = Object.values(env.state.books)[0];
ok(['Reports', 'Institutional', 'Evaluations', 'Access', 'Log'].every(t => book.sheets.some(s => s.name === t)) && !book.sheets.some(s => s.name === 'Sheet1'), 'index sheet has the 5 tabs');
ok(book.sheets.find(s => s.name === 'Log').rows.length > 5, 'actions are logged');
const root = Object.values(env.state.folders).find(f => f.name === 'MockPI Portal (private)');
ok(root && root.parent === 'root', 'everything lives under "MockPI Portal (private)" in support@ My Drive');

console.log('\n' + pass + ' / ' + (pass + fail) + ' backend checks passed');
process.exitCode = fail ? 1 : 0;
