// Local preview of the MockPI portal (no Google, Firebase or Claude needed).
// Run from the repository root:  node mock-pi-portal/test/local-server.cjs   → open http://localhost:5070/MockPI
// Test sign-in accepts any email; co-founders as in the real list. The mock AI knows only the 13 BVIMSR seed students;
// start with NOAI=1 to test the built-in writer (no AI key), e.g.  NOAI=1 node mock-pi-portal/test/local-server.cjs
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { createEnv, seedAi } = require('./mock-gas.cjs');
const ROOT = path.resolve(__dirname, '..', '..');        // folder that contains mock-pi-portal/
const PORT = +process.env.PORT || 5070;
const tokens = new Proxy({}, { get: (t, k) => (typeof k === 'string' && k.indexOf('dev:') === 0 ? k.slice(4) : undefined) });
const boot = createEnv({ tokens });
const env = createEnv({ tokens, ai: seedAi(boot.sandbox.MP_SEED_REPORTS, boot.sandbox.MP_SEED_INST), props: process.env.NOAI === '1' ? { ANTHROPIC_API_KEY: undefined } : {} });
if (process.env.SEED === '1') env.sandbox.MOCKPI_importSeed();
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json' };
http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  if (req.method === 'POST' && url === '/mockpi-local/exec') {
    let body = ''; req.on('data', c => { body += c; });
    req.on('end', () => {
      let out;
      try { out = env.sandbox.doPost({ postData: { contents: body } }).getContent(); } catch (e) { out = JSON.stringify({ ok: false, error: String(e) }); }
      res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(out);
    });
    return;
  }
  if (url === '/__state') { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ files: Object.values(env.state.files).map(f => ({ id: f.id, name: f.name, size: (f.content || '').length, parent: f.parent })), folders: env.state.folders })); return; }
  if (url.indexOf('/__file/') === 0) { const f = env.state.files[url.slice(8)]; res.writeHead(f ? 200 : 404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end(f ? f.content : ''); return; }
  let p = url === '/MockPI' || url === '/mockpi' || url === '/MockPI/' ? '/mock-pi-portal/index.html' : url;
  const file = path.join(ROOT, p);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory() || p.indexOf('/server/') >= 0) { res.writeHead(404); res.end('Not found'); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' }); fs.createReadStream(file).pipe(res);
}).listen(PORT, () => console.log('MockPI local preview: http://localhost:' + PORT + '/MockPI  (test sign-in; data kept in memory only)'));
