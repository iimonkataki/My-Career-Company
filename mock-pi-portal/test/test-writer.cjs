// node mock-pi-portal/test/test-writer.cjs → built-in writer checks on made-up students (4 note layouts), no real data.
'use strict';
const Core = require('../js/mockpi-core.js'), W = require('../js/mockpi-writer.js'), Render = require('../js/mockpi-render.js');
let pass = 0, fail = 0;
function ok(c, n, x) { if (c) pass++; else { fail++; console.log('FAIL  ' + n + (x !== undefined ? '  → ' + JSON.stringify(x).slice(0, 400) : '')); } }
const P = Core.P;
function ev(name, ratings, extra) {
  const e = Object.assign({ sheetName: name, college: 'TESTCOL', domain: 'Marketing', panelistSheet: 'Ravi Menon', oiText: '3 – Average', oi: 3, rec: 'Nearly ready',
    strengths: ['Good listener', 'Clear self-introduction'], improve: ['Structured answers', 'Company & industry research', 'English fluency & grammar'], ratings: {} }, extra || {});
  P.forEach((p, i) => { e.ratings[p] = ratings[i]; }); return e;
}
const RESUME = `PRIYA ANAND KULKARNI
Master of Management Studies (Marketing) | Management Student
Pune | 9876543210 | priya.k@example.com | linkedin.com/in/priyak
OBJECTIVE
To leverage my skills and contribute to organisational growth in a dynamic environment.
EDUCATION
• Master of Management Studies (MMS) – Marketing | Mumbai University | Pursuing
• BBA (Marketing) | Savitribai Phule Pune University | 2024 | CGPA: 8.1
• HSC | Maharashtra State Board | 2021 | 81%
INTERNSHIP EXPERIENCE
Marketing Intern | Sunrise Foods Pvt. Ltd. | 2 Months
• Gained exposure to retail marketing through store visits and competitor mapping.
• Conducted a survey of 120 retailers to understand shelf visibility gaps.
CERTIFICATIONS
• Digital Marketing
• Power BI
• Google Analytics
SKILLS
• Communication • Leadership • Team Building • Decision Making
POSITIONS OF RESPONSIBILITY
• Head, Marketing Club: organised 6 events with 400+ participants.`;
const LAYOUTS = {
  detailed: `Summary:
Priya Kulkarni – Detailed Summary (10:00–40:00)
1. Introduction 10:00–12:00
Priya introduced herself as an MMS Marketing student from Pune with a BBA.
2. Internship at Sunrise Foods 12:00–18:00
Priya surveyed 120 retailers and found that shelf visibility, not price, drove low sales.
Ravi praised her clear explanation of the findings.
3. Company research 18:00–22:00
She is shortlisted for a B2B sales role at Digshit Infoch. She had not read about the products.
Ravi advised researching the company, its products and competitors before the interview.
4. Five years 22:00–25:00
Her answer focused on her own learning. Ravi told her to link it to growing with the company.
5. Setup and resume upload 25:00–26:00
Ravi asked her to share the resume.`,
  quick: `QUICK NOTES
Meeting Dec 6, 2026 at 13:19 IST
Mock interviews reviewed candidate competencies via targeted questions.
Priya's internship and research
Priya completed a retail marketing internship at Sunrise Foods.
Priya identified shelf visibility as the main driver of low sales.
Interview preparation and feedback
Ravi Menon recommended structuring answers into clear levers.
Ravi Menon emphasized researching System Infotech Services Private Limited before the process.
[Priya] Research Companies: Study each recruiter's products and competitors.
[Priya] Practise English: Speak English daily with classmates.
You should review Gemini's notes to make sure they're accurate.
TRANSCRIPT
Ravi Menon: Hello Priya.
Priya: Hello sir.`,
  condensed: `Here's a condensed exchange between you (Ravi Menon) and Priya, in order:
00:44–01:26 You asked which company she was shortlisted for. She said Pioneer Infotek, for an inside sales role.
02:34–03:40 You asked her to explain the 4 Ps. She defined them and applied them to Amul.
05:00–06:10 You asked where she sees herself in five years. She said brand manager in FMCG. You told her to align it with the company.
07:00–07:30 You thanked her and wished her luck.`,
  thin: `Summary
- applied the 4 Ps framework to a product.
- Ravi recommended researching Acme Technologies business lines.`
};
const R1 = [4, 3, 3, 3, 4, 2, 3, 2, 4, 3, 3, 4];
const known = ['Dixit Infotech', 'Pioneer Infotech'];
Object.keys(LAYOUTS).forEach(k => {
  const e = ev('Priya Kulkarni', R1), f = Core.computeFacts(e, { verdict: Core.finalVerdict(e, 'band') });
  const w = W.write({ e, facts: f, resumeText: RESUME, transcriptText: LAYOUTS[k], panelist: 'Ravi Menon', twoPanelists: false, knownCompanies: known, defaultYear: 'Year 2' });
  const n = w.narrative, val = Core.validateNarrative(n, f), all = JSON.stringify(n);
  ok(val.ok, k + ': text passes the report checks', val.errors);
  ok(w.profile.display_name === 'Priya Anand Kulkarni' && w.profile.programme === 'MMS (Marketing), Year 2', k + ': name and programme from the resume', w.profile);
  ok(w.profile.background === 'BBA (Marketing), Savitribai Phule Pune University (CGPA 8.1)', k + ': background from the resume', w.profile.background);
  ok(!/Ravi|Menon/.test(n.walkthrough.map(x => x.worked + x.next).join(' ')) && !/Ravi|Menon/.test(n.panel_feedback), k + ': panelist name never printed (shown as "the panelist")', n.panel_feedback);
  ok(!/\bPriya\b/.test(n.walkthrough.map(x => x.worked).join(' ')), k + ': student name not repeated in the walkthrough');
  ok(!/gemini|transcript|recording/i.test(all), k + ': no mention of notes, transcript or recording');
  ok(n.weak_notes && f.weakList.every(p => n.weak_notes[p]), k + ': a weak-point note for every parameter below 5');
  ok(n.resume_working.length === 3 && n.resume_fix.length === 4 && n.plan.length === 5, k + ': 3 + 4 resume points and a 5-step plan');
  ok(/Gained exposure to retail marketing|Conducted a survey/.test(n.rewrite_before) && /\[X\]/.test(n.rewrite_after), k + ': rewrite uses a real resume line and [X] placeholders', [n.rewrite_before, n.rewrite_after]);
  ok(n.plan[0].tag.indexOf('flagged') > 0, k + ': plan starts with a panel-flagged area', n.plan[0]);
  const h = Render.studentReport({ displayName: w.profile.display_name, programme: w.profile.programme, institute: 'TESTCOL', background: w.profile.background, roleDiscussed: w.profile.role_discussed,
    domain: e.domain, panelist: 'Ravi Menon', twoPanelists: false, date: new Date(Date.UTC(2026, 11, 6)), session: 'Online · 30 minutes', strengths: e.strengths, improve: e.improve, oi: 3, oiText: e.oiText,
    verdict: f.verdict, facts: f, n }, { logoFull: '', logoMark: '' }, { fontHead: '' });
  ok((h.match(/<section class="page/g) || []).length === 6 && !/undefined|NaN|\[object Object\]/.test(h), k + ': renders a clean 6-page report');
  if (k === 'detailed') {
    ok(w.profile.role_discussed === 'B2B sales, Dixit Infotech' && w.assumptions.some(a => /Digshit Infoch.*Dixit Infotech/.test(a)), 'detailed: "Digshit Infoch" corrected to Dixit Infotech and listed', [w.profile.role_discussed, w.assumptions]);
    ok(n.walkthrough.length === 4 && !n.walkthrough.some(x => /setup|upload/i.test(x.topic)), 'detailed: 4 topics, setup/upload skipped', n.walkthrough.map(x => x.topic));
    ok(/^Surveyed 120 retailers/.test(n.walkthrough[1].worked) && ['Strong', 'Good'].indexOf(n.walkthrough[1].label) >= 0, 'detailed: praised internship topic is subjectless and labelled well', n.walkthrough[1]);
    ok(/^Research(ing)? the company/i.test(n.walkthrough[2].next) && n.walkthrough[2].label === 'Work on', 'detailed: panel advice becomes the "next time" line', n.walkthrough[2]);
    ok(n.session_feedback_themes.indexOf('company_research') >= 0 && n.session_feedback_themes.indexOf('career_goals') >= 0, 'detailed: session feedback themes detected', n.session_feedback_themes);
    ok(w.profile.pronoun === 'they' && !Core.GENDERED.test(JSON.stringify(n)), 'detailed: no he/she/his/her anywhere (notes say "she"/"her")');
  }
  if (k === 'quick') {
    ok(w.assumptions.some(a => /System Infotech Services Private Limited.*Dixit Infotech Services Private Limited/.test(a)), 'quick: "System Infotech Services Private Limited" read as Dixit (same legal-name pattern) and listed', w.assumptions);
    ok(!/Hello sir/.test(JSON.stringify(n)), 'quick: the raw transcript below the notes is ignored');
    ok(/Study each recruiter's products and competitors/.test(n.panel_feedback) && n.session_feedback_themes.indexOf('english') >= 0, 'quick: action items feed the panel feedback and themes', n.panel_feedback);
  }
  if (k === 'condensed') {
    ok(w.profile.role_discussed === 'Inside sales, Pioneer Infotech' && w.assumptions.some(a => /Pioneer Infotek.*Pioneer Infotech/.test(a)), 'condensed: "Pioneer Infotek" corrected to Pioneer Infotech', [w.profile.role_discussed, w.assumptions]);
    ok(n.walkthrough.map(x => x.topic).join('|') === 'Which company you were shortlisted for|Explain the 4 Ps|Where you see yourself in five years', 'condensed: question topics in "you" form; closing small talk skipped', n.walkthrough.map(x => x.topic));
    ok(/^Align it with the company/.test(n.walkthrough[2].next), 'condensed: "You told her to…" becomes the next-time advice', n.walkthrough[2]);
  }
  if (k === 'thin') {
    ok(w.assumptions.some(a => /Acme Technologies.*kept as written/.test(a)), 'thin: an unknown company is kept and flagged, not guessed', w.assumptions);
    ok(n.walkthrough.length >= 3 && w.assumptions.some(a => /few topics/.test(a)), 'thin: walkthrough completed from ratings, and flagged');
  }
});
// pronoun guess and resume name correction
const e2 = ev('Harsh Patil', R1, { strengths: [], improve: ['Domain fundamentals'] }), f2 = Core.computeFacts(e2, {});
const w2 = W.write({ e: e2, facts: f2, resumeText: 'ARSH VIJAY PATIL\nMBA (Finance)\nEDUCATION\nB.Com | Pune University | 2024 | 72%', transcriptText: 'Summary\n1. Introduction\nHarsh described his B.Com and his interest in credit.', panelist: 'Ravi Menon', knownCompanies: known });
ok(w2.profile.display_name === 'Harsh Vijay Patil' && w2.assumptions.some(a => /ARSH VIJAY PATIL/.test(a)), 'misspelt resume header corrected from the form name and listed', [w2.profile.display_name, w2.assumptions]);
ok(w2.profile.pronoun === 'they' && !w2.assumptions.some(a => /Pronoun/.test(a)) && w2.profile.programme === 'MBA (Finance), Year 2' && w2.profile.background === 'B.Com, Pune University (72%)', 'neutral pronoun (no guess needed), MBA programme and background', w2.profile);
ok(Core.validateNarrative(w2.narrative, f2).ok, 'very short notes still give a valid report');
ok(Core.neutral('She said she wouldn\'t repeat her mistake; Ibon advised her to research. He studies daily and tries hard.') === 'They said they wouldn\'t repeat their mistake; Ibon advised them to research. They study daily and try hard.', 'gendered sentences become they/their with matching verbs');
ok(W.imperative('framing it as growing') === 'Frame it as growing' && W.imperative('that she should practise daily') === 'Practise daily', 'advice is turned into an instruction');
ok(W.jaroWinkler('Digshit', 'Dixit') > 0.72 && W.jaroWinkler('System', 'Pioneer') < 0.72, 'name similarity measure');
console.log('\n' + pass + ' / ' + (pass + fail) + ' writer checks passed');
process.exitCode = fail ? 1 : 0;
