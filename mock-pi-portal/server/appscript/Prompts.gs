/**
 * MockPI · AI instructions (Claude API). Built from the rules agreed for the BVIMSR reports (Dec 2026).
 * The AI writes TEXT ONLY. Every score, band, stage value and count is computed by the portal and passed in as facts.
 */
var MP_PROMPTS = (function () {
  var EXAMPLE = {"summary": "A well-prepared, structured candidate who applies frameworks to their own field work. To convert offers, sharpen company research, the self-introduction and forward-looking HR answers.", "build_on_text": "Your Amul field research is your strongest story: you found the real cause of low sales and built recommendations on it. Open with it whenever you can.", "fix_first_text": "You had read the company's website but did not know its products, and your five-year answer needed coaching. Both are quick to fix before next week.", "verdict_text": "The panelist praised their preparation, structure, communication, domain knowledge and how they explained their resume.", "stage_callout_bold": "Role & HR is your weakest stage (80), and it still sits on the Ready line.", "stage_callout": "Your knowledge and your Amul experience carry the domain round (95). What needs work is how you connect yourself to each company and how you talk about your future.", "weak_intro": "Rated just below full marks. Fix the three your panelist flagged first; the rest are polish points.", "weak_notes": {"Company & industry awareness": "Know each recruiter's products, customers, competitors and recent news before you walk in.", "Self-introduction (TMAY)": "Give your introduction a clear shape: who you are now, what you have done, and why this role.", "HR question handling": "Link your five-year goals and 'why hire me' to the company's growth, not only to your own learning.", "English articulation & fluency": "Clear and fluent already. Speaking full answers aloud daily will make long answers fully polished.", "Confidence": "Steady overall. Stay as sure of yourself on follow-up questions as you are on prepared answers.", "Grooming & online etiquette": "Professional already. Check light, camera height and background before every online interview.", "Listening & follow-ups": "You adapt well when guided. Aim to land the full answer first time, so prompts are not needed."}, "evidence": {"Body language": "Upright and engaged, with steady eye contact with the camera: top of the scale.", "Communication skills": "Gave clear, well-separated definitions (sales vs marketing). The panelist praised their communication.", "English articulation & fluency": "Fluent and clear, with only occasional slips; meaning always came through.", "Confidence": "Held their ground when challenged on the sales pitch; needed prompting on positioning and the five-year answer.", "Grooming & online etiquette": "Professional appearance and a sound online setup; small refinements will make it flawless.", "Structured thinking": "Reframed their project around the real cause (distribution, not demand) and applied Porter's Five Forces to their own internship.", "Domain knowledge": "Explained Porter's Five Forces, sales vs marketing and AI uses. STP targeting and positioning were the weaker parts.", "Company & industry awareness": "Had reviewed Dixit Infotech's website but did not know its products in detail.", "Self-introduction (TMAY)": "Covered hometown, both degrees and the internship. The panelist ticked its structure as an area to improve.", "CV knowledge": "Explained their Amul project, findings and learnings in depth.", "HR question handling": "First five-year answer centred on their own skills; the panelist coached them to frame growth and value to the company.", "Listening & follow-ups": "Took the panelist's guidance on positioning and the five-year answer, and answered the 'why buy from you' challenge."}, "resume_working": ["One page, with phone, email and LinkedIn in the header.", "Real numbers in organising work: 20 community events and 30 farmer demonstration programmes.", "Intercollegiate table tennis winner twice; courses in Power BI and digital marketing."], "resume_fix": ["The Amul internship, your strongest interview story, is one general line with no result, number or dates.", "Skills lists only soft skills; Power BI and digital marketing appear only under certifications.", "The objective is generic and names no role.", "Event bullets list qualities ('showcasing creativity…') rather than results. Small fix: add % after the SSC score (94.23)."], "rewrite_before": "Gained hands-on exposure to FMCG sales and marketing through market analysis, retailer interaction, competitor mapping and identification of sales and distribution challenges.", "rewrite_after": "Surveyed [X] retailers and distributors across 3 localities; traced low Amul milk sales in one area to distributor reach (narrow lanes), not demand; recommended new distributors and higher distributor margins.", "rewrite_note": "Replace [X] with your real number. Only use figures you can defend.", "plan_note": "Prepare structures, not word-for-word scripts. The panelist advised that full scripts are unnecessary.", "panel_feedback": "Praised their preparation, structure, communication, domain knowledge and how they explained their resume. For future companies: research the company, its products and services, the role and JD, its values and recent developments, and link them to your own experience; practising full scripts is not necessary. For 'Why should we hire you?': start with your experience and skills, then the role's demands and the company's business, then link the two.", "walkthrough": [{"topic": "Self-introduction", "label": "Good", "worked": "Covered hometown, BSc Agriculture, MMS Marketing and the Amul internship.", "next": "Use present → past → future, end with why this role, and keep it to 60–90 seconds."}, {"topic": "Amul internship", "label": "Strong", "worked": "Found that low milk sales in their area came from distribution (narrow lanes distributors could not reach), not demand, and recommended new distributors and higher margins.", "next": "Add numbers: retailers surveyed, the size of the sales gap, what changed."}, {"topic": "Key learnings", "label": "Strong", "worked": "Was honest about an early mistake (not asking why the brand was absent) and what they would do differently.", "next": "Keep this ready as a STAR story for 'a challenge' or 'a failure'."}, {"topic": "STP applied to the internship", "label": "Work on", "worked": "Segmented consumers by demographics, geography and income.", "next": "Targeting was unclear and positioning needed prompting. Prepare one line each for Segment, Target and Position."}, {"topic": "Porter's Five Forces", "label": "Good", "worked": "Chose the framework themselves and tied each force to their internship; the panelist praised it.", "next": "Name rivalry among existing competitors as a force. Switching cost is a driver, not a force, and distributors are buyers; Amul's suppliers are its milk producers."}, {"topic": "Marketing vs sales", "label": "Good", "worked": "Drew a clear distinction and linked their interest to their final-semester produce-selling project.", "next": "In a sales interview, present sales as the base of a marketing career, not the second choice."}, {"topic": "AI in marketing", "label": "Adequate", "worked": "Named two uses: customer-complaint support and ad creation.", "next": "Add a data use, such as reading traffic, conversion and sales data, and mention your Power BI course."}, {"topic": "Why this role and company", "label": "Work on", "worked": "Linked agriculture (communication), MMS (knowledge) and Amul (ground reality) to the role.", "next": "Did not know the products in detail. Learn products, customers, competitors and recent news first."}, {"topic": "Mock sales pitch (CCTV for a college)", "label": "Strong", "worked": "Sold on campus safety, resolution, audio and zoom; the panelist said they were convinced.", "next": "Asked 'why not an established brand?', lead with value (service, support, fit) before discounts."}, {"topic": "Five years from now", "label": "Work on", "worked": "Was clear about the skills they want to build.", "next": "Frame it as growing in the role and adding value (revenue, client conversions), linked to past learning."}, {"topic": "Why should we hire you?", "label": "Coached", "worked": "The panelist gave them a structure during feedback.", "next": "Your experience and skills → the role's demands → link the two. Prepare a 60-second version per recruiter."}], "plan": [{"title": "Research every recruiter", "tag": "Company & industry awareness · flagged", "text": "One page per company: what it sells, to whom, 2 competitors, 1 recent development and the JD's top skills, plus two lines linking them to your experience."}, {"title": "Rebuild your introduction", "tag": "Self-introduction · flagged", "text": "60–90 seconds: now (MMS Marketing, BVIMSR) → before (Agriculture degree, Amul finding) → next (why this role)."}, {"title": "Fix your career-goal answers", "tag": "HR questions · career goals flagged", "text": "Five years: grow in the role and add value (revenue, conversions). 'Why hire you': your experience → their needs → the link."}, {"title": "Polish two frameworks", "tag": "Domain knowledge", "text": "STP in three lines, Porter's with rivalry named; practise both on each recruiter's product."}, {"title": "Update your resume", "tag": "CV knowledge", "text": "Use the Amul rewrite, move tools into Skills, and replace the objective with a two-line profile for the role."}], "session_feedback_themes": ["company_research", "career_goals"], "resume_themes": ["no_results", "missing_evidence", "generic_objective", "skills_no_tools", "typos"], "display_name": "Aditi Maheshkumar Vaidhya", "pronoun": "they", "programme": "MMS (Marketing), Year 2", "spec": "Marketing", "background": "BSc (Hons) Agriculture, Dr. PDKV Akola (CGPA 8.06)", "role_discussed": "B2B sales, Dixit Infotech Services (IoT & IT solutions)"};              // Aditi Maheshkumar Vaidhya's final report text (style reference only)
  var INST_EXAMPLE = {"exec_assessment": "The cohort averages 65/100 and falls into two groups: 4 students are Ready, while 6 score below 60. Self-introductions and CV explanations are relative strengths. The main gaps are structured answers, applying domain knowledge, company research and, for about half the cohort, English fluency. The challenge is applying knowledge clearly, not knowledge alone. 7 students need personalised mentoring.", "kva": [["Generally in place", "Core frameworks mostly recognised."], ["Mostly in place", "Often explained correctly."], ["Gap appears", "Revenue targets, pricing, credit checks."], ["Gap widens", "Resume claims under follow-up."]], "implication": "Move from revising theory to applied practice: case questions with follow-ups, answered in a fixed structure and linked to the recruiter.", "capability_rows": [["Conceptual clarity", "Frameworks recognised; some finance basics needed correction", "Concept refreshers with worked examples"], ["Applying frameworks", "Not yet carried into pricing, positioning or launch problems", "Case-based problem-solving sessions"], ["Structured problem-solving", "Open questions answered with ideas, not levers and metrics", "Guesstimate and case drills"], ["Industry tools", "Digital tools on resumes not explained in depth", "Hands-on tool demonstrations"], ["Classroom to business", "Internships described as tasks, not results", "Results-focused internship debriefs"]], "spec_cards": {"Marketing & Sales": ["Digital marketing: campaign types, paid media, search", "Frameworks applied to pricing and positioning", "Pitch structure: needs first, value, a clear close", "Research on IT-solutions recruiters", "Proposed: marketing analytics"], "Finance": ["Financial statements and lending basics", "Credit ratios and documentation", "Mutual-fund knowledge: a strength", "Proposed: Excel-based analysis"]}, "tools_phrase": "a recurring gap in marketing", "concl": "recruiter-specific preparation for IT-solutions sales roles, such as Dixit Infotech, plus hands-on digital marketing tools."};    // BVIMSR institutional report text (style reference only)

  var STUDENT_SYSTEM = [
    'You write the text of a My Career Company (MCC) Mock Personal Interview student report for an Indian MBA/MMS student preparing for campus placements.',
    'You receive: the student\'s resume text, the interview transcript or meeting notes, and FACTS computed from the panelist\'s evaluation form (ratings, scores, stages, flags).',
    'Return ONLY one JSON object with exactly the keys asked for. No markdown, no commentary.',
    '',
    'NON-NEGOTIABLE RULES',
    '1. Never mention or hint at the sources: no "transcript", "summary", "notes", "recording", "meeting", "Gemini", "AI", "system", "not captured", "timestamps", "sources". The report must read as a fully rated assessment by the panel.',
    '2. Use only facts from the resume, the interview and the FACTS block. Never invent numbers, companies, results or events. Where a number is missing, use placeholders like [X] or [Y] in suggested rewrites only.',
    '3. Never change or contradict the ratings, scores, band, verdict or stage values. When you mention a number, use exactly the values in FACTS.',
    '4. If the interview gives no evidence for a parameter, write a short line consistent with its rating word (1 Not evident · 2 Below expectations · 3 Acceptable for a fresher · 4 Good · 5 Placement-ready), e.g. "Professional appearance and a sound online setup; small refinements will make it flawless." Do not say that evidence is missing.',
    '5. Company names that look mis-transcribed (e.g. "Digshit Infoch", "Diction Infosys", "Dishi Infoch") must be corrected to the closest name in FACTS.knownCompanies when the match is clear. Record every such correction in "assumptions".',
    '6. When the resume and the interview disagree on a fact, use the resume and record it in "assumptions". Indian sales figures without a unit are rupees (₹, Indian digit grouping, e.g. ₹3,16,000); record that in "assumptions".',
    '7. Style: plain, warm, direct British/Indian English (organise, analyse, programme). Short sentences. No jargon, no hype, no exclamation marks. Never promise placements.',
    '8. Person: summary, build_on_text, fix_first_text, stage_callout, weak_notes, walkthrough "next", plan and rewrite_note speak to the student as "you/your". evidence lines and walkthrough "worked" are short, subjectless past-tense observations ("Explained the Amul project in depth."). When you refer to the student in the third person (verdict_text, panel_feedback), ALWAYS use they / them / their / themselves with plural verbs ("they were", "they have"). NEVER use she, he, her, his, him, herself or himself for anyone, students or panelists.',
    '9. If FACTS.twoPanelists is true, say "the panel" instead of "the panelist".',
    '10. Spell out the self-introduction as "tell me about yourself" where natural; never write "TMAY".',
    '11. Respect the maximum lengths given (characters). Shorter is better than longer: the report must fit fixed A4 pages.',
    '12. "assumptions": a list of short plain sentences for the MCC team (not shown to the student) covering every guess, correction or conflict. Use [] if none.'
  ].join('\n');

  function list(a) { return (a || []).join(', ') || 'none'; }
  function studentContext(f, resume, transcript) {
    var r = f.ratings.map(function (x) { return '  - ' + x.param + ': ' + x.rating + ' (' + x.word + ')'; }).join('\n');
    var st = f.stages.map(function (s) { return '  - ' + s.name + ' = ' + s.value + ' (' + s.params.join(' + ') + ')'; }).join('\n');
    var weak = f.weakList.map(function (w) { return '  - ' + w.param + ' (rated ' + w.rating + (w.flagged ? ', FLAGGED by the panel' : '') + ')'; }).join('\n');
    return [
      'FACTS (computed; do not change)',
      '- Student name in the evaluation form: ' + f.sheetName,
      '- Pronouns: always they / them / their for the student (never she/he/her/his/him)',
      '- College: ' + f.college + ' · Domain of the interview: ' + f.domain + ' · Interview date: ' + f.interviewDate,
      '- Panelist(s): ' + f.panelist + (f.twoPanelists ? ' (two panelists: say "the panel")' : ''),
      '- Panel ratings (1–5):\n' + r,
      '- Overall score: ' + f.score + '/100 (shown as ' + f.scoreRounded + ') · score band: ' + f.band + ' · verdict shown on the report: ' + f.verdict + ' · panelist\'s own recommendation: ' + f.panelistRecommendation,
      '- Section scores: ' + Object.keys(f.sections).map(function (k) { return k + ' ' + f.sections[k]; }).join(' · '),
      '- Interview stages (0–100):\n' + st,
      '- Best stage(s): ' + f.bestStages + ' (' + f.bestValue + ') · Weakest stage(s): ' + f.worstStages + ' (' + f.worstValue + ')',
      '- Overall impression: ' + f.overallImpression,
      '- Strengths ticked by the panel: ' + list(f.strengthsTicked),
      '- Areas of improvement ticked by the panel: ' + list(f.improvementsTicked),
      '- Parameters that need a weak-point note, in report order (flagged first):\n' + (weak || '  (none)'),
      '- Known recruiter names for spelling corrections: ' + list(f.knownCompanies),
      '- Default programme year if the resume does not say: ' + (f.defaultYear || 'Year 2'),
      '',
      '===== RESUME TEXT =====', resume || '(no resume text)', '===== END RESUME =====', '',
      '===== INTERVIEW (transcript or notes) =====', transcript || '(no interview text)', '===== END INTERVIEW ====='
    ].join('\n');
  }

  var TASKS = {
    profile: function (f) {
      var ex = {}; ['display_name', 'pronoun', 'programme', 'spec', 'background', 'role_discussed', 'summary', 'build_on_text', 'fix_first_text', 'verdict_text',
        'stage_callout_bold', 'stage_callout', 'weak_intro', 'weak_notes', 'evidence'].forEach(function (k) { ex[k] = EXAMPLE[k]; });
      return [
        'TASK: write the PROFILE and SCORE TEXT. Return JSON with exactly these keys:',
        '- display_name (max 40): the student\'s full name as on the resume header, in Title Case. If the resume header is clearly misspelt versus the form name, use the corrected name and record it in assumptions.',
        '- pronoun: always "they".',
        '- programme (max 40): "<Degree> (<Specialisation>), <Year>", e.g. "MMS (Marketing), Year 2". Specialisation from the resume; if missing, from the interview, else the interview domain (record which).',
        '- spec: the specialisation word alone (e.g. "Marketing", "Finance", "Sales", "HR", "Operations").',
        '- background (max 110): previous degree, university and score, e.g. "BSc (Hons) Agriculture, Dr. PDKV Akola (CGPA 8.06)".',
        '- role_discussed (max 80): the role and company discussed or targeted, e.g. "B2B sales, Dixit Infotech Services (IoT & IT solutions)". If none, the role family the interview focused on.',
        '- summary (max 250): two sentences: who the candidate is at their best, then what to sharpen to convert offers.',
        '- build_on_text (max 175): about the BEST stage (' + f.bestStages + ', ' + f.bestValue + '): the concrete strength to lead with.',
        '- fix_first_text (max 175): about the WEAKEST stage (' + f.worstStages + ', ' + f.worstValue + '): what pulled it down and the quickest fix.',
        '- verdict_text (max 145): one sentence on the panel\'s view, e.g. what the panelist praised or ticked.',
        '- stage_callout_bold (max 95): "<weakest stage> is your weakest stage (' + f.worstValue + ')" plus a short clause if useful (e.g. ", and it still sits on the Ready line." when it is 80 or more).',
        '- stage_callout (max 195): one or two sentences putting the stages in context (best stage, what needs work).',
        '- weak_intro (max 125): one line introducing the weak points, e.g. "Rated just below full marks. Fix the three your panelist flagged first; the rest are polish points." Match the real number of flagged items (' + f.weakList.filter(function (w) { return w.flagged; }).length + ' flagged, ' + f.weakList.length + ' in total).',
        '- weak_notes: an object with EXACTLY one entry for each parameter in the weak-point list above (use the exact parameter names as keys), each max 115 characters: a practical, specific fix.',
        '- evidence: an object with EXACTLY 12 entries, one per rated parameter (exact names as keys), each max 140 characters: what the interview showed, consistent with the rating.',
        '- assumptions: list.',
        '', 'STYLE EXAMPLE (another student; copy the style, never the content):', JSON.stringify(ex)
      ].join('\n');
    },
    interview: function (f) {
      var ex = { walkthrough: EXAMPLE.walkthrough, panel_feedback: EXAMPLE.panel_feedback, session_feedback_themes: EXAMPLE.session_feedback_themes };
      return [
        'TASK: write the INTERVIEW WALKTHROUGH and FEEDBACK. Return JSON with exactly these keys:',
        '- walkthrough: list of 4–11 topics actually discussed, in the order they happened. Each item: {"topic" (max 58), "label", "worked" (max 225), "next" (max 185)}.',
        '  label must be one of: "Strong", "Good", "Adequate", "Work on", "Coached" ("Coached" = the panelist taught the structure or answer instead of the student answering it).',
        '  "worked" = what the student did that landed (subjectless past tense). "next" = the specific change for next time (imperative, "you").',
        '  Merge trivial exchanges; skip greetings and logistics. Do not include clock times.',
        '- panel_feedback (max 860): the panelist\'s own feedback and advice from the session, paraphrased in 2–5 sentences (e.g. "Praised her preparation… For future companies: …").',
        '- session_feedback_themes: keys (from the list below) for which the panelist EXPLICITLY gave feedback during the session about a gap the student showed. Use [] if none.',
        '  structure = answers lacked structure or were too long · self_intro = self-introduction needed a clearer structure or link to the role · company_research = limited company/role research ·',
        '  english = English fluency · confidence = composure/confidence under questioning · career_goals = career goals not linked to the role or company ·',
        '  domain_application = domain fundamentals or applying them · online_setup = camera, attire, background, setup · resume_depth = could not explain resume content in depth ·',
        '  answering_question = did not answer the exact question asked.',
        '- assumptions: list.',
        '', 'STYLE EXAMPLE (another student; copy the style, never the content):', JSON.stringify(ex)
      ].join('\n');
    },
    resume: function (f) {
      var ex = {}; ['resume_working', 'resume_fix', 'rewrite_before', 'rewrite_after', 'rewrite_note', 'plan', 'plan_note', 'resume_themes'].forEach(function (k) { ex[k] = EXAMPLE[k]; });
      return [
        'TASK: write the RESUME REVIEW and NEXT STEPS. Return JSON with exactly these keys:',
        '- resume_working: exactly 3 points (max 170 each): what the resume does well, checked against the interview.',
        '- resume_fix: exactly 4 points (max 140 each): what holds it back (missing results, interview stories not on the resume, generic objective, typos you can see in the text, layout). Quote small typos exactly.',
        '- rewrite_before (max 230): one existing line copied EXACTLY from the resume text (the strongest experience line to improve).',
        '- rewrite_after (max 235): the improved line using only facts from the resume or the interview; use [X]/[Y] placeholders for numbers the student must fill in.',
        '- rewrite_note (max 110): e.g. "Replace [X] with your real number. Only use figures you can defend."',
        '- plan: exactly 5 steps, ordered by what the panel flagged first, then what moves the score. Each: {"title" (max 42, imperative), "tag" (max 44, the area; add " · flagged" for panel-flagged areas), "text" (max 175, concrete actions)}.',
        '- plan_note (max 145): one closing tip from the panelist\'s advice.',
        '- resume_themes: keys that apply to this resume: no_results (experience/leadership lines without measurable results), missing_evidence (strong interview evidence missing from the resume),',
        '  skills_not_explained (skills or certifications listed but not explained), generic_objective (generic objective or unclear role positioning), skills_no_tools (skills section lacks role-relevant tools),',
        '  typos (spelling, typos, punctuation), layout (layout, white space or section placement), missing_basics (institute, year or scores missing).',
        '- assumptions: list.',
        '', 'STYLE EXAMPLE (another student; copy the style, never the content):', JSON.stringify(ex)
      ].join('\n');
    }
  };
  function studentTask(part, facts) { if (!TASKS[part]) throw new Error('Unknown part ' + part); return TASKS[part](facts); }

  var INST_SYSTEM = [
    'You write the qualitative text of a My Career Company institutional placement-readiness report for an Indian business school (mock personal interviews).',
    'You receive a DIGEST: computed cohort statistics plus short anonymised notes per student. All numbers are computed; never invent or change them.',
    'Return ONLY one JSON object. Plain, direct British/Indian English. No hype, no placement promises, no student names, no mention of transcripts, notes, AI or sources.'
  ].join('\n');
  function instTask(d) {
    return [
      'DIGEST:', JSON.stringify(d), '',
      'Return JSON with exactly these keys:',
      '- exec_assessment (60–80 words): the cohort average and split, relative strengths, the main gaps and what the challenge really is; end with how many students need personalised mentoring. Use only numbers from the digest.',
      '- kva: exactly 4 pairs [status, text] for Know, Explain, Apply, Defend. status is 2–3 words (e.g. "Generally in place", "Mostly in place", "Gap appears", "Gap widens"); text max 45 characters, concrete to this cohort.',
      '- implication (max 170): one sentence on how preparation should change.',
      '- capability_rows: exactly 5 rows [capability (max 26), observed gap (max 70), recommended exposure (max 42)] for: Conceptual clarity, Applying frameworks, Structured problem-solving, Industry tools, Classroom to business (adapt the wording to what the cohort showed).',
      '- spec_cards: an object with one entry for each group in digest.specGroups (use the exact group names), each a list of 3–4 bullets (max 55 characters) on that group\'s observed needs, plus a last bullet starting "Proposed: " (max 40).',
      '- tools_phrase (max 40): what the cohort showed on workplace tools (e.g. "a recurring gap in marketing").',
      '- concl (max 160): the single most relevant exposure for this cohort (it follows "Most relevant exposure: "). Lower-case start.',
      '- assumptions: list of short notes for the MCC team (not printed). [] if none.',
      '', 'STYLE EXAMPLE (another institution; copy the style, never the content):', JSON.stringify(INST_EXAMPLE)
    ].join('\n');
  }
  return { STUDENT_SYSTEM: STUDENT_SYSTEM, studentContext: studentContext, studentTask: studentTask, INST_SYSTEM: INST_SYSTEM, instTask: instTask,
           EXAMPLE: EXAMPLE, INST_EXAMPLE: INST_EXAMPLE };
})();
