# Resume Fit Score™ v4.3 Fix: no automatic access, and all emails from support@mycareercompany.com

Apply this **on top of v4.2** (v4.1 + v4.2 must already be installed).

## Part A · The two problems and their causes

**1. Guests were getting access automatically and never appeared in "Waiting for access".**
- Only one browser function adds someone to `allowed_users`: `AuthGuard.grantUserAccess()`. That function also sends the "you have been granted access" email.
- The symptoms (instant access, the "granted" email, nobody in the waiting list) match a guest's request being wired to that function, or to code that writes `allowed_users`.
- The waiting list then hides them, because it shows only people who do **not** have access.
- Other possible causes the agent must check:
  - `Code.gs` treating any signed-in user as approved;
  - Firestore rules letting non-co-founders write `allowed_users`;
  - the local test server pretending everyone is approved.

**2. Emails came from a personal Gmail.**
- The access email was sent by a **separate Apps Script webhook** (`…AKfycbxH9SO8…/exec`), plus a local `/api/send-access-email` route and the Firestore `mail` queue.
- Google Apps Script sends email **as the account that deployed the web app**, and that webhook (and/or the scorer) is deployed from the personal Gmail account.

## Part B · What v4.3 changes

### B1 · Files to copy as they are
| Path | Change |
|---|---|
| `career-clinic-resume-checker/auth-guard.js` | **Granting access is co-founder-only** (it throws for anyone else, guests included). The access email goes **only** through the Resume Fit Score backend (support@); the old webhook, `/api/send-access-email` and the `mail` queue are removed. "Allow any signed-in user" and client-side permit lists are permanently off. An `allowed_users` entry counts only when its status is active (not `revoked` / `pending` / `requested`) |
| `career-clinic-resume-checker/rfs-reports.js` | Access tab shows **"✓ Automated emails are sent from support@mycareercompany.com"** or a red warning. New list **"Review: access not granted by a co-founder"**, with **Revoke**. The waiting list now also shows anyone whose access was revoked. Grant buttons say whether the email was sent |
| `career-clinic-resume-checker/server/rfs-scorer-appscript/Reports.gs` | **Every email goes through one function, which refuses to send unless the script runs as support@mycareercompany.com.** New **"Email log"** tab in the "RFS Reports Index" sheet (time, to, subject, from, status). New `RFS_REPORTS_hasAccess_()`: a strict access check that says "no" on any doubt. New single **"access approved"** email (action `accessGranted`), which includes the person's saved reports |
| `career-clinic-resume-checker/server/test-reports-gs.cjs` | 41 offline checks (31 earlier + 10 new) |

### B2 · Find and remove the cause of automatic access (agent: search and report first)
Search **all** files in the repo, including `career-clinic-resume-checker/server/**` and any other `.gs` file. Report every match **before** changing anything.

| Search for | Keep only if… |
|---|---|
| `grantUserAccess` | it runs from the co-founders' Access tab (a co-founder clicks Grant). **Remove** any call from the guest/report flow, "request access", "request more checks", sign-in or the local server |
| writes to `allowed_users` (`collection('allowed_users')` with `.set` / `.update` / `.add`, or Firestore REST `PATCH`/`POST` in `.gs` files) | it is inside `grantUserAccess`, `revokeUserAccess` or the invitations audit record. **Remove** any other |
| `setAllowAnyAuthenticated`, `ALLOW_ANY_AUTHENTICATED`, `addPermittedEmail` | never. **Remove** any call that turns them on |
| `sendAccessInvitation`, `AKfycbxH9SO8`, `/api/send-access-email`, `collection('mail')` | never, for the Resume Fit Score portal. **Remove** the call |
| `MailApp.` or `GmailApp.` in the scorer Apps Script (other than inside `rfsSend_` in `Reports.gs`) | never. Replace with `rfsSend_({ to, subject, htmlBody })` |

Then make these changes:
1. **`Code.gs`:** decide access **only** like this, replacing the existing whitelist lookup:
   ```js
   ctx.isCoFounder = RFS_REPORTS_CFG.CO_FOUNDERS.indexOf(ctx.email) >= 0;
   ctx.hasAccess  = ctx.isCoFounder || RFS_REPORTS_hasAccess_(ctx.email, body.idToken);   // fail-closed
   ```
   - Guests (no token) **never** have access.
   - `Code.gs` must **never write** to `allowed_users`.
2. **`Code.gs` router:** add an `accessGranted` case for co-founders, and keep `notifyAccessGranted` as an alias:
   ```js
   case 'accessGranted':
   case 'notifyAccessGranted': return /* EXISTING reply */(RFS_REPORTS_accessGranted_(ctx, payload));
   ```
   If `Code.gs` has a `sendAccessInvitation` action, remove it. Invitations are now the `accessGranted` email.
3. **`rfs-client.js`:** `RFSClient.call` must allow the action `accessGranted`.
4. **`local-dev-server.cjs`:** if its simulated scorer treats every user as approved, change it to call `RFS_REPORTS_hasAccess_` (or a stub that returns true **only** for co-founders and emails you list). Then local testing behaves like the live site.
5. **`appsscript.json`:** if scopes are listed explicitly, add `https://www.googleapis.com/auth/script.external_request` and `https://www.googleapis.com/auth/userinfo.email`. These are used by the access check and the sender check.
6. **Firestore rules (`firestore.rules`):** only co-founders may write `allowed_users`. Merge this into the existing rules, inside `match /databases/{database}/documents { … }`, keeping all your other rules:
   ```
   function isCoFounder() {
     return request.auth != null && request.auth.token.email_verified == true &&
       request.auth.token.email.lower() in ['upam.patra@gmail.com', 'iimonkataki@mycareercompany.com',
                                            'ibonkataki@mycareercompany.com', 'anirbanroy@mycareercompany.com'];
   }
   match /allowed_users/{email} {
     allow read: if request.auth != null;
     allow create, update, delete: if isCoFounder();
     match /{sub=**} { allow read, write: if isCoFounder(); }
   }
   ```
   Deploy with `firebase deploy --only firestore:rules`.

### B3 · Clean up the people who got access automatically
After deploying, open **Access** as a co-founder. **"Review: access not granted by a co-founder"** lists everyone with access whose `grantedBy` is not a co-founder.
- Click **Revoke** for anyone who should not have access.
- They then appear under **"Waiting for access"**, where you can approve them properly. Their saved reports stay attached to their email.

## Part C · Make every email come from support@mycareercompany.com
Apps Script sends email from the account that **deployed** the web app with **Execute as: Me**. Changing code alone cannot fix this; the scorer must be deployed by support@.

1. **Check:**
   - Access tab, top of the requests panel: "✓ Automated emails are sent from support@mycareercompany.com", or a red warning naming the account it runs as.
   - Or the **Email log** tab, `from` column.
2. **If the scorer project is owned by the personal Gmail:**
   - Share the Apps Script project with support@mycareercompany.com as **Editor**.
   - Sign in to Google **as support@mycareercompany.com**, open the project, and use **⋮ → Make a copy**, so support@ owns the copy.
   - Alternatively, create a new project as support@ and paste the `server/dist/` files.
   - In the support@ copy, open **Project settings → Script properties** and add any properties the original had, such as API keys.
3. **Deploy as support@:**
   - Click **Deploy → New deployment → Web app**.
   - Set **Execute as: Me (support@mycareercompany.com)** and **Who has access: Anyone**.
   - Click **Deploy** and approve the permissions.
   - Copy the new `/exec` URL.
4. **Point the website to it:** set `SCORER_URL` in `career-clinic-resume-checker/rfs-client.js` to the new URL. Bump `?v=` for `rfs-client.js` in `index.html`, then run `firebase deploy --only hosting`.
5. **Retire the old webhook:** the old invitation webhook (`…AKfycbxH9SO8…/exec`) is no longer used. Archive that deployment in its Apps Script project so nothing can send from the personal account.
6. **If the scorer is already owned and deployed by support@:** just do **Deploy → Manage deployments → Edit → New version → Deploy**. The URL stays the same.

Note: support@mycareercompany.com must be a real Google Workspace user (a mailbox, not just an alias), so it can own and run Apps Script.

## Part D · How to check it worked
1. **Offline tests:**
   - `node career-clinic-resume-checker/server/test-reports-gs.cjs` should show **41 / 41**.
   - `test-appscript.cjs`, `test/test-ats.js` and `test/run-regression.js` must still pass.
2. **Guest path, in incognito:** run a diagnostic and choose "Save my report for this email".
   - The email **must not** get access.
   - As a co-founder, the email must appear under **Access → Waiting for access**.
3. **Signed-in path:** sign in with a Google account that is not approved and run a diagnostic. You should see "Access pending" and the "saved" screen, and they must appear in the waiting list.
4. **Granting:** click **Grant access**.
   - The button should say "email sent".
   - The person receives **one** email, "Your access to Resume Fit Score is approved" (or "…report is ready"), **from support@mycareercompany.com**.
5. **Email log:** the **Email log** tab shows every email with `from = support@mycareercompany.com` and `status = sent`.
6. **Firestore rules:** in the Firebase console Rules playground, a write to `allowed_users/test@x.com` as a non-co-founder must be **denied**.
