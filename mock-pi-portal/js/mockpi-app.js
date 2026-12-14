/* MockPI portal app · v1.0 */
(function () {
  'use strict';
  var CFG = window.MOCKPI_CONFIG, Core = window.MockPICore, Render = window.MockPIRender, Files = window.MockPIFiles, Writer = window.MockPIWriter, ASSETS = window.MOCKPI_ASSETS;
  var $ = function (id) { return document.getElementById(id); };
  var LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  var S = { user: null, token: null, reports: [], inst: [], selected: {}, single: {}, bulk: { docs: [], excels: [], rows: [] }, pdfReady: null };
  var assets = { logoFull: ASSETS.logoFull, logoMark: ASSETS.logoMark };

  // ============================================================ utilities
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function toast(msg, bad) { var t = $('toast'); t.textContent = msg; t.className = 'mp-toast' + (bad ? ' mp-err' : ''); t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(function () { t.hidden = true; }, bad ? 7000 : 3500); }
  function show(id, on) { $(id).hidden = !on; }
  function fileB64(file) {
    return file.arrayBuffer().then(function (buf) {
      var b = new Uint8Array(buf), s = '', chunk = 0x8000;
      for (var i = 0; i < b.length; i += chunk) s += String.fromCharCode.apply(null, b.subarray(i, i + chunk));
      return btoa(s);
    });
  }
  function pill(v) { return '<span class="mp-pill ' + ({ 'Ready': 'mp-v-ready', 'Nearly ready': 'mp-v-nearly', 'Needs work': 'mp-v-needs' }[v] || '') + '">' + esc(v) + '</span>'; }
  function fmtDate(iso) { var d = Core.toDate(iso); return d ? Render.dateLong(d) : ''; }
  function panelistName(raw) { return Core.titleIfUpper(String(raw || '').trim()); }        // exactly as in the evaluation form

  // ============================================================ backend client
  function api(action, payload) {
    var url = LOCAL ? CFG.LOCAL_BACKEND_URL : CFG.BACKEND_URL;
    return getToken().then(function (tok) {
      return fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: action, idToken: tok, payload: payload || {} }) });
    }).then(function (r) { return r.json(); }).then(function (j) {
      if (!j.ok) { var e = new Error(j.error || 'Request failed'); e.code = j.code; if (j.code === 'AUTH') signOut(); throw e; }
      return j;
    });
  }
  function getToken() {
    if (LOCAL) return Promise.resolve(S.token);
    var u = firebase.auth().currentUser; return u ? u.getIdToken() : Promise.resolve('');
  }

  // ============================================================ libraries
  function ensurePdf() {
    if (S.pdfReady) return S.pdfReady;
    S.pdfReady = import(CFG.LIB.pdfjs).then(function (lib) {
      lib.GlobalWorkerOptions.workerSrc = CFG.LIB.pdfWorker;
      Files.use({ pdfjsLib: lib, JSZip: window.JSZip });
      return lib;
    });
    return S.pdfReady;
  }
  function readDoc(file) {
    return (/\.pdf$/i.test(file.name) ? ensurePdf() : Promise.resolve()).then(function () {
      Files.use({ JSZip: window.JSZip });
      return file.arrayBuffer().then(function (buf) { return Files.readText(file.name, buf); });
    }).then(function (t) {
      if (!t || t.replace(/\s/g, '').length < 40) throw new Error(file.name + ' has no readable text (is it a scanned image?).');
      return t;
    });
  }
  function readEvalFile(file) {
    Files.use({ JSZip: window.JSZip });
    return file.arrayBuffer().then(Files.readXlsx).then(function (wb) {
      var sh = wb.sheets.filter(function (s) { return s.name === 'Form Responses 1'; })[0] || wb.sheets[0];
      var res = Core.parseEvaluationTable(sh.rows, file.name);
      if (res.problems.length) throw new Error(file.name + ': ' + res.problems.join(' '));
      res.evals.forEach(function (e) { e.file = file; });
      return res.evals;
    });
  }

  // ============================================================ auth gate + header user widget (same markup as the RFS auth-guard.js)
  function gateShow(which, text) {
    $('mainApp').style.display = 'none';
    $('authGateOverlay').style.display = '';
    ['authGateLoading', 'authGateLoginCard', 'authGateErrorCard'].forEach(function (id) { $(id).style.display = 'none'; });
    if (which === 'loading') { $('authGateLoading').style.display = 'flex'; $('authGateLoadingText').textContent = text || 'Checking access…'; }
    if (which === 'login') $('authGateLoginCard').style.display = '';
    if (which === 'error') { $('authGateErrorCard').style.display = ''; $('authDeniedEmailText').textContent = text || ''; }
    $('gateLocalLogin').style.display = LOCAL && which === 'login' ? '' : 'none';
    userWidget(null);
  }
  function gateError(email, reason) { gateShow('error', email); $('authDeniedReason').textContent = reason; }
  function initials(name) {
    var raw = String(name || 'CC').trim(), parts = raw.indexOf('@') >= 0 ? raw.split('@')[0].split(/[._\-\s]+/).filter(Boolean) : raw.split(/\s+/).filter(Boolean);
    return (parts.length >= 2 ? parts[0][0] + parts[parts.length - 1][0] : (parts[0] || 'CC').substring(0, 2)).toUpperCase();
  }
  function userWidget(u) {
    var w = $('headerUserWidget');
    if (!u) {
      w.innerHTML = '<div class="auth-admin-pill rfs-guest-pill" id="authGuestPill"><div class="auth-admin-info"><span class="auth-admin-name">Guest</span>' +
        '<span class="auth-admin-tag user-tag">Not signed in</span></div><button type="button" class="btn-admin-signout" id="guestSignInBtn" title="Sign in with Google">Sign In</button></div>';
      $('guestSignInBtn').onclick = signIn; return;
    }
    var name = u.displayName || u.email;
    w.innerHTML = '<div class="auth-admin-pill" id="authAdminPill"><div class="auth-admin-avatar"><span class="auth-admin-avatar-initials">' + esc(initials(name)) + '</span></div>' +
      '<div class="auth-admin-info"><span class="auth-admin-name">' + esc(name) + '</span>' +
      (u.isCoFounder ? '<span class="auth-admin-tag cofounder-badge">👑 Co-Founder</span>' : '<span class="auth-admin-tag user-tag">👤 Verified User</span>') + '</div>' +
      '<button type="button" class="btn-admin-signout" id="adminSignOutBtn" title="Switch account / Sign Out">Sign Out</button></div>';
    $('adminSignOutBtn').onclick = signOut;
  }
  function start() {
    if (getComputedStyle(document.documentElement).getPropertyValue('--color-gold').trim()) document.documentElement.classList.add('rfs-css');
    var bm = $('brandMark'); if (bm && !bm.getAttribute('src')) bm.src = ASSETS.logoMark;
    var gl = $('gateLogo'); if (gl && !gl.getAttribute('src')) gl.src = ASSETS.logoFull;
    $('gateGoogleSignInBtn').onclick = signIn; $('gateTryAgainBtn').onclick = function () { signOut(true); };
    if (LOCAL) {
      $('gateLocalLogin').innerHTML = '<b>Local preview</b> · in-memory test backend, no Google or AI.<input id="devEmail" value="support@mycareercompany.com" aria-label="Test email">' +
        '<button type="button" class="mp-btn mp-btn-primary" id="devGo" style="width:100%">Test Sign-In</button>';
      $('devGo').onclick = function () { S.token = 'dev:' + $('devEmail').value.trim().toLowerCase(); whoami(); };
      gateShow('login'); return;
    }
    if (/PASTE_/.test(CFG.BACKEND_URL) || /PASTE_/.test(CFG.FIREBASE.apiKey)) { gateError('Setup not finished', ': add the backend URL and Firebase config in mockpi-config.js.'); return; }
    if (!firebase.apps.length) firebase.initializeApp(CFG.FIREBASE);
    gateShow('loading', 'Loading…');
    firebase.auth().onAuthStateChanged(function (u) { if (!u) { gateShow('login'); return; } whoami(); });
  }
  function signIn() {
    if (LOCAL) { gateShow('login'); return; }
    var p = new firebase.auth.GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' });
    firebase.auth().signInWithPopup(p).catch(function (e) { if (e && e.code !== 'auth/popup-closed-by-user') toast('Sign-in failed: ' + e.message, true); });
  }
  function signOut(again) {
    S.user = null; S.token = null;
    if (LOCAL) { gateShow('login'); return; }
    firebase.auth().signOut().then(function () { if (again === true) signIn(); });
  }
  function whoami() {
    gateShow('loading', 'Checking access…');
    api('whoami').then(function (w) {
      if (!w.hasAccess) { gateError(w.email, 'does not have access to MockPI. Ask a co-founder to add you in the Access tab.'); return; }
      var fu = !LOCAL && firebase.auth().currentUser;
      S.user = w; w.displayName = (fu && fu.displayName) || '';
      $('authGateOverlay').style.display = 'none'; $('mainApp').style.display = '';
      userWidget(w);
      $('navBtnRepository').style.display = 'inline-flex';
      $('navBtnAccess').style.display = w.isCoFounder ? 'inline-flex' : 'none';
      if (w.backend && !w.backend.ownerOk) toast('Warning: the backend is not running as support@mycareercompany.com, so nothing can be saved. See the setup guide.', true);
      tab('diag');
    }).catch(function (e) { gateError('', e.message); });
  }

  // ============================================================ tabs
  function tab(name) {
    var map = { diag: ['navBtnDiagnostic', 'mpPaneDiag'], repo: ['navBtnRepository', 'mpPaneRepo'], access: ['navBtnAccess', 'mpPaneAccess'] };
    Object.keys(map).forEach(function (k) { $(map[k][0]).classList.toggle('active', k === name); $(map[k][1]).style.display = k === name ? '' : 'none'; });
    if (name === 'repo') loadRepo();
    if (name === 'access') loadAccess();
  }

  // ============================================================ rendering with fit check
  function frameDoc(frame, html) {
    return new Promise(function (res) {
      frame.onload = function () { var d = frame.contentDocument; (d.fonts ? d.fonts.ready : Promise.resolve()).then(function () { setTimeout(function () { res(d); }, 60); }); };
      frame.srcdoc = html;
    });
  }
  function renderFit(make, startFit) {
    var fit = startFit || 0;
    function attempt() {
      var html = make(fit), fr = document.createElement('iframe');     // a fresh frame per check: bulk runs render in parallel
      fr.className = 'mp-measure'; fr.setAttribute('aria-hidden', 'true'); document.body.appendChild(fr);
      return frameDoc(fr, html).then(function (d) {
        var over = Render.overflowReport(d); fr.remove();
        if (over.length && fit < 3) { fit++; return attempt(); }
        return { html: html, fit: fit, overflow: over };
      });
    }
    return attempt();
  }
  function studentHtml(rec) {
    var v = Core.studentView(rec);
    return renderFit(function (fit) { return Render.studentReport(v, assets, { fit: fit }); }, rec.fit || 0);
  }
  function printHtml(html, filename) {
    var w = window.open('', '_blank');
    if (!w) { toast('Allow pop-ups for this site to download the PDF.', true); return; }
    w.document.open(); w.document.write(html); w.document.close(); w.document.title = filename;
    var go = function () { w.focus(); w.print(); };
    (w.document.fonts ? w.document.fonts.ready : Promise.resolve()).then(function () { setTimeout(go, 400); });
  }
  function pdfName(rec) { return 'MCC_Mock_PI_Report_' + rec.student.displayName.replace(/\s+/g, '_'); }

  // ============================================================ building a record from inputs
  function verdictFor(e) { return Core.computeFacts(e, {}).band; }                        // uniform rule for every report
  function prepare(e) {
    var date = Core.resolveInterviewDate(e), ov = { verdict: verdictFor(e), panelist: panelistName(e.panelistSheet), twoPanelists: /\s(&|and)\s|,/.test(e.panelistSheet), date: Core.ymd(date.date), session: CFG.SESSION };
    var facts = Core.computeFacts(e, { verdict: ov.verdict });
    var notes = [];
    if (date.note) notes.push(date.note);
    if (ov.verdict !== e.rec) notes.push('Verdict set to the score band "' + ov.verdict + '"; the panelist recommended "' + e.rec + '".');
    if (ov.twoPanelists) notes.push('Two panelists detected in "' + e.panelistSheet + '": check the names.');
    return { ov: ov, facts: facts, notes: notes, date: date.date };
  }
  /** Runs the whole pipeline for one candidate: read files → upload → AI text → record (not saved). */
  function buildRecord(e, resumeFile, transcriptFile, batchId, progress) {
    progress = progress || function () {};
    var pre = prepare(e), texts = {}, inputs = { resumeName: resumeFile.name, transcriptName: transcriptFile.name, excelName: e.file ? e.file.name : '' };
    progress('Reading the resume and transcript');
    return Promise.all([readDoc(resumeFile), readDoc(transcriptFile)]).then(function (t) {
      texts.resume = t[0]; texts.transcript = t[1];
      progress('Saving the input files to Drive');
      return Promise.all([
        fileB64(resumeFile).then(function (b) { return api('uploadFile', { kind: 'resume', name: resumeFile.name, mimeType: resumeFile.type, base64: b, batchId: batchId, college: e.college }); }),
        fileB64(transcriptFile).then(function (b) { return api('uploadFile', { kind: 'transcript', name: transcriptFile.name, mimeType: transcriptFile.type, base64: b, batchId: batchId, college: e.college }); })
      ]);
    }).then(function (ids) {
      inputs.resumeFileId = ids[0].fileId; inputs.transcriptFileId = ids[1].fileId; inputs.excelFileId = e.excelFileId || '';
      var builtin = function (why) {
        var w = Writer.write({ e: e, facts: pre.facts, resumeText: texts.resume, transcriptText: texts.transcript, panelist: pre.ov.panelist, twoPanelists: pre.ov.twoPanelists,
          knownCompanies: CFG.KNOWN_COMPANIES, defaultYear: CFG.DEFAULT_YEAR });
        var n = Object.assign({}, w.profile, w.narrative);
        return { narrative: n, assumptions: (why ? [why] : []).concat(w.assumptions), model: 'built-in writer' };
      };
      var useAi = CFG.WRITER !== 'builtin' && S.user && S.user.backend && S.user.backend.aiKey;
      if (!useAi) { progress('Writing the report text (built-in writer)'); return builtin(''); }
      progress('Writing the report text with AI (about 1 minute)');
      var facts = Core.aiFacts(e, pre.facts, { panelist: pre.ov.panelist, twoPanelists: pre.ov.twoPanelists, date: pre.date, knownCompanies: CFG.KNOWN_COMPANIES, defaultYear: CFG.DEFAULT_YEAR });
      return api('aiStudent', { facts: facts, resumeText: texts.resume, transcriptText: texts.transcript })
        .catch(function (er) { progress('AI unavailable: using the built-in writer'); return builtin('The AI could not write this report (' + er.message + '); the built-in writer was used.'); });
    }).then(function (ai) {
      var n = Core.neutralDeep(ai.narrative), prof = ['display_name', 'pronoun', 'programme', 'spec', 'background', 'role_discussed'], narrative = {};      // they / their for everyone
      Object.keys(n).forEach(function (k) { if (prof.indexOf(k) < 0) narrative[k] = n[k]; });
      var rec = {
        version: 'mockpi-1', status: 'final', source: 'portal', model: ai.model, writer: ai.model === 'built-in writer' ? 'built-in' : 'ai',
        student: { sheetName: e.sheetName, displayName: n.display_name || e.sheetName, pronoun: 'they', programme: n.programme || '', institute: e.college,
                   background: n.background || '', roleDiscussed: n.role_discussed || '', spec: n.spec || e.domain },
        eval: { timestamp: e.timestamp ? e.timestamp.toISOString() : '', email: e.email, college: e.college, domain: e.domain, panelistSheet: e.panelistSheet,
                dateSheet: Core.ymd(e.dateSheet), ratings: e.ratings, oiText: e.oiText, strengths: e.strengths, improve: e.improve, rec: e.rec },
        overrides: pre.ov, narrative: narrative, assumptions: pre.notes.concat(ai.assumptions || []), fit: 0, inputs: inputs
      };
      var val = Core.validateNarrative(rec.narrative, pre.facts);
      if (!val.ok || rec.assumptions.length) rec.status = 'review';
      rec._validation = val;
      return rec;
    });
  }
  function uploadExcel(file, batchId) {
    if (file._uploaded) return Promise.resolve(file._uploaded);
    return fileB64(file).then(function (b) { return api('uploadFile', { kind: 'excel', name: file.name, mimeType: file.type, base64: b, batchId: batchId }); })
      .then(function (r) { file._uploaded = r.fileId; return r.fileId; });
  }
  function saveRecord(rec, mode) {
    return studentHtml(rec).then(function (out) {
      rec.fit = out.fit; var clean = JSON.parse(JSON.stringify(rec)); delete clean._validation;
      if (out.overflow.length) clean.assumptions = (clean.assumptions || []).concat(['Page ' + out.overflow.map(function (o) { return o.page; }).join(', ') + ' is slightly long; shorten the text.']);
      return api('saveReport', { record: clean, html: out.html, mode: mode }).then(function (r) { rec.id = r.reportId; return r; });
    });
  }

  // ============================================================ DIAGNOSTIC · single
  function setDrop(inputId, labelId, emId, multi) {
    var inp = $(inputId), lab = $(labelId);
    inp.addEventListener('change', function () { onFiles(inputId, Array.prototype.slice.call(inp.files)); });
    ['dragover', 'dragenter'].forEach(function (ev) { lab.addEventListener(ev, function (x) { x.preventDefault(); lab.classList.add('mp-over'); }); });
    ['dragleave', 'drop'].forEach(function (ev) { lab.addEventListener(ev, function () { lab.classList.remove('mp-over'); }); });
    lab.addEventListener('drop', function (x) { x.preventDefault(); onFiles(inputId, Array.prototype.slice.call(x.dataTransfer.files)); });
  }
  function onFiles(inputId, files) {
    if (!files.length) return;
    var setName = function (em, lab, txt) { $(em).textContent = txt; $(lab).classList.add('mp-has'); };
    if (inputId === 'fResume') { S.single.resume = files[0]; setName('nResume', 'dropResume', files[0].name); autoPick(); }
    if (inputId === 'fTranscript') { S.single.transcript = files[0]; setName('nTranscript', 'dropTranscript', files[0].name); autoPick(); }
    if (inputId === 'fExcel') {
      S.single.excel = files[0]; setName('nExcel', 'dropExcel', files[0].name);
      readEvalFile(files[0]).then(function (ev) {
        S.single.evals = ev;
        $('selCandidate').innerHTML = ev.map(function (e, i) { return '<option value="' + i + '">' + esc(e.sheetName + ' · ' + e.college + ' · ' + e.domain + (e.rowProblems.length ? ' · ⚠ ' + e.rowProblems[0] : '')) + '</option>'; }).join('');
        show('pickRow', true); autoPick();
        $('btnGenerate').disabled = !(S.single.resume && S.single.transcript && S.single.evals && S.single.evals.length);
      }).catch(function (er) { toast(er.message, true); });
    }
    if (inputId === 'fDocs') { S.bulk.docs = S.bulk.docs.concat(files); $('nDocs').textContent = S.bulk.docs.length + ' files'; $('dropDocs').classList.add('mp-has'); }
    if (inputId === 'fExcels') { S.bulk.excels = S.bulk.excels.concat(files); $('nExcels').textContent = S.bulk.excels.map(function (f) { return f.name; }).join(', '); $('dropExcels').classList.add('mp-has'); }
    $('btnGenerate').disabled = !(S.single.resume && S.single.transcript && S.single.evals && S.single.evals.length);
    $('btnMatch').disabled = !(S.bulk.docs.length && S.bulk.excels.length);
  }
  function autoPick() {
    var ev = S.single.evals; if (!ev || !ev.length) return;
    var names = [S.single.resume, S.single.transcript].filter(Boolean).map(function (f) { return f.name; });
    if (!names.length) { $('pickNote').textContent = 'Choose the candidate.'; return; }
    var best = -1, bs = 0;
    ev.forEach(function (e, i) { var s = names.reduce(function (a, n) { return a + Core.nameScore(n, e.sheetName); }, 0); if (s > bs) { bs = s; best = i; } });
    if (best >= 0) { $('selCandidate').value = String(best); $('pickNote').textContent = 'Picked from the file names. Change it if wrong.'; }
    else $('pickNote').textContent = 'Could not match the file names: choose the candidate.';
  }
  function runSingle() {
    var e = S.single.evals[+$('selCandidate').value], steps = $('singleSteps'), batch = 'Single-' + new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    if (e.rowProblems.length) { toast('This form row has problems: ' + e.rowProblems.join(' '), true); return; }
    steps.hidden = false; steps.innerHTML = ''; $('btnGenerate').disabled = true;
    var step = function (t) { Array.prototype.forEach.call(steps.children, function (li) { li.className = 'mp-done'; }); var li = document.createElement('li'); li.className = 'mp-run'; li.textContent = t; steps.appendChild(li); };
    step('Saving the evaluation form');
    uploadExcel(S.single.excel, batch).then(function (fid) {
      e.excelFileId = fid;
      return api('saveEvaluations', { rows: [serialEval(e)], source: S.single.excel.name, excelFileId: fid });
    }).then(function () { return buildRecord(e, S.single.resume, S.single.transcript, batch, step); })
      .then(function (rec) { step('Ready for review'); steps.lastChild.className = 'mp-done'; openReview(rec, true); })
      .catch(function (er) { var li = document.createElement('li'); li.className = 'mp-err'; li.textContent = er.message; steps.appendChild(li); })
      .then(function () { $('btnGenerate').disabled = false; });
  }
  function serialEval(e) { return { sheetName: e.sheetName, timestamp: e.timestamp ? e.timestamp.toISOString() : '', college: e.college, domain: e.domain, panelistSheet: e.panelistSheet, dateSheet: Core.ymd(e.dateSheet), ratings: e.ratings, oiText: e.oiText, strengths: e.strengths, improve: e.improve, rec: e.rec }; }

  // ============================================================ DIAGNOSTIC · bulk
  function runMatch() {
    $('bulkStatus').textContent = 'Reading the evaluation forms…';
    Promise.all(S.bulk.excels.map(readEvalFile)).then(function (lists) {
      var all = [], seen = {}, dupNotes = [];
      lists.forEach(function (l) { l.forEach(function (e) {
        var k = e.sheetName.toLowerCase() + '|' + e.college.toLowerCase();
        if (seen[k]) { dupNotes.push(e.sheetName); if ((e.timestamp || 0) > (seen[k].timestamp || 0)) { all[all.indexOf(seen[k])] = e; seen[k] = e; } return; }
        seen[k] = e; all.push(e);
      }); });
      var m = Core.matchFiles(S.bulk.docs.map(function (f) { return { name: f.name, f: f }; }), all);
      S.bulk.rows = all.map(function (e, i) {
        var mine = m.filter(function (x) { return x.studentIndex === i; });
        var r = mine.filter(function (x) { return x.kind === 'resume'; })[0], t = mine.filter(function (x) { return x.kind === 'transcript'; })[0];
        return { e: e, resume: r ? r.file.f : null, transcript: t ? t.file.f : null, notes: mine.map(function (x) { return x.note; }).filter(Boolean), status: '' };
      });
      var un = m.filter(function (x) { return x.studentIndex < 0; }).map(function (x) { return x.file.name + (x.note ? ' (' + x.note + ')' : ''); });
      $('unmatched').textContent = (un.length ? 'Files not matched to anyone: ' + un.join('; ') + '. Pick them manually in the table. ' : '') + (dupNotes.length ? 'Duplicate form rows (latest kept): ' + dupNotes.join(', ') + '.' : '');
      drawMatch(); show('matchWrap', true); $('bulkStatus').textContent = all.length + ' candidates in the forms · ' + S.bulk.docs.length + ' files';
    }).catch(function (er) { $('bulkStatus').textContent = ''; toast(er.message, true); });
  }
  function fileSelect(row, kind, idx) {
    var cur = row[kind];
    return '<select data-i="' + idx + '" data-k="' + kind + '"><option value="">— none —</option>' + S.bulk.docs.map(function (f, j) {
      return '<option value="' + j + '"' + (cur === f ? ' selected' : '') + '>' + esc(f.name) + '</option>'; }).join('') + '</select>';
  }
  function drawMatch() {
    var tb = $('matchTable').querySelector('tbody');
    tb.innerHTML = S.bulk.rows.map(function (r, i) {
      var st = r.status || (r.e.rowProblems.length ? '<span class="mp-st-fail">Form row problem</span>' : (!r.resume || !r.transcript ? '<span class="mp-st-fail">Missing file</span>' : 'Ready'));
      return '<tr><td><b>' + esc(r.e.sheetName) + '</b>' + (r.notes.length ? '<div class="mp-muted mp-small">' + esc(r.notes.join(' ')) + '</div>' : '') + '</td><td>' + esc(r.e.college) + '</td><td>' + fileSelect(r, 'resume', i) +
        '</td><td>' + fileSelect(r, 'transcript', i) + '</td><td class="mp-stc">' + st + '</td></tr>';
    }).join('');
    Array.prototype.forEach.call(tb.querySelectorAll('select'), function (s) {
      s.onchange = function () { var r = S.bulk.rows[+s.dataset.i]; r[s.dataset.k] = s.value === '' ? null : S.bulk.docs[+s.value]; r.status = ''; drawMatch(); };
    });
  }
  function runBulk(onlyFailed) {
    var batch = 'Bulk-' + new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    var todo = S.bulk.rows.filter(function (r) { return r.resume && r.transcript && !r.e.rowProblems.length && (!onlyFailed || r.failed) && !r.savedId; });
    if (!todo.length) { toast('Nothing to generate: every candidate needs a resume and a transcript.', true); return; }
    $('btnBulkGo').disabled = true; $('btnBulkRetry').hidden = true;
    var excelIds = {};
    var up = S.bulk.excels.reduce(function (p, f) { return p.then(function () { return uploadExcel(f, batch).then(function (id) { excelIds[f.name] = id; }); }); }, Promise.resolve());
    up.then(function () {
      return api('saveEvaluations', { rows: S.bulk.rows.map(function (r) { return serialEval(r.e); }), source: S.bulk.excels.map(function (f) { return f.name; }).join(', ') });
    }).then(function () {
      var queue = todo.slice(), done = 0;
      function setStatus(r, html) { r.status = html; drawMatch(); }
      function worker() {
        var r = queue.shift(); if (!r) return Promise.resolve();
        r.e.excelFileId = excelIds[r.e.file.name] || '';
        return buildRecord(r.e, r.resume, r.transcript, batch, function (t) { setStatus(r, '<span class="mp-muted">' + esc(t) + '…</span>'); })
          .then(function (rec) { setStatus(r, '<span class="mp-muted">Saving…</span>'); return saveRecord(rec, 'new').then(function (s) { return [rec, s]; }); })
          .then(function (x) {
            var rec = x[0], v = Core.studentView(rec); r.failed = false; r.savedId = x[1].reportId;
            setStatus(r, (rec.status === 'final' ? '<span class="mp-st-final">Saved</span>' : '<span class="mp-st-review">Saved · needs review</span>') + ' · ' + Core.fmt(v.facts.score) + ' · ' + esc(v.verdict));
          })
          .catch(function (er) { r.failed = true; setStatus(r, '<span class="mp-st-fail">Failed: ' + esc(er.message) + '</span>'); })
          .then(function () { done++; $('bulkStatus').textContent = done + ' of ' + todo.length + ' processed'; return worker(); });
      }
      var n = Math.max(1, Math.min(CFG.BULK_PARALLEL || 1, todo.length)), ws = [];
      for (var i = 0; i < n; i++) ws.push(worker());
      return Promise.all(ws);
    }).then(function () {
      var failed = S.bulk.rows.filter(function (r) { return r.failed; }).length;
      $('btnBulkRetry').hidden = !failed; $('btnBulkGo').disabled = false;
      toast(failed ? failed + ' failed: use "Retry failed".' : 'All reports saved to the repository.', !!failed);
    }).catch(function (er) { $('btnBulkGo').disabled = false; toast(er.message, true); });
  }

  // ============================================================ REVIEW (new or existing record)
  var REV = null;
  function field(label, key, val, type) {
    if (type === 'select') return '<label>' + label + '<select data-k="' + key + '">' + val.opts.map(function (o) { return '<option' + (o === val.v ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select></label>';
    if (type === 'check') return '<label><input type="checkbox" data-k="' + key + '"' + (val ? ' checked' : '') + ' style="width:auto;display:inline"> ' + label + '</label>';
    return '<label>' + label + '<input data-k="' + key + '" value="' + esc(val) + '"></label>';
  }
  function openReview(rec, isNew) {
    REV = { rec: JSON.parse(JSON.stringify(rec)), isNew: isNew };
    REV.rec.narrative = Core.neutralDeep(REV.rec.narrative); REV.rec.student.pronoun = 'they';
    var r = REV.rec, f = Core.computeFacts(Core.evalFromRecord(r), {});
    $('revTitle').textContent = (isNew ? 'Review new report · ' : 'Edit report · ') + r.student.displayName;
    var val = rec._validation || Core.validateNarrative(r.narrative, Core.studentView(r).facts);
    $('revForm').innerHTML =
      (r.assumptions && r.assumptions.length ? '<div class="mp-alert mp-warn"><b>Please check</b><ul>' + r.assumptions.map(function (a) { return '<li>' + esc(a) + '</li>'; }).join('') + '</ul></div>' : '<div class="mp-alert mp-ok">No assumptions were needed.</div>') +
      '<div id="revVal">' + valHtml(val) + '</div>' +
      field('Student name (as on the report)', 's.displayName', r.student.displayName) +
      field('College code', 's.institute', r.student.institute) +
      '<div class="mp-two">' + field('Programme', 's.programme', r.student.programme) + field('Specialisation', 's.spec', r.student.spec) + '</div>' +
      field('Background', 's.background', r.student.background) + field('Role discussed', 's.roleDiscussed', r.student.roleDiscussed) +
      '<p class="mp-small mp-muted">Panelist (from the evaluation form): <b>' + esc(r.overrides.panelist) + '</b>' + (r.overrides.twoPanelists ? ' · two panelists' : '') +
      '<br>Verdict (score-based, same rule for every report): <b>' + esc(f.band) + '</b>' + (r.eval.rec !== f.band ? ' · panelist recommended ' + esc(r.eval.rec) : '') +
      '<br>Report text written by: <b>' + esc(r.model || (r.source === 'seed (Dec 2026 BVIMSR reports)' ? 'MCC team' : '—')) + '</b></p>' +
      field('Interview date (YYYY-MM-DD)', 'o.date', r.overrides.date) +
      field('Status', 'status', { opts: ['final', 'review'], v: r.status }, 'select') +
      '<details><summary class="mp-small"><b>Edit all report text (advanced)</b></summary><textarea id="revJson" style="min-height:300px;font-family:monospace;font-size:11px">' + esc(JSON.stringify(r.narrative, null, 1)) + '</textarea></details>' +
      '<div class="mp-row"><button class="mp-btn mp-btn-secondary" id="revPreview">Update preview</button><button class="mp-btn mp-btn-primary" id="revSave">' + (isNew ? 'Save to repository' : 'Save changes') + '</button><button class="mp-btn mp-btn-ghost" id="revPdf">Download PDF</button></div>' +
      (isNew ? '' : '<p class="mp-muted mp-small">Report id: ' + esc(r.id || '') + '</p>');
    show('review', true);
    $('revPreview').onclick = function () { readForm() && preview(); };
    $('revSave').onclick = function () {
      if (!readForm()) return;
      $('revSave').disabled = true;
      saveRecord(REV.rec, REV.isNew ? 'new' : 'update').then(function () { toast('Saved to the repository.'); show('review', false); if (!$('pane-repo').hidden) loadRepo(); })
        .catch(function (er) { toast(er.message, true); }).then(function () { $('revSave').disabled = false; });
    };
    $('revPdf').onclick = function () { if (readForm()) studentHtml(REV.rec).then(function (o) { printHtml(o.html, pdfName(REV.rec)); }); };
    preview();
  }
  function valHtml(val) {
    return (val.errors.length ? '<div class="mp-alert mp-err"><b>Must fix before sharing</b><ul>' + val.errors.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>' : '') +
      (val.warnings.length ? '<div class="mp-alert mp-warn"><b>Check</b><ul>' + val.warnings.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>' : '');
  }
  function readForm() {
    var r = REV.rec;
    Array.prototype.forEach.call($('revForm').querySelectorAll('[data-k]'), function (el) {
      var k = el.dataset.k, v = el.type === 'checkbox' ? el.checked : el.value.trim();
      if (k.indexOf('s.') === 0) r.student[k.slice(2)] = v; else if (k.indexOf('o.') === 0) r.overrides[k.slice(2)] = v; else r[k] = v;
    });
    try { r.narrative = Core.neutralDeep(JSON.parse($('revJson').value)); } catch (e) { toast('The report text (advanced) is not valid JSON: ' + e.message, true); return false; }
    r.student.pronoun = 'they';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(r.overrides.date)) { toast('Interview date must look like 2026-12-06.', true); return false; }
    r.overrides.verdict = Core.computeFacts(Core.evalFromRecord(r), {}).band;
    var val = Core.validateNarrative(r.narrative, Core.studentView(r).facts);
    $('revVal').innerHTML = valHtml(val);
    return true;
  }
  function preview() {
    studentHtml(REV.rec).then(function (o) {
      REV.rec.fit = o.fit;
      $('revFrame').srcdoc = o.html;
      if (o.overflow.length) toast('Page ' + o.overflow.map(function (x) { return x.page; }).join(', ') + ' is too long even after tightening: shorten the text.', true);
    }).catch(function (er) { toast('Preview failed: ' + er.message, true); });
  }

  // ============================================================ REPOSITORY
  function loadRepo() {
    $('repoTable').querySelector('tbody').innerHTML = '<tr><td colspan="9" class="mp-muted">Loading…</td></tr>';
    Promise.all([api('listReports', {}), api('listInstitutional', {})]).then(function (x) {
      S.reports = x[0].reports; S.inst = x[1].items;
      var cols = {}; S.reports.forEach(function (r) { cols[r.college] = 1; });
      var cur = $('fltCollege').value;
      $('fltCollege').innerHTML = '<option value="">All colleges</option>' + Object.keys(cols).sort().map(function (c) { return '<option' + (c === cur ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('');
      drawRepo(); drawInst();
    }).catch(function (er) { toast(er.message, true); });
  }
  function drawRepo() {
    var c = $('fltCollege').value, st = $('fltStatus').value, q = $('fltSearch').value.trim().toLowerCase();
    var list = S.reports.filter(function (r) { return (!c || r.college === c) && (!st || r.status === st) && (!q || String(r.student).toLowerCase().indexOf(q) >= 0); })
      .sort(function (a, b) { return String(b.interviewDate).localeCompare(String(a.interviewDate)) || String(a.student).localeCompare(String(b.student)); });
    S.shown = list;
    $('repoTable').querySelector('tbody').innerHTML = list.length ? list.map(function (r) {
      return '<tr><td><input type="checkbox" data-id="' + esc(r.reportId) + '"' + (S.selected[r.reportId] ? ' checked' : '') + '></td><td><b>' + esc(r.student) + '</b></td><td>' + esc(r.college) + '</td><td>' + esc(r.domain) +
        '</td><td>' + esc(Core.fmt(+r.score)) + '</td><td>' + pill(r.verdict) + '</td><td>' + esc(fmtDate(r.interviewDate)) + '</td><td class="' + (r.status === 'final' ? 'mp-st-final' : 'mp-st-review') + '">' + (r.status === 'final' ? 'Final' : 'Needs review') +
        (+r.assumptions ? ' <span class="mp-muted mp-small">(' + r.assumptions + ' notes)</span>' : '') + '</td><td><button class="mp-link" data-act="view" data-id="' + esc(r.reportId) + '">View</button><button class="mp-link" data-act="pdf" data-id="' + esc(r.reportId) +
        '">PDF</button><button class="mp-link" data-act="edit" data-id="' + esc(r.reportId) + '">Edit</button>' + (S.user.isCoFounder ? '<button class="mp-link mp-danger" data-act="archive" data-id="' + esc(r.reportId) + '">Archive</button>' : '') + '</td></tr>';
    }).join('') : '<tr><td colspan="9" class="mp-muted">No reports yet.</td></tr>';
    selBar();
  }
  function selBar() {
    var ids = Object.keys(S.selected).filter(function (k) { return S.selected[k]; });
    show('selBar', ids.length > 0);
    var cols = {}; ids.forEach(function (id) { var r = S.reports.filter(function (x) { return x.reportId === id; })[0]; if (r) cols[r.college] = 1; });
    $('selCount').textContent = ids.length + ' report' + (ids.length === 1 ? '' : 's') + ' selected' + (Object.keys(cols).length > 1 ? ' · ⚠ from ' + Object.keys(cols).length + ' colleges' : '');
  }
  function repoClick(ev) {
    var b = ev.target;
    if (b.type === 'checkbox' && b.dataset.id) { S.selected[b.dataset.id] = b.checked; selBar(); return; }
    var id = b.dataset.id, act = b.dataset.act; if (!act) return;
    if (act === 'archive') { if (!confirm('Archive this report? It disappears from the list but stays in Drive.')) return; api('archiveReport', { reportId: id }).then(function () { toast('Archived.'); delete S.selected[id]; loadRepo(); }).catch(function (er) { toast(er.message, true); }); return; }
    var win = act === 'pdf' ? window.open('', '_blank') : null;
    api('getReport', { reportId: id }).then(function (g) {
      var rec = g.record;
      if (act === 'edit') { openReview(rec, false); return; }
      return studentHtml(rec).then(function (o) {
        api('saveReportHtml', { reportId: id, html: o.html }).catch(function () {});
        if (act === 'view') { $('viewTitle').textContent = rec.student.displayName; $('viewFrame').srcdoc = o.html; show('viewer', true); $('viewPdf').onclick = function () { printHtml(o.html, pdfName(rec)); }; }
        if (act === 'pdf' && win) { win.document.open(); win.document.write(o.html); win.document.close(); win.document.title = pdfName(rec); (win.document.fonts ? win.document.fonts.ready : Promise.resolve()).then(function () { setTimeout(function () { win.focus(); win.print(); }, 400); }); }
      });
    }).catch(function (er) { if (win) win.close(); toast(er.message, true); });
  }

  // ============================================================ INSTITUTIONAL
  var INST = null;
  function dateText(dates) {
    var ds = dates.filter(Boolean).sort(function (a, b) { return a - b; }); if (!ds.length) return '';
    var a = ds[0], b = ds[ds.length - 1];
    if (Core.ymd(a) === Core.ymd(b)) return Render.dateLong(a);
    if (a.getUTCFullYear() === b.getUTCFullYear() && a.getUTCMonth() === b.getUTCMonth()) return a.getUTCDate() + '–' + Render.dateLong(b);
    return Render.dateLong(a) + ' – ' + Render.dateLong(b);
  }
  function openInst() {
    var ids = Object.keys(S.selected).filter(function (k) { return S.selected[k]; });
    toast('Loading ' + ids.length + ' reports…');
    api('getReports', { reportIds: ids }).then(function (g) {
      var recs = g.records, rows = recs.map(Core.cohortRow), code = recs[0].student.institute, col = CFG.COLLEGES[code] || {};
      INST = { recs: recs, rows: rows, C: Core.computeCohort(rows), inst: { code: code, fullName: col.fullName || code, dateText: dateText(rows.map(function (r) { return r.date; })), registered: recs.length, absent: [],
        logoKey: col.logo && ASSETS[col.logo] ? col.logo : '', logoData: '', emphasiseEnglish: CFG.EMPHASISE_ENGLISH, year: new Date().getFullYear() }, narrative: null };
      drawInstForm(); show('instDlg', true);
    }).catch(function (er) { toast(er.message, true); });
  }
  function drawInstForm() {
    var i = INST.inst, C = INST.C;
    $('instForm').innerHTML = '<div class="mp-alert mp-ok">' + C.N + ' students · average ' + Core.r0(C.avg) + ' · ' + C.cnt['Ready'] + ' Ready, ' + C.cnt['Nearly ready'] + ' Nearly ready, ' + C.cnt['Needs work'] + ' Needs work</div>' +
      '<div class="mp-two"><label>College code<input id="iCode" value="' + esc(i.code) + '"></label><label>Year (©)<input id="iYear" value="' + esc(i.year) + '"></label></div>' +
      '<label>College full name<input id="iName" value="' + esc(i.fullName) + '"></label>' +
      '<label>Assessment date (as printed)<input id="iDate" value="' + esc(i.dateText) + '"></label>' +
      '<div class="mp-two"><label>Students registered<input id="iReg" type="number" min="' + C.N + '" value="' + esc(i.registered) + '"></label><label>Logo<select id="iLogo"><option value="">MCC logo only</option>' +
      Object.keys(ASSETS).filter(function (k) { return k !== 'logoFull' && k !== 'logoMark'; }).map(function (k) { return '<option value="' + k + '"' + (i.logoKey === k ? ' selected' : '') + '>' + k.toUpperCase() + ' logo</option>'; }).join('') +
      '<option value="upload">Upload a logo…</option></select></label></div><input type="file" id="iLogoFile" accept="image/png,image/jpeg" hidden>' +
      '<label>Absent students (one per line, optional)<textarea id="iAbsent" style="min-height:50px">' + esc(i.absent.join('\n')) + '</textarea></label>' +
      '<label><input type="checkbox" id="iEng"' + (i.emphasiseEnglish ? ' checked' : '') + ' style="width:auto;display:inline"> Show English &amp; communication as critical</label>' +
      '<div class="mp-row"><button class="mp-btn mp-btn-secondary" id="iAi">Write the text (AI)</button><button class="mp-btn mp-btn-ghost" id="iDefault">Use standard text</button></div>' +
      '<div id="iAssume"></div><details' + (INST.narrative ? ' open' : '') + '><summary class="mp-small"><b>Edit the report text (advanced)</b></summary><textarea id="iJson" style="min-height:260px;font-family:monospace;font-size:11px">' +
      esc(INST.narrative ? JSON.stringify(INST.narrative, null, 1) : '') + '</textarea></details>' +
      '<div class="mp-row"><button class="mp-btn mp-btn-secondary" id="iPreview">Update preview</button><button class="mp-btn mp-btn-primary" id="iSave"' + (INST.narrative ? '' : ' disabled') + '>Save institutional report</button><button class="mp-btn mp-btn-ghost" id="iPdf"' + (INST.narrative ? '' : ' disabled') + '>Download PDF</button></div>';
    $('iLogo').onchange = function () { if ($('iLogo').value === 'upload') $('iLogoFile').click(); };
    $('iLogoFile').onchange = function () {
      var f = $('iLogoFile').files[0]; if (!f) return; if (f.size > 400000) { toast('Logo must be under 400 KB.', true); return; }
      var rd = new FileReader(); rd.onload = function () { INST.inst.logoData = rd.result; INST.inst.logoKey = 'upload'; toast('Logo added.'); }; rd.readAsDataURL(f);
    };
    $('iAi').onclick = function () {
      readInst(); $('iAi').disabled = true; toast('Writing the institutional text (about 1 minute)…');
      api('aiInstitutional', { digest: Core.cohortDigest(INST.C, INST.rows, INST.inst) }).then(function (r) {
        INST.narrative = r.narrative; drawInstForm();
        if (r.assumptions && r.assumptions.length) $('iAssume').innerHTML = '<div class="mp-alert mp-warn"><b>Please check</b><ul>' + r.assumptions.map(function (a) { return '<li>' + esc(a) + '</li>'; }).join('') + '</ul></div>';
        instPreview();
      }).catch(function (er) { toast(er.message + ' You can use the standard text instead.', true); }).then(function () { if ($('iAi')) $('iAi').disabled = false; });
    };
    $('iDefault').onclick = function () { readInst(); INST.narrative = Render.defaultInstNarrative(INST.C, INST.inst); drawInstForm(); instPreview(); };
    $('iPreview').onclick = function () { if (readInst(true)) instPreview(); };
    $('iSave').onclick = function () {
      if (!readInst(true)) return; $('iSave').disabled = true;
      instHtml().then(function (o) {
        var inst = JSON.parse(JSON.stringify(INST.inst)); inst.narrative = INST.narrative; inst.fit = o.fit;
        return api('saveInstitutional', { record: { college: inst.code, reportIds: INST.recs.map(function (r) { return r.id; }), inst: inst }, html: o.html });
      }).then(function () { toast('Institutional report saved.'); show('instDlg', false); loadRepo(); })
        .catch(function (er) { toast(er.message, true); }).then(function () { if ($('iSave')) $('iSave').disabled = false; });
    };
    $('iPdf').onclick = function () { if (readInst(true)) instHtml().then(function (o) { printHtml(o.html, 'MCC_' + INST.inst.code + '_Institutional_Placement_Readiness_Report'); }); };
  }
  function readInst(needText) {
    var i = INST.inst;
    i.code = $('iCode').value.trim(); i.fullName = $('iName').value.trim(); i.dateText = $('iDate').value.trim(); i.year = +$('iYear').value || new Date().getFullYear();
    i.registered = Math.max(INST.C.N, +$('iReg').value || INST.C.N); i.absent = $('iAbsent').value.split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
    i.emphasiseEnglish = $('iEng').checked; var lk = $('iLogo').value; if (lk !== 'upload') { i.logoKey = lk; }
    if ($('iJson').value.trim()) { try { INST.narrative = JSON.parse($('iJson').value); } catch (e) { toast('The report text is not valid JSON: ' + e.message, true); return false; } }
    if (needText && !INST.narrative) { toast('Write the text first (AI or standard text).', true); return false; }
    return true;
  }
  function instInput(inst, narrative) {
    var o = JSON.parse(JSON.stringify(inst)); o.narrative = narrative;
    o.logo = inst.logoKey === 'upload' ? inst.logoData : (inst.logoKey ? ASSETS[inst.logoKey] : '');
    return o;
  }
  function instHtml() {
    var input = instInput(INST.inst, INST.narrative);
    return renderFit(function (fit) { return Render.institutionalReport(INST.C, input, assets, { fit: fit }); }, 0);
  }
  function instPreview() { instHtml().then(function (o) { $('instFrame').srcdoc = o.html; if (o.overflow.length) toast('A page is too long: shorten the text.', true); }); }
  function drawInst() {
    $('instTable').querySelector('tbody').innerHTML = S.inst.length ? S.inst.slice().reverse().map(function (x) {
      return '<tr><td><b>' + esc(x.college) + '</b></td><td>' + esc(x.students) + '</td><td>' + esc(String(x.createdAt).slice(0, 10)) + '</td><td>' + esc(x.createdBy) +
        '</td><td><button class="mp-link" data-iact="view" data-id="' + esc(x.instId) + '">View</button><button class="mp-link" data-iact="pdf" data-id="' + esc(x.instId) + '">PDF</button><button class="mp-link" data-iact="rebuild" data-id="' + esc(x.instId) +
        '">Rebuild</button>' + (S.user.isCoFounder ? '<button class="mp-link mp-danger" data-iact="archive" data-id="' + esc(x.instId) + '">Archive</button>' : '') + '</td></tr>';
    }).join('') : '<tr><td colspan="5" class="mp-muted">None yet. Select student reports above and click "Generate institutional report".</td></tr>';
  }
  function instClick(ev) {
    var b = ev.target, act = b.dataset.iact, id = b.dataset.id; if (!act) return;
    if (act === 'archive') { if (!confirm('Archive this institutional report?')) return; api('archiveInstitutional', { instId: id }).then(function () { toast('Archived.'); loadRepo(); }).catch(function (er) { toast(er.message, true); }); return; }
    var win = act === 'pdf' ? window.open('', '_blank') : null;
    var get = act === 'rebuild' ? Promise.resolve({ html: '' }) : api('getInstitutionalHtml', { instId: id });
    get.then(function (h) {
      if (h.html) return h.html;
      return api('getInstitutional', { instId: id }).then(function (g) {
        return api('getReports', { reportIds: g.record.reportIds }).then(function (rr) {
          var rows = rr.records.map(Core.cohortRow), C = Core.computeCohort(rows), inst = g.record.inst;
          inst.logoKey = inst.logoKey || inst.logoPreset || ''; var input = instInput(inst, inst.narrative);
          return renderFit(function (fit) { return Render.institutionalReport(C, input, assets, { fit: fit }); }, 0).then(function (o) {
            return api('saveInstitutional', { record: g.record, html: o.html }).then(function () { if (rr.missing.length) toast(rr.missing.length + ' report(s) were archived and left out.', true); return o.html; });
          });
        });
      });
    }).then(function (html) {
      var name = 'MCC_' + (S.inst.filter(function (x) { return x.instId === id; })[0] || {}).college + '_Institutional_Placement_Readiness_Report';
      if (act === 'pdf' && win) { win.document.open(); win.document.write(html); win.document.close(); win.document.title = name; (win.document.fonts ? win.document.fonts.ready : Promise.resolve()).then(function () { setTimeout(function () { win.focus(); win.print(); }, 400); }); return; }
      $('viewTitle').textContent = 'Institutional report'; $('viewFrame').srcdoc = html; show('viewer', true); $('viewPdf').onclick = function () { printHtml(html, name); };
      if (act === 'rebuild') toast('Rebuilt from the current student reports.');
    }).catch(function (er) { if (win) win.close(); toast(er.message, true); });
  }

  // ============================================================ ACCESS
  function loadAccess() {
    api('listAccess').then(function (a) {
      var h = a.backend;
      $('health').className = 'mp-health' + (h.ownerOk ? '' : ' mp-bad');
      $('health').innerHTML = (h.ownerOk ? '✓ Saving to the Google Drive of ' + esc(h.runsAs) : '✗ The backend runs as ' + esc(h.runsAs || 'unknown') + ', not support@mycareercompany.com: nothing can be saved.') +
        ' · AI ' + (h.aiKey ? '✓ (' + esc(h.model) + ')' : '✗ key missing') + ' · ' + esc(h.version);
      $('cfList').innerHTML = a.coFounders.map(function (e) { return '<li>🔒 ' + esc(e) + '</li>'; }).join('');
      $('accTable').querySelector('tbody').innerHTML = a.members.length ? a.members.map(function (m) {
        return '<tr><td>' + esc(m.email) + '</td><td class="' + (m.status === 'active' ? 'mp-st-final' : 'mp-st-fail') + '">' + esc(m.status) + '</td><td>' + esc(m.note) + '</td><td>' + esc(m.grantedBy) + '</td><td>' +
          esc(String(m.status === 'active' ? m.grantedAt : m.revokedAt).slice(0, 10)) + '</td><td>' + (m.status === 'active' ? '<button class="mp-link mp-danger" data-rev="' + esc(m.email) + '">Remove access</button>' : '<button class="mp-link" data-re="' + esc(m.email) + '">Give access again</button>') + '</td></tr>';
      }).join('') : '<tr><td colspan="6" class="mp-muted">Only the co-founders have access.</td></tr>';
    }).catch(function (er) { toast(er.message, true); });
  }
  function grant(email, note) {
    return api('grantAccess', { email: email, note: note }).then(function (r) { toast(r.note || ('Access given to ' + r.email + '.')); $('newEmail').value = ''; $('newNote').value = ''; loadAccess(); }).catch(function (er) { toast(er.message, true); });
  }

  // ============================================================ wire up
  document.addEventListener('DOMContentLoaded', function () {
    Array.prototype.forEach.call(document.querySelectorAll('#headerNav .nav-tab'), function (b) { b.onclick = function () { tab(b.dataset.tab); }; });
    $('modeSingle').onclick = function () { $('modeSingle').classList.add('mp-on'); $('modeBulk').classList.remove('mp-on'); show('single', true); show('bulk', false); };
    $('modeBulk').onclick = function () { $('modeBulk').classList.add('mp-on'); $('modeSingle').classList.remove('mp-on'); show('single', false); show('bulk', true); };
    [['fResume', 'dropResume'], ['fTranscript', 'dropTranscript'], ['fExcel', 'dropExcel'], ['fDocs', 'dropDocs'], ['fExcels', 'dropExcels']].forEach(function (x) { setDrop(x[0], x[1]); });
    $('selCandidate').onchange = function () { $('pickNote').textContent = ''; };
    $('btnGenerate').onclick = runSingle;
    $('btnMatch').onclick = runMatch;
    $('btnBulkGo').onclick = function () { runBulk(false); };
    $('btnBulkRetry').onclick = function () { runBulk(true); };
    ['fltCollege', 'fltStatus'].forEach(function (id) { $(id).onchange = drawRepo; });
    $('fltSearch').oninput = drawRepo; $('btnRefresh').onclick = loadRepo;
    $('chkAll').onchange = function () { (S.shown || []).forEach(function (r) { S.selected[r.reportId] = $('chkAll').checked; }); drawRepo(); };
    $('repoTable').addEventListener('click', repoClick); $('repoTable').addEventListener('change', repoClick);
    $('instTable').addEventListener('click', instClick);
    $('btnInst').onclick = openInst;
    $('revClose').onclick = function () { show('review', false); };
    $('viewClose').onclick = function () { show('viewer', false); };
    $('instClose').onclick = function () { show('instDlg', false); };
    $('btnGrant').onclick = function () { grant($('newEmail').value, $('newNote').value); };
    $('accTable').addEventListener('click', function (ev) {
      var r = ev.target.dataset.rev, g = ev.target.dataset.re;
      if (r && confirm('Remove access for ' + r + '?')) api('revokeAccess', { email: r }).then(function () { toast('Access removed.'); loadAccess(); }).catch(function (er) { toast(er.message, true); });
      if (g) grant(g, '');
    });
    start();
  });
  window.MockPIApp = { state: S, api: api, buildRecord: buildRecord, prepare: prepare };
})();
