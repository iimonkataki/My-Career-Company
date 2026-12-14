# Career Readiness Score™ portal: setup guide (v1.2)

**What you get** at `www.mycareercompany.com/CareerReadinessScore`, in the same look as Resume Fit Score™:

| Tab | Who sees it | What it does |
|---|---|---|
| 🔬 Diagnostic Engine | Everyone, free, with no sign-up to start | Landing page and the 36-question short form (about 30 minutes). At the end the student signs in with any Google account (free); the answers are then scored and the report is tagged to that email |
| 📄 My Reports | Any signed-in user | Their own reports only: view, download PDF, email again |
| 📁 Report Repository | The 5 co-founder accounts | Every report: search, filters, tick reports and assign the official college name (merges different spellings), live averages for any selection, college analytics, **Generate institutional report** for the ticked reports, CSV export, PDF, resend, delete |
| 🔑 Access | The 5 co-founder accounts | Open (default) or Restricted mode; grants by email or whole domain (`@college.edu`) pre-fill the institute and programme; bulk grant, invitations, revoke, activity log |

**Co-founder accounts:** ibonkataki@, iimonkataki@, anirbanroy@, support@mycareercompany.com and upam.patra@gmail.com.

**Who can see a report.** Only the Google account that generated it, plus the 5 co-founder accounts. Each Google account can generate 2 reports in 24 hours.

**How it works.** The questionnaire runs in the browser, and nothing leaves it until the student signs in and submits; but the answer keys and scoring live in a **private Google Apps Script** run by **support@mycareercompany.com**. The script also:
- checks every Google sign-in with Google;
- saves each student's answers, report data and PDF in support@'s Google Drive (folder **MCC Career Readiness Score**, with one Google Sheet as the index);
- sends every email from support@.

The browser draws the PDF from the scored results and uploads it; the script then emails it to the student. Everything runs on the free plans you already use.

**Keep `CRS_PRIVATE/` private.** It holds the answer keys. It is never committed to GitHub and never deployed to the website (the installer adds it to `.gitignore` and to Firebase's ignore list).

---

## Part A. Install the files (5 minutes)

1. Put `CareerReadinessScore_BUNDLE.txt` in `C:\AntiGravity` and open that folder in Antigravity.
2. Paste **Prompt 1** from `CRS_Antigravity_Prompts_and_Steps.txt`.
3. It must finish with **ALL CRS TESTS PASSED**. Three warnings are expected until Part C: the ENGINE_URL placeholder, and two that clear after installation.

## Part B. Create the private scoring service (10 minutes)

Do this signed in to Google as **support@mycareercompany.com** (use a separate Chrome profile if needed).

1. Go to **script.google.com** → **New project**. Name it **MCC Career Readiness Score Engine**.
2. In Antigravity, open `CRS_PRIVATE/CRSEngine.gs` and copy all of it (**Ctrl+A**, **Ctrl+C**). In Apps Script, click in `Code.gs`, press **Ctrl+A**, **Delete**, **Ctrl+V**, then **Ctrl+S**.
3. Set up the storage:
   1. In the toolbar function list, choose **setup** → **Run** → **Review permissions** → support@ → **Advanced** → **Go to MCC Career Readiness Score Engine (unsafe)** → **Allow**.
   2. The permissions it asks for (Drive, Sheets, sending email, connecting to Google and running on a timer) are needed to store reports, email students and send the 15-minute safety-net email.
   3. Open **Execution log**. It shows the Drive folder and the database Sheet links, and the folder is shared (view only) with the four other co-founder accounts.
4. Choose **selfTest** → **Run**. The log must end with **SELF-TEST PASSED** (the built-in sample scores 64.10 → 64).
   If you already ran `setup` with the previous bundle, set `access_mode` = `open` and `max_reports_per_day` = `2` in the Database sheet's **Settings** tab (a fresh setup does this automatically).
5. Publish it as a web app:
   1. **Deploy** → **New deployment** → gear icon → **Web app**.
   2. Description: `CRS engine v1.0`. **Execute as: Me (support@mycareercompany.com)**. **Who has access: Anyone**. Click **Deploy**.
   3. Copy the **Web app URL**; it ends with `/exec`.

"Anyone" only means the URL can be reached. Every request must carry a valid Google sign-in, and students can only read their own reports.

## Part C. Connect the portal (2 minutes)

Paste **Prompt 2**, replacing the placeholder with your Web app URL. It must end with **ALL CRS TESTS PASSED** and no warnings about ENGINE_URL. It then starts the local test site at `http://localhost:5000/CareerReadinessScore`.

## Part D. Test before going live (15 minutes)

Use normal Chrome for the co-founder and an **Incognito** window as a student.

1. **Landing page.** Open the local link. You see the landing page, 4 stat tiles, the 7 dimensions, steps and FAQ.
2. **Co-founder.** Click **Sign in** as a co-founder. You see 4 tabs. Open **Access** and check the mode shows **Open**.
3. **Optional pre-fill.** In **Grant access**, enter your personal Gmail, Institute `Test Institute`, Programme `PGDM`, keep **Send invitation email** ticked, and click **Grant**. The invitation arrives from support@. A grant is not needed to take the test; it only pre-fills the institute.
4. **Student.** In Incognito, open the link and click **Start your assessment**. The questionnaire opens without any sign-in.
   1. Complete all parts. Close the tab midway, reopen it and check that **Resume where I left off** works.
   2. On the last step, click **Sign in with Google & see my report** and sign in with that Gmail. The score appears in a few seconds, and the status line says **Saved in My Reports and emailed to …**.
5. **Email.** The report email comes from support@ with the PDF attached. Open the PDF: 10 pages, your answers, your name.
6. **My Reports.** In Incognito, open **My Reports**: one report, with **View**, **⬇ PDF** and **✉ Email me** working. The student does not see Repository or Access.
7. **Repository.** As the co-founder, open **Report Repository**: the report is listed, **Export CSV** works, and **Institute analytics** shows Test Institute.
8. **Drive.** As support@, open the Drive folder **MCC Career Readiness Score**. It contains the PDF, the JSON data file and a new row in the Sheet.
9. **Second report and limit.** Take it again with the same Gmail: the second report works, and a third is refused as over the limit of 2 a day.
10. **Clean up.** Delete the test reports (**Delete** → type DELETE) and revoke your Gmail in **Access**.

## Part E. Go live (5 minutes)

Paste **Prompt 3**. Then go to **Cloudflare → Caching → Purge Everything**, open `www.mycareercompany.com/CareerReadinessScore` and press **Ctrl+F5**. Lower-case and misspelled addresses (`/careerreadinessscore`, `/CarreerReadinessScore`) redirect automatically.

Optional **Prompt 4** adds "Career Readiness Score™" to the website's **Tools** menu next to Resume Fit Score™.

---

## Day-to-day

- **A new campus batch.** Nothing is needed: share the link. To show the institute and programme exactly on every report, grant the college's email domain (for example `@spjimr.org`) in **Access**; it wins over what students type. For Gmail users, grant emails one by one or use **Bulk grant**, which can also send invitation emails.
- **Restricted mode** (optional, for example for a closed paid cohort). Switch **Access mode** to **Restricted**: then only granted emails and domains (and co-founders) can submit. Switch back to **Open** afterwards.
- **Merging college names.** Students type their college differently (BVIMSR, BVIMSR Navi Mumbai, the full form…). In **Report Repository**:
  1. Search a part of the name (for example `bvim`) or pick **Unassigned only**.
  2. Tick the reports (the box in the table header ticks every report shown); the panel shows live averages for your selection.
  3. Type the official name (it autocompletes names you used before) and click **Assign college to selected**.

  **Institute analytics** and the CSV then use your name; 🏛️ marks assigned colleges. **Clear assignment** undoes it. The student's own report keeps what they typed. Every assignment is in the Access tab's activity log.
- **Institutional report.** In **Report Repository**:
  1. Tick the reports to include (for example all reports assigned to one college) and click **📊 Generate institutional report**.
  2. Check the pre-filled Institution name, Cohort and Prepared for.
  3. Keep **Use only the latest report for each student** ticked, so students who took it twice are counted once.
  4. Click **Generate and download PDF**.

  The 9-page PDF downloads at once, and a copy is saved in support@'s Drive under **MCC Career Readiness Score → Institutional reports (PDF)**, logged in the activity log. Students are listed by name only if they ticked "share my results with my institute"; everyone else counts in the averages. Under 10 students, results are indicative only.
- **Where data lives.** support@'s Drive → **MCC Career Readiness Score**:
  - **Reports (PDF)** holds the student PDFs; **Institutional reports (PDF)** holds the cohort reports;
  - **Responses and report data (JSON)** holds the full answers and results;
  - **MCC Career Readiness Score – Database** has the tabs Reports, Access, Audit and Settings.

  Do not rename or reorder columns in the Sheet.
- **Limits.** Each Google account can create 2 reports in 24 hours. Change `max_reports_per_day` in the Settings tab of the Sheet. Co-founders have no limit.
- **Emails.** Google Workspace allows about 1,500 recipients a day from support@. Reports always stay downloadable in My Reports.
- **Large sessions.** Apps Script handles about 30 submissions at the same moment. For 200+ students in one room, start sections a few minutes apart.
- **Changing the questions or answer keys.** Ask for a new bundle; do not edit the keys by hand. After pasting a new `CRSEngine.gs`, use **Deploy → Manage deployments → ✏ Edit → Version: New version → Deploy**. Never create a new deployment, because that changes the URL.

## Troubleshooting

| You see | Fix |
|---|---|
| "The scoring service is not connected yet" | ENGINE_URL in `career-readiness-score/crs-config.js` is still the placeholder (Part C) |
| "Scoring service is not set up yet. Run setup()" | Run **setup** once in Apps Script (Part B step 3) |
| "Your sign-in could not be verified" | Sign out and in again. If it persists, check FIREBASE_API_KEY in `CRSEngine.gs` matches `apiKey` in `crs-config.js` |
| "Access not yet granted" for a student | Only happens in Restricted mode: grant their email or domain, or switch back to Open |
| No report email | Apps Script → **Executions** shows the error. The 15-minute trigger sends a link email if the PDF upload did not finish |
| Changes in Apps Script have no effect | You saved but did not **Deploy → Manage deployments → Edit → New version** |
| Sign-in popup blocked on a phone | The portal switches to a full-page sign-in automatically; allow pop-ups for faster sign-in |
| Tabs cut off on a narrow screen | Swipe the tab bar sideways |

## Assumptions and flags

1. **Access is Open by default:** anyone can take the assessment free, and signs in with any Google account at the end to see their report. Each report is tied to that verified email; only that account and the 5 co-founders can open it. A Restricted switch is available in the Access tab.
2. **Questionnaire.** It is the v3 short form: 36 questions in about 30 minutes, and the same scoring as the sample report (verified: the sample scores 64.10 → 64). Option order is fixed, as printed. Rotate a second question set for repeat batches.
3. **Reports reveal some answers.** Feedback statements say what a student missed (for example "it fell from 40% to 35.6%"). This is intended, but students who share reports can pass answers on.
4. **The PDF is drawn in the student's browser** from the server's results. The server's stored scores are the official record, and co-founders can regenerate any PDF from them in the Repository.
5. **Delete** moves the report's Drive files to the bin (restorable for 30 days) and hides the report everywhere.
6. **Consent wording** is a draft. Review it against the DPDP Act 2023 and DPDP Rules 2025 before scaling.
7. **No academic scores are scored.** The academic band only shows an eligibility note.
8. **The time estimate** is 31 to 33 minutes (modelled). The Repository records actual minutes per student, so check them after the first batch.
