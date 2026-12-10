/* My Career Company · Career Readiness Score™ portal · configuration (v1.0)
 *
 * 1) firebaseConfig: the SAME Firebase web app as Resume Fit Score and Get Referred (project my-career-company).
 *    These web keys are public by design; security comes from the private scoring service.
 * 2) ENGINE_URL: the Web app URL of the "MCC Career Readiness Score Engine" Apps Script
 *    (looks like https://script.google.com/macros/s/AKfy.../exec). See docs/careerreadinessscore/CRS_SETUP_GUIDE.md, Part B.
 * 3) ADMIN_EMAILS: the only accounts that see the Report Repository and Access tabs. If you change this list,
 *    change it in CRS_PRIVATE/CRSEngine.gs too (the automated test checks they match). The server is the real gate.
 */
export const firebaseConfig = {
  apiKey: 'AIzaSyC6DQ6wzXjRywCMhTBUXTiuIsRF-QWpLIg',
  authDomain: 'my-career-company.firebaseapp.com',
  projectId: 'my-career-company',
  storageBucket: 'my-career-company.firebasestorage.app',
  messagingSenderId: '496139507516',
  appId: '1:496139507516:web:ca32dda9e9822c1c45f039',
};

export const ENGINE_URL = 'https://script.google.com/macros/s/AKfycbyeG0LDbLx4hlaQTlXP7-gjPURLp6wXWBQ8UhBBi8T9hBEvNQj5yPnJzVwFWO5mHc5HZQ/exec';

export const ADMIN_EMAILS = [
  'anirbanroy@mycareercompany.com',
  'ibonkataki@mycareercompany.com',
  'iimonkataki@mycareercompany.com',
  'support@mycareercompany.com',
  'upam.patra@gmail.com',
];

export const SUPPORT_EMAIL = 'support@mycareercompany.com';
export const PORTAL_VERSION = 'crs-portal-1.0.0';
export const PDF_LIB_URL = 'https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js';
export const PDF_LIB_SRI = 'sha384-weMABwrltA6jWR8DDe9Jp5blk+tZQh7ugpCsF3JwSA53WZM9/14PjS5LAJNHNjAI';
