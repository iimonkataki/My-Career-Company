# Resume Fit Score™ Portal — Complete System & File Context

**Product:** Career Clinic — Resume Fit Score™ (`https://www.mycareercompany.com/ResumeFitScore`)  
**Organization:** My Career Company (Private GitHub repo: `iimonkataki/My-Career-Company`, Firebase project: `my-career-company`)  
**Architecture Version:** v4.0 Hardened Backend (commit `4615c96`, deployed to Firebase Hosting + Google Apps Script)

---

## 1. High-Level Architecture

The Resume Fit Score™ portal is split into two strict security zones so that **zero proprietary scoring logic, weights, or lexicons are exposed on the public frontend**, while remaining **100% free** (no Firebase Blaze plan or paid backend storage required):

1. **Public Frontend (`career-clinic-resume-checker/` served via Firebase Hosting at `/ResumeFitScore/*`):**
   - Renders the UI, Google Sign-In auth gate, Target JD picker dropdowns, results report, ATS/LinkedIn panels, and Co-Founder Assessment Repository / Access consoles.
   - Parses uploaded PDF/DOCX resumes locally in the browser (`pdf.js` + `mammoth.js` + `rfs-diagnostics.js`) to extract plain text and a compact layout summary (columns, tables, text boxes, header/footer contact, fonts, file size).
   - Sends only `{ action, idToken, payload }` over HTTPS `POST` (`text/plain;charset=utf-8` to avoid CORS preflight) via `rfs-client.js` to the private Google Apps Script Web App.
   - Contains **no** scoring engine, **no** ATS scorer, **no** LinkedIn scorer, **no** keyword/company/school lexicons, and **no** legacy client-side fallback.

2. **Private Scoring Backend (Google Apps Script under `support@mycareercompany.com`, source in `career-clinic-resume-checker/server/`):**
   - Excluded from Firebase Hosting via `hosting.ignore` in both root `firebase.json` and `career-clinic-resume-checker/firebase.json`.
   - Enforces 5 security controls in `Code.gs` on every request:
     1. **Size caps:** 600 KB body, 150 KB resume text, 80 KB JD text.
     2. **Firebase ID token verification:** Verified via Google Identity Toolkit (`accounts:lookup`), cached 5 min by SHA-256 hash.
     3. **Account whitelist:** Must be in `CO_FOUNDERS` or an active document in Firestore `allowed_users/{email}` (cached 5 min).
     4. **Per-user rate limits:** 30 heavy calls (`score`, `linkedin`) or 120 light calls (`detectJd`, `parseJobUrl`) per 10 minutes via `CacheService`.
     5. **JD record whitelist & stateless execution:** Benchmark JD IDs are looked up from the server's own `jd-database.js`; resume text is never stored or logged.
   - Executes `fit-engine-v3.js` (10-vector Resume Fit Score + 28-domain suitability + priority fixes + bullet rewrites), `rfs-v3-bridge.js` (`atsScore` 40/25/35 + `scoreLinkedIn` + result shaping), and all proprietary lexicons (`rfs-v3-content.js`, `rfs-v3-companies.js`, `rfs-v3-schools.js`, full `jd-database.js`).

3. **Firebase Services (Spark Plan):**
   - **Firebase Auth (Google Sign-In):** Enforced by `auth-guard.js`; shared across `/ResumeFitScore` and `/getreferred`.
   - **Firestore (`firestore.rules`):**
     - `allowed_users/{email}` — Portal access whitelist (Co-Founders read/write; signed-in users read).
     - `resume_assessments`, `unique_resumes`, `unique_job_descriptions` — Institutional Assessment Repository (silently recorded on evaluation; Co-Founders view in Assessment Repository tab).
   - **Firebase Storage (`storage.rules`):** Optional original file backup for the Assessment Repository.
   - **Firebase Hosting (`firebase.json`):** Serves root `"public": "."` with explicit `/ResumeFitScore/*` rewrites and strict `hosting.ignore` rules blocking `server/**`, `src/**`, `data/**`, `scripts/**`, `tests/**`, `docs/**`, `**/*_BUNDLE.txt`, `**/*.zip`, `**/*.cjs`, and helper scripts.

---

## 2. Script Load Order (Browser)

In `career-clinic-resume-checker/index.html`:
1. External CDNs: `mammoth.browser.min.js`, Firebase v10.12.2 compat SDKs (`app`, `auth`, `firestore`, `storage`), and `pdf.js` (loaded dynamically on PDF parse).
2. `auth-guard.js?v=3.3` — Google Sign-In gate, Co-Founder check, `allowed_users` whitelist, top-right profile pill, tab visibility (`Diagnostic Engine`, `Assessment Repository`, `Access`).
3. `jd-database.js` — **Trimmed browser copy** of the 112 Level × Domain benchmark JDs (dropdown labels, display text via `formatJdText()`, and `scoring.roleFamily` only; internal rubric fields stripped).
4. `jd-database-v3.js` — Pre-compiled client-side Target JD Database v3 catalog (companies, archetypes, roles, hooks) for the cascading Company × Domain × Level × Role picker.
5. `repository-service.js?v=3.3.1` — Firestore & Storage persistence for assessments, unique resumes, unique JDs, cohort intelligence stats, and access management emails.
6. `rfs-diagnostics.js?v=4.0` — Local PDF column-aware text extractor (`pageText`, `findGutter`), local DOCX zip/XML layout inspector (`analyseFile`, `getFileInfo`), LinkedIn PDF parser (`parseLinkedInPdfText`), and ATS/LinkedIn HTML panel renderer (`run`, `buildHtml`, `liHtml`). Calls `RFSClient.call('linkedin', ...)` for LinkedIn scoring.
7. `rfs-client.js?v=4.0` — Exports `window.RFSClient` and `window.RFSv3Bridge` (`score`, `detectJd`, `parseJobUrl`, `roleMeta`, `pageText`). Points to the deployed Apps Script `/exec` URL (`SCORER_URL`), with a `localhost`/`127.0.0.1`-only fallback to `/api/local-scorer` when unconfigured.
8. `script.js?v=4.0` — Main UI controller: intake forms, PDF/DOCX reading, JD picker (v3 + v2), `await window.RFSv3Bridge.score(...)`, results rendering, Assessment Repository UI, Cohort Intelligence, and Access tab UI.

---

## 3. Complete File Inventory

### A. Public Frontend (`career-clinic-resume-checker/` — served by Firebase Hosting)
| File | Size | Role |
|---|---:|---|
| `career-clinic-resume-checker/index.html` | 66.8 KB | Portal HTML shell, auth gate modal, 3 tabs (Diagnostic Engine, Assessment Repository, Access), results layout, and script tags. |
| `career-clinic-resume-checker/style.css` | 130.8 KB | Forest Green (`#073D32`) & Champagne Gold (`#D4AF7C`) Montserrat design system, responsive mobile rules, repository/access/JD-picker styles. |
| `career-clinic-resume-checker/script.js` | 184.9 KB | Main frontend controller (UI, file parsing, JD intake, results rendering, repository & access consoles). All legacy scoring logic removed. |
| `career-clinic-resume-checker/auth-guard.js` | 27.5 KB | Firebase Auth guard, Co-Founder whitelist (`upam.patra@gmail.com`, `iimonkataki@mycareercompany.com`, `ibonkataki@mycareercompany.com`, `anirbanroy@mycareercompany.com`), `allowed_users` check. |
| `career-clinic-resume-checker/repository-service.js` | 63.0 KB | Firestore/Storage service for saving and querying assessments, resumes, JDs, cohort stats, and access invitations. |
| `career-clinic-resume-checker/rfs-client.js` | 7.0 KB | HTTPS client to the private Google Apps Script scorer (`SCORER_URL`); exposes `RFSClient` and `RFSv3Bridge`. |
| `career-clinic-resume-checker/rfs-diagnostics.js` | 30.1 KB | Local PDF/DOCX layout analyzer (`analyseFile`, `getFileInfo`) and ATS/LinkedIn UI renderer (`run`, `buildHtml`, `liHtml`). |
| `career-clinic-resume-checker/jd-database.js` | 386.3 KB | Browser copy of the 112 benchmark JDs (display text & `roleFamily` only; internal scoring rubric fields stripped). |
| `career-clinic-resume-checker/jd-database-v3.js` | 1.39 MB | Compiled Target JD Database v3 client bundle (Company × Domain × Level × Role picker). |
| `career-clinic-resume-checker/{logo,brand-logo,brand-emblem,favicon}.png` | — | Brand and favicon images. |

### B. Private Scoring Backend (`career-clinic-resume-checker/server/` — excluded from Hosting)
| File | Size | Role |
|---|---:|---|
| `career-clinic-resume-checker/server/rfs-scorer-appscript/Code.gs` | 7.6 KB | Google Apps Script `doGet`/`doPost` entrypoint, Firebase token verification, `allowed_users` check, rate limiting, input hygiene, action router (`ping`, `score`, `detectJd`, `parseJobUrl`, `linkedin`). |
| `career-clinic-resume-checker/server/rfs-engine/fit-engine-v3.js` | 129.0 KB | Core RFS v3.3.0 scoring engine: resume parser, JD profiler, 10 weighted vectors, band/gate rules, 28-domain suitability, bullet classifier & rewriter, certification/project recommender. |
| `career-clinic-resume-checker/server/rfs-engine/rfs-v3-bridge.js` | 65.4 KB | Converts `RFSv3.analyse()` output into the UI result shape and computes server-side `atsScore()` (Parse 40 + Structure 25 + Searchability 35) and `scoreLinkedIn()` (100 pts). |
| `career-clinic-resume-checker/server/rfs-engine/jd-database.js` | 434.1 KB | Full server-side copy of the 112 benchmark JDs with all 8 `scoring` rubric fields (`roleFamily`, `freshersRole`, `minExperienceMonths`, `requiredDegrees`, `preferredSpecialisations`, `requiredCertifications`, `mustHaveSkills`, `softSkills`). |
| `career-clinic-resume-checker/server/rfs-engine/data/rfs-v3-content.js` | 93.2 KB | Hand-curated domains, action verbs, synonym/phrase matchers, vector weights, certification & project catalogues. |
| `career-clinic-resume-checker/server/rfs-engine/data/rfs-v3-companies.js` | 99.4 KB | Auto-generated dictionary of 750 recruiters mapped to domains/tiers (built by `tools/build_data.py`). |
| `career-clinic-resume-checker/server/rfs-engine/data/rfs-v3-schools.js` | 136.4 KB | Auto-generated dictionary of 1,256 B-schools mapped to tiers (built by `tools/build_data.py`). |
| `career-clinic-resume-checker/server/build-appscript.cjs` | 2.2 KB | Wraps the 6 engine files into `dist/Engine_1..6_*.gs` + `dist/Code.gs` + `dist/appsscript.json` for Google Apps Script deployment (`dist/` is git-ignored). |
| `career-clinic-resume-checker/server/test-appscript.cjs` | 6.9 KB | Offline VM test suite verifying Apps Script bundle parity against direct Node execution, ATS layout penalties, LinkedIn scoring, and auth/size/whitelist rejections. |
| `career-clinic-resume-checker/server/local-dev-server.cjs` | 7.1 KB | Local Node test server (`http://localhost:5050/ResumeFitScore`) that mirrors `firebase.json` routing/blocking and simulates the Apps Script `/api/local-scorer` endpoint in a VM. |
| `career-clinic-resume-checker/server/README.md` | 1.8 KB | Build, local test, and Google Apps Script deployment instructions. |

### C. Target JD Database v3 Pipeline & Next.js/TypeScript App (`career-clinic-resume-checker/src/`, `scripts/`, `tests/` — excluded from Hosting)
| File(s) | Role |
|---|---|
| `career-clinic-resume-checker/AGENTS.md` | Mandatory Target JD v3 rules: `src/data/jd-v3/*.json` is generated only via `npm run jd:extract:v3`, `src/lib/jdgen.ts` is deterministic (no randomness/LLM/timestamps), disclaimers/banners/flags always shown, no compensation or placement guarantees. |
| `career-clinic-resume-checker/scripts/extract-jd-database-v3.mjs` | Extracts `src/data/jd-v3/{archetypes,base,companies,hooks,meta,roles}.json` from the JD v3 context source. |
| `career-clinic-resume-checker/scripts/build-client-jd-v3.mjs` | Compiles `src/data/jd-v3/*.json` into browser-ready `jd-database-v3.js`. |
| `career-clinic-resume-checker/src/data/jd-v3/*.json` & `src/data/jd-library.v2.json` | Source-of-truth JSON datasets for Target JD v3 and v2. |
| `career-clinic-resume-checker/src/lib/{jdgen,jdIntake,jdLibrary,jdLibraryV3,parse,schemas,scoring,security,skills}.ts` | TypeScript deterministic JD generator, intake parser, Zod schemas, and library utilities. |
| `career-clinic-resume-checker/src/app/{layout,page}.tsx` & `src/app/api/jds/**` & `src/components/TargetJDPicker.tsx` | Next.js App Router API routes and React Target JD Picker component. |
| `career-clinic-resume-checker/tests/{jdLibrary,jdV3}.test.ts` | Unit tests for the TypeScript JD v2/v3 libraries. |
| `career-clinic-resume-checker/{package.json,tsconfig.json,next.config.mjs,next-env.d.ts}` | Node/TypeScript/Next.js build configuration. |

### D. Firebase Config, Cloud Functions, Root Tests & Build Tools (Repo Root)
| File | Role |
|---|---|
| `firebase.json` & `career-clinic-resume-checker/firebase.json` | Hosting rewrites (`/ResumeFitScore/*`), `no-cache` headers, and hardened `hosting.ignore` rules blocking all private backend/source/bundle/zip files. |
| `firestore.rules`, `firestore.indexes.json`, `storage.rules` | Firebase security rules for `allowed_users`, `resume_assessments`, `unique_resumes`, `unique_job_descriptions`, and Storage. |
| `functions/index.js`, `functions/jd-extract.js`, `functions/package.json` | Optional Cloud Function `fetchJd` (`POST /api/fetch-jd`) for fetching external job URLs (requires Blaze plan if deployed). |
| `test/run-regression.js` | 20 regression & acceptance checks for `fit-engine-v3.js` (paths updated to `server/rfs-engine/`). |
| `test/test-ats.js` | 15 offline unit tests for PDF column detection, ATS scoring, and LinkedIn scoring (paths updated to `server/rfs-engine/`). |
| `test/test-fetch-jd.js`, `test/fixtures.js`, `test/legacy-actual.js` | Shared test fixtures, legacy baseline comparator, and JD-link extraction tests. |
| `tools/build_data.py` | Regenerates `rfs-v3-companies.js` and `rfs-v3-schools.js` from Excel libraries. |

---

## 4. Common Developer Workflows

- **Update scoring engine / lexicons:**
  1. Edit files under `career-clinic-resume-checker/server/rfs-engine/` (or `Code.gs`).
  2. Rebuild Apps Script bundle: `node career-clinic-resume-checker/server/build-appscript.cjs`
  3. Run all offline tests:
     - `node career-clinic-resume-checker/server/test-appscript.cjs` (7 checks)
     - `node test/test-ats.js` (15 checks)
     - `node test/run-regression.js` (20 checks)
  4. Test end-to-end locally: `node career-clinic-resume-checker/server/local-dev-server.cjs` → open `http://localhost:5050/ResumeFitScore`.
  5. Update the modified `.gs` files in the `support@mycareercompany.com` Apps Script project and deploy a new version.
- **Update frontend UI (`index.html`, `style.css`, `script.js`, `rfs-client.js`, `rfs-diagnostics.js`):**
  1. Edit the file and bump its `?v=` query parameter in `career-clinic-resume-checker/index.html`.
  2. Syntax check (`node --check`), commit to `main`, push, and run `firebase deploy --only hosting`.
- **Update Target JD Database v3:**
  - Never hand-edit `src/data/jd-v3/*.json`; run `npm run jd:extract:v3` and rebuild `jd-database-v3.js` via `scripts/build-client-jd-v3.mjs` per `AGENTS.md`.
