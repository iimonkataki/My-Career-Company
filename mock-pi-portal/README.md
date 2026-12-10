# MockPI portal · www.mycareercompany.com/MockPI

Private portal (co-founders + invited people) that turns a resume, an interview transcript and the mentor evaluation Excel into the
My Career Company Mock PI student report, keeps all reports in a repository (filter by college) and builds institutional reports.

- `index.html`, `css/`, `js/`: the web page (Firebase Google sign-in). `js/mockpi-config.js` holds the backend URL and Firebase config.
- `js/mockpi-core.js`: scoring, stages, verdicts, file matching, cohort maths (same logic as the BVIMSR reports, Dec 2026).
- `js/mockpi-writer.js`: built-in report writer (no AI): turns interview notes + resume + ratings into the written parts.
- `js/mockpi-render.js`: the student report (6 pages) and institutional report (8 pages) layouts. Built file: do not hand-edit the CSS strings.
- `server/appscript/`: the private backend, deployed as a web app from support@mycareercompany.com (Drive + Sheet storage, access list, AI calls).
  `SeedData.gs` holds the 13 BVIMSR reports. **Must stay excluded from hosting** (firebase.json hosting.ignore).
- `test/`: `test-core.cjs` (63 checks), `test-writer.cjs` (63 checks), `test-backend.cjs` (62 checks), `local-server.cjs` (local preview with test sign-in; `NOAI=1` for the built-in writer).
- Setup and everyday use: `docs/MOCKPI_SETUP.md`.
