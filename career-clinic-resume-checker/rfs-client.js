/* My Career Company · Resume Fit Score™ · browser client for the scoring service
 *
 * The scoring engine, the ATS score and the LinkedIn score are NOT in the browser. They run on a private Google Apps Script service
 * (server/rfs-scorer-appscript in the repository). This file sends the extracted resume text, the target job and a small summary of the
 * file layout, together with the signed-in user's Firebase token, and returns the finished report in the shape renderResults() uses.
 * Nothing is stored by the service and the resume text is never logged.
 *
 * Load order: jd-database.js → rfs-diagnostics.js → rfs-client.js → script.js
 */
(function (root) {
  'use strict';
  // Paste the Apps Script web app URL here after deploying the scorer (Deploy → Web app → copy the URL ending in /exec).
  var SCORER_URL = 'https://script.google.com/macros/s/AKfycbyNnDpEaAhzPmLcTiTjFycV93Mkx35VKC44Yl_j_b4UkXcfOdoIXO21YIiDjT6u0JnayQ/exec';
  var CALL_TIMEOUT_MS = 45000;
  var isLocal = typeof location !== 'undefined' && /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  var endpoint = isLocal ? '/api/local-scorer' : (/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(SCORER_URL) ? SCORER_URL : '');
  var configured = !!endpoint;

  // Presentation only (icons and the nine legacy role keys the page still uses for labels).
  var ICONS = { CON: '📊', FIN: '📈', IB: '🏦', SAL: '💼', MKT: '🎯', PM: '📱', HR: '👥', GM: '🏛️', OPS: '⚙️', SCM: '🚚', PRC: '📣', LEG: '⚖️',
    BA: '🔬', ITS: '🖥️', CSM: '🤝', ENT: '🚀', HCM: '🏥', AGB: '🌾', RTL: '🛍️', RE: '🏢', PPD: '🏛', ESG: '🌱', ECM: '🛒', MED: '🎬', ENR: '⚡', INF: '🏗️', TEL: '📡', EDT: '🎓' };
  var LEGACY_KEY = { CON: 'consulting', FIN: 'finance', IB: 'finance', SAL: 'sales', MKT: 'marketing', PM: 'product', HR: 'hr', GM: 'genman', OPS: 'operations',
    SCM: 'operations', PRC: 'marketing', LEG: 'genman', BA: 'analytics', ITS: 'analytics', CSM: 'sales', ENT: 'genman', HCM: 'operations', AGB: 'sales',
    RTL: 'operations', RE: 'finance', PPD: 'genman', ESG: 'genman', ECM: 'sales', MED: 'marketing', ENR: 'operations', INF: 'operations', TEL: 'sales', EDT: 'sales' };

  async function idToken() {
    var fb = root.firebase, user = fb && fb.auth && fb.auth().currentUser;
    if (!user) return '';
    try { return await user.getIdToken(); } catch (e) { return ''; }
  }

  /* One request to the scoring service. Resolves with the parsed reply, rejects with a user-readable Error. */
  async function call(action, payload) {
    if (!configured) throw new Error('The scoring service is not connected yet. Please try again later.');
    var token = await idToken();
    var ctrl = typeof AbortController === 'function' ? new AbortController() : null, timer = ctrl ? setTimeout(function () { ctrl.abort(); }, CALL_TIMEOUT_MS) : null, res;
    try {
      // text/plain keeps this a "simple" request, so no CORS preflight (which Apps Script cannot answer)
      res = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: action, idToken: token, payload: payload }), signal: ctrl ? ctrl.signal : undefined, redirect: 'follow' });
    } catch (e) {
      throw new Error('The scoring service could not be reached. Check your connection and try again.');
    } finally { if (timer) clearTimeout(timer); }
    var data;
    try { data = await res.json(); } catch (e) { throw new Error('The scoring service sent an unreadable reply. Please try again.'); }
    if (!data || data.ok !== true) {
      var err = new Error((data && (data.error || data.message)) || 'Scoring failed. Please try again.');
      err.reason = data && data.reason;
      throw err;
    }
    return data;
  }

  /* Score a resume. Same input the old in-browser bridge took; resolves with the same result object (plus .ats and .repLite). */
  async function score(o) {
    var D = root.RFSDiagnostics, fileInfo = D && D.getFileInfo ? await D.getFileInfo() : null;
    var data = await call('score', {
      o: {
        text: o.text, numPages: o.numPages, candidateType: o.candidateType, institutionName: o.institutionName, jdTab: o.jdTab,
        jdObject: o.jdObject && o.jdObject.id ? { id: o.jdObject.id } : null,   // only the id leaves the browser; the service uses its own record
        jdText: o.jdText, jdTitle: o.jdTitle, jdUrl: o.jdUrl, domainOverride: o.domainOverride
      },
      fileInfo: fileInfo,
      guestEmail: o.guestEmail || ''
    });
    var result = data.result;
    if (D && root.document && result && !result.pending && !result.limitReached && !result.cancelled && result.ats) {
      setTimeout(function () { try { D.run(result); } catch (e) { console.warn('[RFS] diagnostics:', e); } }, 60);
    }
    return result;
  }

  var detectCache = {};   // same JD text → same answer; saves calls while someone edits or pastes
  async function detectJd(text, title, url) {
    var key = [text || '', title || '', url || ''].join('\u0001');
    if (detectCache[key]) return detectCache[key];
    var data = await call('detectJd', { text: text || '', title: title || '', url: url || '' });
    detectCache[key] = data.det;
    return data.det;
  }

  async function parseJobUrl(url) { return (await call('parseJobUrl', { url: url })).parsed; }

  /* Certifications / projects block for the results page, built from the report the service already returned (no engine needed). */
  function roleMeta(result) {
    var v = result.v3, j = v.jd;
    var certs = (v.certifications || []).map(function (c) { return c.name + ' — ' + c.why + ' · ' + c.cost + ' · ' + c.time + (c.note ? ' · ' + c.note : ''); });
    if (!certs.length) certs = ['No certification needed for this JD right now: your gaps are better closed with the projects below.'];
    if (v.certifications && v.certifications.conditionalNotes) certs.push('Only if your role involves a regulated activity: ' + v.certifications.conditionalNotes.join('; '));
    var projects = ((v.projects && v.projects.projects) || []).map(function (p) { return p.name + ' — ' + p.why + (p.weeks ? ' · ~' + p.weeks + ' weeks' : '') + (p.proof ? ' · Proof: ' + p.proof : ''); });
    ((v.projects && v.projects.competitions) || []).forEach(function (c) { projects.push('Competition: ' + c.name + ' (' + c.window + ') — ' + c.eligibility + '. ' + c.note + '.'); });
    return { label: j.domainName + (j.subArea ? ' · ' + j.subArea.label : j.industryName ? ' · ' + j.industryName : ''), shortLabel: j.domainName, icon: ICONS[j.domain] || '🎯', certifications: certs, projects: projects };
  }

  function pageText(items, pageWidth) { return root.RFSDiagnostics ? root.RFSDiagnostics.pageText(items, pageWidth) : null; }

  root.RFSClient = { call: call, configured: configured };
  root.RFSv3Bridge = { score: score, detectJd: detectJd, parseJobUrl: parseJobUrl, roleMeta: roleMeta, pageText: pageText, LEGACY_KEY: LEGACY_KEY, ICONS: ICONS, VERSION: 'client-4.0.0' };
})(typeof window !== 'undefined' ? window : this);
