// node mock-pi-portal/test/test-core.cjs → scoring, cohort maths, file matching and rendering checks (no npm packages needed).
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const Core = require('../js/mockpi-core.js'), Render = require('../js/mockpi-render.js');
const sb = {}; vm.createContext(sb); vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'server', 'appscript', 'SeedData.gs'), 'utf8'), sb);
const SEED = sb.MP_SEED_REPORTS, INST = sb.MP_SEED_INST;
let pass = 0, fail = 0;
function ok(c, n, x) { if (c) pass++; else { fail++; console.log('FAIL  ' + n + (x !== undefined ? '  → ' + JSON.stringify(x).slice(0, 300) : '')); } }

// ---- 1. per-student scores and verdicts (values of the delivered BVIMSR reports)
const EXP = { 'Aditi Maheshkumar Vaidhya': [88.3, 'Ready'], 'Shivam Chandrakant Jangam': [80, 'Ready'], 'Dhisha Dhiraj Singh': [61.7, 'Nearly ready'],
  'Siddhant Sonawane': [53.3, 'Needs work'], 'Sakshi Bharat Yelmar': [51.7, 'Needs work'], 'Mansi Mahesh Rajput': [38.3, 'Needs work'], 'Mandar Pravin Buran': [98.3, 'Ready'],
  'Tejaswini Dhanaji Kharade': [70, 'Nearly ready'], 'Rajeshree Dadarao Rasekar': [95, 'Ready'], 'Rushikesh Tarte': [38.3, 'Needs work'], 'Harsha Pradip Agrawal': [40, 'Needs work'],
  'Nikita Vijay Sanap': [53.3, 'Needs work'], 'Yash Deepak Panaskar': [76.7, 'Nearly ready'] };
ok(SEED.length === 13, '13 seed reports');
SEED.forEach(r => {
  const v = Core.studentView(r), e = EXP[r.student.displayName];
  ok(e && v.facts.score === e[0] && v.verdict === e[1] && v.facts.band === e[1], r.student.displayName + ': score ' + e[0] + ', ' + e[1], [v.facts.score, v.verdict, v.facts.band]);
  ok(Core.validateNarrative(r.narrative, v.facts).ok, r.student.displayName + ': report text passes the checks');
});
const ad = Core.studentView(SEED[0]);
ok(Core.r0(ad.facts.sec.A * 20) === '88' && Core.r0(ad.facts.sec.B * 20) === '93' && Core.r0(ad.facts.sec.C * 20) === '85', 'Aditi section scores 88 / 93 / 85');
ok(ad.facts.bestNames === 'Domain & experience' && Core.r0(ad.facts.bv) === '95' && ad.facts.worstNames === 'Role & HR' && Core.r0(ad.facts.wv) === '80', 'Aditi stages: best Domain & experience 95, weakest Role & HR 80');
ok(JSON.stringify(ad.facts.flagged) === JSON.stringify(['Self-introduction (TMAY)', 'Company & industry awareness', 'HR question handling']), 'Aditi flagged areas mapped from the form', ad.facts.flagged);

// ---- 2. rules
const e1 = Core.evalFromRecord(SEED.find(r => r.student.displayName.startsWith('Shivam')));
ok(e1.rec === 'Nearly ready' && Core.finalVerdict(e1, 'band') === 'Ready' && Core.finalVerdict(e1, 'panelist') === 'Nearly ready', 'verdict rule: band vs panelist (Shivam)');
const swap = Core.resolveInterviewDate({ dateSheet: new Date(Date.UTC(2026, 5, 12)), timestamp: new Date(Date.UTC(2026, 11, 6, 23, 44)) });
ok(Core.ymd(swap.date) === '2026-12-06' && /day\/month swap/.test(swap.note), '12 June 2026 + timestamp 6 Dec → 6 December 2026');
ok(Core.ymd(Core.resolveInterviewDate({ dateSheet: new Date(Date.UTC(2026, 11, 6)), timestamp: new Date(Date.UTC(2026, 11, 6)) }).date) === '2026-12-06', 'normal date kept');
ok(SEED.every(r => !Core.GENDERED.test(JSON.stringify(r.narrative)) && r.student.pronoun === 'they'), 'all 13 stored reports use they/their (no he/she/his/her)');
const gv = Core.validateNarrative(Object.assign({}, SEED[0].narrative, { verdict_text: 'The panelist praised her.' }), Core.studentView(SEED[0]).facts);
ok(!gv.ok && /they \/ their/.test(gv.errors.join(' ')), 'a gendered word is reported as an error before saving');
ok(Core.pct(1, 8) === '12%' && Core.pct(3, 8) === '38%' && Core.fixed(3.25, 1) === '3.2' && Core.fixed(3.15, 1) === '3.1' && Core.fixed(2.675, 2) === '2.67' && Core.fixed(0.125, 2) === '0.12' && Core.fixed(64.5, 0) === '64' && Core.fixed(65.5, 0) === '66', 'Python-style rounding');

// ---- 3. cohort (BVIMSR institutional figures)
const C = Core.computeCohort(SEED.map(Core.cohortRow));
ok(Core.r0(C.avg) === '65' && Core.r0(C.med) === '62' && C.cnt['Ready'] === 4 && C.cnt['Nearly ready'] === 3 && C.cnt['Needs work'] === 6 && C.crit.length === 7, 'cohort: avg 65, median 62, 4/3/6, 7 critical');
ok(Core.r0(C.cat.A) === '65' && Core.r0(C.cat.B) === '61' && Core.r0(C.cat.C) === '68', 'pillars 65 / 61 / 68');
ok(['First impression', 'Communication', 'Domain & experience', 'Role & HR'].map(k => Core.r0(C.stg[k].avg)).join() === '65,67,64,65' && C.minst === 'Domain & experience' && C.stg['Domain & experience'].lo === 7, 'stages 65/67/64/65, weakest Domain & experience (7 below 60)');
ok(C.thm.map(k => C.themes[k].length).join() === '9,9,7,7,7,6,6,6,6', 'recurring challenges 9,9,7,7,7,6,6,6,6', C.thm.map(k => C.themes[k].length));
ok(C.pri.High.length === 7 && C.pri.Moderate.length === 2 && C.pri.Low.length === 4, 'priorities 7 / 2 / 4');
ok(C.resume.sub.no_results.length === 12 && C.resume.sub.missing_evidence.length === 8 && C.engN === 7 && C.commSet.length === 6, 'resume themes 12 and 8; English 7; communication 6');
ok(JSON.stringify(C.spec) === JSON.stringify({ Marketing: 9, Finance: 3, Sales: 1 }), 'specialisation mix 9 / 3 / 1');

// ---- 4. file matching (real BVIMSR file names)
const names = ['Aditi_Vaidhya_Resume.pdf', 'Aditi_Vaidhya.docx', 'RESUME_YASH.pdf', 'Yash_Deepak_Panaskar.docx', 'Tejaswini_Khaarade_Sample_Resume_BVIMSR_pdf_20261206_141237_0000.pdf',
  'Tejaswini_Kharade.docx', 'Rushikesh_Tarte_BVIMSR_CV.pdf', 'Rushikesh_Tarte.docx', 'College_Report.docx', 'Rahul_Sharma_Resume.pdf', 'Rahul_Verma_Transcript.docx'];
const studs = [{ sheetName: 'Aditi Vaidhya' }, { sheetName: 'Yash Deepak Panaskar' }, { sheetName: 'Tejaswini Kharade' }, { sheetName: 'Rushikesh Tarte' }, { sheetName: 'Rahul Sharma' }, { sheetName: 'Rahul Verma' }];
const m = Core.matchFiles(names.map(n => ({ name: n })), studs), who = n => { const x = m.find(y => y.file.name === n); return x.studentIndex < 0 ? null : studs[x.studentIndex].sheetName + '/' + x.kind; };
ok(who('Aditi_Vaidhya.docx') === 'Aditi Vaidhya/transcript' && who('RESUME_YASH.pdf') === 'Yash Deepak Panaskar/resume' && who('Tejaswini_Khaarade_Sample_Resume_BVIMSR_pdf_20261206_141237_0000.pdf') === 'Tejaswini Kharade/resume',
   'matching: no keyword, first name only, misspelt surname');
ok(who('Rushikesh_Tarte_BVIMSR_CV.pdf') === 'Rushikesh Tarte/resume' && who('College_Report.docx') === null && who('Rahul_Verma_Transcript.docx') === 'Rahul Verma/transcript', 'matching: CV, stray file, shared first name');

// ---- 5. rendering
const FONT = '';
const assets = { logoFull: 'data:image/png;base64,AA', logoMark: 'data:image/png;base64,AA' };
SEED.forEach(r => {
  const h = Render.studentReport(Core.studentView(r), assets, { fontHead: FONT });
  ok((h.match(/<section class="page/g) || []).length === 6 && h.indexOf(r.student.displayName) > 0 && !/undefined|NaN|\[object Object\]/.test(h), r.student.displayName + ': 6-page report renders cleanly');
});
const inst = Object.assign({}, INST.inst, { logo: 'data:image/png;base64,AA' });
const ih = Render.institutionalReport(C, inst, assets, { fontHead: FONT });
ok((ih.match(/<section class="page/g) || []).length === 8 && !/undefined|NaN|\[object Object\]|§/.test(ih), 'institutional report: 8 pages, renders cleanly');
['Fourteen students registered; Siddhesh Dinanath Kalwar was absent', '8 of 13 students give a good self-introduction', 'Domain & Experience is the weakest stage: 7 students are below 60',
 'Daily English and communication practice, structured-answer workshops, and mentors for the 7 high-priority students'].forEach(t => ok(ih.indexOf(t) > 0, 'institutional text: ' + t.slice(0, 50)));
const def = Render.institutionalReport(C, Object.assign({}, inst, { narrative: null }), assets, { fontHead: FONT });
ok((def.match(/<section class="page/g) || []).length === 8 && !/undefined|NaN/.test(def), 'institutional report with the standard (non-AI) text renders');
const big = []; for (let i = 0; i < 40; i++) big.push(Object.assign(Core.cohortRow(SEED[i % 13]), { name: 'Student ' + i }));
const bh = Render.institutionalReport(Core.computeCohort(big), Object.assign({}, inst, { registered: 40, absent: [] }), assets, { fontHead: FONT });
ok((bh.match(/<section class="page/g) || []).length === 10 && /\(continued\)/.test(bh) && />10<\/b><\/div><\/section>/.test(bh), 'a 40-student cohort adds a continuation page and numbers the pages to 10');
fs.writeFileSync(path.join(require('os').tmpdir(), 'mockpi_40.html'), Render.institutionalReport(Core.computeCohort(big), Object.assign({}, inst, { registered: 40, absent: [] }), assets));

console.log('\n' + pass + ' / ' + (pass + fail) + ' core checks passed');
process.exitCode = fail ? 1 : 0;
