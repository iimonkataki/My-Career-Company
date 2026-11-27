/* Builds the Google Apps Script project for the Resume Fit Score scorer.
 *   node career-clinic-resume-checker/server/build-appscript.cjs
 * Output: server/rfs-scorer-appscript/dist/  (git-ignored: Engine_*.gs + Code.gs + appsscript.json), ready to `clasp push` or paste.
 * The engine files are wrapped so that top-level `this` is the Apps Script global object, exactly like a browser's `window`.
 */
'use strict';
const fs = require('fs');
const path = require('path');

const root = __dirname;
const portal = path.join(root, '..');
const dist = path.join(root, 'rfs-scorer-appscript', 'dist');

const ENGINE = [   // load order matters
  ['Engine_1_content.gs', path.join(root, 'rfs-engine', 'data', 'rfs-v3-content.js')],
  ['Engine_2_companies.gs', path.join(root, 'rfs-engine', 'data', 'rfs-v3-companies.js')],
  ['Engine_3_schools.gs', path.join(root, 'rfs-engine', 'data', 'rfs-v3-schools.js')],
  ['Engine_4_fit.gs', path.join(root, 'rfs-engine', 'fit-engine-v3.js')],
  ['Engine_5_jdlibrary.gs', path.join(root, 'rfs-engine', 'jd-database.js')],
  ['Engine_6_bridge.gs', path.join(root, 'rfs-engine', 'rfs-v3-bridge.js')],
];

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });

let total = 0;
for (const [name, file] of ENGINE) {
  const src = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
  const out = `// ${name} (generated from ${path.basename(file)}; edit the source, then rebuild)\n(function () {\n${src}\n}).call(globalThis);\n`;
  fs.writeFileSync(path.join(dist, name), out, 'utf8');
  total += out.length;
  console.log(name.padEnd(24), (out.length / 1024).toFixed(0).padStart(5), 'KB');
}
fs.copyFileSync(path.join(root, 'rfs-scorer-appscript', 'Code.gs'), path.join(dist, 'Code.gs'));
fs.copyFileSync(path.join(root, 'rfs-scorer-appscript', 'Reports.gs'), path.join(dist, 'Reports.gs'));
fs.writeFileSync(path.join(dist, 'appsscript.json'), JSON.stringify({
  timeZone: 'Asia/Kolkata',
  exceptionLogging: 'STACKDRIVER',
  runtimeVersion: 'V8',
  oauthScopes: [
    'https://www.googleapis.com/auth/script.external_request',
    'https://www.googleapis.com/auth/userinfo.email',
    'https://www.googleapis.com/auth/drive',
    'https://www.googleapis.com/auth/spreadsheets',
    'https://www.googleapis.com/auth/script.send_mail',
  ],
  webapp: { executeAs: 'USER_DEPLOYING', access: 'ANYONE_ANONYMOUS' },
}, null, 2), 'utf8');
console.log('\nBuilt', ENGINE.length, 'engine files + Code.gs + Reports.gs,', (total / 1024).toFixed(0), 'KB of engine code ->', dist);
