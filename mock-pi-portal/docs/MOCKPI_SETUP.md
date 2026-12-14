# MockPI portal (www.mycareercompany.com/MockPI): setup steps

**Version:** v1.3 · 14 December 2026 (every report uses they/their for the candidate; v1.2 matched the Resume Fit Score look; v1.1 added the built-in report writer)
**What it is:** a private portal for the co-founders and invited people, with the same look as the Resume Fit Score portal (header, tabs, user pill with the 👑 Co-Founder / 👤 Verified User badge, Sign Out, sign-in card, buttons, Montserrat font, forest green and gold). It has three tabs:
1. **Diagnostic Engine:** upload a resume, a transcript and the mentor evaluation Excel to get a student report. **Bulk upload** does many candidates at once.
2. **PI Report Repository:** all reports, filtered by college. Tick reports to build an **institutional report**.
3. **Access:** co-founders give and remove access.

Everything (uploads, evaluation rows, reports, institutional reports) is saved in **support@mycareercompany.com's Google Drive**, in the folder **"MockPI Portal (private)"**, with an index sheet called **"MockPI Index"**.

You will do 4 parts. Each one is short.

---

## Part 1 · Install the code with Antigravity (10 minutes)

1. Save `MockPI_v1_3_BUNDLE.txt` in **C:\AntiGravity\** (your project folder). Move it as an email attachment or a Drive download. **Do not copy-paste its contents.**
2. Open Antigravity on that folder.
3. Paste the prompt from `MockPI_Antigravity_Prompt.txt` and press Enter.
4. Wait until the agent says it has stopped. It should report:
   - "all checksums OK";
   - `65 / 65 core checks passed`;
   - `64 / 64 writer checks passed`;
   - `62 / 62 backend checks passed`;
   - the Firebase settings it copied;
   - screenshots of MockPI and Resume Fit Score side by side (same header, tabs, user pill and sign-in card).
5. Optional: open the local preview link the agent gives you (`http://localhost:5070/MockPI`).
   - It uses a **test sign-in** and a pretend backend. Nothing is saved there.
   - Its pretend AI knows only the 13 BVIMSR students. To try the **built-in writer** with any files, ask the agent to start it with `NOAI=1`.

## Part 2 · Create the private backend in support@ (15 minutes)

Do this signed in to Google as **support@mycareercompany.com** only. This makes every file land in its Drive.

1. Go to **script.google.com**, then **New project**. Name it **MockPI Backend**.
2. Click **Project Settings** (the gear icon) and tick **"Show appsscript.json manifest file in editor"**.
3. Go back to **Editor**. Create these four files and paste the contents of each from `C:\AntiGravity\mock-pi-portal\server\appscript\`:
   - **MockPI.gs**: replace the default `Code.gs` text, then rename the file to MockPI.
   - **Prompts.gs**: click **+** and choose **Script**.
   - **SeedData.gs**: click **+** and choose **Script**. This file is large; paste all of it.
   - **appsscript.json**: replace its contents.
4. Go to **Project Settings**, then **Script Properties**, then **Add script property**. Add:
   - `FIREBASE_WEB_API_KEY` = the `apiKey` value from the Firebase config. It's the same one the Resume Fit Score portal uses; the agent shows it in Part 1.
   - **Optional:** `ANTHROPIC_API_KEY` = an API key from **console.anthropic.com** (billing needed). Leave it out to use only the built-in writer (see "Who writes the report text" below).
   - Optional: `AI_MODEL` = a model name. The default is `claude-sonnet-5-5`. Use a faster model if reports time out.
5. In the editor, choose the function **MOCKPI_setup** and click **Run**. Approve the permissions.
   - The log must say `Runs as: support@mycareercompany.com ✓` and `FIREBASE_WEB_API_KEY set: true`. (`ANTHROPIC_API_KEY set: false` is fine if you are not using the AI.)
6. Choose **MOCKPI_importSeed** and click **Run** once. This loads the 13 BVIMSR reports and the BVIMSR institutional report settings.
7. Click **Deploy**, then **New deployment**, then the gear, then **Web app**:
   - **Execute as:** Me (support@mycareercompany.com)
   - **Who has access:** Anyone

   Then click **Deploy** and **copy the Web app URL** (it ends in `/exec`).

## Part 3 · Connect the portal to the backend (2 minutes)

1. In Antigravity, type:
   *"Put this URL in BACKEND_URL in mock-pi-portal/js/mockpi-config.js: <paste the /exec URL>. Change nothing else."*
2. When you're happy, type:
   *"Approved. Commit, merge mockpi-v1 into main, push, then run firebase deploy --only hosting."*
3. In **Cloudflare**, click **Purge Everything**. Then open the site and press **Ctrl+F5**.

## Part 4 · Check it works (10 minutes)

1. Open **www.mycareercompany.com/MockPI** and sign in with Google as support@. You should see three tabs, including **Access**.
2. Open **PI Report Repository**:
   - 13 BVIMSR reports should be listed.
   - Click **View** on Aditi. It should match the report you already have.
3. Tick all 13 and click **Generate institutional report**:
   - set **Students registered** to 14;
   - set **Absent** to Siddhesh Dinanath Kalwar;
   - click **Write the text (AI)**, then **Save**.
4. Try **one real candidate** in Diagnostic Engine. Read the yellow "Please check" box before saving. The review screen shows who wrote the text: "built-in writer" or the AI model.
5. Open **Access**:
   - add an email, then sign in with it in a private window: it should work;
   - remove it: it should be blocked.
6. **Privacy check** (why: see "The privacy check, explained" below). Open `https://www.mycareercompany.com/mock-pi-portal/server/appscript/SeedData.gs`. It **must show "Page not found"**. If it shows text, tell the agent at once: *"hosting.ignore is missing mock-pi-portal/server/**; fix and redeploy."*
7. In support@'s Google Drive, open **MockPI Portal (private)** and check that the Reports, Institutional and Inputs folders and the **MockPI Index** sheet are there.

---

## Everyday use

- **Single candidate:**
  1. Upload the 3 files. The candidate is picked from the file names; check the drop-down.
  2. Click **Generate report**.
  3. Read the **Please check** box (assumptions) and fix anything in the form, for example panelist names or two panelists.
  4. Click **Save to repository**.
- **Bulk:**
  1. Name the files `Candidate_Name_Resume.pdf` and `Candidate_Name_Transcript.docx` (other names usually work too).
  2. Drop them all in with the Excel file(s) and click **Match files to candidates**.
  3. Fix any row marked "Missing file" with the drop-downs, then click **Generate all**.
  4. Reports with notes are saved as **Needs review**. Open them with **Edit**.
- **PDF:** click **PDF** (or **Download PDF**), then in the print window choose **Save as PDF**. The layout matches the original reports.
- **Institutional report:**
  1. In the Repository, filter by college and tick the reports.
  2. Click **Generate institutional report**.
  3. Click **Write the text (AI)**, or **Use standard text** if you don't want to use AI.
  4. Click **Save**.

## Updating to 1.3 (from 1.1 or 1.2)

1. **Antigravity:** save `MockPI_v1_3_BUNDLE.txt` in `C:\AntiGravity\` and paste `MockPI_Antigravity_Prompt.txt`. Your backend URL, Firebase settings and the Resume Fit Score header/sign-in markup are kept.
2. **Backend (as support@):** open the **MockPI Backend** Apps Script project and replace the contents of **Prompts.gs** and **SeedData.gs** with the new files from `C:\AntiGravity\mock-pi-portal\server\appscript\`. MockPI.gs is unchanged.
3. Run **MOCKPI_importSeed** once. This updates the 13 BVIMSR reports in Drive to the they/their wording; it does not create duplicates.
4. Go to **Deploy**, **Manage deployments**, **Edit (pencil)**, choose **Version: New version** and click **Deploy**. The URL stays the same.
5. Approve the code in Antigravity (*"Approved. Commit, merge mockpi-v1-3 into main, push, then run firebase deploy --only hosting."*), purge Cloudflare and press Ctrl+F5.
6. Check: open any report in the Repository. It should say "they/their" throughout. Opening a report also refreshes its HTML copy in Drive.

## Updating the backend later

Paste the new `.gs` files, then go to **Deploy**, **Manage deployments**, **Edit (pencil)**, choose **Version: New version** and click **Deploy**. The URL stays the same.

## Rolling back

- **Website:** in the Firebase Console, go to Hosting, then Release history, then Rollback.
- **Backend:** go to Manage deployments, then Edit, and pick the previous version.

---

## Look and feel (same as Resume Fit Score)

MockPI loads the Resume Fit Score stylesheet and uses the same page frame and element names:
- the header with the logo and the gold tab bar (`nav-tab`);
- the user pill on the right (initials, name, "👑 Co-Founder" or "👤 Verified User", **Sign Out**), and a "Guest · Sign In" pill before sign-in;
- the sign-in gate with **Continue with Google**.

The Antigravity prompt copies the exact header brand and sign-in card markup from the Resume Fit Score page, so all portals match. MockPI's own parts (upload boxes, tables, review windows) use the same colours, font, borders and button styles. If the RFS stylesheet ever changes, MockPI follows it automatically.

## Who writes the report text

All numbers, ratings, stages, verdicts, charts and the layout are calculated by the portal, so they are exact and identical whichever writer is used. Only the written parts (walkthrough, evidence lines, resume review, plan, feedback) come from one of two writers:

1. **Built-in writer (always available, free, nothing leaves your Google account).** It reads the interview notes and the resume with fixed rules:
   - topics come from the note headings, Gemini "Details" paragraphs, "Next steps" action items or the "You asked… She…" lines;
   - the panelist's advice becomes the "Next time" lines and the feedback paragraph;
   - the resume is checked for results, numbers, typos, generic objectives, missing tools and missing scores;
   - wording comes from an MCC library written in the style of the 13 BVIMSR reports.

   It works best with **Google Meet / Gemini notes** (Summary, Details, Next steps). With a raw transcript only, the walkthrough is shorter and the review box says so.
2. **Claude AI (optional).** If `ANTHROPIC_API_KEY` is set, the portal asks Claude first, which gives more natural, more specific text. If the AI fails or times out, the built-in writer takes over automatically and the review box says so. To always use the built-in writer, set `WRITER: 'builtin'` in `mockpi-config.js`.

Either way, the review screen lists every guess before saving.

## Rules applied to every report

1. **Verdict:** always the score band, the same rule used for the 13 BVIMSR reports. Ready = 80+ with no rating of 2 or below; Nearly ready = 60–79; Needs work = below 60. If the panelist recommended something else, the review screen notes it, but the report uses the band.
2. **Panelist names:** printed exactly as typed in the evaluation form (ALL-CAPS is changed to Title Case). Two panelists are detected when the form says "A & B", "A and B" or "A, B". To change a name, correct it in the form or Excel before uploading.
3. **Company names (Dixit Infotech, Pioneer Infotech and others):**
   - A mis-heard name is changed to a known recruiter only when it clearly sounds the same (for example "Digshit Infoch" or "Dishi Infoch" become Dixit Infotech, and "Pioneer Infotek" becomes Pioneer Infotech).
   - "<word> Infotech Services Private Limited" is read as Dixit Infotech Services Private Limited, because that is Dixit's full legal name. This is how Mandar's "System Infotech Services Private Limited" was read.
   - Anything else is **kept as written** and flagged for you to check. Nothing is guessed silently.
   - Add other recruiters to `KNOWN_COMPANIES` in `mockpi-config.js`.
4. **Dates:** if the form date looks like a day/month swap (for example 12 June instead of 6 December), the portal uses the form's timestamp date and says so.
5. **Names, programme, background:** taken from the resume. If the resume header is misspelt (for example "Arsha"), the form spelling is used. Each of these appears in the "Please check" box.
6. **Gender-neutral wording:** every report refers to the candidate as **they / them / their** (never he, she, his, her or him), with matching verbs ("they were", "they have").
   - The built-in writer always writes this way, and the AI is told to.
   - As a safety net, the portal converts any he/she/his/her/him that slips through, both when a report is created and every time one is shown or downloaded. This covers older reports too.
   - A gendered word left in the "Edit all report text" box is shown as an error before saving.

## The privacy check, explained

Your website is published from the whole project folder: Firebase Hosting serves every file in it unless it is listed in `hosting.ignore` in `firebase.json`.

The portal's private backend files sit inside that folder (`mock-pi-portal/server/`). One of them, `SeedData.gs`, contains the 13 BVIMSR students' names, ratings and report text, so that the backend can load them. That file belongs only in support@'s Apps Script project, never on the public website.

The Antigravity prompt adds `mock-pi-portal/server/**` (plus `test` and `docs`) to `hosting.ignore`, so Firebase does not publish them. Step 6 of Part 4 confirms it worked: if the link shows "Page not found", the file is private. If the link shows text, anyone with that link could read the students' data, so fix it before sharing the portal.

The portal page itself is public code without any data. Everything you see after signing in comes from the backend, which checks the Google sign-in and the access list first.

## Points to know (limits)

1. **AI cost and privacy (only if you add the key).** Resumes and transcripts are sent to Anthropic, and each report costs a small API fee.
2. **PDFs** are made with Chrome's Save as PDF. Drive keeps an HTML copy and the data file of each report.
3. **Speed:**
   - The built-in writer takes a few seconds per report.
   - The AI takes about a minute. Google stops a web-app call after 6 minutes, and may stop a single AI call after about a minute. If you see time-outs, set `AI_MODEL` to a faster model; the built-in writer covers any failure.
4. **Not tested here:**
   - The real Google, Firebase and Anthropic services. Those parts were tested with faithful stand-ins.
   - Part 4 is the live test.
