// mock-gas.cjs · runs the real MockPI Apps Script files inside Node with in-memory Google services.
// Used by test-backend.cjs and by local-server.cjs (local preview without Google, Firebase or Claude).
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const GS_DIR = path.join(__dirname, '..', 'server', 'appscript');

function createEnv(opts) {
  opts = opts || {};
  const state = { runAs: opts.runAs || 'support@mycareercompany.com', props: Object.assign({ FIREBASE_WEB_API_KEY: 'test-key', ANTHROPIC_API_KEY: 'test-ai-key' }, opts.props || {}),
    tokens: opts.tokens || {}, files: {}, folders: {}, books: {}, aiCalls: [], fetches: [], ai: opts.ai || null, logs: [] };
  let nid = 0; const id = p => p + (++nid);
  // ---------------- Drive
  function folder(name, parent) {
    const f = { id: id('fold'), name, parent, children: [] };
    state.folders[f.id] = f; if (parent) state.folders[parent].children.push(f.id);
    return wrapFolder(f);
  }
  function wrapFile(fl) {
    return { getId: () => fl.id, getName: () => fl.name, setContent: c => { fl.content = c; return this; }, getBlob: () => ({ getDataAsString: () => fl.content, getBytes: () => Buffer.from(fl.content) }),
      moveTo: f => { fl.parent = f.getId(); }, getUrl: () => 'https://drive.mock/' + fl.id, getMimeType: () => fl.mime };
  }
  function iter(list) { let i = 0; return { hasNext: () => i < list.length, next: () => list[i++] }; }
  function wrapFolder(f) {
    return {
      getId: () => f.id, getName: () => f.name, getUrl: () => 'https://drive.mock/' + f.id,
      getFoldersByName: n => iter(f.children.map(c => state.folders[c]).filter(c => c.name === n).map(wrapFolder)),
      createFolder: n => folder(n, f.id),
      createFile: (a, b, c) => {
        const fl = { id: id('file'), parent: f.id };
        if (typeof a === 'object') { fl.name = a.name; fl.content = a.bytes; fl.mime = a.mime; fl.binary = true; }
        else { fl.name = a; fl.content = b; fl.mime = c; }
        state.files[fl.id] = fl; return wrapFile(fl);
      }
    };
  }
  const myDrive = { id: 'root', name: 'My Drive', children: [] }; state.folders.root = myDrive;
  const DriveApp = {
    getFolderById: i => { if (!state.folders[i]) throw new Error('No folder ' + i); return wrapFolder(state.folders[i]); },
    getFoldersByName: n => iter(myDrive.children.map(c => state.folders[c]).filter(c => c.name === n).map(wrapFolder)),
    createFolder: n => folder(n, 'root'),
    getFileById: i => { if (state.files[i]) return wrapFile(state.files[i]); if (state.books[i]) return { moveTo: () => {} }; throw new Error('No file ' + i); }
  };
  // ---------------- Sheets
  function wrapSheet(sh) {
    return {
      getRange: (r, c, nr, nc) => ({ setValues: vals => { for (let i = 0; i < nr; i++) { sh.rows[r - 1 + i] = sh.rows[r - 1 + i] || []; for (let j = 0; j < nc; j++) sh.rows[r - 1 + i][c - 1 + j] = vals[i][j]; } } }),
      setFrozenRows: () => {}, appendRow: row => { sh.rows.push(row.slice()); },
      getDataRange: () => ({ getValues: () => sh.rows.map(r => r.slice()) }), getName: () => sh.name
    };
  }
  function book(name) {
    const b = { id: id('book'), name, sheets: [{ name: 'Sheet1', rows: [] }] }; state.books[b.id] = b; return wrapBook(b);
  }
  function wrapBook(b) {
    return { getId: () => b.id, getUrl: () => 'https://sheets.mock/' + b.id, getSheets: () => b.sheets.map(wrapSheet),
      getSheetByName: n => { const s = b.sheets.find(x => x.name === n); return s ? wrapSheet(s) : null; },
      insertSheet: n => { const s = { name: n, rows: [] }; b.sheets.push(s); return wrapSheet(s); },
      deleteSheet: s => { b.sheets = b.sheets.filter(x => x.name !== s.getName()); } };
  }
  const SpreadsheetApp = { create: book, openById: i => { if (!state.books[i]) throw new Error('No book'); return wrapBook(state.books[i]); } };
  // ---------------- misc services
  const cache = {};
  const CacheService = { getScriptCache: () => ({ get: k => (cache[k] === undefined ? null : cache[k]), put: (k, v) => { cache[k] = v; }, remove: k => { delete cache[k]; } }) };
  const PropertiesService = { getScriptProperties: () => ({ getProperty: k => (state.props[k] === undefined ? null : state.props[k]), setProperty: (k, v) => { state.props[k] = v; } }) };
  const LockService = { getScriptLock: () => ({ waitLock: () => {}, releaseLock: () => {} }) };
  const Session = { getEffectiveUser: () => ({ getEmail: () => state.runAs }) };
  const Utilities = {
    DigestAlgorithm: { SHA_256: 'sha256' },
    computeDigest: (alg, s) => Array.from(crypto.createHash('sha256').update(String(s)).digest()),
    base64EncodeWebSafe: bytes => Buffer.from(bytes.map(b => (b + 256) % 256)).toString('base64').replace(/\+/g, '-').replace(/\//g, '_'),
    base64Decode: s => Array.from(Buffer.from(s, 'base64')),
    newBlob: (bytes, mime, name) => ({ bytes: Buffer.from(bytes), mime, name })
  };
  function response(code, obj) { const t = typeof obj === 'string' ? obj : JSON.stringify(obj); return { getResponseCode: () => code, getContentText: () => t }; }
  function route(url, o) {
    state.fetches.push(url);
    if (url.indexOf('identitytoolkit.googleapis.com') >= 0) {
      if (url.indexOf('key=' + state.props.FIREBASE_WEB_API_KEY) < 0) return response(400, { error: { message: 'API key not valid' } });
      const tok = JSON.parse(o.payload).idToken, em = state.tokens[tok];
      return em ? response(200, { users: [{ email: em, emailVerified: true }] }) : response(400, { error: { message: 'INVALID_ID_TOKEN' } });
    }
    if (url.indexOf('api.anthropic.com') >= 0) {
      const body = JSON.parse(o.payload); state.aiCalls.push(body);
      if (o.headers['x-api-key'] !== state.props.ANTHROPIC_API_KEY) return response(401, { error: { message: 'invalid x-api-key' } });
      if (!state.ai) return response(500, { error: { message: 'no mock AI configured' } });
      const out = state.ai(body);
      if (out && out.httpError) return response(out.httpError, { error: { message: out.message || 'error' } });
      return response(200, { content: [{ type: 'text', text: typeof out === 'string' ? out : JSON.stringify(out) }], usage: { input_tokens: 1, output_tokens: 1 } });
    }
    return response(404, 'not mocked: ' + url);
  }
  const UrlFetchApp = { fetch: (u, o) => route(u, o), fetchAll: reqs => reqs.map(r => route(r.url, r)) };
  const ContentService = { MimeType: { JSON: 'json' }, createTextOutput: s => ({ setMimeType: () => ({ getContent: () => s }), getContent: () => s }) };
  const Logger = { log: s => state.logs.push(String(s)) };

  const sandbox = { DriveApp, SpreadsheetApp, CacheService, PropertiesService, LockService, Session, Utilities, UrlFetchApp, ContentService, Logger, console, JSON, Date, Math, String, Object, Array, Error, encodeURIComponent };
  vm.createContext(sandbox);
  ['MockPI.gs', 'Prompts.gs', 'SeedData.gs'].forEach(f => vm.runInContext(fs.readFileSync(path.join(GS_DIR, f), 'utf8'), sandbox, { filename: f }));

  function call(action, payload, token) {
    const out = sandbox.doPost({ postData: { contents: JSON.stringify({ action, idToken: token, payload: payload || {} }) } });
    return JSON.parse(out.getContent());
  }
  return { sandbox, state, call };
}

/** Mock Claude: answers each part (profile / interview / resume / institutional) from the seed text of the matching student. */
function seedAi(seed, inst) {
  return body => {
    const u = body.messages[0].content;
    if (/DIGEST:/.test(u)) { const n = JSON.parse(JSON.stringify(inst.inst.narrative)); n.assumptions = []; return n; }
    const m = u.match(/Student name in the evaluation form: (.+)/), name = m && m[1].trim().toLowerCase();
    const rec = seed.find(r => r.student.sheetName.toLowerCase() === name);
    if (!rec) return { httpError: 500, message: 'mock AI: unknown student ' + name };
    const n = rec.narrative, s = rec.student;
    if (/TASK: write the PROFILE/.test(u)) return { display_name: s.displayName, pronoun: s.pronoun, programme: s.programme, spec: s.spec, background: s.background, role_discussed: s.roleDiscussed,
      summary: n.summary, build_on_text: n.build_on_text, fix_first_text: n.fix_first_text, verdict_text: n.verdict_text, stage_callout_bold: n.stage_callout_bold,
      stage_callout: n.stage_callout, weak_intro: n.weak_intro, weak_notes: n.weak_notes, evidence: n.evidence, assumptions: rec.assumptions.slice(0, 1) };
    if (/TASK: write the INTERVIEW/.test(u)) return { walkthrough: n.walkthrough, panel_feedback: n.panel_feedback, session_feedback_themes: n.session_feedback_themes, assumptions: [] };
    if (/TASK: write the RESUME/.test(u)) return { resume_working: n.resume_working, resume_fix: n.resume_fix, rewrite_before: n.rewrite_before, rewrite_after: n.rewrite_after,
      rewrite_note: n.rewrite_note, plan: n.plan, plan_note: n.plan_note, resume_themes: n.resume_themes, assumptions: [] };
    return { httpError: 500, message: 'mock AI: unknown task' };
  };
}
module.exports = { createEnv, seedAi };
