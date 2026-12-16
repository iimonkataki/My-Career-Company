/**
 * My Career Company · Mentor Onboarding Sync & Mailer (Google Apps Script) · v1.0
 *
 * Substitute Apps Script designed to run inside `support@mycareercompany.com`
 * WITHOUT any direct webhook call from the website frontend.
 *
 * How it works:
 *   1. The public page (/mentoronboarding) writes strictly to Cloud Firestore (`mentor_applications`).
 *   2. A time-driven trigger inside `support@mycareercompany.com` runs `syncNewMentorApplications()`
 *      (every 5 or 15 minutes), reads new `mentor_applications` documents from Firestore,
 *      appends them to the "MCC Mentor Onboarding - Applications" Google Sheet,
 *      emails a receipt confirmation to the applicant, and alerts the co-founder team.
 *
 * SETUP (once, signed in to Google Apps Script as support@mycareercompany.com):
 *   1. Open https://script.google.com -> New project -> name it "MCC Mentor Onboarding Sync".
 *   2. In Project Settings, check "Show 'appsscript.json' manifest file in editor".
 *      Replace `appsscript.json` with the manifest block from MENTOR_APPS_SCRIPT_SETUP.md
 *      so OAuth includes `https://www.googleapis.com/auth/datastore`.
 *   3. Replace `Code.gs` with this file and save.
 *   4. Run `setupMentorSheet()` once from the editor and grant permissions.
 *   5. Run `installFiveMinuteTrigger()` once (or add a Time-driven trigger manually for `syncNewMentorApplications`).
 *   6. Run `testSyncSetup()` to confirm Firestore access, Sheet access, and remaining Gmail quota.
 */

var VERSION = 'mentor-onboarding-sync-1.0.0';
var FIREBASE_PROJECT_ID = 'my-career-company';
var SENDER_NAME = 'My Career Company';
var SUPPORT_EMAIL = 'support@mycareercompany.com';
var PORTAL_URL = 'https://www.mycareercompany.com/mentoronboarding';

var SHEET_NAME = 'MCC Mentor Onboarding - Applications';
var SHEET_TAB_NAME = 'Mentor Applications';
var SHEET_PROP_KEY = 'MENTOR_ONBOARDING_SHEET_ID';

var ADMIN_EMAILS = [
  'upam.patra@gmail.com',
  'iimonkataki@mycareercompany.com',
  'ibonkataki@mycareercompany.com',
  'anirbanroy@mycareercompany.com'
];

// Set either flag to false if you only want Google Sheet sync without sending emails.
var SEND_APPLICANT_CONFIRMATION = true;
var SEND_TEAM_NOTIFICATION = true;
var TEAM_NOTIFICATION_RECIPIENTS = [
  'support@mycareercompany.com',
  'upam.patra@gmail.com',
  'iimonkataki@mycareercompany.com',
  'ibonkataki@mycareercompany.com',
  'anirbanroy@mycareercompany.com'
];

var QUOTA_RESERVE = 50;
var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

var SHEET_HEADERS = [
  'Timestamp (IST)',
  'Firestore Doc ID',
  'Application ID',
  'Full Name',
  'Email',
  'Phone',
  'Current Designation',
  'Organization',
  'College',
  'Branch',
  'Graduation Year',
  'LinkedIn URL',
  'Status',
  'Applicant Confirmation Sent',
  'Team Notified',
  'Notes'
];

function doGet() {
  return ContentService
    .createTextOutput(JSON.stringify({ ok: true, service: 'mcc-mentor-onboarding-sync', version: VERSION }))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Run ONCE from the Apps Script editor.
 * Creates the Mentor Onboarding Google Sheet under support@mycareercompany.com and shares it with admins.
 */
function setupMentorSheet() {
  var props = PropertiesService.getScriptProperties();
  var existingId = props.getProperty(SHEET_PROP_KEY);
  if (existingId) {
    console.log('Sheet already configured: https://docs.google.com/spreadsheets/d/' + existingId + '/edit');
    return existingId;
  }

  var ss = SpreadsheetApp.create(SHEET_NAME);
  var sheet = ss.getSheets()[0];
  sheet.setName(SHEET_TAB_NAME);
  sheet.appendRow(SHEET_HEADERS);
  sheet.setFrozenRows(1);
  sheet.getRange(1, 1, 1, SHEET_HEADERS.length)
    .setFontWeight('bold')
    .setBackground('#073D32')
    .setFontColor('#F8F6EF');

  var me = Session.getEffectiveUser().getEmail().toLowerCase();
  ADMIN_EMAILS.forEach(function (email) {
    if (email === me) return;
    try {
      ss.addEditor(email);
      console.log('Shared editor access with ' + email);
    } catch (err) {
      console.warn('Share manually with ' + email + ': ' + err);
    }
  });

  props.setProperty(SHEET_PROP_KEY, ss.getId());
  console.log('Created Mentor Onboarding Sheet: ' + ss.getUrl());
  return ss.getId();
}

/**
 * Run ONCE from the Apps Script editor to schedule automatic syncing every 5 minutes.
 */
function installFiveMinuteTrigger() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'syncNewMentorApplications') {
      ScriptApp.deleteTrigger(t);
    }
  });
  ScriptApp.newTrigger('syncNewMentorApplications')
    .timeBased()
    .everyMinutes(5)
    .create();
  console.log('Installed 5-minute trigger for syncNewMentorApplications.');
}

/**
 * Diagnostic helper: verifies Sheet setup, Firestore connectivity, and remaining Gmail quota.
 */
function testSyncSetup() {
  var sheet = getTargetSheet_();
  var docs = fetchAllMentorApplicationsFromFirestore_();
  var quota = MailApp.getRemainingDailyQuota();
  console.log({
    version: VERSION,
    effectiveUser: Session.getEffectiveUser().getEmail(),
    sheetUrl: sheet.getParent().getUrl(),
    sheetRows: Math.max(0, sheet.getLastRow() - 1),
    firestoreDocs: docs.length,
    mailQuotaRemaining: quota
  });
}

/**
 * Time-trigger entry point: pulls new Firestore mentor_applications docs into the Google Sheet
 * and dispatches confirmation + team notification emails without duplicate sends.
 */
function syncNewMentorApplications() {
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    var sheet = getTargetSheet_();
    var knownDocIds = loadExistingColumnSet_(sheet, 2);
    var docs = fetchAllMentorApplicationsFromFirestore_();

    // Sort chronologically (oldest first) so rows append in submission order.
    docs.sort(function (a, b) {
      return String(a.submittedAt || '').localeCompare(String(b.submittedAt || ''));
    });

    var addedCount = 0;
    docs.forEach(function (item) {
      if (!item.docId || knownDocIds[item.docId]) return;

      var istTime = formatIstTimestamp_(item.createdAt || item.submittedAt);
      var applicantSent = 'No';
      var teamSent = 'No';

      if (SEND_APPLICANT_CONFIRMATION && EMAIL_RE.test(item.email) && hasQuotaBuffer_(1)) {
        if (sendApplicantConfirmationEmail_(item)) {
          applicantSent = 'Yes';
        }
      }

      if (SEND_TEAM_NOTIFICATION && TEAM_NOTIFICATION_RECIPIENTS.length && hasQuotaBuffer_(1)) {
        if (sendTeamAlertEmail_(item, sheet.getParent().getUrl())) {
          teamSent = 'Yes';
        }
      }

      sheet.appendRow([
        istTime,
        cell_(item.docId),
        cell_(item.applicationId),
        cell_(item.fullName),
        cell_(item.email),
        cell_(item.phone),
        cell_(item.designation),
        cell_(item.organization),
        cell_(item.college),
        cell_(item.branch),
        cell_(item.graduationYear),
        cell_(item.linkedinUrl),
        cell_(item.status || 'new'),
        applicantSent,
        teamSent,
        ''
      ]);

      knownDocIds[item.docId] = true;
      addedCount++;
    });

    console.log(VERSION + ': synced ' + addedCount + ' new mentor application(s).');
    return { ok: true, added: addedCount };
  } finally {
    lock.releaseLock();
  }
}

function getTargetSheet_() {
  var sheetId = PropertiesService.getScriptProperties().getProperty(SHEET_PROP_KEY);
  if (!sheetId) {
    throw new Error('Sheet not configured yet. Run setupMentorSheet() once first.');
  }
  var ss = SpreadsheetApp.openById(sheetId);
  var sheet = ss.getSheetByName(SHEET_TAB_NAME) || ss.getSheets()[0];
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(SHEET_HEADERS);
  }
  return sheet;
}

function loadExistingColumnSet_(sheet, colIndex) {
  var set = {};
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return set;
  var values = sheet.getRange(2, colIndex, lastRow - 1, 1).getValues();
  values.forEach(function (row) {
    var val = String(row[0] || '').trim().replace(/^'/, '');
    if (val) set[val] = true;
  });
  return set;
}

function fetchAllMentorApplicationsFromFirestore_() {
  var token = ScriptApp.getOAuthToken();
  var baseUrl = 'https://firestore.googleapis.com/v1/projects/' +
    encodeURIComponent(FIREBASE_PROJECT_ID) +
    '/databases/(default)/documents/mentor_applications';
  var results = [];
  var pageToken = '';

  do {
    var url = baseUrl + '?pageSize=200' + (pageToken ? '&pageToken=' + encodeURIComponent(pageToken) : '');
    var res = UrlFetchApp.fetch(url, {
      method: 'get',
      headers: { Authorization: 'Bearer ' + token },
      muteHttpExceptions: true
    });
    if (res.getResponseCode() !== 200) {
      throw new Error('Firestore read failed (' + res.getResponseCode() + '): ' + res.getContentText());
    }
    var payload = JSON.parse(res.getContentText() || '{}');
    var docs = payload.documents || [];
    docs.forEach(function (rawDoc) {
      results.push(parseFirestoreMentorDoc_(rawDoc));
    });
    pageToken = payload.nextPageToken || '';
  } while (pageToken);

  return results;
}

function parseFirestoreMentorDoc_(rawDoc) {
  var f = rawDoc.fields || {};
  var nameParts = String(rawDoc.name || '').split('/');
  var docId = nameParts[nameParts.length - 1] || '';
  return {
    docId: docId,
    applicationId: readFsString_(f.applicationId),
    fullName: readFsString_(f.fullName),
    email: readFsString_(f.email).toLowerCase(),
    phone: readFsString_(f.phone),
    designation: readFsString_(f.designation),
    organization: readFsString_(f.organization),
    college: readFsString_(f.college),
    branch: readFsString_(f.branch),
    graduationYear: readFsIntOrString_(f.graduationYear),
    linkedinUrl: readFsString_(f.linkedinUrl),
    status: readFsString_(f.status) || 'new',
    submittedAt: readFsString_(f.submittedAt),
    createdAt: f.createdAt && f.createdAt.timestampValue ? f.createdAt.timestampValue : ''
  };
}

function readFsString_(field) {
  if (!field) return '';
  return String(field.stringValue || '').trim();
}

function readFsIntOrString_(field) {
  if (!field) return '';
  if (field.integerValue !== undefined) return String(field.integerValue);
  if (field.stringValue !== undefined) return String(field.stringValue);
  return '';
}

function hasQuotaBuffer_(needed) {
  return MailApp.getRemainingDailyQuota() >= QUOTA_RESERVE + needed;
}

function sendApplicantConfirmationEmail_(item) {
  var firstName = cleanLine_(item.fullName).split(/\s+/)[0] || 'there';
  var subject = 'Mentor Profile Received — My Career Company';
  var lines = [
    'Hi ' + firstName + ',',
    '',
    'Thank you for applying to join The Table at My Career Company as a Mentor.',
    '',
    'We have received your profile details:',
    '• Role & Organization: ' + cleanLine_(item.designation) + ' · ' + cleanLine_(item.organization),
    '• Alma Mater: ' + cleanLine_(item.college) + ' (' + cleanLine_(item.branch) + ', Class of ' + cleanLine_(item.graduationYear) + ')',
    '• LinkedIn: ' + cleanLine_(item.linkedinUrl),
    '',
    'Our founding team will review your profile and reach out shortly with cohort scheduling and mentoring opportunities.',
    '',
    'Warm regards,',
    'My Career Company Team',
    SUPPORT_EMAIL
  ];
  var body = lines.join('\n');
  try {
    GmailApp.sendEmail(item.email, subject, body, {
      name: SENDER_NAME,
      replyTo: SUPPORT_EMAIL,
      htmlBody: textToHtml_(body)
    });
    return true;
  } catch (err) {
    console.warn('Confirmation email error for ' + item.email + ': ' + err);
    return false;
  }
}

function sendTeamAlertEmail_(item, sheetUrl) {
  var recipients = TEAM_NOTIFICATION_RECIPIENTS.filter(function (e) { return EMAIL_RE.test(e); });
  if (!recipients.length) return false;
  var to = recipients[0];
  var ccList = recipients.slice(1).join(',');
  var subject = '[MCC Mentor Onboarding] ' + cleanLine_(item.fullName) + ' (' + cleanLine_(item.organization) + ')';
  var lines = [
    'A new mentor profile was submitted at ' + PORTAL_URL,
    '',
    'Name: ' + cleanLine_(item.fullName),
    'Email: ' + cleanLine_(item.email),
    'Phone: ' + cleanLine_(item.phone),
    'Current Role & Org: ' + cleanLine_(item.designation) + ' · ' + cleanLine_(item.organization),
    'College & Branch: ' + cleanLine_(item.college) + ' (' + cleanLine_(item.branch) + ')',
    'Graduation Year: ' + cleanLine_(item.graduationYear),
    'LinkedIn: ' + cleanLine_(item.linkedinUrl),
    'Application ID: ' + cleanLine_(item.applicationId),
    '',
    'Tracker Sheet: ' + sheetUrl
  ];
  var body = lines.join('\n');
  var opts = {
    name: SENDER_NAME,
    replyTo: EMAIL_RE.test(item.email) ? item.email : SUPPORT_EMAIL,
    htmlBody: textToHtml_(body)
  };
  if (ccList) opts.cc = ccList;
  try {
    GmailApp.sendEmail(to, subject, body, opts);
    return true;
  } catch (err) {
    console.warn('Team alert email error: ' + err);
    return false;
  }
}

function formatIstTimestamp_(isoOrDate) {
  var d = isoOrDate ? new Date(isoOrDate) : new Date();
  if (isNaN(d.getTime())) d = new Date();
  return Utilities.formatDate(d, 'Asia/Kolkata', 'yyyy-MM-dd HH:mm:ss');
}

function cleanLine_(val) {
  return String(val || '').replace(/[\r\n]+/g, ' ').trim();
}

function cell_(val) {
  var s = String(val == null ? '' : val);
  return /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
}

function textToHtml_(text) {
  var escaped = String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  return '<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.6;color:#1b2824;">' +
    escaped.replace(/\n/g, '<br>') +
    '</div>';
}
