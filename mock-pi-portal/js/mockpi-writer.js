/* MockPI built-in writer · v1.0
 * Writes every text part of the student report from the evaluation form, the resume text and the interview notes/transcript,
 * using fixed rules and MCC wording (no AI, no internet). Every guess is listed in `assumptions` for the review screen.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./mockpi-core.js'));
  else root.MockPIWriter = factory(root.MockPICore);
})(typeof self !== 'undefined' ? self : this, function (Core) {
  'use strict';
  var P = Core.P, WORD = Core.WORD;

  // ================================================================ small text helpers
  function clean(s) { return String(s || '').replace(/\u00a0/g, ' ').replace(/[ \t]+/g, ' ').trim(); }
  function cap(s) { s = clean(s); return s.charAt(0).toUpperCase() + s.slice(1); }
  function endDot(s) { s = clean(s).replace(/[\s,;:–-]+$/, ''); return /[.!?]$/.test(s) ? s : s + '.'; }
  function clip(s, n) {
    s = clean(s); if (s.length <= n) return s;
    var cut = s.slice(0, n - 1), i = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('; '), cut.lastIndexOf(', '));
    if (i > n * 0.55) return endDot(cut.slice(0, i));
    i = cut.lastIndexOf(' '); return endDot(cut.slice(0, i > 0 ? i : n - 1));
  }
  function stripTimes(s) {
    return clean(String(s || '').replace(/\(?\b\d{1,2}:\d{2}(?::\d{2})?\s*[–-]\s*\d{1,2}:\d{2}(?::\d{2})?\b\)?/g, '').replace(/\(\d{1,2}:\d{2}(?::\d{2})?\)/g, '')
      .replace(/\b\d{1,2}:\d{2}(?::\d{2})?\b/g, '').replace(/\s+([,.;])/g, '$1').replace(/,\s*,/g, ',').replace(/[,\s]+$/, ''));
  }
  function sentences(s) { return clean(s).split(/(?<=[.!?])\s+(?=[A-Z\[(“"])/).map(clean).filter(Boolean); }
  function lc(s) { return String(s || '').toLowerCase(); }
  function words(s) { return lc(s).replace(/[^a-z0-9₹%]+/g, ' ').trim().split(' ').filter(Boolean); }
  function joinAnd(a) { a = a.filter(Boolean); return a.length <= 1 ? (a[0] || '') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
  function lev(a, b) { var m = a.length, n = b.length, d = [], i, j; for (i = 0; i <= m; i++) d[i] = [i]; for (j = 0; j <= n; j++) d[0][j] = j;
    for (i = 1; i <= m; i++) for (j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[m][n]; }
  function jaroWinkler(a, b) {
    a = lc(a); b = lc(b); if (!a || !b) return 0; if (a === b) return 1;
    var md = Math.max(0, Math.floor(Math.max(a.length, b.length) / 2) - 1), am = [], bm = [], m = 0, t = 0, k = 0, i, j;
    for (i = 0; i < a.length; i++) for (j = Math.max(0, i - md); j < Math.min(b.length, i + md + 1); j++) if (!bm[j] && a[i] === b[j]) { am[i] = bm[j] = true; m++; break; }
    if (!m) return 0;
    for (i = 0; i < a.length; i++) if (am[i]) { while (!bm[k]) k++; if (a[i] !== b[k]) t++; k++; }
    var jaro = (m / a.length + m / b.length + (m - t / 2) / m) / 3, l = 0;
    while (l < 4 && a[l] === b[l]) l++;
    return jaro + l * 0.1 * (1 - jaro);
  }
  var ING = { framing: 'frame', practicing: 'practise', practising: 'practise', preparing: 'prepare', using: 'use', making: 'make', taking: 'take', writing: 'write', improving: 'improve',
    structuring: 'structure', sharing: 'share', giving: 'give', having: 'have', leading: 'lead', speaking: 'speak', asking: 'ask', researching: 'research', reading: 'read',
    linking: 'link', adding: 'add', including: 'include', quantifying: 'quantify', studying: 'study', pausing: 'pause', participating: 'participate', explaining: 'explain',
    focusing: 'focus', keeping: 'keep', building: 'build', drafting: 'draft', noting: 'note', removing: 'remove', updating: 'update', optimizing: 'optimise', optimising: 'optimise',
    incorporating: 'incorporate', reviewing: 'review', choosing: 'choose', picking: 'pick', aligning: 'align', connecting: 'connect', starting: 'start', exploring: 'explore',
    maintaining: 'maintain', wearing: 'wear', sitting: 'sit', getting: 'get', planning: 'plan', stating: 'state', avoiding: 'avoid', learning: 'learn', bringing: 'bring', showing: 'show' };
  function imperative(s) {
    s = clean(s).replace(/^(that\s+)?(she|he|they|you|the candidate)\s+(should|must|needs? to|ought to|could)\s+/i, '').replace(/^(to\s+)/i, '');
    var w = s.split(' '), f = lc(w[0]);
    if (ING[f]) w[0] = ING[f]; else if (/ing$/.test(f) && f.length > 5) w[0] = f.replace(/ing$/, '');
    return cap(w.join(' '));
  }

  // ================================================================ names, people and companies
  function nameTokens(s) { return words(s).filter(function (t) { return t.length > 1; }); }
  /** Replace company names that look mis-heard with the closest known recruiter name (MCC rule: best clear match, every change listed). */
  function normaliseCompanies(text, known, notes) {
    known = known || [];
    var seen = {};
    return String(text || '').replace(/\b([A-Z][A-Za-z]{2,}(?:\s[A-Z][A-Za-z]{2,})?)\s+(Info\s?tech|Infotech|Infoch|Info\s?ch|Infosys|Infotek|Infocom|Technologies(?:\s+Infoch)?)(\s+Services\s+Private\s+Limited|\s+Services)?\b/g,
      function (all, head, suffix, legal) {
        var best = null, bs = 0;
        known.forEach(function (k) { var kh = k.split(' ')[0]; var s = jaroWinkler(head.split(' ')[0], kh); if (s > bs) { bs = s; best = k; } });
        var target = null, why = '';
        if (best && bs >= 0.72) { target = best; why = 'sounds like'; }
        else if (legal && /Services\s+Private\s+Limited/.test(legal)) {
          var dx = known.filter(function (k) { return /^Dixit/i.test(k); })[0];
          if (dx) { target = dx; why = 'same legal name pattern as'; }
        }
        if (!target) { if (!seen[all]) { notes.push('Company name "' + clean(all) + '" kept as written; check the spelling.'); seen[all] = 1; } return all; }
        var out = target + (legal && /Private Limited/.test(legal) ? ' Services Private Limited' : (legal ? ' Services' : ''));
        if (lc(all) !== lc(out) && !seen[all]) { notes.push('Company name "' + clean(all) + '" read as "' + out + '" (' + why + ' ' + target + ').'); seen[all] = 1; }
        return out;
      });
  }

  // ================================================================ interview notes → topics
  var SOURCE_WORDS = /gemini|transcript|recording|meeting notes|notes tab|take a short survey|chatgpt-generated/i;
  var SKIP_LINE = /^(summary:?|quick notes|full notes|details|next steps|suggested next steps|notes|meeting records.*|please rate.*|you should review gemini.*|how is the quality.*|visit the help center.*|a summary wasn't produced.*|if the meeting was transcribed.*|meeting .*\d{4}.*|[a-z]{3} \d{1,2}, \d{4}|here's a condensed.*|.*detailed summary.*|summary of the .*interview.*|attachments.*)$/i;
  function cutTranscript(text) {
    var L = String(text || '').split('\n'), out = [];
    for (var i = 0; i < L.length; i++) {
      var l = clean(L[i]);
      if (/^TRANSCRIPT$/i.test(l) || /- Transcript$/.test(l) || /^Transcription ended/i.test(l)) break;
      if (/^You should review Gemini/i.test(l)) break;
      out.push(l);
    }
    // If what remains is mostly "Speaker: words" lines, it is a raw transcript with no notes.
    var spk = out.filter(function (l) { return /^[A-Z][A-Za-z .]{1,40}: \S/.test(l) && l.length < 400; }).length;
    return { lines: out, raw: spk > 20 && spk > out.length * 0.5 };
  }
  function parseNotes(text, people) {
    var cut = cutTranscript(text), L = cut.lines, topics = [], actions = [], cur = null, seenTxt = {};
    function add(title, line) {
      var t = stripTimes(line); if (!t || t.length < 12 || seenTxt[t] || SOURCE_WORDS.test(t)) return; seenTxt[t] = 1;
      if (!cur || (title && cur.title !== title)) { cur = { title: title || '', lines: [] }; topics.push(cur); }
      cur.lines.push(t);
    }
    var details = L.filter(function (l) { return /^[A-Z][^:]{8,140}: [A-Z“"]/.test(l) && l.length > 140 && !/^\[/.test(l); });
    L.forEach(function (l) {
      var m;
      if (!l || SKIP_LINE.test(l)) return;
      if ((m = l.match(/^\[([^\]]+)\]\s*([^:]{2,80}):\s*(.+)$/))) { if (!seenTxt['A' + m[3]] && !SOURCE_WORDS.test(m[3])) { actions.push({ title: clean(m[2]), text: stripTimes(m[3]) }); seenTxt['A' + m[3]] = 1; } return; }
      if ((m = l.match(/^\d{1,2}:\d{2}(?::\d{2})?\s*[–-]\s*\d{1,2}:\d{2}(?::\d{2})?\s+(.+)$/))) { cur = null; add('', m[1]); if (cur) cur.exchange = true; cur = null; return; }      // condensed exchange
      if (details.length >= 3 && (m = l.match(/^([A-Z][^:]{8,140}): ([A-Z“"].+)$/)) && l.length > 140) { cur = null; add(m[1], m[2]); return; }
      if (details.length >= 3 && cur === null) return;                                                         // prefer the Details paragraphs
      var isHeading = l.length < 110 && !/[.!?:]$/.test(stripTimes(l)) && !/^(she|he|they|you)\b/i.test(l) && !/^[A-Z][a-z]+ (chose|said|explained|described|answered|mentioned|noted|proposed|offered)\b/.test(l);
      if (isHeading) { cur = { title: stripTimes(l.replace(/^\d{1,2}[.)]\s*/, '')), lines: [] }; topics.push(cur); return; }
      add(cur ? cur.title : '', l);
    });
    topics = topics.filter(function (t) { return t.lines.length; });
    if (topics.some(function (t) { return t.title; })) topics = topics.filter(function (t) { return t.title || t.exchange; });
    return { topics: topics, actions: actions, raw: cut.raw };
  }

  // ================================================================ sentence roles
  var ADVICE = /\b(advised|suggested|recommended|urged|told (her|him|them) to|emphasi[sz]ed|highlighted|stressed|pointed out|said (to|this|that|not to)|encouraged|reminded|praised|appreciated|commended|(?:she|he|they|candidates|students) (?:should|must)|gave (a|her|him) structure)\b/i;
  var PRAISE = /\b(praised|appreciated|commended|was convinced|impressed|well[- ]prepared|strong|excellent|correctly|clearly|confidently|won|first prize|top \d|top-performing)\b/i;
  var GAP = /\b(lacked|lack of|couldn't|could not|didn't|did not|unable|unclear|less clear|generic|incorrect|mistake|struggled|hesitat|weak|weaker|limited|basic error|not (know|aware|clear|sure)|missed|wrongly|too long|vague|confus|needed prompting|admitted)\w*/i;
  var COACH = /\b(gave (a|her|him) structure|explained|outlined|walked (her|him) through|guided|taught|provided a framework|helped (her|him) structure)\b/i;
  function isAdvice(s, people) { return ADVICE.test(s) || /^You (advised|suggested|told|said|recommended)/.test(s); }
  function isPanelAction(s, people) { return people.panelRe.test(s) || /^(When |After )?(?:[A-Z][a-z]+ ){0,2}(asked|challenged|greeted|guided|added|explained|outlined|walked|tasked)\b/.test(s) && !people.studentStart.test(s); }
  function depersonalise(t, people) {
    var her = people.pron === 'she' ? 'her' : 'his', obj = people.pron === 'she' ? 'her' : 'him', sub = people.pron === 'she' ? 'she' : 'he', self = people.pron === 'she' ? 'herself' : 'himself';
    t = String(t).replace(/\b(advised|told|asked|urged|encouraged|reminded|helped|guided|tasked|challenged|coached|praised)\s+(?:the candidate|they|them)\b/g, '$1 ' + obj);
    t = t.replace(people.studentObjRe, function (m, v) { return v + ' ' + obj; });
    t = t.replace(people.studentPossRe, her).replace(people.studentReG, sub);
    t = t.replace(/\btheir\b/g, her).replace(/\bthemselves\b/g, self).replace(/\bthey\b/g, sub).replace(/\bThey\b/g, cap(sub));
    t = t.replace(/\b(she|he) (were|have|do|are)\b/g, function (m, a, b) { return a + ' ' + ({ were: 'was', have: 'has', do: 'does', are: 'is' })[b]; });
    t = t.replace(people.panelReG, 'the panelist');
    return t;
  }
  function studentPart(s, people) {
    // turn "Aditi surveyed…" / "She said…" into "Surveyed…" / "Said…"
    var t = clean(s);
    t = t.replace(people.studentStart, '').replace(/^(She|He|They)\s+/, '');
    t = depersonalise(t.replace(/^'s\s+/, 'Her '), people).replace(/^(is|was|has been|has|had)\s+(?=\w+ed\b)/i, '');
    return cap(t);
  }
  function adviceText(s, people) {
    var t = clean(s), m;
    t = t.replace(/^\[[^\]]+\]\s*/, '');
    if ((m = t.match(/^(?:[A-Z][a-z]+(?:\s[A-Z][a-z]+)*|You|The panelist|The panel)\s+(?:advised|suggested|recommended|urged|encouraged|reminded|told)\s+(?:(?:her|him|them|[A-Z][a-z]+)\s+)?(?:to\s+|that\s+)?(.+)$/))) return endDot(imperative(m[1]));
    if ((m = t.match(/^(?:[A-Z][a-z]+(?:\s[A-Z][a-z]+)*|You)\s+(?:said|emphasi[sz]ed)\s+(?:that\s+)?(?:she|he|they|[A-Z][a-z]+)\s+(?:should|must|needs to)\s+(.+)$/))) return endDot(imperative(m[1]));
    if ((m = t.match(/^(?:[A-Z][a-z]+(?:\s[A-Z][a-z]+)*|You)\s+(?:said|emphasi[sz]ed)\s+to\s+(.+)$/))) return endDot(imperative(m[1]));
    if ((m = t.match(/^(?:[A-Z][a-z]+(?:\s[A-Z][a-z]+)*|You)\s+(?:asked|challenged)\s+(?:her|him|them)\s+to\s+(?:consider|think about)\s+(.+)$/))) return endDot('Think about ' + m[1]);
    return '';
  }
  function thirdPerson(s, people) {
    // for panel feedback: names → "the panelist" / pronoun; "You" (interviewer notes) → "The panelist"
    var t = clean(s).replace(/^\[[^\]]+\]\s*/, '');
    t = t.replace(/^You\b/, 'The panelist').replace(/\bYou\b/g, 'the panelist').replace(/\byou\b/g, 'the panelist');
    t = depersonalise(t, people);
    return cap(t);
  }

  // ================================================================ topic classification → parameter
  var TOPIC_PARAM = [
    [/introduc|about yourself|tell me about|background|education/i, 'Self-introduction (TMAY)'],
    [/english|communication|language|speak/i, 'English articulation & fluency'],
    [/five years|5 years|career|future|goal|why mba|why mms|why sales|why marketing|weakness|strength|hire you|value to/i, 'HR question handling'],
    [/company|role|jd|job description|recruiter|process|dixit|pioneer|interview with/i, 'Company & industry awareness'],
    [/intern|experience|project|resume|cv|work|business|certif/i, 'CV knowledge'],
    [/framework|4 ?ps|four ps|stp|swot|porter|five forces|ratio|statement|credit|fund|concept|marketing|finance|pricing|launch|revenue|campaign|seo|ads|ai\b|tools?/i, 'Domain knowledge'],
    [/pitch|sell|sales/i, 'Communication skills'],
    [/camera|setup|attire|etiquette|background noise/i, 'Grooming & online etiquette']
  ];
  function topicParam(title, text) {
    var s = title + ' ' + text;
    for (var i = 0; i < TOPIC_PARAM.length; i++) if (TOPIC_PARAM[i][0].test(title)) return TOPIC_PARAM[i][1];
    for (i = 0; i < TOPIC_PARAM.length; i++) if (TOPIC_PARAM[i][0].test(s)) return TOPIC_PARAM[i][1];
    return 'Domain knowledge';
  }
  var DEFAULT_NEXT = {
    'Self-introduction (TMAY)': 'Use present → past → future, end with why this role, and keep it to 60–90 seconds.',
    'English articulation & fluency': 'Speak your key answers aloud in English every day; slow down and finish each sentence.',
    'HR question handling': 'Link the answer to the company and the role: what you bring and how you will grow with them.',
    'Company & industry awareness': 'Learn the company\'s products, customers, competitors and one recent development before the interview.',
    'CV knowledge': 'Add numbers: how many, how much, what changed. Be ready to explain every line of the resume.',
    'Domain knowledge': 'Apply the concept to the recruiter\'s product in three clear lines, with one example.',
    'Communication skills': 'Lead with the customer\'s need, then the value, then a clear close.',
    'Grooming & online etiquette': 'Sit at a table, camera at eye level, formal attire and a quiet background.',
    'Structured thinking': 'Answer in a fixed order: point, example, result.',
    'Confidence': 'Pause, then answer decisively; hold your position on follow-ups.',
    'Listening & follow-ups': 'Answer the exact question first, then add detail.',
    'Body language': 'Sit upright and keep eye contact with the camera.'
  };
  var SKIP_TOPIC = /setup|upload|follow-up and contact|contact|logistics|closing|wrap|greeting|next steps|overall feedback|feedback on the interview|general feedback|no questions|wished|thanked/i;

  function topicTitle(t, people) {
    var s = stripTimes(t).replace(people.titleNameRe, '').replace(/\s+(for|with)\s*$/i, '').replace(/^[’']s\s+/, '').replace(/^(and|with|for)\s+/i, '');
    s = s.replace(/\s{2,}/g, ' ').trim();
    if (s.length > 58) { var c = s.split(/:\s| and |, /)[0]; s = c.length >= 12 && c.length <= 58 ? c : s.slice(0, 55).replace(/\s\S*$/, ''); }
    return cap(s);
  }
  function youForm(x) {
    return x.replace(/\b(she|he)\b/gi, 'you').replace(/\bherself|himself\b/gi, 'yourself').replace(/\b(her|his)\b/gi, 'your')
      .replace(/\byou (was|knows|sees|has|is|does|would|'d)\b/gi, function (m, v) { return 'you ' + ({ was: 'were', knows: 'know', sees: 'see', has: 'have', is: 'are', does: 'do', would: 'would', "'d": 'would' })[lc(v)]; });
  }
  function exchangeTopic(line, people) {
    var ss = sentences(line), m, t = '';
    for (var i = 0; i < ss.length && !t; i++) {
      var q = ss[i];
      if (/introduce (her|him|them)sel(f|ves)/i.test(q)) t = 'Self-introduction';
      else if ((m = q.match(/\basked (?:her|him|them) to (.+?)\.?$/i))) t = youForm(m[1]);
      else if ((m = q.match(/\basked (?:(?:her|him|them)\s+)?(?:about|for) (.+?)\.?$/i))) t = youForm(m[1]);
      else if ((m = q.match(/\basked ((?:what|how|where|which|whether|why|who|when) .+?)\.?$/i))) t = youForm(m[1]);
      else if ((m = q.match(/\bchallenged (?:her|him|them) (?:on|about) (.+?)\.?$/i))) t = 'Follow-up: ' + youForm(m[1]);
    }
    if (!t) {
      var s0 = ss[0] || line;
      t = /pitch|sell|pens?\b|price|discount|bulk|order/i.test(line) ? 'Sales role-play' : /introduc/i.test(s0) ? 'Self-introduction' : /five years|5 years/i.test(line) ? 'Five years from now' :
        /feedback|improve/i.test(s0) ? 'Feedback' : studentPart(s0, people).split(/[,.;:]/)[0].split(' ').slice(0, 6).join(' ');
    }
    t = t.replace(/^(explain|describe|give|share)\s+/i, function (x) { return x; }).split(/[,;]| and you /)[0];
    return cap(t).slice(0, 58);
  }

  // ================================================================ resume parsing
  var SECTION = /^(objective|career objective|profile|summary|professional summary|education|academic|educational qualifications?|internship(s| experience)?|work experience|experience|professional experience|projects?|academic projects?|certifications?|courses?|skills|key skills|core competencies|technical skills|achievements|awards|positions? of responsibility|leadership.*|organi[sz]ing experience|participation in events.*|extra[- ]curricular.*|additional information|languages.*|interests|hobbies|contact|personal details)\b/i;
  function parseResume(text) {
    var raw = String(text || '').split('\n').map(clean).filter(Boolean), sec = 'top', items = [], cur = null, out = { lines: raw, sections: {}, bullets: [] };
    raw.forEach(function (l) {
      var h = l.replace(/[:•▪●\-–]+$/, '').trim();
      if (h.length < 60 && SECTION.test(h) && (h === h.toUpperCase() || /:$/.test(l) || h.split(' ').length <= 5)) { sec = lc(h); out.sections[sec] = out.sections[sec] || []; cur = null; return; }
      var isBullet = /^[•▪●◦\-–*]\s*/.test(l) || /^\uf0b7/.test(l);
      var body = l.replace(/^[•▪●◦\-–*\uf0b7]\s*/, '');
      if (isBullet || !cur || /^[A-Z0-9]/.test(body) && cur.text.length > 60 && /[.]$/.test(cur.text)) { cur = { sec: sec, text: body, bullet: isBullet }; items.push(cur); (out.sections[sec] = out.sections[sec] || []).push(cur); }
      else cur.text = clean(cur.text + ' ' + body);
    });
    out.items = items;
    out.expItems = items.filter(function (it) { return /intern|experience|work|project|professional/.test(it.sec) && !/summary|objective|profile/.test(it.sec) && it.text.length > 35; });
    out.looseExp = raw.filter(function (l) { return l.length >= 50 && l.length <= 220 && /^[•▪●◦\-–*\uf0b7]?\s*[A-Z]/.test(l) && !/^\d+\.|\s•\s|skilled in|experienced in|seeking|aspiring|\b(student|candidate|graduate)\b/i.test(l) && /\b\w+(ed|ing)\b/.test(l) && /\b(intern|sales|calls|clients?|customers?|market|research|managed|handled|conducted|generated|pitched|coordinated|organi[sz]ed|lead)\b/i.test(l) && !/@|\+91|\b\d{10}\b|linkedin/i.test(l); }).map(function (l) { return { sec: 'experience', text: l.replace(/^[•▪●◦\-–*\uf0b7]\s*/, ''), bullet: true }; });
    out.certItems = items.filter(function (it) { return /certif|course/.test(it.sec); });
    out.leadItems = items.filter(function (it) { return /leader|position|organi|extra|achiev|award|event/.test(it.sec) || /\b(head|leader|captain|coordinator|committee|president|representative|volunteer|winner|prize)\b/i.test(it.text); });
    out.skillsText = (out.sections['skills'] || out.sections['key skills'] || out.sections['core competencies'] || out.sections['technical skills'] || []).map(function (x) { return x.text; }).join(' ');
    out.objective = (out.sections['objective'] || out.sections['career objective'] || out.sections['profile'] || out.sections['summary'] || out.sections['professional summary'] || []).map(function (x) { return x.text; }).join(' ');
    out.all = raw.join('\n');
    return out;
  }
  var SPECS = ['Marketing', 'Finance', 'Sales', 'Human Resources', 'HR', 'Operations', 'Analytics', 'Business Analytics', 'Systems', 'Information Technology', 'International Business', 'Supply Chain'];
  var SPEC_RE = '(' + SPECS.join('|') + ')';
  var DEG_RE = '(MMS|MBA|PGDM|PGDBM|Masters? of Management Studies(?:\\s*\\(MMS\\))?|Master of Business Administration(?:\\s*\\(MBA\\))?)';
  function findSpec(s) {
    s = String(s || '');
    var m = s.match(new RegExp(DEG_RE + '\\s*[\\(–:\\-|,]?\\s*\\(?\\s*(?:in\\s+)?' + SPEC_RE + '\\b', 'i'));
    if (m) return norm(m[2]);
    m = s.match(new RegExp('\\b' + SPEC_RE + '[- ](?:focused|specialisation|specialization|major)\\b|speciali[sz]ing in (?:\\w+ and )?' + SPEC_RE + '\\b', 'i'));
    if (m) return norm(m[1] || m[2]);
    m = s.match(new RegExp(DEG_RE + '[^\\n]{0,40}', 'i'));
    if (m) { for (var i = 0; i < SPECS.length; i++) if (new RegExp('\\b' + SPECS[i] + '\\b', 'i').test(m[0])) return norm(SPECS[i]); }
    return '';
    function norm(x) { x = String(x); for (var i = 0; i < SPECS.length; i++) if (lc(SPECS[i]) === lc(x)) return SPECS[i]; return cap(x); }
  }
  function findDegree(s) {
    s = String(s || '');
    if (/Masters? of Management Studies|\bMMS\b/i.test(s)) return 'MMS';
    if (/Master of Business Administration|\bMBA\b/i.test(s)) return 'MBA';
    if (/\bPGDBM\b/i.test(s)) return 'PGDBM';
    if (/\bPGDM\b/i.test(s)) return 'PGDM';
    return '';
  }
  var UG = /(Bachelor of [A-Z][A-Za-z]+(?: [A-Z][A-Za-z]+)?(?: Studies)?|B\.?\s?Sc\.?(?:\s?\(Hons\.?\))?(?:\s+(?:in\s+)?(?:[A-Z]{2,5}\b|[A-Z][a-z]+(?:\s[A-Z][a-z]+)?))?|B\.?\s?Com\.?|B\.?\s?COM\.?|BCOM|BCom|BMS|BBA|BBI|BAF|BBM|B\.?\s?Tech\.?|BTech|B\.?E\.?(?=\s)|B\.?\s?Pharm\.?|Agriculture Business Management)/;
  var DEG_NORM = [[/^Bachelor of Pharmacy$/i, 'B.Pharm'], [/^B\.?\s?Pharm\.?$/i, 'B.Pharm'], [/^Bachelor of Commerce$/i, 'B.Com'], [/^B\.?\s?Com\.?$|^B\.?\s?COM\.?$|^BCOM$/i, 'B.Com'],
    [/^Bachelor of Management Studies$/i, 'BMS'], [/^Bachelor of Business Administration$/i, 'BBA'], [/^B\.?\s?Tech\.?$/i, 'B.Tech'], [/^Bachelor of Science$/i, 'BSc'], [/^Bachelor of Technology$/i, 'B.Tech']];
  function normDeg(d) { d = clean(d); for (var i = 0; i < DEG_NORM.length; i++) if (DEG_NORM[i][0].test(d)) return DEG_NORM[i][1]; return d; }
  var STOP_EDU = /\b(HSC|SSC|12th|10th|Diploma|D\.Pharm|Higher Secondary|Secondary School)\b/i;
  function findBackground(r) {
    var eduStart = 0; for (var q = 0; q < r.lines.length; q++) if (/^(education|academic|educational)/i.test(r.lines[q])) { eduStart = q; break; }
    for (var pass = 0; pass < 2; pass++)
    for (var i = pass ? 0 : eduStart; i < r.lines.length; i++) {
      var l = r.lines[i].replace(/^[•▪●◦\-–*\uf0b7]\s*/, ''), m = l.match(UG);
      if (!m || /^(MMS|MBA)/.test(l) || (pass === 0 && eduStart === 0)) continue;
      if (/\):/.test(l.slice(0, l.indexOf(m[0]) + m[0].length + 3)) && !/\|/.test(l)) continue;
      var deg = normDeg(m[0].replace(/\s+in$/, '')), after = l.slice(l.indexOf(m[0]) + m[0].length);
      var pm = after.match(/^\s*\(([^)]{2,40})\)/);
      if (pm) { after = after.slice(pm[0].length); var pn = normDeg(pm[1].replace(/\.$/, ''));
        if (/^B\.?\s?[A-Z]/.test(pm[1]) && deg.indexOf(' ') > 0) deg = pn; else if (pn !== deg && !/^Bachelor of/i.test(pm[1]) && normDeg(pm[1]) !== deg) deg = deg + ' (' + clean(pm[1]) + ')'; }
      var stop = after.search(STOP_EDU); if (stop > 0) after = after.slice(0, stop);
      var ctx = after; for (var j = i + 1; j <= i + 4 && j < r.lines.length; j++) { if (STOP_EDU.test(r.lines[j]) || UG.test(r.lines[j])) break; ctx += ' ' + r.lines[j]; }
      var segs = after.split(/\s*[|:–]\s*/).map(clean).filter(function (x) { return /[A-Za-z]{3}/.test(x) && !/^(pursuing|expected|cgpa|percentage)/i.test(x); });
      var uni = (segs[0] || '').replace(/\b(19|20)\d{2}(\s*[–-]\s*(\d{2}|(19|20)\d{2}))?\b/g, '').replace(/\b\d{1,2}(\.\d{1,2})?\s*(CGPA|%)|CGPA\s*[:\-]?\s*\d{1,2}(\.\d{1,2})?|\d{2}(\.\d{1,2})?\s?%/gi, '').replace(/[,\s]+$/, '').trim();
      var sc = ctx.match(/(?:CGPA|GPA|CPI)\s*[:\-]?\s*(\d{1,2}(?:\.\d{1,2})?)|(\d{1,2}(?:\.\d{1,2})?)\s*(?:CGPA|GPA|CPI)|(\d{2}(?:\.\d{1,2})?)\s?%/i);
      var score = sc ? (sc[1] || sc[2] ? 'CGPA ' + (sc[1] || sc[2]) : sc[3] + '%') : '';
      var yr = (after.match(/\b(19|20)\d{2}\b/g) || []).pop() || '';
      return clean(deg + (uni ? ', ' + uni.slice(0, 70) : '') + (score ? ' (' + score + ')' : (yr ? ' (' + yr + ')' : '')));
    }
    return '';
  }
  function findDisplayName(r, sheetName, notes) {
    var st = nameTokens(sheetName);
    var cands = r.lines.slice(0, 12).filter(function (l) { return /^[A-Za-z .'-]{4,40}$/.test(l) && l.split(' ').length >= 2 && l.split(' ').length <= 4; });
    var best = null;
    cands.forEach(function (l) {
      var t = nameTokens(l), hit = st.filter(function (x) { return t.some(function (y) { return y === x || (x.length >= 5 && lev(x, y) <= 1); }); }).length;
      if (hit && (!best || hit > best.hit)) best = { l: l, t: t, hit: hit };
    });
    var title = function (s) { return lc(s).replace(/(^|[\s'-])([a-z])/g, function (a, b, c) { return b + c.toUpperCase(); }); };
    if (!best) { notes.push('Full name not found on the resume; used the name in the evaluation form ("' + sheetName + '").'); return title(sheetName); }
    var t = best.t.slice();
    if (st[0] && t[0] !== st[0] && lev(t[0], st[0]) <= 2 && t.indexOf(st[0]) < 0) { notes.push('Resume header reads "' + best.l + '"; used "' + cap(st[0]) + '" as in the evaluation form.'); t[0] = st[0]; }
    return title(t.join(' '));
  }

  // ================================================================ rating libraries (MCC wording)
  var EVIDENCE = {
    'Body language': ['Body language did not support the answers; posture and eye contact need work.', 'Posture and eye contact need work; sit upright and look at the camera lens.', 'Acceptable on camera; steadier eye contact will lift it.', 'Confident on camera, with steady eye contact for most of the interview.', 'Upright and engaged, with steady eye contact with the camera: top of the scale.'],
    'Communication skills': ['Answers were hard to follow; points were not completed.', 'Answers were hard to follow; short, clear answers will help most.', 'Points came across, but answers needed a clearer structure.', 'Clear and easy to follow, with well-separated points.', 'Clear, crisp answers throughout; easy to follow.'],
    'English articulation & fluency': ['English was a significant barrier during the interview.', 'English fluency held back several answers; daily practice is the priority.', 'Understandable, with some errors and hesitations.', 'Fluent and clear, with only occasional slips; meaning always came through.', 'Fluent and correct throughout.'],
    'Confidence': ['Visibly unsure; answers trailed off under questioning.', 'Hesitant under follow-up questions.', 'Steady overall; stay as composed when answers are challenged.', 'Confident overall; stay as composed on follow-up questions.', 'Composed and assured, including under follow-up questions.'],
    'Grooming & online etiquette': ['Setup and presentation were not interview-ready.', 'Online setup and presentation need attention: formal attire, table, camera at eye level.', 'Acceptable presentation and setup; small refinements will lift it.', 'Professional appearance and a sound online setup; small refinements will make it flawless.', 'Professional appearance and an interview-ready online setup.'],
    'Structured thinking': ['Answers had no clear order.', 'Answers lacked a clear order; a fixed structure will help.', 'Some answers were structured; others drifted.', 'Mostly well-structured answers with a clear flow.', 'Answers were logically ordered and easy to follow.'],
    'Domain knowledge': ['Core concepts of the domain were not yet in place.', 'Core concepts need revision before applying them to business problems.', 'Knew the basics; applying them to cases needs work.', 'Good command of the basics, with some application.', 'Strong command of concepts and frameworks, applied to real examples.'],
    'Company & industry awareness': ['Did not know the company or the role.', 'Limited knowledge of the company and the role.', 'Knew the company at a general level; details were missing.', 'Good awareness of the company and its business.', 'Knew the company, its business and the role well.'],
    'Self-introduction (TMAY)': ['The introduction did not give a clear picture of the candidate.', 'The introduction needs a clearer structure and a link to the role.', 'Covered the basics; needs a clearer structure and a link to the role.', 'A good introduction; keep it concise and end with why this role.', 'A clear, well-structured introduction linked to the role.'],
    'CV knowledge': ['Could not explain the resume.', 'Could not explain parts of the resume in depth.', 'Explained the resume at a general level; examples need more depth.', 'Explained the experience on the resume well.', 'Explained every part of the resume in depth, with examples.'],
    'HR question handling': ['HR answers were not prepared.', 'HR answers were general and not linked to the role.', 'HR answers were acceptable; link them more to the company.', 'Handled HR questions well.', 'Handled HR questions with clear, role-linked answers.'],
    'Listening & follow-ups': ['Answers often missed the question asked.', 'Some answers drifted from the question asked.', 'Listened well; some answers could be more to the point.', 'Listened well and handled follow-ups.', 'Listened closely and handled every follow-up well.']
  };
  var WEAK = {
    'Body language': ['Sit upright and keep eye contact with the camera.', 'Practise on video: upright posture, steady eye contact, calm hands.', 'Confident already; keep steady eye contact with the camera throughout.'],
    'Communication skills': ['Short answers in a clear order: point, example, result.', 'Clear enough already; tighter, structured answers will lift it.', 'Clear already; finish every answer with the result or the link to the role.'],
    'English articulation & fluency': ['Speak English daily with friends, classmates and teachers; rehearse key answers aloud.', 'Practise answers aloud in English daily; ask for a few seconds to think when you need them.', 'Clear and fluent already. Speaking full answers aloud daily will make long answers fully polished.'],
    'Confidence': ['Prepare and rehearse; pause, then answer decisively.', 'Stay as composed when an answer is challenged as when you prepared it.', 'Steady overall. Stay as sure of yourself on follow-up questions as you are on prepared answers.'],
    'Grooming & online etiquette': ['Formal attire, a table, camera at eye level and a quiet background, every time.', 'Formal attire, camera at eye level, good light and a quiet background.', 'Professional already. Check light, camera height and background before every online interview.'],
    'Structured thinking': ['Plan each answer before you speak: start, middle, end.', 'Pause before difficult answers, then give them a clear order: point, example, result.', 'Use one framework per answer so every follow-up has a place to land.'],
    'Domain knowledge': ['Revise the core concepts of your specialisation with one worked example each.', 'Go beyond definitions: apply each concept to a real product or case.', 'Add current examples and numbers to the frameworks you already know.'],
    'Company & industry awareness': ['Research each recruiter: products, customers, competitors and the role.', 'Research each company\'s business and link your answers to it.', 'Know each recruiter\'s products, customers, competitors and recent news before you walk in.'],
    'Self-introduction (TMAY)': ['Build one connected story: background, why MBA, interest in the field, value to the role.', 'Prepare a 60–90 second introduction that ends with why this role.', 'Give your introduction a clear shape: who you are now, what you have done, and why this role.'],
    'CV knowledge': ['Note down every activity, skill and project on your resume and practise explaining each.', 'Explain your own role and the result in every project, not just the team\'s.', 'Be ready to explain every line with a number or a result.'],
    'HR question handling': ['Prepare core answers: why MBA, five years, strengths, a manageable weakness, why this company.', 'Brush up HR questions and align your five-year goal with the company.', 'Link your five-year goals and \'why hire me\' to the company\'s growth, not only to your own learning.'],
    'Listening & follow-ups': ['Answer the exact question first, then add detail.', 'Answer the exact question first, then add detail.', 'You adapt well when guided. Aim to land the full answer first time, so prompts are not needed.']
  };
  function weakIdx(r) { return r <= 2 ? 0 : (r === 3 ? 1 : 2); }
  var PLAN = {
    'Self-introduction (TMAY)': ['Rebuild your introduction', '60–90 seconds: now (programme, college) → before (degree, best experience) → next (why this role).'],
    'Company & industry awareness': ['Research every recruiter', 'One page per company: what it sells, to whom, 2 competitors, 1 recent development and the JD\'s top skills, plus two lines linking them to you.'],
    'HR question handling': ['Prepare your HR answers', 'Five years: grow in the role and add value. \'Why hire you\': your experience → their needs → the link. A manageable weakness with steps.'],
    'English articulation & fluency': ['Practise English every day', 'Speak your key answers aloud daily; converse in English with classmates and faculty.'],
    'Structured thinking': ['Structure every answer', 'Point, example, result. Practise five common questions with this structure until it is automatic.'],
    'Domain knowledge': ['Strengthen your fundamentals', 'Revise the core concepts of your specialisation and apply each to one real product or case.'],
    'CV knowledge': ['Update and defend your resume', 'Add results and numbers to every experience line, and practise explaining each line in 30 seconds.'],
    'Communication skills': ['Sharpen your answers', 'Keep answers short and clear; end each with the result or the link to the role.'],
    'Confidence': ['Practise under questioning', 'Do two mock interviews with follow-ups; pause, then answer decisively.'],
    'Body language': ['Work on camera presence', 'Record yourself answering: upright posture, steady eye contact, calm hands.'],
    'Grooming & online etiquette': ['Fix your online setup', 'Formal attire, a table, camera at eye level, good light and a quiet background.'],
    'Listening & follow-ups': ['Answer to the point', 'Repeat the question in your head, answer it in one line first, then add detail.']
  };
  var SHORTP = { 'Self-introduction (TMAY)': 'Self-introduction', 'Company & industry awareness': 'Company & industry awareness', 'HR question handling': 'HR questions', 'English articulation & fluency': 'English fluency',
    'Structured thinking': 'Structured answers', 'Domain knowledge': 'Domain knowledge', 'CV knowledge': 'CV knowledge', 'Communication skills': 'Communication', 'Confidence': 'Confidence',
    'Body language': 'Body language', 'Grooming & online etiquette': 'Online setup', 'Listening & follow-ups': 'Listening' };
  var FIX_VERB = { 'Self-introduction (TMAY)': 'sharpen the self-introduction', 'Company & industry awareness': 'research each company', 'HR question handling': 'link career goals to the role',
    'English articulation & fluency': 'build English fluency', 'Structured thinking': 'structure your answers', 'Domain knowledge': 'apply your domain basics', 'CV knowledge': 'add depth and numbers to your experience',
    'Communication skills': 'tighten your answers', 'Confidence': 'stay composed under questioning', 'Body language': 'work on camera presence', 'Grooming & online etiquette': 'fix the online setup',
    'Listening & follow-ups': 'answer to the point' };
  var THEME_WORDS = {
    structure: /structur|framework|concise|pause before|multi-lever|lever|point, example|order/i, self_intro: /introduc|tell me about yourself|connected story/i,
    company_research: /research (the|each|every)? ?compan|company website|products|JD|job description|competitors/i, english: /english/i,
    confidence: /confiden|hesitat|decisive|self-doubt|composure/i, career_goals: /five years|5 years|five-year|career goal|growing with the company|grow with|future|long-term/i,
    domain_application: /basics|fundamental|concept|ratio|pricing|margins|statement|framework|google ads|seo|marketing concepts/i,
    online_setup: /camera|formal attire|shirt|table|bed|background|setup|lighting|stable surface/i, resume_depth: /resume|\bcv\b/i, answering_question: /to the point|exact question|answer the question/i };

  // ================================================================ main
  /** input = { e (parsed evaluation), facts (Core.computeFacts), resumeText, transcriptText, panelist, twoPanelists, knownCompanies, defaultYear }
   *  returns { profile: {...}, narrative: {...}, assumptions: [] } */
  function write(input) {
    var e = input.e, f = input.facts, R = f.ratings, notes = [];
    var known = input.knownCompanies || [];
    var transcript = normaliseCompanies(input.transcriptText || '', known, notes);
    var resumeTxt = input.resumeText || '';
    var r = parseResume(resumeTxt);

    // ---------- people
    var first = nameTokens(e.sheetName)[0] || '', panelNames = String(input.panelist || e.panelistSheet || '').split(/\s*(?:&|,| and )\s*/).map(clean).filter(Boolean);
    var panelTok = []; panelNames.forEach(function (n) { nameTokens(n).forEach(function (t) { if (t.length > 2) panelTok.push(t); }); });
    var nameAlt = nameTokens(e.sheetName).filter(function (t) { return t.length > 2; }).map(function (t) { return t.charAt(0).toUpperCase() + t.slice(1); });
    if (first.length > 4) nameAlt.push(first.charAt(0).toUpperCase() + first.slice(1, 4) + '[a-z]*');
    var stuRe = nameAlt.length ? new RegExp('^(?:' + nameAlt.join('|') + '|' + (first ? first.slice(0, 4).replace(/^./, function (c) { return c.toUpperCase(); }) + '\\w*' : 'XXX') + ')(?:\\s+(?:' + nameAlt.join('|') + '))*(?:\'s)?\\s+') : /^$/;
    var parsedEarly = parseNotes(transcript, { studentStart: /^$/, panelRe: /^$/, titleNameRe: /^$/ });
    var notesOnly = parsedEarly.topics.map(function (t) { return t.title + ' ' + t.lines.join(' '); }).join(' ') + ' ' + parsedEarly.actions.map(function (a) { return a.text; }).join(' ');
    var pron = pronounFor(notesOnly, first, notes, input.pronoun);
    var people = {
      studentStart: stuRe, pron: pron,
      studentReG: nameAlt.length ? new RegExp('\\b(?:' + nameAlt.join('|') + ')(?:\\s+(?:' + nameAlt.join('|') + '))*\\b', 'g') : /^$/g,
      studentPossRe: nameAlt.length ? new RegExp('\\b(?:' + nameAlt.join('|') + ')(?:\\s+(?:' + nameAlt.join('|') + '))*[’\']s\\b', 'g') : /^$/g,
      studentAfterComma: nameAlt.length ? new RegExp(',\\s*((?:' + nameAlt.join('|') + ')\\b.*)$') : /^$/,
      studentObjRe: nameAlt.length ? new RegExp('\\b(advised|told|asked|urged|encouraged|reminded|helped|guided|tasked|challenged|coached|praised|questioned)\\s+(?:' + nameAlt.join('|') + ')(?:\\s+(?:' + nameAlt.join('|') + '))*\\b', 'g') : /^$/g,
      panelRe: panelTok.length ? new RegExp('^(?:' + panelTok.map(function (t) { return t.charAt(0).toUpperCase() + t.slice(1); }).join('|') + ')\\b') : /^$/,
      panelReG: panelTok.length ? new RegExp('\\b(?:' + panelTok.map(function (t) { return t.charAt(0).toUpperCase() + t.slice(1); }).join('|') + ')(?:\\s+(?:' + panelTok.map(function (t) { return t.charAt(0).toUpperCase() + t.slice(1); }).join('|') + '))*\\b', 'g') : /^$/g,
      titleNameRe: new RegExp('\\s*(?:\\b(?:with|for|and)\\s+)?\\b(?:' + nameAlt.concat(panelTok.map(function (t) { return t.charAt(0).toUpperCase() + t.slice(1); })).concat(first ? [first.charAt(0).toUpperCase() + first.slice(1, 4) + '\\w*'] : []).join('|') + ')(?:\\s+(?:' + nameAlt.join('|') + '))*(?:[’\']s)?\\b', 'g')
    };
    var her = pron === 'she' ? 'her' : 'his', Her = pron === 'she' ? 'Her' : 'His', panelist = input.twoPanelists ? 'the panel' : 'the panelist', Panelist = input.twoPanelists ? 'The panel' : 'The panelist';

    // ---------- profile
    var displayName = findDisplayName(r, e.sheetName, notes);
    var degree = findDegree(r.all) || findDegree(transcript) || 'MMS';
    if (!findDegree(r.all)) notes.push('Programme name (' + degree + ') not found on the resume; please check.');
    var spec = findSpec(r.all), specFrom = 'resume';
    if (!spec) { spec = findSpec(transcript.replace(/MBA in /gi, 'MBA ').replace(/MMS in /gi, 'MMS ')); specFrom = 'interview'; }
    if (!spec) { spec = e.domain; specFrom = 'form'; }
    if (specFrom !== 'resume') notes.push('Specialisation "' + spec + '" taken from the ' + (specFrom === 'form' ? 'evaluation form (Domain)' : 'interview') + '; not stated on the resume.');
    var programme = degree + ' (' + spec + '), ' + (input.defaultYear || 'Year 2');
    var background = findBackground(r);
    if (!background) { background = 'See resume'; notes.push('Previous degree not found on the resume; please fill in Background.'); }
    var parsed = parseNotes(transcript, people);
    if (parsed.raw) notes.push('Only a raw transcript was found (no meeting notes/summary): the interview walkthrough is shorter. Gemini notes give better results.');
    var roleDiscussed = findRole(transcript, known, e.domain, notes);

    // ---------- walkthrough
    var adviceAll = [];
    parsed.actions.forEach(function (a) { adviceAll.push(endDot(a.text)); });
    var items = [], feedbackLines = [];
    parsed.topics.forEach(function (t) {
      var title = t.title, isExchange = !title;
      var text = t.lines.join(' '), ss = []; t.lines.forEach(function (l) { ss = ss.concat(sentences(l)); });
      if (title && SKIP_TOPIC.test(title)) { ss.forEach(function (s) { if (isAdvice(s, people) || PRAISE.test(s)) feedbackLines.push(s); }); return; }
      var stud = [], adv = [];
      ss.forEach(function (s) {
        if (/^You (asked|challenged|greeted)/.test(s) && !/\bto (consider|think)/.test(s)) return;
        if (isAdvice(s, people)) { adv.push(s); feedbackLines.push(s); }
        else if (!isPanelAction(s, people)) stud.push(s);
        else { var tail = s.match(people.studentAfterComma); if (tail) stud.push(tail[1]); }
      });
      stud.sort(function (a, b) { var sa = people.studentStart.test(a) || /^(She|He)\b/.test(a) ? 0 : 1, sb = people.studentStart.test(b) || /^(She|He)\b/.test(b) ? 0 : 1; return sa - sb; });
      if (isExchange && /\b(wished|thanked|greeted|had no questions|ended the|closed the)\b/i.test(text) && !/asked (her|him) (to|about|for|what|how)/i.test(text)) return;
      stud = stud.filter(function (x) { return !/^You\b/.test(x); });
      var topic = isExchange ? exchangeTopic(t.lines[0], people) : topicTitle(title, people);
      if (!topic || topic.length < 4) topic = cap(SHORTP[topicParam(title, text)] || 'Discussion');
      var param = topicParam(topic, text);
      var worked = stud.length ? studentPart(stud[0], people) + (stud[1] && (stud[0].length + stud[1].length) < 200 ? ' ' + studentPart(stud[1], people) : '') : '';
      var nx = ''; for (var i = 0; i < adv.length && !nx; i++) nx = adviceText(adv[i], people);
      if (!nx) nx = DEFAULT_NEXT[param];
      var pos = (text.match(new RegExp(PRAISE.source, 'gi')) || []).length, neg = (text.match(new RegExp(GAP.source, 'gi')) || []).length;
      var label;
      if (!stud.length && (adv.length || COACH.test(text))) { label = 'Coached'; worked = 'The ' + (input.twoPanelists ? 'panel' : 'panelist') + ' explained how to approach this.'; }
      else if (pos >= 2 && !neg) label = 'Strong';
      else if (pos >= 1 && !neg) label = R[param] >= 4 ? 'Strong' : 'Good';
      else if (neg >= 2 || (neg >= 1 && R[param] <= 3)) label = 'Work on';
      else if (neg === 1) label = 'Adequate';
      else label = R[param] >= 5 ? 'Strong' : R[param] === 4 ? 'Good' : R[param] === 3 ? 'Adequate' : 'Work on';
      if (!worked) worked = 'Discussed ' + lc(topic.replace(/\.$/, '')) + '.';
      items.push({ topic: clip(topic, 58).replace(/\.$/, ''), label: label, worked: clip(endDot(worked), 225), next: clip(endDot(nx), 185), param: param });
    });
    // keep at most 11, preferring topics with content, in order
    if (items.length > 11) {
      var keep = items.map(function (it, i) { return { i: i, s: (it.label === 'Strong' || it.label === 'Work on' ? 2 : 1) + (/^Discussed /.test(it.worked) ? -1 : 0) }; })
        .sort(function (a, b) { return b.s - a.s || a.i - b.i; }).slice(0, 11).map(function (x) { return x.i; }).sort(function (a, b) { return a - b; });
      items = keep.map(function (i) { return items[i]; });
    }
    if (items.length < 3) {
      notes.push('The interview notes had few topics; the walkthrough was completed from the panel ratings.');
      f.weakList.concat(P).forEach(function (p) {
        if (items.length >= 4 || items.some(function (it) { return it.param === p; })) return;
        var rv = R[p];
        items.push({ topic: SHORTP[p], label: rv >= 5 ? 'Strong' : rv === 4 ? 'Good' : rv === 3 ? 'Adequate' : 'Work on', worked: EVIDENCE[p][rv - 1], next: DEFAULT_NEXT[p], param: p });
      });
    }
    var walkthrough = items.map(function (it) { return { topic: it.topic, label: it.label, worked: it.worked, next: it.next }; });

    // ---------- panel feedback
    var fb = [], seen = {};
    feedbackLines.concat(adviceAll).forEach(function (s) {
      if (!isAdvice(s, people) && adviceAll.indexOf(s) < 0) return;
      var t = endDot(thirdPerson(s, people)); var k = lc(t).slice(0, 60);
      if (!seen[k] && t.length > 20) { seen[k] = 1; fb.push(t); }
    });
    var praise = fb.filter(function (s) { return PRAISE.test(s); }), rest = fb.filter(function (s) { return !PRAISE.test(s); });
    var panelFeedback = clip((praise.slice(0, 1).concat(rest)).join(' '), 860);
    panelFeedback = panelFeedback.replace(/([^.!?] )The panelist\b/g, '$1the panelist');
    if (!panelFeedback) panelFeedback = Panelist + ' asked ' + (pron === 'she' ? 'her' : 'him') + ' to work first on ' + joinAnd(f.flagged.map(function (p) { return lc(SHORTP[p]); })) + '.';

    // ---------- evidence (rating-based MCC lines, with facts where the notes give them)
    var evidence = {};
    P.forEach(function (p) { evidence[p] = EVIDENCE[p][R[p] - 1]; });
    var fw = []; [['4 Ps', /4 ?Ps|four Ps/i], ['STP', /\bSTP\b/], ['SWOT', /\bSWOT\b/], ["Porter's Five Forces", /five forces|porter/i], ['financial ratios', /ratio/i], ['financial statements', /financial statements|balance sheet|income statement/i]]
      .forEach(function (x) { if (x[1].test(transcript)) fw.push(x[0]); });
    if (fw.length) evidence['Domain knowledge'] = clip('Discussed ' + joinAnd(fw.slice(0, 3)) + '. ' + EVIDENCE['Domain knowledge'][R['Domain knowledge'] - 1], 140);
    var co = (roleDiscussed.match(/(?:,\s*)([^,]+)$/) || [])[1];
    if (co && R['Company & industry awareness'] <= 3) evidence['Company & industry awareness'] = clip(EVIDENCE['Company & industry awareness'][R['Company & industry awareness'] - 1].replace(/the company/, co), 140);

    // ---------- weak notes
    var weak = {}; f.weakList.forEach(function (p) { weak[p] = WEAK[p][weakIdx(R[p])]; });

    // ---------- score texts
    var best = f.stages.filter(function (s) { return s.v === f.bv; })[0], worst = f.stages.filter(function (s) { return s.v === f.wv; })[0];
    var bestP = best.ps.slice().sort(function (a, b) { return R[b] - R[a] || P.indexOf(a) - P.indexOf(b); })[0];
    var worstP = worst.ps.slice().sort(function (a, b) { return R[a] - R[b] || P.indexOf(a) - P.indexOf(b); })[0];
    var strongTopic = walkthrough.filter(function (w) { return w.label === 'Strong'; })[0];
    var NOUN = { 'clear self-introduction': 'a clear self-introduction', 'confident body language': 'confident body language', 'fluent communication': 'fluent communication',
      'structured thinking': 'structured thinking', 'strong domain basics': 'strong domain basics', 'good company and industry awareness': 'company and industry awareness',
      'knows cv well': 'command of the CV', 'good listener': 'good listening', 'positive attitude': 'a positive attitude', 'professional online presence': 'a professional online presence',
      'clear career goals': 'clear career goals', 'good use of examples': 'good use of examples' };
    var tick = (e.strengths || []).map(function (x) { return NOUN[lc(x)] || lc(x).replace(/\bcv\b/, 'CV'); });
    var bandWord = f.band === 'Ready' ? 'A well-prepared candidate' : f.band === 'Nearly ready' ? 'A promising candidate' : 'A candidate with clear potential';
    var strengthTxt = tick.length ? ' whose ' + joinAnd(tick.slice(0, 2).map(function (x) { return x.replace(/^(a|an) /, ''); })) + (tick.length > 1 ? ' stand out' : ' stands out') : '';
    var fixes = (f.flagged.length ? f.flagged : f.weakList).slice(0, 3).map(function (p) { return FIX_VERB[p]; });
    var summary = clip(bandWord + strengthTxt + '. To ' + (f.band === 'Ready' ? 'convert offers' : 'get placement-ready') + ', ' + joinAnd(fixes) + '.', 250);
    var pName = function (p) { return p === 'Self-introduction (TMAY)' ? 'Your self-introduction' : p; };
    var buildOn = clip(pName(bestP) + ' was rated ' + R[bestP] + ' (' + WORD[R[bestP]] + ')' + (strongTopic && R[bestP] >= 4 ? ', and "' + strongTopic.topic + '" was a highlight' : '') + '. ' +
      (R[bestP] >= 4 ? 'Lead with it in every interview.' : 'It is your base: build the rest on it.'), 175);
    var wn0 = WEAK[worstP][weakIdx(R[worstP])];
    var fixFirst = clip(pName(worstP) + ' was rated ' + R[worstP] + ' (' + WORD[R[worstP]] + '). ' + wn0, 175);
    var verdictText = tick.length ? Panelist + ' ticked ' + joinAnd(tick) + ' as ' + her + ' strength' + (tick.length > 1 ? 's' : '') + '.' : Panelist + '\'s overall impression: ' + e.oiText.split('–').pop().trim().toLowerCase() + '.';
    var bold = cap(worst.name) + ' is your weakest stage (' + Core.r0(f.wv) + ')' + (f.wv >= 80 ? ', and it still sits on the Ready line.' : '.');
    var callout = f.bv === f.wv ? 'All four stages score the same; lift the flagged areas to move every stage.' :
      'Your strongest stage is ' + best.name + ' (' + Core.r0(f.bv) + '). In ' + worst.name + ', ' + (worstP === 'Self-introduction (TMAY)' ? 'the self-introduction' : lc(worstP).replace(/\bcv\b/, 'CV').replace(/\bhr\b/, 'HR')) +
      ' (rated ' + R[worstP] + ') needs the most work.';
    var k = f.flagged.length, NUMW = ['no', 'one', 'two', 'three', 'four', 'five', 'six'];
    var weakIntro = f.weakList.length === 0 ? 'Every parameter is at full marks.' :
      k ? 'Your ' + (input.twoPanelists ? 'panel' : 'panelist') + ' flagged ' + (NUMW[k] || k) + ' area' + (k > 1 ? 's' : '') + ' to fix first. ' + (f.others.every(function (p) { return R[p] >= 4; }) ? 'The rest are polish points.' : 'The others improve with the same preparation.')
        : 'Rated below full marks. Start with the lowest ratings.';

    // ---------- resume review
    people.studentText = [].concat.apply([], parsed.topics.map(function (t) { return t.lines; })).filter(function (l) { return !isAdvice(l, people) && !isPanelAction(l, people); }).join(' ');
    var res = resumeReview(r, transcript, e, f, people, notes);

    // ---------- plan
    var order = f.flagged.slice().sort(function (a, b) { return R[a] - R[b]; }).concat(f.others.filter(function (p) { return f.flagged.indexOf(p) < 0; }));
    if (order.indexOf('CV knowledge') < 0 && res.themes.indexOf('no_results') >= 0) order.push('CV knowledge');
    P.slice().sort(function (a, b) { return R[a] - R[b]; }).forEach(function (p) { if (order.indexOf(p) < 0) order.push(p); });
    var plan = order.slice(0, 5).map(function (p) { return { title: PLAN[p][0], tag: SHORTP[p] + (f.flagged.indexOf(p) >= 0 ? ' · flagged' : ''), text: PLAN[p][1] }; });
    var planNote = adviceAll.length ? clip(adviceAll[0], 145) : (feedbackLines.length && adviceText(feedbackLines[0], people) ? clip(adviceText(feedbackLines[0], people), 145) : 'Prepare structures, not word-for-word scripts.');

    // ---------- themes
    var advText = feedbackLines.concat(adviceAll).join(' ');
    var sft = Object.keys(THEME_WORDS).filter(function (key) {
      return feedbackLines.concat(adviceAll).some(function (s) { return THEME_WORDS[key].test(s) && (isAdvice(s, people) || /^\S/.test(s)); });
    });
    if (!advText) sft = [];

    if (!pron) pron = 'she';
    return {
      profile: { display_name: displayName, pronoun: pron, programme: programme, spec: spec, background: clip(background, 110), role_discussed: clip(roleDiscussed, 80) },
      narrative: {
        summary: summary, build_on_text: buildOn, fix_first_text: fixFirst, verdict_text: clip(verdictText, 145), stage_callout_bold: clip(bold, 95), stage_callout: clip(callout, 195),
        weak_intro: clip(weakIntro, 125), weak_notes: weak, evidence: evidence, walkthrough: walkthrough, panel_feedback: panelFeedback,
        resume_working: res.working, resume_fix: res.fix, rewrite_before: res.before, rewrite_after: res.after, rewrite_note: 'Replace [X] and [Y] with your real figures. Only use figures you can defend.',
        plan: plan, plan_note: endDot(planNote), session_feedback_themes: sft, resume_themes: res.themes
      },
      assumptions: notes, writer: 'built-in'
    };
  }

  function pronounFor(t, first, notes, given) {
    if (given) return given;
    var s = (lc(t).match(/\b(she|her|herself)\b/g) || []).length, h = (lc(t).match(/\b(he|his|him|himself)\b/g) || []).length, g;
    if (s > h * 1.5 && s >= 2) g = ['she', 'the interview notes'];
    else if (h > s * 1.5 && h >= 2) g = ['he', 'the interview notes'];
    else g = [/(a|i|ee|shree|ni)$/.test(first) ? 'she' : 'he', 'the name'];
    notes.push('Pronoun "' + g[0] + '" taken from ' + g[1] + '; please check.');
    return g[0];
  }
  var ROLE_WORDS = /\b(analyst|manager|executive|intern|role|process|position|associate|officer|trainee|senior|junior|video|marketing|sales|finance|the|a|an)\b/i;
  var ROLES = ['B2B sales', 'B2C sales', 'IT sales', 'inside sales', 'field sales', 'sales executive', 'marketing manager', 'business development', 'relationship manager',
    'credit analyst', 'senior analyst', 'financial analyst', 'research analyst', 'analyst', 'audit and assurance', 'marketing and sales', 'sales and marketing', 'brand management',
    'digital marketing', 'key account', 'sales', 'marketing', 'finance'];
  function findRole(t, known, domain, notes) {
    var co = '';
    known.forEach(function (k) { if (!co && new RegExp('\\b' + k.split(' ')[0], 'i').test(t)) co = k; });
    if (!co) { var a = t.match(/\b([A-Z]{2,6})\s+(?:process|interview|shortlist)/); if (a && !/^(GD|RM|HR|PI|AI|MBA|MMS|JD|IT|CV|TMAY|STP|SWOT|ICICI)$/.test(a[1])) co = a[1]; }
    if (!co) {
      var m = t.match(/\b(?:shortlisted (?:for|by|at)|interview(?:ing)? (?:with|for|at)|applied (?:to|for|at)|process (?:with|at)|role at|interview at)\s+(?:a\s+|an\s+|the\s+)?([A-Z][A-Za-z&]+(?:\s[A-Z][A-Za-z&]+){0,3})/);
      if (m && !ROLE_WORDS.test(m[1])) co = m[1];
    }
    var near = co ? sentences(t).filter(function (x) { return x.indexOf(co.split(' ')[0]) >= 0; }).join(' ') : '', hay = near + ' ' + t, role = '';
    [near, t].forEach(function (h) { for (var i = 0; i < ROLES.length && !role; i++) if (h && new RegExp('\\b' + ROLES[i] + '\\b', 'i').test(h)) role = ROLES[i]; });
    if (/analyst/.test(role) && /audit and assurance|audit & assurance/i.test(hay)) role += ' (audit & assurance)';
    if (/^sales executive$/.test(role) && /marketing manager/i.test(hay)) role = 'sales executive / marketing manager';
    role = role ? cap(role) : '';
    if (co && role) return role + ', ' + co;
    if (co) return co + ' (role not stated)';
    if (role) return role;
    notes.push('No company or role was named in the interview notes; "Role discussed" shows the domain.');
    return domain + ' roles';
  }
  var TYPOS = [['Maharastra', 'Maharashtra'], ['Bharat Vidyapeeth', 'Bharati Vidyapeeth'], ['Masters of Management', 'Master of Management'], ['managment', 'management'], ['recieve', 'receive'],
    ['acheive', 'achieve'], ['oppurtunit', 'opportunit'], ['comunication', 'communication'], ['buisness', 'business'], ['Linkedln', 'LinkedIn'], ['Microsof ', 'Microsoft '], ['intership', 'internship'], ['experiance', 'experience']];
  var TOOLS = /\b(excel|power ?bi|tableau|sql|python|r\b|tally|canva|google ads|meta ads|seo|hubspot|salesforce|crm|zoho|photoshop|figma|sap|spss|bloomberg|ms office|powerpoint|word)\b/i;
  var SOFT = /\b(communication|leadership|team|decision|critical thinking|problem[- ]solving|time management|interpersonal|adaptab|creativ|negotiation|presentation|relationship)\w*/gi;
  function resumeReview(r, transcript, e, f, people, notes) {
    var working = [], fix = [], themes = [];
    var NUMLESS = function (x) { return x.text.replace(/\b(19|20)\d{2}\b/g, '').replace(/\b\d+\s*(months?|weeks?|years?|days?|yrs?)\b/gi, '').replace(/\b(1st|2nd|3rd|first|second|third)\b/gi, ''); };
    r.expItems = r.expItems.map(function (x) { var m = x.text.match(/^[^:]{3,90}\|[^:]*:\s*(.{30,})$/); return m ? { sec: x.sec, text: m[1], bullet: true } : x; });
    var nm = nameTokens(e.sheetName), okLine = function (x) { return !/\|/.test(x.text) && !/[“”"]/.test(x.text) && !/Vidyapeeth|Institute of Management/i.test(x.text) && !nm.some(function (t) { return t.length > 3 && lc(x.text).indexOf(t) >= 0; }); };
    var expB = r.expItems.filter(function (x) { return x.bullet && okLine(x); }), exp = expB.length ? expB : r.expItems.filter(okLine);
    var withNum = exp.filter(function (x) { return /\d/.test(NUMLESS(x)); }), noNum = exp.filter(function (x) { return !/\d/.test(NUMLESS(x)); });
    // ---- working for you
    if (withNum.length) working.push('Real numbers in your experience: "' + clip(withNum[0].text, 90).replace(/\.$/, '') + '".');
    var orgs = []; r.lines.forEach(function (l) { var m = l.match(/(?:Intern|Internship|Executive|Trainee|Associate)[^|]{0,40}\|\s*([A-Z][A-Za-z.&' ]{2,40})/); if (m && orgs.length < 2) orgs.push(clean(m[1]).replace(/,.*$/, '')); });
    if (orgs.length) working.push('Relevant experience with company names: ' + joinAnd(orgs) + '.');
    else if (exp.length) working.push('An experience section with ' + exp.length + ' described point' + (exp.length > 1 ? 's' : '') + '.');
    if (r.certItems.length >= 2) working.push(r.certItems.length + ' certifications or courses, including ' + clip(r.certItems[0].text, 60).replace(/\.$/, '') + '.');
    var lead = r.leadItems.filter(function (x) { return /\b(head|leader|captain|coordinator|committee|president|representative|winner|prize|first|gold)\b/i.test(x.text); });
    if (lead.length) working.push('Leadership and activities on the resume, e.g. "' + clip(lead[0].text.split(/[:–]/)[0], 70).replace(/\.$/, '') + '".');
    if (/@/.test(r.all) && /\b\d{10}\b|\+91/.test(r.all) && /linkedin/i.test(r.all)) working.push('Phone, email and LinkedIn are in the header.');
    if (working.length < 3) working.push('Education is listed clearly with institutions.');
    if (working.length < 3) working.push('A single resume that covers education, experience and activities.');
    if (working.length < 3) working.push('A clear programme and degree line at the top.');
    working = working.slice(0, 3).map(function (x) { return clip(x, 170); });
    // ---- holding you back
    if (exp.length && noNum.length) { fix.push(noNum.length + ' of ' + exp.length + ' experience lines have no result or number; add what changed and by how much.'); themes.push('no_results'); }
    var stud = (people.studentText || '').match(/\b(\d{1,3}(?:,\d{2,3})+(?=\s+(?:in sales|sales|rupees|outlet))|\d+(?:\.\d+)?\s?%|\d{2,}\s+(?:clients|calls|outlets|retailers|customers|leads|events|students|farmers|outlet calls))/g) || [];
    var missing = stud.filter(function (x) { return r.all.indexOf(x.replace(/\s.*$/, '')) < 0; });
    if (missing.length) { fix.push('Numbers you gave in the interview (' + clip(missing.slice(0, 2).join(', '), 50) + ') are not on the resume; add them.'); themes.push('missing_evidence'); }
    if (r.objective && /\b(leverage|contribute|growth|organi[sz]ational|dynamic|challenging|utili[sz]e|eager|aspiring|seeking)\b/i.test(r.objective) && !/\b(sales|analyst|marketing|brand|finance|audit|HR|operations)\s+(role|position|executive|manager|analyst)\b/i.test(r.objective)) {
      fix.push('The objective is generic and names no role; replace it with a two-line profile for the role.'); themes.push('generic_objective'); }
    var soft = (r.skillsText.match(SOFT) || []).length;
    if (r.skillsText && soft >= 2 && !TOOLS.test(r.skillsText)) { fix.push('Skills list only soft skills; add the tools you use (Excel, Power BI or similar).'); themes.push('skills_no_tools'); }
    var typos = TYPOS.filter(function (x) { return r.all.indexOf(x[0]) >= 0; });
    if (typos.length) { fix.push('Spelling: "' + typos[0][0].trim() + '" should be "' + typos[0][1].trim() + '"' + (typos[1] ? '; "' + typos[1][0].trim() + '" should be "' + typos[1][1].trim() + '"' : '') + '.'); themes.push('typos'); }
    var short = r.certItems.filter(function (x) { return x.text.length < 45; });
    if (r.certItems.length >= 3 && short.length >= r.certItems.length * 0.7) { fix.push('Certifications are names only; add one line on what you learnt or applied.'); themes.push('skills_not_explained'); }
    var edu = (r.sections['education'] || r.sections['academic'] || []).map(function (x) { return x.text; }).join(' ');
    if (edu && !/%|cgpa|gpa|cpi/i.test(edu)) { fix.push('Education has no scores; add your percentage or CGPA.'); themes.push('missing_basics'); }
    if (fix.length < 4) fix.push('Start every experience line with an action verb and end with the result.');
    if (fix.length < 4) fix.push('Put the points most relevant to the target role first.');
    if (fix.length < 4) fix.push('Keep it to one page with consistent formatting.');
    if (fix.length < 4) fix.push('Add a short line under each role on what you achieved, not only what you did.');
    fix = fix.slice(0, 4).map(function (x) { return clip(x, 140); });
    // ---- rewrite
    var rank = function (x) { return /intern/.test(x.sec) ? 0 : /work experience|professional/.test(x.sec) ? 1 : /experience|project/.test(x.sec) ? 2 : 3; };
    var WEAKSTART = /^(gained|learned|learnt|studied|developed knowledge|got exposure|improved skills|understood|observed)\b/i;
    var base0 = noNum.length ? noNum : exp; if (!base0.length) base0 = (r.looseExp || []).filter(okLine);
    var strongOnes = base0.filter(function (x) { return !WEAKSTART.test(x.text); });
    var pool = base0.slice().sort(function (a, b) { return rank(a) - rank(b) || (WEAKSTART.test(a.text) ? 1 : 0) - (WEAKSTART.test(b.text) ? 1 : 0) || b.text.length - a.text.length; });
    var before = pool.length ? clip(pool[0].text, 230) : '';
    var after = '';
    if (before && before.replace(/[^A-Za-z ]/g, '').length < 35) before = '';
    if (before) {
      var weakLead = /^(gained (hands-on )?(exposure|experience) (to|in)|learned|learnt|studied|responsible for|worked (on|as)|assisted (in|with)|involved in|helped (with|in)?|got exposure to|improved skills in|developed knowledge of)\s+/i, wasWeak = weakLead.test(before);
      var body = before.replace(/\s+\./g, '.').replace(/\.$/, '').replace(weakLead, '').replace(/^the (basics|fundamentals) of\s+/i, '');
      body = body.split(/\s[-–—]\s|, while |; | focusing on /)[0].replace(/\s+,/g, ','); body = clip(body, 140).replace(/\.$/, '');
      var verb = (!wasWeak && /^\w+ed\b/i.test(body)) || /^(conducted|managed|handled|led|built|created|designed|analysed|analyzed|pitched|sold|generated|organised|organized|developed|researched|launched|coordinated|identified|executed|planned|supported|prepared|drove|achieved|acquired|established|contributed)\b/i.test(body) ? '' :
        /^(a|an)\s/i.test(body) && /member|head|lead|volunteer|intern|representative/i.test(body) ? 'Served as ' : /credit|loan|bank|kyc|document|verification/i.test(body) ? 'Supported ' : /video|edit|content|design/i.test(body) ? 'Produced ' : (/research|survey|analys/i.test(body) ? 'Conducted ' : /sales|sell|client|customer/i.test(body) ? 'Handled ' : /social media|content|campaign/i.test(body) ? 'Managed ' : 'Worked on ');
      var metric = /sales|client|customer|outlet/i.test(body + e.domain) ? 'covering [X] clients and [Y] in sales' : /market|brand|social|campaign/i.test(body + e.domain) ? 'reaching [X] people with [Y]% engagement' : /finance|credit|loan|fund|portfolio/i.test(body + e.domain) ? 'across [X] cases with [Y]% accuracy' : 'with a result of [X] in [Y] weeks';
      var lead0 = /^[A-Z]{2}/.test(body) ? body : body.charAt(0).toLowerCase() + body.slice(1);
      after = clip((verb ? verb + lead0 : cap(body)) + ', ' + metric + '.', 235);
    } else { before = 'No experience line found on the resume.'; after = 'Add one line per role: action verb, what you did, and the result in numbers ([X], [Y]%).'; notes.push('No experience lines were found on the resume; please check the resume text.'); }
    return { working: working, fix: fix, before: before, after: after, themes: themes };
  }

  return { write: write, parseNotes: parseNotes, parseResume: parseResume, normaliseCompanies: normaliseCompanies, jaroWinkler: jaroWinkler, imperative: imperative };
});
