/* MockPI core logic · v1.0
 * Pure functions shared by the browser portal and the Node tests (no DOM, no network).
 * A faithful port of the logic used for the 13 BVIMSR student reports and the BVIMSR institutional report (Dec 2026).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MockPICore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var VERSION = 'mockpi-core-1.0';

  // ---------------------------------------------------------------- constants (do not reorder: order drives tie-breaks)
  var PARAMS = [
    ['A', 'Body language'], ['A', 'Communication skills'], ['A', 'English articulation & fluency'],
    ['A', 'Confidence'], ['A', 'Grooming & online etiquette'], ['B', 'Structured thinking'],
    ['B', 'Domain knowledge'], ['B', 'Company & industry awareness'], ['C', 'Self-introduction (TMAY)'],
    ['C', 'CV knowledge'], ['C', 'HR question handling'], ['C', 'Listening & follow-ups']
  ].map(function (x) { return { sec: x[0], label: x[1] }; });
  var P = PARAMS.map(function (p) { return p.label; });
  var SEC = { A: 'Presentation & Communication', B: 'Thinking & Knowledge', C: 'Interview Handling' };
  var STAGES = [
    { name: 'First impression', sub: 'Opening minutes on camera', ps: ['Body language', 'Grooming & online etiquette', 'Confidence', 'Self-introduction (TMAY)'] },
    { name: 'Communication', sub: 'Throughout the interview', ps: ['Communication skills', 'English articulation & fluency'] },
    { name: 'Domain & experience', sub: 'Concepts, frameworks and your CV', ps: ['Structured thinking', 'Domain knowledge', 'CV knowledge', 'Listening & follow-ups'] },
    { name: 'Role & HR', sub: 'Why this company, career goals', ps: ['Company & industry awareness', 'HR question handling'] }
  ];
  var WORD = { 1: 'Not evident', 2: 'Below expectations', 3: 'Acceptable', 4: 'Good', 5: 'Placement-ready' };
  // Panel "Areas of improvement" option -> rating parameter (MCC mapping, agreed Dec 2026)
  var IMPROVE_MAP = {
    'Self-introduction structure': 'Self-introduction (TMAY)', 'Body language & eye contact': 'Body language',
    'Speaking pace & clarity': 'Communication skills', 'English fluency & grammar': 'English articulation & fluency',
    'Confidence & composure': 'Confidence', 'Structured answers': 'Structured thinking', 'Domain fundamentals': 'Domain knowledge',
    'Company & industry research': 'Company & industry awareness', 'CV depth & examples': 'CV knowledge',
    'Listening & answering to the point': 'Listening & follow-ups', 'Current affairs & business news': 'Company & industry awareness',
    'Online etiquette & setup': 'Grooming & online etiquette', 'Career goals clarity': 'HR question handling'
  };
  // Panel "Key strengths" option -> parameter (used only to break ties for "Strongest")
  var STRENGTH_MAP = {
    'Clear self-introduction': 'Self-introduction (TMAY)', 'Confident body language': 'Body language', 'Fluent communication': 'Communication skills',
    'Structured thinking': 'Structured thinking', 'Strong domain basics': 'Domain knowledge', 'Good company and industry awareness': 'Company & industry awareness',
    'Knows CV well': 'CV knowledge', 'Good listener': 'Listening & follow-ups', 'Professional online presence': 'Grooming & online etiquette',
    'Clear career goals': 'HR question handling'
  };
  var SHORT = {
    'Body language': 'Body language', 'Communication skills': 'Communication', 'English articulation & fluency': 'English fluency',
    'Confidence': 'Confidence', 'Grooming & online etiquette': 'Online setup', 'Structured thinking': 'Structured answers',
    'Domain knowledge': 'Domain fundamentals', 'Company & industry awareness': 'Company research', 'Self-introduction (TMAY)': 'Self-introduction',
    'CV knowledge': 'CV depth', 'HR question handling': 'HR answers', 'Listening & follow-ups': 'Listening'
  };
  // Recurring interview challenge themes (institutional page 4). key -> [label, parameter]
  var THEMES = {
    structure: ['Unstructured or overly long answers', 'Structured thinking'],
    self_intro: ['Self-introduction lacks structure or a link to the role', 'Self-introduction (TMAY)'],
    company_research: ['Limited company and role research', 'Company & industry awareness'],
    english: ['English fluency under interview conditions', 'English articulation & fluency'],
    confidence: ['Composure and confidence under questioning', 'Confidence'],
    career_goals: ['Career goals not linked to the role or company', 'HR question handling'],
    domain_application: ['Domain fundamentals and their application', 'Domain knowledge'],
    online_setup: ['Online setup and on-camera presence', 'Grooming & online etiquette'],
    resume_depth: ['Depth when explaining resume and experience', 'CV knowledge'],
    answering_question: ['Answering the exact question asked', 'Listening & follow-ups']
  };
  var THEME_KEYS = Object.keys(THEMES);
  // Resume development themes (institutional page 6)
  var RESUME_THEMES = {
    sub: [['no_results', 'Experience or leadership lines without measurable results'],
          ['missing_evidence', 'Strong interview evidence missing from the resume'],
          ['skills_not_explained', 'Skills or certifications listed but not explained'],
          ['generic_objective', 'Generic objective or unclear role positioning'],
          ['skills_no_tools', 'Skills section lacks role-relevant tools']],
    fmt: [['typos', 'Spelling, typos and punctuation'],
          ['layout', 'Layout, white space or section placement'],
          ['missing_basics', 'Missing basics (institute, year, scores)']]
  };
  var RESUME_THEME_KEYS = RESUME_THEMES.sub.concat(RESUME_THEMES.fmt).map(function (x) { return x[0]; });
  var LABELS = ['Strong', 'Good', 'Adequate', 'Work on', 'Coached'];
  var VERDICTS = ['Ready', 'Nearly ready', 'Needs work'];

  // ---------------------------------------------------------------- numbers (Python-compatible formatting)
  function sum(a) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i]; return s; }
  function mean(a) { return sum(a) / a.length; }
  function median(a) {
    var s = a.slice().sort(function (x, y) { return x - y; }), n = s.length;
    return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2;
  }
  // == Python f'{x:.{d}f}' / round(x, d): exact decimal value, ties (exact .5 only) to even; JS toFixed differs only on exact ties
  function fixed(x, d) {
    d = d || 0;
    var s = Math.abs(x).toFixed(Math.min(100, d + 60)), dot = s.indexOf('.'), tail = s.slice(dot + 1 + d);
    if (/^50*$/.test(tail)) {
      var head = s.slice(0, dot + 1 + d).replace('.', ''), digits = head.split('').map(Number);
      if (digits[digits.length - 1] % 2 === 1) { var i = digits.length - 1; while (i >= 0) { if (digits[i] === 9) { digits[i] = 0; i--; } else { digits[i]++; break; } } if (i < 0) digits.unshift(1); }
      var str = digits.join(''), out = d ? str.slice(0, str.length - d) + '.' + str.slice(str.length - d) : str;
      return (x < 0 && /[1-9]/.test(out) ? '-' : '') + out;
    }
    return x.toFixed(d);
  }
  function pyRound(x, d) { return parseFloat(fixed(x, d || 0)); }
  function r0(x) { return String(Math.round(x + 1e-9)); }                      // == int(round(x + 1e-9))
  function fmt(x) {                                                            // == build_report.fmt
    if (Math.abs(x - Math.round(x)) > 1e-9) return fixed(x, 1).replace(/0+$/, '').replace(/\.$/, '');
    return String(Math.round(x));
  }
  function pct(k, n) { return pyRound(100 * k / n, 0) + '%'; }                // == f'{round(100*k/N)}%'

  // ---------------------------------------------------------------- evaluation sheet parsing
  function norm(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }
  function findCol(headers, test) { for (var i = 0; i < headers.length; i++) if (test(norm(headers[i]).toLowerCase(), headers[i])) return i; return -1; }

  /** rows2d: array of arrays, first row = headers (as exported by Google Forms / the response Sheet).
   *  Returns { evals: [...], problems: [...] }. Dates may be Date objects or strings. */
  function parseEvaluationTable(rows2d, sourceName) {
    var problems = [], evals = [];
    if (!rows2d || !rows2d.length) return { evals: evals, problems: ['The Excel sheet is empty.'] };
    var h = rows2d[0].map(norm);
    var c = {
      ts: findCol(h, function (x) { return x === 'timestamp'; }),
      email: findCol(h, function (x) { return x === 'email address' || x === 'email'; }),
      name: findCol(h, function (x) { return x.indexOf('student name') === 0; }),
      college: findCol(h, function (x) { return x === 'college' || x.indexOf('college') === 0; }),
      domain: findCol(h, function (x) { return x === 'domain'; }),
      panelist: findCol(h, function (x) { return x.indexOf('panelist name') === 0; }),
      date: findCol(h, function (x) { return x.indexOf('interview date') === 0; }),
      oi: findCol(h, function (x) { return x.indexOf('overall impression') === 0; }),
      strengths: findCol(h, function (x) { return x.indexOf('key strengths') === 0; }),
      improve: findCol(h, function (x) { return x.indexOf('areas of improvement') === 0; }),
      rec: findCol(h, function (x) { return x.indexOf('panelist recommendation') === 0; })
    };
    var rc = {};
    P.forEach(function (p) {
      rc[p] = findCol(h, function (x, raw) { return norm(raw).slice(-(p.length + 2)) === '[' + p + ']'; });
      if (rc[p] < 0) problems.push('Column for "' + p + '" not found.');
    });
    ['name', 'college', 'domain', 'panelist', 'oi', 'improve', 'rec'].forEach(function (k) { if (c[k] < 0) problems.push('Column "' + k + '" not found.'); });
    if (problems.length) return { evals: evals, problems: problems };
    for (var i = 1; i < rows2d.length; i++) {
      var r = rows2d[i] || [];
      var name = norm(r[c.name]);
      if (!name) continue;
      var e = {
        source: sourceName || '', rowNumber: i + 1, sheetName: name,
        timestamp: c.ts >= 0 ? toDate(r[c.ts]) : null, email: c.email >= 0 ? norm(r[c.email]).toLowerCase() : '',
        college: norm(r[c.college]), domain: norm(r[c.domain]), panelistSheet: norm(r[c.panelist]),
        dateSheet: c.date >= 0 ? toDate(r[c.date]) : null, oiText: norm(r[c.oi]),
        strengths: splitList(c.strengths >= 0 ? r[c.strengths] : ''), improve: splitList(r[c.improve]), rec: norm(r[c.rec]),
        ratings: {}, rowProblems: []
      };
      P.forEach(function (p) {
        var v = parseInt(norm(r[rc[p]]), 10);
        if (!(v >= 1 && v <= 5)) e.rowProblems.push('Rating for "' + p + '" is missing or not 1–5.');
        e.ratings[p] = v;
      });
      e.oi = parseInt(e.oiText.charAt(0), 10);
      if (!(e.oi >= 1 && e.oi <= 5)) e.rowProblems.push('Overall impression is missing.');
      if (VERDICTS.indexOf(e.rec) < 0) e.rowProblems.push('Panelist recommendation "' + e.rec + '" is not Ready / Nearly ready / Needs work.');
      e.improve.forEach(function (x) { if (!IMPROVE_MAP[x]) e.rowProblems.push('Unknown improvement option "' + x + '".'); });
      evals.push(e);
    }
    return { evals: evals, problems: problems };
  }
  function splitList(v) { return norm(v).split(',').map(function (s) { return s.trim(); }).filter(Boolean); }
  function toDate(v) {
    if (v == null || v === '') return null;
    if (v instanceof Date) return isNaN(v) ? null : v;
    var s = norm(v), m;
    if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})/))) return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    if ((m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/))) return new Date(Date.UTC(+m[3], +m[2] - 1, +m[1]));   // DD/MM/YYYY (India)
    var d = new Date(s); return isNaN(d) ? null : d;
  }
  function ymd(d) { return d ? d.getUTCFullYear() + '-' + ('0' + (d.getUTCMonth() + 1)).slice(-2) + '-' + ('0' + d.getUTCDate()).slice(-2) : ''; }
  function dateOnlyUTC(d) { return d ? new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())) : null; }

  /** Interview date with the day/month-swap repair used for BVIMSR (12 June read as 6 December). */
  function resolveInterviewDate(e) {
    var d = dateOnlyUTC(e.dateSheet), ts = dateOnlyUTC(e.timestamp), note = '';
    if (d && ts) {
      var gap = Math.abs(d - ts) / 864e5;
      if (gap > 45 && d.getUTCDate() <= 12) {
        var sw = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCDate() - 1, d.getUTCMonth() + 1));
        if (Math.abs(sw - ts) / 864e5 <= 3) { note = 'Interview date ' + ymd(d) + ' looked like a day/month swap; used ' + ymd(sw) + ' (matches the form timestamp).'; d = sw; }
      }
    }
    if (!d && ts) { d = ts; note = 'No interview date in the sheet; used the form timestamp date.'; }
    return { date: d, note: note };
  }
  function titleIfUpper(s) { return s && s === s.toUpperCase() ? s.toLowerCase().replace(/\b[a-z]/g, function (m) { return m.toUpperCase(); }) : s; }

  // ---------------------------------------------------------------- per-student facts (== build_report.load + page logic)
  /** e: parsed evaluation; ov: overrides { verdict, panelist, twoPanelists, date } */
  function computeFacts(e, ov) {
    ov = ov || {};
    var R = {}; P.forEach(function (p) { R[p] = e.ratings[p]; });
    var vals = P.map(function (p) { return R[p]; });
    var tot = sum(vals), overall = tot / 12, score = pyRound(overall * 20, 1);
    var sec = {}; ['A', 'B', 'C'].forEach(function (k) {
      var ps = PARAMS.filter(function (x) { return x.sec === k; }).map(function (x) { return R[x.label]; });
      sec[k] = mean(ps);
    });
    var minR = Math.min.apply(null, vals);
    var band = (overall >= 4.0 && minR > 2) ? 'Ready' : (overall >= 3.0 ? 'Nearly ready' : 'Needs work');
    var stages = STAGES.map(function (s) { return { name: s.name, sub: s.sub, ps: s.ps, v: mean(s.ps.map(function (p) { return R[p]; })) * 20 }; });
    var sv = stages.map(function (s) { return s.v; }), bv = Math.max.apply(null, sv), wv = Math.min.apply(null, sv);
    var flaggedAll = [];
    e.improve.forEach(function (x) { var m = IMPROVE_MAP[x]; if (m && flaggedAll.indexOf(m) < 0) flaggedAll.push(m); });
    var flagged = flaggedAll.filter(function (p) { return R[p] < 5; });
    var others = P.filter(function (p) { return R[p] < 5 && flagged.indexOf(p) < 0; })
      .sort(function (a, b) { return (R[a] - R[b]) || (P.indexOf(a) - P.indexOf(b)); });
    var verdict = ov.verdict || e.rec;
    return {
      ratings: R, total: tot, overall: overall, score: score, sec: sec, band: band, minRating: minR,
      stages: stages, bv: bv, wv: wv,
      bestNames: stages.filter(function (s) { return s.v === bv; }).map(function (s) { return s.name; }).join(' · '),
      worstNames: stages.filter(function (s) { return s.v === wv; }).map(function (s) { return s.name; }).join(' · '),
      flaggedAll: flaggedAll, flagged: flagged, others: others, weakList: flagged.concat(others),
      verdict: verdict, verdictSheet: e.rec, low: P.filter(function (p) { return R[p] <= 2; })
    };
  }
  /** Verdict rule. 'band' = use the score-based band (MCC decision, Dec 2026: Shivam/Sakshi/Nikita changed to their band);
   *  'panelist' = keep the panelist's recommendation. */
  function finalVerdict(e, rule) {
    var f = computeFacts(e, {});
    return rule === 'panelist' ? e.rec : f.band;
  }

  // ---------------------------------------------------------------- file ↔ candidate matching (bulk upload)
  var STOP = ['resume', 'cv', 'transcript', 'transcripts', 'summary', 'notes', 'final', 'bvimsr', 'professional', 'ats', 'sample', 'pdf', 'docx',
    'doc', 'copy', 'updated', 'new', 'latest', 'mba', 'mms', 'pgdm', 'marketing', 'finance', 'sales', 'meeting', 'interview', 'mock', 'pi', 'report', 'of', 'the'];
  function tokens(s) {
    return String(s || '').toLowerCase().replace(/\.[a-z0-9]+$/, '').replace(/[^a-z]+/g, ' ').trim().split(' ')
      .filter(function (t) { return t.length >= 2 && STOP.indexOf(t) < 0; });
  }
  function lev(a, b) {
    var m = a.length, n = b.length, d = [], i, j;
    for (i = 0; i <= m; i++) { d[i] = [i]; } for (j = 0; j <= n; j++) d[0][j] = j;
    for (i = 1; i <= m; i++) for (j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[m][n];
  }
  function tokEq(a, b) { return a === b || (a.length >= 5 && b.length >= 5 && lev(a, b) <= 1); }
  function fileKind(filename) {
    var n = String(filename).toLowerCase();
    if (/transcript|summary|notes|meeting/.test(n)) return 'transcript';
    if (/(^|[^a-z])(resume|cv)([^a-z]|$)/.test(n) || /resume/.test(n)) return 'resume';
    return '';
  }
  /** Score a file name against a student name: 0 = no match, higher = better. */
  function nameScore(filename, studentName) {
    var ft = tokens(filename), st = tokens(studentName);
    if (!st.length || !ft.length) return 0;
    var hit = st.filter(function (t) { return ft.some(function (f) { return tokEq(f, t); }); });
    if (!hit.length) return 0;
    var first = tokEq.bind(null, st[0]), last = st[st.length - 1];
    var hasFirst = ft.some(function (f) { return tokEq(f, st[0]); }), hasLast = ft.some(function (f) { return tokEq(f, last); });
    return hit.length * 10 + (hasFirst ? 5 : 0) + (hasLast ? 5 : 0);
  }
  /** files: [{name}], students: [{sheetName}] -> [{file, kind, student|null, score, note}] */
  function matchFiles(files, students) {
    var out = files.map(function (f) {
      var scores = students.map(function (s, i) { return { i: i, s: nameScore(f.name, s.sheetName) }; })
        .filter(function (x) { return x.s > 0; }).sort(function (a, b) { return b.s - a.s; });
      var best = scores[0], note = '';
      if (!best) note = 'No candidate name found in the file name.';
      else if (scores[1] && scores[1].s === best.s) { note = 'Name matches more than one candidate: choose manually.'; best = null; }
      else if (best.s < 20) {
        // only a first name matched: accept only if that first name is unique in the sheet
        var st = tokens(students[best.i].sheetName)[0];
        var dup = students.filter(function (s) { return tokens(s.sheetName)[0] === st; }).length > 1;
        if (dup) { note = 'Only the first name matched and it is shared: choose manually.'; best = null; }
        else note = 'Matched on first name only: please check.';
      }
      return { file: f, kind: fileKind(f.name), studentIndex: best ? best.i : -1, score: best ? best.s : 0, note: note };
    });
    // files with no kind keyword: if the candidate already has a resume (keyword) → transcript, and vice versa
    out.forEach(function (m) {
      if (m.kind || m.studentIndex < 0) return;
      var sib = out.filter(function (o) { return o !== m && o.studentIndex === m.studentIndex; });
      var hasR = sib.some(function (o) { return o.kind === 'resume'; }), hasT = sib.some(function (o) { return o.kind === 'transcript'; });
      if (hasR && !hasT) { m.kind = 'transcript'; m.note = (m.note ? m.note + ' ' : '') + 'Treated as the transcript (no "transcript" in the name).'; }
      else if (hasT && !hasR) { m.kind = 'resume'; m.note = (m.note ? m.note + ' ' : '') + 'Treated as the resume (no "resume" in the name).'; }
      else if (/\.docx$/i.test(m.file.name)) { m.kind = 'transcript'; m.note = (m.note ? m.note + ' ' : '') + 'Assumed transcript (.docx without "resume" or "transcript" in the name).'; }
      else { m.kind = 'resume'; m.note = (m.note ? m.note + ' ' : '') + 'Assumed resume (.pdf without "resume" or "transcript" in the name).'; }
    });
    return out;
  }

  // ---------------------------------------------------------------- narrative schema + validation
  var LIMITS = {   // characters; based on the 13 BVIMSR reports (max seen + ~15%)
    display_name: 40, programme: 40, background: 110, role_discussed: 80, summary: 250, build_on_text: 175, fix_first_text: 175,
    verdict_text: 145, stage_callout_bold: 95, stage_callout: 195, weak_intro: 125, weak_note: 115, evidence: 140,
    wt_topic: 58, wt_worked: 225, wt_next: 185, resume_working: 170, resume_fix: 140, rewrite_before: 230, rewrite_after: 235,
    rewrite_note: 110, plan_title: 42, plan_tag: 44, plan_text: 175, plan_note: 145, panel_feedback: 860
  };
  /** Returns { ok, errors[], warnings[] } for a narrative against computed facts. */
  function validateNarrative(n, facts) {
    var errors = [], warnings = [];
    function str(k, lim) {
      var v = n[k];
      if (typeof v !== 'string' || !v.trim()) { errors.push('Missing text: ' + k); return; }
      if (lim && v.length > lim) warnings.push(k + ' is long (' + v.length + ' > ' + lim + ' characters); the page may need tighter text.');
      if (/transcript|meeting summary|recording|gemini|not captured|written summary|the summary|ai-generated|language model/i.test(v)) errors.push(k + ' mentions the source (transcript/summary/recording). Rewrite it.');
    }
    ['summary', 'build_on_text', 'fix_first_text', 'verdict_text', 'stage_callout_bold', 'stage_callout', 'weak_intro',
      'rewrite_before', 'rewrite_after', 'rewrite_note', 'plan_note', 'panel_feedback'].forEach(function (k) { str(k, LIMITS[k]); });
    var ev = n.evidence || {}, wn = n.weak_notes || {};
    P.forEach(function (p) {
      if (!ev[p]) errors.push('Missing evidence line for ' + p);
      else if (ev[p].length > LIMITS.evidence) warnings.push('Evidence for ' + p + ' is long.');
    });
    facts.weakList.forEach(function (p) { if (!wn[p]) errors.push('Missing weak-point note for ' + p); else if (wn[p].length > LIMITS.weak_note) warnings.push('Weak-point note for ' + p + ' is long.'); });
    Object.keys(wn).forEach(function (p) { if (facts.weakList.indexOf(p) < 0) warnings.push('Extra weak-point note for ' + p + ' (rated 5 or not flagged) will not be shown.'); });
    var SRC = /transcript|meeting summary|recording|gemini|not captured|written summary|ai-generated|language model/i;
    [].concat((n.walkthrough || []).map(function (w) { return w.topic + ' ' + w.worked + ' ' + w.next; }), n.resume_working || [], n.resume_fix || [], (n.plan || []).map(function (x) { return x.title + ' ' + x.text; }),
      Object.keys(n.evidence || {}).map(function (k) { return n.evidence[k]; }), Object.keys(n.weak_notes || {}).map(function (k) { return n.weak_notes[k]; }))
      .forEach(function (t) { if (SRC.test(t)) errors.push('Text mentions the source (transcript/recording): "' + String(t).slice(0, 60) + '…"'); });
    if (GENDERED.test(JSON.stringify(n))) errors.push('The text uses he/she/his/her: every candidate must be "they / their".');
    var wt = n.walkthrough || [];
    if (wt.length < 3 || wt.length > 12) errors.push('Walkthrough must have 3–12 topics (has ' + wt.length + ').');
    wt.forEach(function (w, i) {
      if (LABELS.indexOf(w.label) < 0) errors.push('Topic ' + (i + 1) + ' label "' + w.label + '" must be one of ' + LABELS.join(', '));
      ['topic', 'worked', 'next'].forEach(function (k) { if (!w[k]) errors.push('Topic ' + (i + 1) + ' missing ' + k); });
    });
    if (!Array.isArray(n.resume_working) || n.resume_working.length !== 3) errors.push('resume_working must have exactly 3 points.');
    if (!Array.isArray(n.resume_fix) || n.resume_fix.length !== 4) errors.push('resume_fix must have exactly 4 points.');
    if (!Array.isArray(n.plan) || n.plan.length !== 5) errors.push('plan must have exactly 5 steps.');
    (n.session_feedback_themes || []).forEach(function (k) { if (THEME_KEYS.indexOf(k) < 0) warnings.push('Unknown theme key ' + k); });
    (n.resume_themes || []).forEach(function (k) { if (RESUME_THEME_KEYS.indexOf(k) < 0) warnings.push('Unknown resume theme key ' + k); });
    // numbers in the stage call-out must be real stage values
    var allowed = facts.stages.map(function (s) { return r0(s.v); }).concat([r0(facts.score)]);
    ((n.stage_callout_bold || '') + ' ' + (n.stage_callout || '') + ' ' + (n.build_on_text || '') + ' ' + (n.fix_first_text || '')).replace(/\b\d{2,3}\b/g, function (x) {
      if (allowed.indexOf(x) < 0) warnings.push('Number ' + x + ' in the stage texts is not one of the computed stage scores (' + allowed.join(', ') + ').');
      return x;
    });
    return { ok: !errors.length, errors: errors, warnings: warnings };
  }

  // ---------------------------------------------------------------- institutional (cohort) statistics
  /** reports: [{ name, spec, facts (computeFacts), verdict, strengths[], flaggedAll[], session_feedback_themes[], resume_themes[], roleDiscussed }] */
  function computeCohort(reports) {
    var N = reports.length;
    if (!N) throw new Error('Select at least one report.');
    var scores = reports.map(function (r) { return r.facts.overall * 20; });      // unrounded, as in the BVIMSR build
    var C = { N: N, scores: scores, avg: mean(scores), med: median(scores), lo: Math.min.apply(null, scores), hi: Math.max.apply(null, scores) };
    C.cnt = { 'Ready': 0, 'Nearly ready': 0, 'Needs work': 0 };
    reports.forEach(function (r) { C.cnt[r.verdict] = (C.cnt[r.verdict] || 0) + 1; });
    C.crit = reports.filter(function (r) { return r.facts.low.length > 0; });
    C.pav = {}; C.plow = {}; C.pdist = {}; C.pflag = {}; C.p4 = {}; C.p5 = {};
    P.forEach(function (p) {
      var v = reports.map(function (r) { return r.facts.ratings[p]; });
      C.pav[p] = mean(v); C.plow[p] = v.filter(function (x) { return x <= 2; }).length;
      C.pdist[p] = [1, 2, 3, 4, 5].map(function (i) { return v.filter(function (x) { return x === i; }).length; });
      C.pflag[p] = reports.filter(function (r) { return r.flaggedAll.indexOf(p) >= 0; }).length;
      C.p4[p] = v.filter(function (x) { return x >= 4; }).length; C.p5[p] = v.filter(function (x) { return x === 5; }).length;
    });
    C.cat = {}; C.pilLow = {};
    ['A', 'B', 'C'].forEach(function (k) {
      var ps = PARAMS.filter(function (x) { return x.sec === k; }).map(function (x) { return x.label; });
      var all = []; reports.forEach(function (r) { ps.forEach(function (p) { all.push(r.facts.ratings[p]); }); });
      C.cat[k] = mean(all) * 20;
      C.pilLow[k] = reports.filter(function (r) { return r.facts.sec[k] * 20 < 60; }).length;
    });
    C.stg = {};
    STAGES.forEach(function (s) {
      var v = reports.map(function (r) { return r.facts.stages.filter(function (x) { return x.name === s.name; })[0].v; });
      C.stg[s.name] = { avg: mean(v), hi: v.filter(function (x) { return x >= 80; }).length, lo: v.filter(function (x) { return x < 60; }).length, ps: s.ps };
    });
    C.ranked = P.slice().sort(function (a, b) { return (C.pav[b] - C.pav[a]) || (P.indexOf(a) - P.indexOf(b)); });
    var order = STAGES.map(function (s) { return s.name; });
    C.minst = order.reduce(function (m, k) { return C.stg[k].avg < C.stg[m].avg ? k : m; }, order[0]);
    var sortedSt = order.slice().sort(function (a, b) { return (C.stg[a].avg - C.stg[b].avg) || (order.indexOf(a) - order.indexOf(b)); });
    C.second = sortedSt[1];
    C.spread = Math.max.apply(null, order.map(function (k) { return C.stg[k].avg; })) - Math.min.apply(null, order.map(function (k) { return C.stg[k].avg; }));
    // students: strongest, priority improvement, intervention priority
    C.students = reports.map(function (r) {
      var R = r.facts.ratings, mx = Math.max.apply(null, P.map(function (p) { return R[p]; }));
      var top = P.filter(function (p) { return R[p] === mx; });
      var ticked = r.strengths.map(function (s) { return STRENGTH_MAP[s]; }).filter(Boolean);
      var pick = ticked.filter(function (p) { return top.indexOf(p) >= 0; });
      var fl = r.flaggedAll.length ? r.flaggedAll : P.filter(function (p) { return R[p] < 5; });
      var mn = fl.length ? Math.min.apply(null, fl.map(function (p) { return R[p]; })) : null;
      var nlow = r.facts.low.length;
      var sc = r.facts.overall * 20, pri = (sc < 60 || nlow >= 3) ? 'High' : ((sc >= 80 && nlow === 0) ? 'Low' : 'Moderate');
      return { report: r, name: r.name, score: r.facts.overall * 20, sec: r.facts.sec, verdict: r.verdict,
        strongest: pick.length ? pick[0] : top[0], priorityImp: fl.filter(function (p) { return R[p] === mn; }), priority: pri };
    });
    C.pri = { High: [], Moderate: [], Low: [] };
    C.students.slice().sort(function (a, b) { return a.name < b.name ? -1 : a.name > b.name ? 1 : 0; })
      .forEach(function (s) { C.pri[s.priority].push(s); });
    // specialisation mix (order kept as first seen within Marketing, Finance, Sales, then others)
    C.spec = {};
    ['Marketing', 'Finance', 'Sales'].forEach(function (k) { var n = reports.filter(function (r) { return r.spec === k; }).length; if (n) C.spec[k] = n; });
    reports.forEach(function (r) { if (r.spec && C.spec[r.spec] == null) C.spec[r.spec] = reports.filter(function (x) { return x.spec === r.spec; }).length; });
    // recurring challenges: union of (a) rated <=2, (b) panel-flagged, (c) feedback given in the session
    C.themes = {};
    THEME_KEYS.forEach(function (k) {
      var p = THEMES[k][1];
      C.themes[k] = reports.filter(function (r) {
        return r.facts.ratings[p] <= 2 || r.flaggedAll.indexOf(p) >= 0 || (r.session_feedback_themes || []).indexOf(k) >= 0;
      }).map(function (r) { return r.name; });
    });
    var ordered = THEME_KEYS.slice().sort(function (a, b) {
      return (C.themes[b].length - C.themes[a].length) || (THEMES[a][0] < THEMES[b][0] ? -1 : THEMES[a][0] > THEMES[b][0] ? 1 : 0);
    }).filter(function (k) { return C.themes[k].length > 0; });
    var cut = ordered.length > 6 ? C.themes[ordered[5]].length : 0;
    C.thm = ordered.filter(function (k, i) { return i < 6 || C.themes[k].length === cut; });
    C.mxv = C.thm.length ? C.themes[C.thm[0]].length : 0;
    C.resume = { sub: {}, fmt: {} };
    RESUME_THEMES.sub.forEach(function (x) { C.resume.sub[x[0]] = reports.filter(function (r) { return (r.resume_themes || []).indexOf(x[0]) >= 0; }).map(function (r) { return r.name; }); });
    RESUME_THEMES.fmt.forEach(function (x) { C.resume.fmt[x[0]] = reports.filter(function (r) { return (r.resume_themes || []).indexOf(x[0]) >= 0; }).map(function (r) { return r.name; }); });
    C.commSet = reports.filter(function (r) { return r.facts.ratings['Communication skills'] <= 2 || r.flaggedAll.indexOf('Communication skills') >= 0; }).map(function (r) { return r.name; });
    C.engN = C.themes.english.length;
    return C;
  }



  // ---------------------------------------------------------------- gender-neutral wording (MCC rule, Dec 2026: every candidate is "they / them / their")
  var GENDERED = /\b(she|he|her|hers|his|him|herself|himself)\b/i;
  var OBJ_AFTER = '(?:to|about|for|and|or|if|that|the|a|an|how|what|why|where|whether|which|who|on|in|into|with|through|from|by|as|at|before|after|again|first|later|up|out|back|off|down|over|so|but|because|when|while|during|since|until|directly|clearly|politely|honestly|well|properly|more|less|too)';
  var V3 = { is: 'are', was: 'were', has: 'have', does: 'do', "isn't": "aren't", "wasn't": "weren't", "hasn't": "haven't", "doesn't": "don't", goes: 'go' };
  var VERBS = ['want', 'see', 'know', 'need', 'tr', 'plan', 'say', 'think', 'feel', 'work', 'like', 'get', 'make', 'take', 'try', 'stud', 'explain', 'describe', 'understand', 'believe', 'prefer', 'aim', 'hope',
    'use', 'show', 'seem', 'appear', 'lack', 'struggle', 'speak', 'answer', 'sound', 'look', 'come', 'give', 'keep', 'find', 'hold', 'bring', 'write', 'read', 'lead', 'manage', 'handle', 'sell',
    'focus', 'miss', 'rel', 'appl', 'carr', 'adapt', 'learn', 'enjoy', 'intend', 'wish', 'expect', 'remain', 'tend', 'love', 'own', 'run', 'serve', 'cover', 'mention', 'admit', 'agree', 'hesitate',
    'add', 'ask', 'build', 'consider', 'continue', 'deliver', 'enter', 'follow', 'join', 'mean', 'pitch', 'present', 'put', 'reach', 'see', 'start', 'stay', 'target', 'view', 'mix', 'fit', 'bring',
    'communicate', 'connect', 'link', 'prepare', 'practise', 'practice', 'research', 'check', 'identif', 'propose', 'offer', 'claim', 'list', 'name', 'cite', 'choose', 'pick', 'avoid', 'refer', 'deserve'];
  function v3fix(w) {
    var lw = w.toLowerCase();
    if (V3[lw]) return V3[lw];
    var base = null;
    if (/ies$/.test(lw) && VERBS.indexOf(lw.slice(0, -3)) >= 0) base = lw.slice(0, -3) + 'y';
    else if (/es$/.test(lw) && VERBS.indexOf(lw.slice(0, -2)) >= 0) base = lw.slice(0, -2);
    else if (/s$/.test(lw) && !/ss$/.test(lw) && VERBS.indexOf(lw.slice(0, -1)) >= 0) base = lw.slice(0, -1);
    return base;
  }
  /** Rewrites any she/he/her/his/him… as they/them/their/themselves, fixing the verb that follows ("she was" → "they were"). */
  function neutral(text) {
    if (typeof text !== 'string' || !GENDERED.test(text)) return text;
    var t = text;
    t = t.replace(/\b(she|he)'s been\b/g, "they've been").replace(/\b(She|He)'s been\b/g, "They've been");
    t = t.replace(/\b(she|he)'s\b/g, "they're").replace(/\b(She|He)'s\b/g, "They're");
    t = t.replace(/\b(she|he)'d\b/g, "they'd").replace(/\b(She|He)'d\b/g, "They'd").replace(/\b(she|he)'ll\b/g, "they'll").replace(/\b(She|He)'ll\b/g, "They'll");
    t = t.replace(/\b(herself|himself)\b/g, 'themselves').replace(/\b(Herself|Himself)\b/g, 'Themselves');
    t = t.replace(/\bhers\b/g, 'theirs');
    t = t.replace(/\bhis\b/g, 'their').replace(/\bHis\b/g, 'Their').replace(/\bhim\b/g, 'them').replace(/\bHim\b/g, 'Them');
    t = t.replace(/\b(gave|give|gives|told|tell|asked|ask|offered|taught|helped|advised|reminded|urged|encouraged|guided|thanked|wished|let|tasked|invited|allowed|coached|pushed)\s+her\b/g, '$1 them');
    t = t.replace(/\b(in|of|on|at|with|from|about|into|during|for|to|by|through|under|after|before|over|across|via|throughout|like|than)\s+her\s+(?!(?:to|and|or|that|if|how|what|why|where|whether|as)\b)(?=[a-z0-9])/gi, function (m, pr) { return pr + ' their '; });
    t = t.replace(new RegExp('\\bher\\b(?=\\s+' + OBJ_AFTER + '\\b|\\s*[.,;:!?)"”’]|\\s*$)', 'g'), 'them').replace(/\bher\b/g, 'their').replace(/\bHer\b/g, 'Their');
    t = t.replace(/\b(she|he)\b/g, 'they').replace(/\b(She|He)\b/g, 'They');
    // verb agreement: they (adverb)? verb-s → plural
    t = t.replace(/\b(they|They)((?:\s+(?:also|still|now|then|only|already|never|often|usually|clearly|really|actually|currently|mainly|mostly|sometimes|even|just|first))*)\s+([A-Za-z']+)\b/g, function (m, p, adv, w) {
      var f = v3fix(w); if (!f) return m;
      if (w.charAt(0) === w.charAt(0).toUpperCase()) f = f.charAt(0).toUpperCase() + f.slice(1);
      return p + adv + ' ' + f;
    });
    // second verb in the same clause: "they study daily and tries hard" → "and try hard"
    t = t.replace(/\b([Tt]hey\s+[a-z']+(?:\s+[a-z']+){0,5}?\s+(?:and|but|or)\s+)([a-z']+)\b/g, function (m, pre, w) { var f = v3fix(w); return f ? pre + f : m; });
    return t;
  }
  /** Applies neutral() to every string inside a narrative/profile object (returns a new object). */
  function neutralDeep(v) {
    if (typeof v === 'string') return neutral(v);
    if (Array.isArray(v)) return v.map(neutralDeep);
    if (v && typeof v === 'object') { var o = {}; Object.keys(v).forEach(function (k) { o[k] = neutralDeep(v[k]); }); return o; }
    return v;
  }

  // ---------------------------------------------------------------- report record → views (shared by portal + tests)
  /** Rebuilds the evaluation object (dates as Date) from a stored record. */
  function evalFromRecord(rec) {
    var e = JSON.parse(JSON.stringify(rec.eval));
    e.dateSheet = toDate(e.dateSheet); e.timestamp = toDate(e.timestamp); e.oi = parseInt(String(e.oiText).charAt(0), 10);
    e.sheetName = rec.student.sheetName;
    return e;
  }
  /** Everything the student renderer needs. */
  function studentView(rec) {
    var e = evalFromRecord(rec), ov = rec.overrides || {};
    var facts = computeFacts(e, { verdict: ov.verdict });
    var date = ov.date ? toDate(ov.date) : resolveInterviewDate(e).date;
    return {
      displayName: rec.student.displayName, programme: rec.student.programme, institute: rec.student.institute, background: rec.student.background,
      roleDiscussed: rec.student.roleDiscussed, domain: e.domain, panelist: ov.panelist || titleIfUpper(e.panelistSheet), twoPanelists: !!ov.twoPanelists,
      date: date, session: ov.session || 'Online · 30 minutes', strengths: e.strengths, improve: e.improve, oi: e.oi, oiText: e.oiText,
      verdict: ov.verdict || e.rec, facts: facts, n: neutralDeep(rec.narrative)
    };
  }
  /** Input row for computeCohort. */
  function cohortRow(rec) {
    var v = studentView(rec);
    return { name: v.displayName, spec: rec.student.spec, facts: v.facts, verdict: v.verdict, strengths: v.strengths, flaggedAll: v.facts.flaggedAll,
      session_feedback_themes: rec.narrative.session_feedback_themes || [], resume_themes: rec.narrative.resume_themes || [], roleDiscussed: rec.student.roleDiscussed, date: v.date, narrative: rec.narrative, id: rec.id };
  }


  /** The FACTS block sent to the AI for one student (numbers are final; the AI only writes text). */
  function aiFacts(e, facts, o) {
    o = o || {};
    var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    var d = o.date || resolveInterviewDate(e).date;
    return {
      sheetName: e.sheetName, pronoun: 'they', college: e.college, domain: e.domain,
      panelist: o.panelist || titleIfUpper(e.panelistSheet), twoPanelists: !!o.twoPanelists,
      interviewDate: d ? d.getUTCDate() + ' ' + MONTHS[d.getUTCMonth()] + ' ' + d.getUTCFullYear() : '',
      ratings: P.map(function (p) { return { param: p, rating: facts.ratings[p], word: WORD[facts.ratings[p]] }; }),
      score: fmt(facts.score), scoreRounded: r0(facts.score), band: facts.band, verdict: facts.verdict, panelistRecommendation: e.rec,
      sections: { 'Presentation & Communication': r0(facts.sec.A * 20), 'Thinking & Knowledge': r0(facts.sec.B * 20), 'Interview Handling': r0(facts.sec.C * 20) },
      stages: facts.stages.map(function (s) { return { name: s.name, value: r0(s.v), params: s.ps }; }),
      bestStages: facts.bestNames, bestValue: r0(facts.bv), worstStages: facts.worstNames, worstValue: r0(facts.wv),
      overallImpression: e.oiText, strengthsTicked: e.strengths, improvementsTicked: e.improve,
      weakList: facts.weakList.map(function (p) { return { param: p, rating: facts.ratings[p], flagged: facts.flagged.indexOf(p) >= 0 }; }),
      knownCompanies: o.knownCompanies || [], defaultYear: o.defaultYear || 'Year 2'
    };
  }
  /** Anonymised cohort digest for the institutional AI call. */
  function cohortDigest(C, rows, inst) {
    var groups = []; var ms = (C.spec.Marketing || 0) + (C.spec.Sales || 0);
    if (ms) groups.push('Marketing & Sales'); if (C.spec.Finance) groups.push('Finance');
    Object.keys(C.spec).forEach(function (k) { if (['Marketing', 'Sales', 'Finance'].indexOf(k) < 0) groups.push(k); });
    return {
      college: inst.code, students: C.N, averageScore: r0(C.avg), medianScore: r0(C.med), ready: C.cnt['Ready'], nearlyReady: C.cnt['Nearly ready'], needsWork: C.cnt['Needs work'],
      withRatingOf2OrBelow: C.crit.length, highPriorityStudents: C.pri.High.length,
      competencyAverages: C.ranked.map(function (p) { return { competency: p, average: fixed(C.pav[p], 2), ratedTwoOrBelow: C.plow[p], panelFlagged: C.pflag[p] }; }),
      pillars: { 'Presentation & Communication': r0(C.cat.A), 'Thinking & Knowledge': r0(C.cat.B), 'Interview Handling': r0(C.cat.C) },
      stages: STAGES.map(function (s) { return { stage: s.name, average: r0(C.stg[s.name].avg), below60: C.stg[s.name].lo }; }),
      recurringChallenges: C.thm.map(function (k) { return { theme: THEMES[k][0], students: C.themes[k].length }; }),
      specGroups: groups.slice(0, 2), englishSupportNeeded: C.engN,
      notes: rows.map(function (r) {
        var n = r.narrative || {};
        return { specialisation: r.spec, roleDiscussed: r.roleDiscussed,
          lowRated: r.facts.low, flagged: r.flaggedAll,
          interviewGaps: (n.walkthrough || []).filter(function (w) { return w.label === 'Work on' || w.label === 'Coached' || w.label === 'Adequate'; }).map(function (w) { return w.topic + ': ' + w.next; }).slice(0, 5),
          resumeFixes: (n.resume_fix || []).slice(0, 4), panelFeedback: String(n.panel_feedback || '').slice(0, 400) };
      })
    };
  }

  return {
    VERSION: VERSION, PARAMS: PARAMS, P: P, SEC: SEC, STAGES: STAGES, WORD: WORD, IMPROVE_MAP: IMPROVE_MAP, STRENGTH_MAP: STRENGTH_MAP,
    SHORT: SHORT, THEMES: THEMES, THEME_KEYS: THEME_KEYS, RESUME_THEMES: RESUME_THEMES, RESUME_THEME_KEYS: RESUME_THEME_KEYS,
    LABELS: LABELS, VERDICTS: VERDICTS, LIMITS: LIMITS,
    sum: sum, mean: mean, median: median, pyRound: pyRound, fixed: fixed, r0: r0, fmt: fmt, pct: pct,
    parseEvaluationTable: parseEvaluationTable, resolveInterviewDate: resolveInterviewDate, toDate: toDate, ymd: ymd, titleIfUpper: titleIfUpper,
    computeFacts: computeFacts, finalVerdict: finalVerdict,
    tokens: tokens, nameScore: nameScore, fileKind: fileKind, matchFiles: matchFiles,
    validateNarrative: validateNarrative, computeCohort: computeCohort, neutral: neutral, neutralDeep: neutralDeep, GENDERED: GENDERED,
    evalFromRecord: evalFromRecord, studentView: studentView, cohortRow: cohortRow, aiFacts: aiFacts, cohortDigest: cohortDigest
  };
});
