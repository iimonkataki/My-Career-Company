/* Local dev server for testing the hardened Resume Fit Score portal end-to-end before deploying Apps Script or Hosting.
 *   node career-clinic-resume-checker/server/local-dev-server.cjs
 *
 * Serves:
 *   GET  /ResumeFitScore (and allowed static assets)   -> mirrors firebase.json rewrites & blocks server/, src/, engine files
 *   POST /api/local-scorer                             -> runs the exact generated Apps Script dist/*.gs bundle in a VM
 */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');

const PORT = Number(process.env.PORT || 5050);
const PORTAL = path.join(__dirname, '..');
const DIST = path.join(__dirname, 'rfs-scorer-appscript', 'dist');

// 1. Load the exact Apps Script bundle (dist/Engine_1..6_*.gs + Reports.gs + Code.gs)
const order = fs.readdirSync(DIST).filter(f => /^Engine_\d/.test(f)).sort().concat(['Reports.gs', 'Code.gs']);
const cacheStore = new Map(), files = {}, props = {}, tabs = {}; let uuid = 0;
function mkSheet() {
  const rows = [];
  return { rows, appendRow: r => rows.push(r.slice()), setFrozenRows: () => {}, setName: () => {},
    getDataRange: () => ({ getValues: () => rows.map(r => r.slice()) }),
    getRange: (row, col) => ({ setValue: v => { rows[row - 1][col - 1] = v; } }) };
}
const sheet = mkSheet(); sheet.setName = n => { tabs[n] = sheet; };
const ss = { getId: () => 'SS1', getSheets: () => [sheet], getSheetByName: n => tabs[n] || null, insertSheet: n => (tabs[n] = mkSheet()) };
function mkFolder(id) {
  return {
    getId: () => id,
    createFolder: () => mkFolder('FOLDER2'),
    createFile: (n, c) => { const fid = 'F' + (Object.keys(files).length + 1); files[fid] = (n && n._bytes) ? n : c; return { getId: () => fid }; },
  };
}
const ctx = vm.createContext({
  CacheService: { getScriptCache: () => ({ get: k => cacheStore.get(k) || null, put: (k, v) => cacheStore.set(k, v) }) },
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => { props[k] = v; } }) },
  DriveApp: {
    createFolder: () => mkFolder('FOLDER1'),
    getFolderById: id => { if (id !== 'FOLDER1' && id !== 'FOLDER2') throw new Error('nf'); return mkFolder(id); },
    getFileById: id => ({ moveTo: () => {}, getBlob: () => { const f = files[id]; return f && f._bytes ? { getBytes: () => f._bytes, getContentType: () => f._mime, getDataAsString: () => '' } : { getDataAsString: () => f }; } }),
  },
  SpreadsheetApp: { create: () => ss, openById: id => { if (id !== 'SS1') throw new Error('nf'); return ss; } },
  LockService: { getScriptLock: () => ({ waitLock: () => {}, releaseLock: () => {} }) },
  MailApp: { sendEmail: m => console.log(`[local-mail] to=${m.to} subject="${m.subject}"`) },
  Session: { getEffectiveUser: () => ({ getEmail: () => 'support@mycareercompany.com' }) },
  Utilities: {
    base64EncodeWebSafe: b => Buffer.from(b).toString('base64url'),
    computeDigest: (_a, s) => crypto.createHash('sha256').update(s).digest(),
    DigestAlgorithm: { SHA_256: 'sha256' },
    getUuid: () => 'local-' + (++uuid),
    formatDate: d => d.toISOString().slice(0, 16),
    base64Decode: b => Array.from(Buffer.from(b, 'base64')),
    base64Encode: a => Buffer.from(a).toString('base64'),
    newBlob: (bytes, mime, name) => ({ _bytes: bytes, _mime: mime, _name: name }),
  },
  ContentService: { createTextOutput: s => ({ s, setMimeType() { return this; } }), MimeType: { JSON: 'json' } },
  UrlFetchApp: { fetch: () => { throw new Error('use async verifier in local server'); } },
  console,
});
for (const f of order) vm.runInContext(fs.readFileSync(path.join(DIST, f), 'utf8'), ctx, { filename: f });

// 2. Allowed public files (mirrors firebase.json rewrites — everything else returns 404)
const PUBLIC_FILES = {
  '/ResumeFitScore': 'index.html',
  '/ResumeFitScore/': 'index.html',
  '/ResumeFitScore/index.html': 'index.html',
  '/ResumeFitScore/style.css': 'style.css',
  '/ResumeFitScore/script.js': 'script.js',
  '/ResumeFitScore/repository-service.js': 'repository-service.js',
  '/ResumeFitScore/jd-database.js': 'jd-database.js',
  '/ResumeFitScore/jd-database-v3.js': 'jd-database-v3.js',
  '/ResumeFitScore/auth-guard.js': 'auth-guard.js',
  '/ResumeFitScore/rfs-diagnostics.js': 'rfs-diagnostics.js',
  '/ResumeFitScore/rfs-client.js': 'rfs-client.js',
  '/ResumeFitScore/rfs-reports.js': 'rfs-reports.js',
  '/ResumeFitScore/logo.png': 'logo.png',
  '/ResumeFitScore/brand-logo.png': 'brand-logo.png',
  '/ResumeFitScore/brand-emblem.png': 'brand-emblem.png',
  '/ResumeFitScore/favicon.png': 'favicon.png',
};

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
};

async function verifyToken(idToken) {
  if (typeof idToken !== 'string' || idToken.length < 20 || idToken.length > 4096) return '';
  try {
    const r = await fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + ctx.FIREBASE_API_KEY, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    });
    if (r.status !== 200) return '';
    const data = await r.json();
    const u = (data.users || [])[0];
    return u && u.email ? String(u.email).toLowerCase().trim() : '';
  } catch (e) {
    console.warn('[local-scorer] token lookup failed:', e.message);
    return '';
  }
}

async function isAllowed(email, idToken) {
  if (ctx.RFS_REPORTS_CFG.CO_FOUNDERS.includes(email)) return true;
  if (!idToken) return false;
  try {
    const r = await fetch(
      'https://firestore.googleapis.com/v1/projects/' + ctx.RFS_REPORTS_CFG.FIREBASE_PROJECT + '/databases/(default)/documents/allowed_users/' + encodeURIComponent(email),
      { headers: { Authorization: 'Bearer ' + idToken } }
    );
    if (r.status !== 200) return false;
    const data = await r.json();
    const f = data.fields || {};
    const st = String((f.status && f.status.stringValue) || 'active').toLowerCase();
    if (['revoked', 'pending', 'requested', 'disabled', 'inactive'].includes(st)) return false;
    return !(f.isActive && f.isActive.booleanValue === false);
  } catch (e) {
    console.warn('[local-scorer] allowed_users lookup failed:', e.message);
    return false;
  }
}

const server = http.createServer(async (req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  if (urlPath === '/') {
    res.writeHead(302, { Location: '/ResumeFitScore' });
    res.end();
    return;
  }

  if (urlPath === '/api/local-scorer') {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'POST') {
      res.writeHead(405);
      res.end(JSON.stringify({ ok: false, reason: 'method', message: 'Use POST.' }));
      return;
    }
    let body = '';
    for await (const chunk of req) {
      body += chunk;
      if (body.length > ctx.MAX_BODY) {
        res.writeHead(200);
        res.end(JSON.stringify({ ok: false, reason: 'too_large', message: 'That resume or job description is too long to score.' }));
        return;
      }
    }
    try {
      const parsed = JSON.parse(body || '{}');
      const caller = { email: '', verified: false, hasAccess: false, isCoFounder: false };
      if (parsed.idToken) {
        const email = await verifyToken(parsed.idToken);
        if (!email) {
          res.writeHead(200);
          res.end(JSON.stringify({ ok: false, reason: 'auth', error: 'Your sign-in has expired. Please sign in again.', message: 'Your sign-in has expired. Please sign in again.' }));
          return;
        }
        caller.email = email;
        caller.verified = true;
        caller.isCoFounder = ctx.CO_FOUNDERS.includes(email);
        caller.hasAccess = caller.isCoFounder || (await isAllowed(email, parsed.idToken));
      }
      const action = String(parsed.action || '');
      const started = Date.now();
      const out = ctx.run_(action, parsed.payload || {}, caller);
      console.log(`[local-scorer] ${action} by ${caller.email || 'guest'} -> ok=${out.ok} (${Date.now() - started}ms)`);
      res.writeHead(200);
      res.end(JSON.stringify(out));
    } catch (err) {
      const msg = String((err && err.message) || err || 'Scoring failed. Please try again.');
      console.error('[local-scorer] error:', msg);
      res.writeHead(200);
      res.end(JSON.stringify({ ok: false, reason: 'error', error: msg, message: msg }));
    }
    return;
  }

  const rel = PUBLIC_FILES[urlPath];
  if (!rel) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('404 Not Found (blocked or private file)');
    return;
  }

  const full = path.join(PORTAL, rel);
  if (!fs.existsSync(full)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('404 Not Found');
    return;
  }
  res.writeHead(200, {
    'Content-Type': MIME[path.extname(full)] || 'application/octet-stream',
    'Cache-Control': 'no-cache, no-store, must-revalidate',
  });
  fs.createReadStream(full).pipe(res);
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Resume Fit Score local test server running at http://localhost:${PORT}/ResumeFitScore`);
  console.log(`Apps Script VM endpoint:                      http://localhost:${PORT}/api/local-scorer`);
});
