# Mentor Onboarding · Substitute Apps Script Setup (`support@mycareercompany.com`)

Because `/mentoronboarding` now writes **only** to Cloud Firestore (`mentor_applications`) without calling any external webhook, this substitute Apps Script runs inside **`support@mycareercompany.com`** on a time-driven schedule to:
1. Read new `mentor_applications` records from Firestore (`my-career-company`).
2. Append unseen submissions chronologically into a dedicated Google Sheet (`MCC Mentor Onboarding - Applications`) shared with co-founders.
3. Email a confirmation receipt to the applicant and an alert email to the team from `support@mycareercompany.com`.

---

## One-Time Setup inside `support@mycareercompany.com`

1. Sign in to Chrome / Google as **`support@mycareercompany.com`** and open <https://script.google.com>.
2. Click **New project** and name it **`MCC Mentor Onboarding Sync`**.
3. Open **Project Settings** (gear icon on the left) and enable **Show "appsscript.json" manifest file in editor**.
4. Open `appsscript.json` in the editor and replace its contents with:
   ```json
   {
     "timeZone": "Asia/Kolkata",
     "exceptionLogging": "STACKDRIVER",
     "runtimeVersion": "V8",
     "oauthScopes": [
       "https://www.googleapis.com/auth/spreadsheets",
       "https://www.googleapis.com/auth/drive.file",
       "https://www.googleapis.com/auth/script.external_request",
       "https://www.googleapis.com/auth/script.send_mail",
       "https://www.googleapis.com/auth/gmail.send",
       "https://www.googleapis.com/auth/script.scriptapp",
       "https://www.googleapis.com/auth/datastore"
     ]
   }
   ```
5. Open `Code.gs` and paste the entire contents of [MentorOnboardingSync.gs](apps-script/MentorOnboardingSync.gs), then click **Save**.
6. Ensure `support@mycareercompany.com` has **Cloud Datastore User** / **Firebase Viewer** (or Project Editor/Owner) access on the `my-career-company` GCP/Firebase project so `ScriptApp.getOAuthToken()` can read `mentor_applications`.
7. In the function dropdown at the top of the editor:
   - Select **`setupMentorSheet`** → click **Run** → complete the Google OAuth permission prompt once.
   - Select **`installFiveMinuteTrigger`** → click **Run** (creates a 5-minute time trigger for `syncNewMentorApplications`).
   - Select **`testSyncSetup`** → click **Run** and check the Execution Log to confirm `firestoreDocs`, `sheetUrl`, and `mailQuotaRemaining`.

---

## Configuration Toggles (`MentorOnboardingSync.gs`)

- **`SEND_APPLICANT_CONFIRMATION`**: Set to `false` if you only want team alerts + Google Sheet logging without emailing applicants.
- **`SEND_TEAM_NOTIFICATION`**: Set to `false` if you only want applicant receipts + Google Sheet logging.
- **`QUOTA_RESERVE`**: Keeps at least `50` daily Gmail sends in reserve so other scripts (`ReferralMailer.gs`) on `support@mycareercompany.com` never hit daily send exhaustion.
