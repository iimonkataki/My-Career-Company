/* MockPI portal configuration · edit the two PASTE values during setup (see docs/MOCKPI_SETUP.md). */
window.MOCKPI_CONFIG = {
  // 1. The Apps Script web-app URL (deployed from support@mycareercompany.com), ends with /exec
  BACKEND_URL: 'https://script.google.com/macros/s/AKfycbyd9YYLlRUd2ZP5EiH_KSiPkMJ0RGL0HSs36f1pVZtLMVxAL3w94vT8DGEf9Li3A4L_yA/exec',

  // 2. Firebase web config: the SAME project and values the Resume Fit Score portal already uses
  //    (copy the firebaseConfig object from career-clinic-resume-checker). Only Google sign-in is used.
  FIREBASE: window.MCC_FIREBASE_CONFIG || {
    apiKey: 'AIzaSyC6DQ6wzXjRywCMhTBUXTiuIsRF-QWpLIg',
    authDomain: 'my-career-company.firebaseapp.com',
    projectId: 'my-career-company',
    storageBucket: 'my-career-company.firebasestorage.app',
    messagingSenderId: '496139507516',
    appId: '1:496139507516:web:ca32dda9e9822c1c45f039'
  },

  // Co-founders (always have access; only they see the Access tab). The backend has the same list.
  CO_FOUNDERS: ['support@mycareercompany.com', 'anirbanroy@mycareercompany.com', 'iimonkataki@mycareercompany.com',
                'ibonkataki@mycareercompany.com', 'upam.patra@gmail.com'],

  // Verdict on every report = the score-based band (Ready 80+ with no rating ≤2 · Nearly ready 60–79 · Needs work <60), as for the 13 BVIMSR reports.
  // Who writes the report text: 'auto' = Claude AI if ANTHROPIC_API_KEY is set in the backend, otherwise the built-in writer; 'builtin' = always built-in.
  WRITER: 'auto',
  DEFAULT_YEAR: 'Year 2',
  SESSION: 'Online · 30 minutes',
  // Spelling fixes the AI may apply to mis-heard company names (each change is listed for review)
  KNOWN_COMPANIES: ['Dixit Infotech', 'Pioneer Infotech'],
  // Panelist names are printed exactly as in the evaluation form (ALL-CAPS names are converted to Title Case).
  // Colleges: code (as in the form's College column) → full name and logo key in mockpi-assets.js
  COLLEGES: { 'BVIMSR': { fullName: "Bharati Vidyapeeth's Institute of Management Studies & Research", logo: 'bvimsr' } },
  EMPHASISE_ENGLISH: true,     // institutional report: English & communication shown as critical (MCC decision, Dec 2026)
  BULK_PARALLEL: 2,            // candidates processed at the same time in bulk mode

  LIB: {
    jszip: 'https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js',
    pdfjs: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@6.2.108/build/pdf.min.mjs',
    pdfWorker: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@6.2.108/build/pdf.worker.min.mjs'
  },
  // Local preview only (http://localhost): node mock-pi-portal/test/local-server.cjs  → test sign-in + in-memory backend
  LOCAL_BACKEND_URL: '/mockpi-local/exec'
};
