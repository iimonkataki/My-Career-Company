# Resume Fit Score™ v4.4: UPI payment (₹100 = access for 2 checks)

Apply this **on top of v4.3** (v4.1, v4.2 and v4.3 must already be installed).

## 1. What users see
1. A guest lands on the page, uploads a resume, picks company, domain and role (or uploads/pastes a JD), and clicks **Generate diagnostic report**. This is unchanged.
2. A pop-up appears: **"Your report is ready: sign in or get access to view your report."**
   - **Continue with Google** (top). People who already have access sign in and see the report straight away.
   - **Or get access with a one-time payment.** On the left: **Email, Full name, UPI transaction ID / UTR, Payment screenshot**, and **Submit payment details**. On the right: the **UPI QR code**, "Scan & pay ₹100", "**Pay ₹100 to get access for 2 Resume Fit Score checks**", the UPI ID with a **Copy** button, a **"Pay ₹100 with a UPI app on this phone"** button, and 3 short steps.
   - On phones, the QR card and the "Pay with a UPI app" button come first, with the form below.
3. After **Submit payment details**:
   - the payment is saved first, then the report is generated and saved under their email (not shown);
   - they see "**Payment details received**" with the next steps;
   - they get a "payment details received" email, and you get a "payment to verify" email, both from support@.
4. **Signed in with Google but no access yet:** the same pop-up, with their email filled in and locked. There is also an "**I have already paid: just save this report**" button.
5. **After 2 checks:** the limit dialog offers the same QR and form, "**Pay ₹100 for 2 more checks**" (or a free request).

## 2. What co-founders see (Access tab)
- **Waiting for access** lists people who **paid and wait for verification first** ("N paid, to verify"). Each row shows:
  - **Name, email** (Google-verified or typed by a guest);
  - **₹100 · UPI transaction ID · date · status** (To verify / Approved / Rejected);
  - a **⚠ warning** if the same transaction ID was already used by another email;
  - their reports;
  - buttons: **View screenshot**, **Reject** (with a reason that is emailed to them) and **Grant access**.
- **Grant access** works as before: co-founders only. It gives **2 checks** and sends one "access approved" email from support@. The payment is marked **Approved**.
- **Requests for more checks** shows paid requests the same way. **Add checks** (default 2) marks that payment **Approved**.
- **All payments** are also in the "**Payments**" tab of the "RFS Reports Index" Google Sheet. Screenshots are in the private Drive folder "**RFS Payment proofs (private)**" (support@ account).

## 3. QR code: checked
- **The QR encodes exactly this link:**
  `upi://pay?pa=ibontkataki@oksbi&pn=My%20Career%20Company&am=100.00&cu=INR&tn=Resume%20Fit%20Score%20access`
  That is: pay **ibontkataki@oksbi**, a fixed **₹100.00 INR**, note "Resume Fit Score access".
- **Verified by decoding:**
  - the generated image;
  - screenshots of the QR as the browser draws it at 140, 180 and 220 px;
  - a screenshot taken from inside the actual pop-up.

  All decode to exactly the link above. The "Pay with a UPI app" button uses the same link.
- **Only the standard person-to-person fields are used** (`pa`, `pn`, `am`, `cu`, `tn`). Merchant-only fields such as `tr` and `mc` are left out on purpose, because they can cause payments to personal UPI IDs to be declined.

## 4. ⚠ Please check these before going live
1. **Is the UPI ID spelled correctly?** You wrote **ibontkataki@oksbi** ("ibon**t**kataki"); the co-founder email is "ibonkataki".
   - A wrong ID means payments fail, or go to someone else.
   - Check it: open Google Pay → **Pay UPI ID or number** → type `ibontkataki@oksbi` → confirm the **name shown is yours**.
   - If it is wrong, tell me the correct ID. **The QR must be regenerated**; changing only the text is not enough.
2. **Do a real ₹1 test before launch.** Use the separate **₹1 test QR** (`upi-qr-TEST-1-rupee.png`), from **another person's phone** (you cannot pay your own account).
   - Try Google Pay, PhonePe and Paytm.
   - Also try the "Pay with a UPI app" button on an Android phone and an iPhone.
   - I could check that the QR contains the right details, but not make a real payment.
3. **Payments are checked by hand.** There is no automatic payment confirmation; that needs a payment gateway with fees. A screenshot can be faked.
   - **Before granting, find the payment** (₹100 + that transaction ID) **in your UPI app or bank statement**.
   - The duplicate-ID warning helps, but it does not replace this check.
4. **You are using a personal UPI ID for business payments.**
   - Banks and UPI apps may limit or question frequent incoming person-to-person payments.
   - Some apps may also block the "Pay with a UPI app" button for personal IDs opened from a website. Scanning the QR is the more reliable route.
   - For regular sales, consider a **business/merchant UPI ID** (e.g. Google Pay for Business, PhonePe Business, or your bank's merchant QR) in My Career Company's name. Also ask your CA about GST and invoices. This is not legal or tax advice.
5. **Your bank name will show, not "My Career Company".** The QR shows "My Career Company", but the payer's app usually displays the **bank-registered name** of the UPI ID owner. Some payers may hesitate; the pop-up already shows the UPI ID clearly.
6. **"2 checks" includes the report they just generated.**
   - This is how the 2-checks-per-email limit already works. The pop-up states it: "The report you just generated is your first check."
   - To give **2 checks on top of that report**, set `COUNT_RUNS_BEFORE_ACCESS: false` in `Reports.gs`.
7. **The email-only option is gone, as you asked.** Guests must pay or sign in; "Cancel" leaves everything as is. Signed-in users without access can still save a report without paying.
8. **"Your report is ready" wording.** The report is generated the moment they submit (a few seconds). This avoids storing anonymous reports. If scoring fails after they paid, they see "Payment details received…" and the payment is still recorded; they can run the check after approval, and it will not count.
9. **Screenshots:**
   - They are compressed in the browser to a JPEG of about 300 KB or less (tested with a 4200×9000 image).
   - Files over 15 MB and non-images are refused. Some iPhone HEIC photos may not open; normal screenshots (PNG) work.
   - `Code.gs` must keep its **600 KB request limit** (do not lower it).
10. **Privacy:** you now store names, UPI transaction IDs and screenshots. Add this to your privacy notice, and decide how long to keep them.
11. **No refunds or invoices are handled by the portal.** Handle them manually (e.g. reply to the person's email).

## 5. Changes (for the agent)

### 5.1 Files to copy as they are
| Path | Change |
|---|---|
| `career-clinic-resume-checker/rfs-reports.js` | New pop-up (Google + payment form + QR), screenshot compression, "payment received" screen, paid limit dialog, Access-tab payment columns, View screenshot, Reject. QR and UPI settings are in `PAY` at the top |
| `career-clinic-resume-checker/server/rfs-scorer-appscript/Reports.gs` | Payments tab, private screenshot folder, `submitPayment`, `getPaymentProof`, `rejectPayment`, duplicate-ID check, approval marks payments Approved, no double emails |
| `career-clinic-resume-checker/server/test-reports-gs.cjs` | 56 offline checks (41 earlier + 15 payment) |

`auth-guard.js` is **unchanged** from v4.3.

### 5.2 `Code.gs` router: add three actions (keep everything else)
```js
case 'submitPayment':    // anyone (guests send payload.guestEmail); use the LIGHT rate limit; keep the 600 KB body cap
  return /* EXISTING reply */(RFS_REPORTS_submitPayment_(ctx, payload));
case 'getPaymentProof':  // co-founders only (checked inside)
  return /* EXISTING reply */(RFS_REPORTS_getPaymentProof_(ctx, payload));
case 'rejectPayment':    // co-founders only (checked inside)
  return /* EXISTING reply */(RFS_REPORTS_rejectPayment_(ctx, payload));
```
- `submitPayment` must work **without sign-in** (like `scoreGuest`/`requestMoreChecks`).
- If `Code.gs` has a per-field size check, allow `payload.screenshot` up to **450,000 characters**.

### 5.3 `rfs-client.js`
`RFSClient.call` must allow `submitPayment`, `getPaymentProof` and `rejectPayment`, and `submitPayment` must work when nobody is signed in.

### 5.4 `index.html`
Change `rfs-reports.js?v=4.3` to `rfs-reports.js?v=4.4`.

### 5.5 Apps Script
No new permissions are needed: Drive, Sheets, Mail and URL fetch are already used. Deploy a **new version as support@mycareercompany.com** (see the v4.3 guide, Part C).

## 6. How to check it worked
1. **Offline test:** `node career-clinic-resume-checker/server/test-reports-gs.cjs` should show **56 / 56**. The other tests must still pass.
2. **Guest:** in incognito, click **Generate diagnostic report**.
   - The pop-up shows Google, the form and the QR.
   - Scan the QR with a phone: the UPI app should show **₹100 to ibontkataki@oksbi**. Do not pay; this only checks the details.
3. **Test submission:** fill the form with a test transaction ID and any screenshot, and submit.
   - You should see "Payment details received".
   - In the Access tab, the person appears first with name, transaction ID and **View screenshot**.
4. **Grant access** to the test email. It gets the approval email from support@, can sign in, sees **My Reports**, and has 2 checks in total.
5. **Reject** another test payment. The person gets the "could not verify" email with your reason.
6. **Real ₹1 test** with the test QR from another phone (Section 4.2), before announcing the payment option.
