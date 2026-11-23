# Resume Fit Score™ — Private Apps Script Scorer

All scoring logic (`fit-engine-v3.js`, `rfs-v3-bridge.js`, `data/rfs-v3-*.js`, `atsScore()`, and `scoreLinkedIn()`) lives here under `career-clinic-resume-checker/server/` and is excluded from Firebase Hosting (`firebase.json`).

## 1. Build the Apps Script files
From the repo root:
```bash
node career-clinic-resume-checker/server/build-appscript.cjs
```
This generates `career-clinic-resume-checker/server/rfs-scorer-appscript/dist/` containing:
- `Code.gs` (HTTP endpoint, Firebase ID token verification, `allowed_users` check, rate limiting, input caps)
- `Engine_1_content.gs` through `Engine_6_bridge.gs`
- `appsscript.json`

## 2. Test locally before deploying
```bash
node career-clinic-resume-checker/server/test-appscript.cjs
node test/test-ats.js
node test/run-regression.js
```

## 3. Deploy to Google Apps Script (free, no billing card needed)
1. Open https://script.google.com under your Google account and create a new project (e.g., **MCC Resume Fit Score Scorer**).
2. Copy each `.gs` file from `server/rfs-scorer-appscript/dist/` into the project (or push with `clasp push` from `dist/`).
3. In **Project Settings**, check **Show "appsscript.json" manifest file in editor** and replace it with `dist/appsscript.json`.
4. Click **Deploy → New deployment → Web app**:
   - **Execute as:** Me
   - **Who has access:** Anyone *(required so browser `fetch` works; access is enforced inside `Code.gs` via Firebase ID token + `allowed_users`)*
5. Authorize the script when prompted and copy the Web App URL ending in `/exec`.

## 4. Connect the portal
1. Open `career-clinic-resume-checker/rfs-client.js` and replace `PASTE_RFS_SCORER_WEB_APP_URL_HERE` with the `/exec` URL.
2. When ready to go live, deploy hosting (`firebase deploy --only hosting`).
