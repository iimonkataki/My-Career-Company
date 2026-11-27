# Resume Fit Score™ v4.2: Guest access, sign-in at report time, "My Reports", and 2 checks per email

This update **includes v4.1**. If you already installed v4.1, apply only the parts marked **v4.2**.

## v4.2 · Two checks per email
| Who | What happens |
|---|---|
| **Everyone** (approved users, people waiting for access, guests) | **2 Resume Fit Score checks per email address** |
| **After each check** | A small note: "You have 1 of 2 checks left" |
| **3rd attempt** | **No scoring.** A dialog says "You have used your 2 free checks" with **Request more checks** (optional message) and **Open My Reports** |
| **My Reports tab** | Shows "Checks used: 2 of 2" and a **Request more checks** button when none are left |
| **Co-founders** | **Unlimited.** Access tab → **"Requests for more checks"**: who asked, how many they used, their message, and **Add checks** (default 2). There is also a box to add checks for any email. The person is emailed when checks are added |

**Settings** (top of `Reports.gs`, `RFS_REPORTS_CFG`):
- `CHECKS_PER_EMAIL: 2` is the free allowance.
- `COUNT_RUNS_BEFORE_ACCESS: true` means reports generated while waiting for access also count. Set it to `false` to count only checks run after access is granted.

**Where it is kept:** two new tabs in the "RFS Reports Index" Google Sheet:
- **Quota:** extra checks per email. Co-founders can also edit the `extraChecks` number directly here.
- **Requests:** requests for more checks.

**How it is enforced:** on the server, before scoring.
- A blocked 3rd attempt uses no scoring time and returns nothing.
- Two checks started at the same moment cannot both pass the limit; the second is refused.
- A check counts only when its report is saved, so a failed check does not count.

**Points to review (v4.2):**
1. **The limit is per email address.** Someone could use a different email, but any new email still needs your access approval to see reports, so you stay in control.
2. **Reports generated while waiting count towards the 2** (switchable, see above). So a guest who generates 2 reports while waiting can view those 2 after approval, then needs more checks for a 3rd.
3. **Requests are limited** to 2 per email per day, with one open request per person.

# Part A · v4.1 (guest access and My Reports)

## 1. What changes for users

| Who | Before | After v4.1 |
|---|---|---|
| **Anyone (not signed in)** | Blocked by a Google sign-in wall | Sees the whole portal as a **Guest**: uploads a resume, picks company/domain/role/level or uploads/pastes a JD, clicks **Run Diagnostic** |
| **After "Run Diagnostic"** | — | A box asks: **Continue with Google**, or **leave an email** |
| **Signed in, access approved** | Sees the report | Sees the report straight away (unchanged) and gets a new **My Reports** tab |
| **Signed in, not approved yet** | Signed out with "Access denied" | **Stays signed in** with an "⏳ Access pending" badge. The report is generated and **saved to their email**, but not shown |
| **Guest who left an email** | — | Report saved under that email. They get a "we received your request" email |
| **When you grant access** | Invitation email | Invitation email **plus** "Your report is ready" (score + link). After signing in with that email they see every saved report in **My Reports** |
| **Co-founders** | Repository + Access tabs | Same, plus **"Waiting for access"** at the top of the Access tab, with one-click **Grant access** |

**My Reports** shows every report generated with the user's email, newest first, with a **View report** button that opens the normal report view. Only people with access see this tab.

## 2. How it works (all free, no Blaze plan)
- **Scoring stays private** in your Google Apps Script backend.
  - A person without access never receives any score, band or content. Their screen only says "saved, waiting for access".
- **Reports are stored in the `support@mycareercompany.com` Google account** that owns the Apps Script:
  - one file per report in a private Drive folder, "RFS Reports (private)";
  - one row per report in a Google Sheet, "RFS Reports Index".
  - Both are created automatically the first time a report is saved.
- **Access is checked every time a report is opened**, using your existing whitelist (co-founders + `allowed_users`). Granting access unlocks all of that person's earlier reports automatically.
- **Emails are sent by Apps Script from support@.** Workspace accounts can send about 1,500 a day.
  - Each person gets at most 3 "request received" emails a day.
  - The team gets at most 1 "waiting for access" alert per person per hour.

## 3. Assumptions and points to review
1. **I did not have your current v4.0 `Code.gs`, `rfs-client.js`, `script.js` or `index.html`.**
   - `auth-guard.js` is supplied as a complete file. Your context file says it is still v3.3, and it matched your live file byte for byte in size.
   - The new `rfs-reports.js` and `Reports.gs` are complete.
   - The small changes to the four files above are described in Section 4. The Antigravity agent applies them and must show you any part it cannot match.
2. **Guests can now trigger scoring without signing in.** This is the only way "generate as a guest" can work.
   - Protection: limits of 5 reports per email per hour and 200 guest reports per hour in total; your existing size caps; and guests never get the report back.
3. **Emails typed by guests are not verified.**
   - A report tied to a typed email can only be opened by someone who signs in with Google as that email and has access. So nobody can read another person's report.
   - Someone could type another person's email. That person would get a "request received" email (max 3 a day) and would appear in your waiting list marked "typed by a guest". Check before granting.
4. **The full report is not emailed.** The "ready" email shows the score and a link; the full report opens in My Reports after sign-in. This keeps the report safe even if a typed email was wrong.
5. **Reports are now stored.** Your security rule 5 said nothing is stored.
   - The raw resume text is still **not** stored.
   - The saved report contains quotes of the user's bullets, which is personal data.
   - Add a line to your privacy notice, e.g. "We store your generated report, tagged to your email, so you can view it later." A matching line is shown in the sign-in box.
   - Consider deleting reports older than, say, 12 months (not automated yet).
6. **My Reports only shows reports generated from v4.1 onwards.** Earlier reports were never stored on the server.
7. **The Assessment Repository is unchanged.**
   - It keeps recording assessments run by signed-in users with access.
   - Guest and pending reports are listed in the "Waiting for access" panel and the Google Sheet, not in the Repository.
8. **After deploying, Apps Script will ask once for new permissions**: Drive, Sheets and Mail. Approve them with the support@ account.

## 4. Changes

### 4.1 New and replaced files (copy as they are)
| Path | What |
|---|---|
| `career-clinic-resume-checker/auth-guard.js` | **Replaced.** Guest view; signed-in-without-access view ("Access pending"); sign-in returns its result; granting access also triggers the "report ready" email; new helpers `hasAccess()`, `isSignedIn()`, `getSignedInEmail()`, `authStatus()`; event `cc-auth-changed` |
| `career-clinic-resume-checker/rfs-reports.js` | **New.** Sign-in box after Run Diagnostic, "saved, waiting" screen, My Reports tab, Access-tab waiting list. **v4.2:** limit dialog, "checks left" note, usage in My Reports, "Requests for more checks" in the Access tab |
| `career-clinic-resume-checker/server/rfs-scorer-appscript/Reports.gs` | **New** (Apps Script). Saves reports, My Reports list/open, waiting list, emails, guest limits. **v4.2:** 2 checks per email, requests, co-founder grants |
| `career-clinic-resume-checker/server/test-reports-gs.cjs` | **New.** 31 offline checks for `Reports.gs` (16 v4.1 + 15 v4.2) |

### 4.2 `index.html`
1. In `<div id="authGateOverlay" …`, change `style="display: flex;"` to `style="display: none;"`. The page now opens for everyone.
2. Add `<script src="rfs-reports.js?v=4.2"></script>` **after** the `rfs-client.js` script tag and **before** the `script.js` tag.
3. Change `auth-guard.js?v=3.3` to `auth-guard.js?v=4.1`. Bump `rfs-client.js` and `script.js` to `?v=4.1`.
4. Optional: change any landing-page text that says sign-in is required.

### 4.3 `script.js`
1. **Let guests run a diagnostic.** In `handleExecuteDiagnostic()`, delete this block, which shows "Access Restricted":
   ```js
   if (window.AuthGuard && !window.AuthGuard.isAuthorized()) { showError("Access Restricted", …); return; }
   ```
   Also search the file for other `AuthGuard.isAuthorized()` checks that block the **intake** (uploading a resume or JD, choosing domain/role, pasting a JD) and remove those too. **Keep** the checks that protect the Repository and Access tabs.
2. **Handle "saved, waiting" and "cancelled".** Directly after the line `diagnosticResult = await window.RFSv3Bridge.score({ … });`, before `renderResults(…)` and before the repository save, add:
   ```js
   if (window.RFSReports && window.RFSReports.handleNonReport(diagnosticResult)) { hideLoading(); return; }
   ```
   Also make sure the automatic repository save after rendering runs only when `window.AuthGuard.hasAccess()` is true.
3. **Open saved reports from My Reports.** At the end of the main script (inside the same scope as `renderResults` and `switchToView`), add:
   ```js
   window.RFSShowStoredReport = function (report, meta) {
     state.lastResult = report;
     switchToView('diagnostic');
     renderResults(report);
     const panel = document.getElementById('diagnosticResults');
     if (panel) { panel.style.display = 'flex'; panel.scrollIntoView({ behavior: 'smooth' }); }
   };
   ```
   - This must **not** save to the repository again.
   - If your v4.0 code renders the ATS/LinkedIn panel separately, call that too when it can work from the stored report. Otherwise skip it for stored reports.

### 4.4 `rfs-client.js`
1. **Get the ID token from `firebase.auth().currentUser`**, meaning any signed-in user, not only approved ones. If nobody is signed in, send `idToken: ''`. **Never throw** just because nobody is signed in.
2. **`RFSv3Bridge.score(opts)` must pass `opts.guestEmail` through** to the server as `payload.guestEmail` (keep everything else it already sends).
3. **`RFSClient.call(action, payload)` must work for the new actions**: `myReports`, `getReport`, `pendingAccess`, `notifyAccessGranted`, and **v4.2** `requestMoreChecks` and `grantChecks`. `requestMoreChecks` must also work when nobody is signed in (guests send `guestEmail`). It should return the server's data and throw (or return `{ ok: false, error }`) on errors. `rfs-reports.js` accepts either.

### 4.5 `Code.gs` (Apps Script): new access model
Replace the step that "verifies the token and rejects anyone not whitelisted" with a **caller context**. Then route the actions as below. Use your existing functions for token verification, the whitelist check, rate limits, size caps, scoring and replies.

```js
// v4.1: who is calling? (guests have no token)
var ctx = { email: '', verified: false, hasAccess: false, isCoFounder: false };
if (body.idToken) {
  var user = /* EXISTING Firebase ID-token verification → { email } or null */;
  if (!user) return /* EXISTING reply */({ ok: false, error: 'Your sign-in has expired. Please sign in again.' });
  ctx.email = String(user.email || '').toLowerCase();
  ctx.verified = true;
  ctx.isCoFounder = CO_FOUNDERS.indexOf(ctx.email) >= 0;
  ctx.hasAccess = ctx.isCoFounder || /* EXISTING allowed_users check for ctx.email */;
}
try {
  switch (action) {
    case 'ping': /* unchanged */ break;
    case 'detectJd': case 'parseJobUrl':
      // open to guests: verified users use their light limit; guests share one bucket, e.g. 300 per 10 minutes
      /* EXISTING light rate limit for (ctx.email || 'guest-light') */ /* EXISTING handler */ break;
    case 'score':
      if (!ctx.verified) ctx = RFS_REPORTS_guestCheck_(payload);   // guest: needs payload.guestEmail; applies guest limits
      else /* EXISTING heavy rate limit for ctx.email */;
      var limit = RFS_REPORTS_quotaGate_(ctx);                      // v4.2: 2 checks per email (co-founders unlimited)
      if (limit) return /* EXISTING reply */(limit);                 //       → { limitReached: true, used, allowed, message }, no scoring
      var result = /* EXISTING scoring call that produces the full result object */;
      return /* EXISTING reply */(RFS_REPORTS_handleScored_(ctx, result));  // full result (access) OR { pending: true, … }
    case 'linkedin':
      if (!ctx.hasAccess) return /* EXISTING reply */({ ok: false, error: 'Access required.' });
      /* EXISTING handler */ break;
    case 'myReports':           return /* EXISTING reply */(RFS_REPORTS_list_(ctx));
    case 'getReport':           return /* EXISTING reply */(RFS_REPORTS_get_(ctx, payload));
    case 'pendingAccess':       return /* EXISTING reply */(RFS_REPORTS_pending_(ctx));
    case 'notifyAccessGranted': return /* EXISTING reply */(RFS_REPORTS_notifyGranted_(ctx, payload));
    case 'requestMoreChecks':   // v4.2: anyone (guests send payload.guestEmail); use the light rate limit
      return /* EXISTING reply */(RFS_REPORTS_requestMore_(ctx, payload));
    case 'grantChecks':         // v4.2: co-founders only (checked inside)
      return /* EXISTING reply */(RFS_REPORTS_grantChecks_(ctx, payload));
  }
} catch (e) {
  return /* EXISTING reply */({ ok: false, error: String(e && e.message || e) });   // Reports.gs errors are user-readable
}
```
- Keep all **size caps**, the **JD record whitelist** and "**resume text is never stored or logged**".
- `Reports.gs` stores only the result object.
- Use the reply envelope your client already expects (`rfs-reports.js` accepts both `{ ok, data }` and plain objects).

### 4.6 Apps Script build and permissions
- **`server/build-appscript.cjs`:** also copy `server/rfs-scorer-appscript/Reports.gs` into `dist/`.
- **`appsscript.json`:** if the manifest lists `oauthScopes` explicitly, add:
  - `https://www.googleapis.com/auth/drive`
  - `https://www.googleapis.com/auth/spreadsheets`
  - `https://www.googleapis.com/auth/script.send_mail`

  Keep the existing scopes.
- **`server/test-appscript.cjs`:** (v4.2) also check that a 3rd `score` call for the same non-co-founder email returns `{ limitReached: true }` without scoring.
- **`server/test-appscript.cjs`:** update the "rejects non-whitelisted users" check. Now a signed-in user without access gets `{ pending: true }` from `score` (no score), and a guest without `guestEmail` gets an error.

## 5. Deploying
1. **Website:** after the edits, run `firebase deploy --only hosting`.
2. **Apps Script:**
   - Run `node career-clinic-resume-checker/server/build-appscript.cjs`.
   - Open the Apps Script project as support@mycareercompany.com.
   - Update `Code.gs` and add `Reports.gs` (from `dist/`).
   - Click **Deploy → Manage deployments → ✏️ Edit → Version: New version → Deploy**. This keeps the same `/exec` URL.
   - Approve the new permissions when asked.
3. **Clear caches:** Cloudflare **Purge Everything**, then **Ctrl+F5**.

## 6. How to check it worked
1. **Offline tests:**
   - `node career-clinic-resume-checker/server/test-reports-gs.cjs` should show **31 / 31**.
   - Your existing tests should still pass: `test-appscript.cjs` (after the update in 4.6), `node test/test-ats.js` and `node test/run-regression.js`.
2. **In a private (incognito) window,** open `/ResumeFitScore`. You should see the portal with **Guest · Sign In** at the top right and no sign-in wall.
3. **As a guest,** upload a resume, choose a role and click **Run Diagnostic**. The sign-in box appears.
   - Choose **Save my report for this email**.
   - You should see "Your report is ready, waiting for access", and receive a "request received" email.
   - In Drive (support@), the "RFS Reports Index" sheet gets a new row.
4. **Sign in with a Google account that has no access** and run again. You should see the "Access pending" badge and the "saved" screen, with no report.
5. **As a co-founder,** open **Access**. "Waiting for access" lists both emails. Click **Grant access**; the person gets the invitation and a "Your report is ready" email.
6. **Sign in as that person.** The **My Reports** tab appears; **View report** opens each saved report.
7. **v4.2 limits:**
   - With a non-co-founder account that has access, run **2** checks. After the first you should see "You have 1 of 2 checks left".
   - The **3rd** attempt should show "You have used your 2 free checks"; click **Request more checks**.
   - As a co-founder, open **Access → Requests for more checks** and click **Add checks**. The person gets an email and can run 2 more.
