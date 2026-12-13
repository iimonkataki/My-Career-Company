/**
 * MY CAREER COMPANY — MENTOR ONBOARDING ENGINE
 * Handles validation, live card preview, local backup, Firestore persistence, and webhook sync.
 */
(function () {
  'use strict';

  const FIREBASE_CONFIG = {
    apiKey: "AIzaSyC6DQ6wzXjRywCMhTBUXTiuIsRF-QWpLIg",
    authDomain: "my-career-company.firebaseapp.com",
    projectId: "my-career-company",
    storageBucket: "my-career-company.firebasestorage.app",
    messagingSenderId: "496139507516",
    appId: "1:496139507516:web:ca32dda9e9822c1c45f039",
    measurementId: "G-6GK1XN2NKZ"
  };

  const GOOGLE_SHEETS_WEBHOOK_URL =
    window.GOOGLE_SHEETS_WEBHOOK_URL ||
    "https://script.google.com/macros/s/AKfycbxH9SO8xJ7jym99FZwHL9WkB2j1KDWbzppSrlCzD9UOqAEYxgS-aWiY-DF2dud7sG1k/exec";

  const ALLOWED_EXPORT_EMAILS = [
    'upam.patra@gmail.com',
    'iimonkataki@mycareercompany.com',
    'ibonkataki@mycareercompany.com',
    'anirbanroy@mycareercompany.com',
    'anirbanroy@mycareercompanny.com',
    'support@mycareercompany.com'
  ];

  const SHEETJS_URL = 'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js';

  let firestoreDb = null;
  let firebaseAuth = null;
  let isFirebaseInitialized = false;
  let sheetJsLoadPromise = null;

  function initFirebase() {
    if (typeof firebase === 'undefined') return false;
    try {
      let app = null;
      const existing = firebase.apps.find((a) => a && a.options && a.options.projectId === FIREBASE_CONFIG.projectId);
      if (existing) {
        app = existing;
      } else if (!firebase.apps.length) {
        app = firebase.initializeApp(FIREBASE_CONFIG);
      } else {
        app = firebase.initializeApp(FIREBASE_CONFIG, 'mcc-mentor');
      }
      firestoreDb = app.firestore();
      if (typeof app.auth === 'function') {
        firebaseAuth = app.auth();
        if (firebase.auth && firebase.auth.Auth && firebase.auth.Auth.Persistence) {
          firebaseAuth.setPersistence(firebase.auth.Auth.Persistence.LOCAL).catch(() => {});
        }
      }
      if (typeof firebase.analytics === 'function') {
        try { firebase.analytics(app); } catch (e) {}
      }
      isFirebaseInitialized = true;
      return true;
    } catch (err) {
      console.warn('[MCC Mentor Onboarding] Firebase init note:', err.message);
      return false;
    }
  }

  function isAllowedUserAdminData(data) {
    if (!data || typeof data !== 'object') return false;
    const status = String(data.status != null ? data.status : 'active').trim().toLowerCase();
    if (['revoked', 'pending', 'requested', 'disabled', 'inactive'].includes(status)) {
      return false;
    }
    if (data.isAdmin === true || data.admin === true || data.mentorAdmin === true) {
      return true;
    }
    const role = typeof data.role === 'string' ? data.role.trim().toLowerCase() : '';
    return role.includes('admin') || ['co-founder', 'cofounder', 'founder'].includes(role);
  }

  async function checkAllowedExportUser(user) {
    if (!user || !user.email || !user.emailVerified) return false;
    const rawEmail = user.email.trim();
    const cleanEmail = rawEmail.toLowerCase();
    if (ALLOWED_EXPORT_EMAILS.includes(cleanEmail)) return true;

    if (!firestoreDb) return false;
    try {
      const col = firestoreDb.collection('allowed_users');
      let snap = await col.doc(cleanEmail).get();
      if ((!snap || !snap.exists) && rawEmail !== cleanEmail) {
        snap = await col.doc(rawEmail).get();
      }
      if (snap && snap.exists && isAllowedUserAdminData(snap.data())) {
        return true;
      }
      const querySnap = await col.where('email', '==', cleanEmail).limit(1).get();
      if (querySnap && !querySnap.empty) {
        for (const doc of querySnap.docs) {
          if (isAllowedUserAdminData(doc.data())) return true;
        }
      }
    } catch (err) {
      console.warn('[MCC Mentor Onboarding] allowed_users check note:', err.message);
    }
    return false;
  }

  function loadSheetJs() {
    if (window.XLSX && window.XLSX.utils) {
      return Promise.resolve(window.XLSX);
    }
    if (sheetJsLoadPromise) return sheetJsLoadPromise;
    sheetJsLoadPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = SHEETJS_URL;
      script.async = true;
      script.onload = () => {
        if (window.XLSX && window.XLSX.utils) {
          resolve(window.XLSX);
        } else {
          sheetJsLoadPromise = null;
          reject(new Error('Excel library failed to initialize.'));
        }
      };
      script.onerror = () => {
        sheetJsLoadPromise = null;
        reject(new Error('Unable to load Excel export library.'));
      };
      document.head.appendChild(script);
    });
    return sheetJsLoadPromise;
  }

  function formatTimestampUtc(ts) {
    if (!ts) return '';
    try {
      const date = typeof ts.toDate === 'function' ? ts.toDate() : new Date(ts);
      if (Number.isNaN(date.getTime())) return '';
      return date.toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
    } catch (e) {
      return '';
    }
  }

  async function fetchMentorApplications() {
    if (!firestoreDb) {
      throw new Error('Database connection unavailable.');
    }
    let snapshot;
    try {
      snapshot = await firestoreDb
        .collection('mentor_applications')
        .orderBy('createdAt', 'desc')
        .get();
    } catch (err) {
      snapshot = await firestoreDb.collection('mentor_applications').get();
    }
    return snapshot.docs.map((doc) => {
      const d = doc.data() || {};
      return {
        id: doc.id,
        createdAt: formatTimestampUtc(d.createdAt),
        fullName: d.fullName || '',
        email: d.email || '',
        phone: d.phone || '',
        designation: d.designation || '',
        organization: d.organization || '',
        college: d.college || '',
        branch: d.branch || '',
        graduationYear: d.graduationYear != null ? d.graduationYear : '',
        linkedinUrl: d.linkedinUrl || '',
        status: d.status || 'pending_review'
      };
    });
  }

  async function downloadMentorExcel(rows) {
    const XLSX = await loadSheetJs();
    const headers = [
      'Submitted At (UTC)',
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
      'Application ID'
    ];
    const dataRows = rows.map((r) => [
      r.createdAt,
      r.fullName,
      r.email,
      r.phone,
      r.designation,
      r.organization,
      r.college,
      r.branch,
      r.graduationYear,
      r.linkedinUrl,
      r.status,
      r.id
    ]);
    const worksheet = XLSX.utils.aoa_to_sheet([headers, ...dataRows]);
    worksheet['!cols'] = [
      { wch: 22 },
      { wch: 24 },
      { wch: 28 },
      { wch: 16 },
      { wch: 24 },
      { wch: 24 },
      { wch: 26 },
      { wch: 18 },
      { wch: 15 },
      { wch: 36 },
      { wch: 16 },
      { wch: 22 }
    ];
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Mentor Applications');
    const dateStamp = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(workbook, 'mentor-applications-' + dateStamp + '.xlsx');
  }

  function setHeaderSignedOutUi(headerSignInBtn, authMenu, drawerSignInBtn) {
    if (headerSignInBtn) {
      headerSignInBtn.replaceChildren();
      const label = document.createElement('span');
      label.className = 'mcc-signin-label';
      label.textContent = 'Sign in';
      headerSignInBtn.appendChild(label);
      headerSignInBtn.setAttribute('aria-label', 'Sign in with Google');
      headerSignInBtn.setAttribute('aria-expanded', 'false');
    }
    if (authMenu) authMenu.hidden = true;
    if (drawerSignInBtn) {
      drawerSignInBtn.replaceChildren(document.createTextNode('Sign in'));
      const sub = document.createElement('small');
      sub.textContent = 'Sign in with Google';
      drawerSignInBtn.appendChild(sub);
    }
  }

  function setHeaderSignedInUi(user, allowed, headerSignInBtn, authMenuEmail, authMenuRole, drawerSignInBtn) {
    const rawName = (user.displayName || (user.email ? user.email.split('@')[0] : 'Account')).trim();
    const parts = rawName.split(/\s+/).filter(Boolean);
    const initials = (parts.map((w) => w[0]).join('').slice(0, 2) || 'U').toUpperCase();
    const firstName = parts[0] || 'Account';

    if (headerSignInBtn) {
      headerSignInBtn.replaceChildren();
      const avatar = document.createElement('span');
      avatar.className = 'mcc-avatar';
      avatar.setAttribute('aria-hidden', 'true');
      avatar.textContent = initials;
      const nameSpan = document.createElement('span');
      nameSpan.textContent = firstName;
      headerSignInBtn.appendChild(avatar);
      headerSignInBtn.appendChild(nameSpan);
      headerSignInBtn.setAttribute('aria-label', 'Signed in as ' + (user.email || rawName));
    }
    if (authMenuEmail) authMenuEmail.textContent = user.email || rawName;
    if (authMenuRole) authMenuRole.textContent = allowed ? 'Admin export enabled' : 'Signed in';
    if (drawerSignInBtn) {
      drawerSignInBtn.replaceChildren(document.createTextNode(rawName));
      const sub = document.createElement('small');
      sub.textContent = (user.email || 'Signed in') + ' · Tap to sign out';
      drawerSignInBtn.appendChild(sub);
    }
  }

  function setupHeaderAuthAndExport() {
    const headerAuthWrap = document.getElementById('mcc-header-auth');
    const headerSignInBtn = document.getElementById('mcc-header-signin-btn');
    const authMenu = document.getElementById('mcc-auth-menu');
    const authMenuEmail = document.getElementById('mcc-auth-menu-email');
    const authMenuRole = document.getElementById('mcc-auth-menu-role');
    const headerSignOutBtn = document.getElementById('mcc-header-signout-btn');
    const drawerSignInBtn = document.getElementById('mcc-drawer-signin-btn');

    const gate = document.getElementById('mentor-export-gate');
    const userEmailEl = document.getElementById('mentor-export-user-email');
    const toggleEl = document.getElementById('mentor-export-toggle');
    const panelEl = document.getElementById('mentor-export-panel');
    const statusEl = document.getElementById('mentor-export-status');
    const downloadBtn = document.getElementById('mentor-download-xlsx-btn');

    const setStatus = (msg, isError) => {
      if (!statusEl) return;
      statusEl.textContent = msg;
      statusEl.classList.toggle('is-error', Boolean(isError));
    };

    const closeAuthMenu = () => {
      if (authMenu) authMenu.hidden = true;
      if (headerSignInBtn) headerSignInBtn.setAttribute('aria-expanded', 'false');
    };

    const hideExportGate = () => {
      if (gate) {
        gate.hidden = true;
        gate.setAttribute('aria-hidden', 'true');
      }
      if (toggleEl) toggleEl.checked = false;
      if (panelEl) panelEl.hidden = true;
      if (downloadBtn) downloadBtn.disabled = true;
      if (userEmailEl) userEmailEl.textContent = '';
    };

    hideExportGate();
    setHeaderSignedOutUi(headerSignInBtn, authMenu, drawerSignInBtn);
    if (!firebaseAuth) return;

    let cachedRows = null;
    let isCurrentUserAllowed = false;
    let authCheckSeq = 0;

    const loadRowsForPanel = async () => {
      if (!downloadBtn) return;
      downloadBtn.disabled = true;
      setStatus('Loading mentor applications...', false);
      try {
        const rows = await fetchMentorApplications();
        cachedRows = rows;
        if (!rows.length) {
          setStatus('No mentor applications found yet.', false);
          downloadBtn.disabled = true;
          return;
        }
        setStatus('Ready: ' + rows.length + ' mentor application' + (rows.length === 1 ? '' : 's') + '.', false);
        downloadBtn.disabled = false;
      } catch (err) {
        console.error('[MCC Mentor Onboarding] Export fetch failed:', err);
        setStatus('Could not load mentor applications (' + (err.message || 'access denied') + ').', true);
        downloadBtn.disabled = true;
      }
    };

    const startGoogleSignIn = async (triggerBtn) => {
      if (!firebaseAuth || typeof firebase.auth !== 'function') return;
      if (triggerBtn) triggerBtn.disabled = true;
      try {
        const provider = new firebase.auth.GoogleAuthProvider();
        provider.setCustomParameters({ prompt: 'select_account' });
        await firebaseAuth.signInWithPopup(provider);
      } catch (err) {
        if (err && err.code !== 'auth/popup-closed-by-user' && err.code !== 'auth/cancelled-popup-request') {
          console.warn('[MCC Mentor Onboarding] Sign-in failed:', err.message);
        }
      } finally {
        if (triggerBtn) triggerBtn.disabled = false;
      }
    };

    firebaseAuth.onAuthStateChanged(async (user) => {
      const seq = ++authCheckSeq;
      cachedRows = null;
      isCurrentUserAllowed = false;
      closeAuthMenu();

      if (!user) {
        setHeaderSignedOutUi(headerSignInBtn, authMenu, drawerSignInBtn);
        hideExportGate();
        return;
      }

      setHeaderSignedInUi(user, false, headerSignInBtn, authMenuEmail, authMenuRole, drawerSignInBtn);
      const allowed = await checkAllowedExportUser(user);
      if (seq !== authCheckSeq) return;

      isCurrentUserAllowed = allowed;
      setHeaderSignedInUi(user, allowed, headerSignInBtn, authMenuEmail, authMenuRole, drawerSignInBtn);

      if (allowed && gate) {
        if (userEmailEl) userEmailEl.textContent = user.email + ' · Toggle on to show Excel export';
        gate.hidden = false;
        gate.setAttribute('aria-hidden', 'false');
        if (toggleEl && toggleEl.checked && panelEl) {
          panelEl.hidden = false;
          loadRowsForPanel();
        }
      } else {
        hideExportGate();
      }
    });

    if (headerSignInBtn) {
      headerSignInBtn.addEventListener('click', () => {
        if (!firebaseAuth.currentUser) {
          startGoogleSignIn(headerSignInBtn);
          return;
        }
        if (authMenu) {
          const nextHidden = !authMenu.hidden;
          authMenu.hidden = nextHidden;
          headerSignInBtn.setAttribute('aria-expanded', nextHidden ? 'false' : 'true');
        }
      });
    }

    if (drawerSignInBtn) {
      drawerSignInBtn.addEventListener('click', async () => {
        if (!firebaseAuth.currentUser) {
          startGoogleSignIn(drawerSignInBtn);
          return;
        }
        try {
          await firebaseAuth.signOut();
        } catch (err) {
          console.warn('[MCC Mentor Onboarding] Sign-out note:', err.message);
        }
      });
    }

    if (headerSignOutBtn) {
      headerSignOutBtn.addEventListener('click', async () => {
        closeAuthMenu();
        try {
          await firebaseAuth.signOut();
        } catch (err) {
          console.warn('[MCC Mentor Onboarding] Sign-out note:', err.message);
        }
      });
    }

    document.addEventListener('click', (e) => {
      if (!authMenu || authMenu.hidden) return;
      if (headerAuthWrap && !headerAuthWrap.contains(e.target)) {
        closeAuthMenu();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeAuthMenu();
    });

    if (toggleEl && panelEl) {
      toggleEl.addEventListener('change', async () => {
        const allowed = isCurrentUserAllowed || (await checkAllowedExportUser(firebaseAuth.currentUser));
        isCurrentUserAllowed = allowed;
        if (!allowed) {
          hideExportGate();
          return;
        }
        if (toggleEl.checked) {
          panelEl.hidden = false;
          loadRowsForPanel();
        } else {
          panelEl.hidden = true;
        }
      });
    }

    if (downloadBtn) {
      downloadBtn.addEventListener('click', async () => {
        const allowed = isCurrentUserAllowed || (await checkAllowedExportUser(firebaseAuth.currentUser));
        isCurrentUserAllowed = allowed;
        if (!allowed) {
          hideExportGate();
          return;
        }
        downloadBtn.disabled = true;
        const originalLabel = downloadBtn.textContent;
        downloadBtn.textContent = 'Preparing Excel...';
        try {
          const rows = cachedRows || (await fetchMentorApplications());
          cachedRows = rows;
          if (!rows.length) {
            setStatus('No mentor applications to export.', false);
            return;
          }
          await downloadMentorExcel(rows);
          setStatus('Downloaded ' + rows.length + ' application' + (rows.length === 1 ? '' : 's') + ' (.xlsx).', false);
        } catch (err) {
          console.error('[MCC Mentor Onboarding] Excel export error:', err);
          setStatus('Export failed: ' + (err.message || 'unknown error'), true);
        } finally {
          downloadBtn.textContent = originalLabel;
          downloadBtn.disabled = !cachedRows || !cachedRows.length;
        }
      });
    }
  }

  function generateDocId(len = 20) {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let out = '';
    for (let i = 0; i < len; i++) {
      out += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return out;
  }

  async function writeViaFirestoreRest(record) {
    const docId = generateDocId(20);
    const docName =
      `projects/${FIREBASE_CONFIG.projectId}/databases/(default)/documents/mentor_applications/${docId}`;
    const endpoint =
      `https://firestore.googleapis.com/v1/projects/${FIREBASE_CONFIG.projectId}/databases/(default)/documents:commit?key=${encodeURIComponent(FIREBASE_CONFIG.apiKey)}`;
    const body = {
      writes: [
        {
          update: {
            name: docName,
            fields: {
              applicationId: { stringValue: record.applicationId },
              leadType: { stringValue: record.leadType },
              fullName: { stringValue: record.fullName },
              email: { stringValue: record.email },
              phone: { stringValue: record.phone },
              designation: { stringValue: record.designation },
              organization: { stringValue: record.organization },
              college: { stringValue: record.college },
              branch: { stringValue: record.branch },
              collegeBranch: { stringValue: record.collegeBranch },
              graduationYear: { integerValue: String(record.graduationYear) },
              linkedinUrl: { stringValue: record.linkedinUrl },
              sourcePage: { stringValue: record.sourcePage },
              status: { stringValue: record.status },
              submittedAt: { stringValue: record.submittedAt }
            }
          },
          updateTransforms: [
            { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' }
          ],
          currentDocument: { exists: false }
        }
      ]
    };
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`Firestore REST write failed (${res.status}): ${text || res.statusText}`);
    }
    const result = await res.json();
    return { name: docName, result };
  }

  function normalizeLinkedInUrl(raw) {
    const trimmed = String(raw || '').trim();
    if (!trimmed) return '';
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    return 'https://' + trimmed;
  }

  function isValidLinkedInUrl(value) {
    const normalized = normalizeLinkedInUrl(value);
    if (!normalized) return false;
    try {
      const url = new URL(normalized);
      return /^([a-z0-9-]+\.)*linkedin\.com$/i.test(url.hostname) && url.pathname.length > 1;
    } catch (e) {
      return false;
    }
  }

  function isValidEmail(value) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(value || '').trim());
  }

  function isValidPhone(value) {
    const trimmed = String(value || '').trim();
    const digits = trimmed.replace(/\D/g, '');
    return trimmed.length >= 8 && trimmed.length <= 25 && digits.length >= 8 && digits.length <= 15;
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  async function submitMentorApplication(payload) {
    const applicationId = 'MCC-MTR-' + Math.random().toString(36).substring(2, 8).toUpperCase();
    const timestamp = new Date().toISOString();

    const record = {
      applicationId: applicationId,
      leadType: 'mentor_onboarding',
      fullName: payload.fullName,
      email: payload.email,
      phone: payload.phone,
      designation: payload.designation,
      organization: payload.organization,
      college: payload.college,
      branch: payload.branch,
      collegeBranch: payload.college + ' (' + payload.branch + ')',
      graduationYear: payload.graduationYear,
      linkedinUrl: payload.linkedinUrl,
      sourcePage: window.location.pathname,
      status: 'new',
      submittedAt: timestamp
    };

    try {
      const existing = JSON.parse(localStorage.getItem('mcc_mentor_applications') || '[]');
      existing.unshift(record);
      localStorage.setItem('mcc_mentor_applications', JSON.stringify(existing));
    } catch (e) {
      console.warn('[MCC Mentor Onboarding] Local storage backup note:', e);
    }

    if (!isFirebaseInitialized) {
      initFirebase();
    }

    let firestoreSuccess = false;
    let firestoreError = null;
    if (isFirebaseInitialized && firestoreDb) {
      try {
        const docRef = await firestoreDb.collection('mentor_applications').add({
          ...record,
          createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        firestoreSuccess = true;
        console.log('[MCC Mentor Onboarding] Saved to Firestore SDK:', docRef.id);
      } catch (dbErr) {
        firestoreError = dbErr;
        console.warn('[MCC Mentor Onboarding] Firestore SDK write failed, trying REST fallback:', dbErr.message);
      }
    }

    if (!firestoreSuccess) {
      try {
        const restDoc = await writeViaFirestoreRest(record);
        firestoreSuccess = true;
        console.log('[MCC Mentor Onboarding] Saved to Firestore REST:', restDoc && restDoc.name);
      } catch (restErr) {
        const msg = (restErr && restErr.message) || (firestoreError && firestoreError.message) || 'Could not reach database.';
        throw new Error(msg);
      }
    }

    let sheetsSuccess = false;
    if (GOOGLE_SHEETS_WEBHOOK_URL && GOOGLE_SHEETS_WEBHOOK_URL.trim() !== '') {
      try {
        await fetch(GOOGLE_SHEETS_WEBHOOK_URL, {
          method: 'POST',
          mode: 'no-cors',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({
            ...record,
            leadId: applicationId,
            name: record.fullName,
            role: record.designation,
            institution: record.organization,
            programme: record.collegeBranch,
            size: 'Class of ' + record.graduationYear,
            message: 'LinkedIn: ' + record.linkedinUrl
          })
        });
        sheetsSuccess = true;
      } catch (sheetErr) {
        console.warn('[MCC Mentor Onboarding] Webhook forwarding notice:', sheetErr.message);
      }
    }

    return {
      success: true,
      applicationId: applicationId,
      record: record,
      syncedToFirestore: firestoreSuccess,
      syncedToGoogleSheets: sheetsSuccess
    };
  }

  document.addEventListener('DOMContentLoaded', () => {
    initFirebase();
    setupHeaderAuthAndExport();

    const form = document.getElementById('mentor-onboarding-form');
    const successState = document.getElementById('mentor-success-state');
    if (!form || !successState) return;

    const fields = {
      name: document.getElementById('mentor-name'),
      email: document.getElementById('mentor-email'),
      phone: document.getElementById('mentor-phone'),
      designation: document.getElementById('mentor-designation'),
      org: document.getElementById('mentor-org'),
      college: document.getElementById('mentor-college'),
      branch: document.getElementById('mentor-branch'),
      gradYear: document.getElementById('mentor-grad-year'),
      linkedin: document.getElementById('mentor-linkedin')
    };

    const hints = {
      name: document.getElementById('hint-mentor-name'),
      email: document.getElementById('hint-mentor-email'),
      phone: document.getElementById('hint-mentor-phone'),
      designation: document.getElementById('hint-mentor-designation'),
      org: document.getElementById('hint-mentor-org'),
      college: document.getElementById('hint-mentor-college'),
      branch: document.getElementById('hint-mentor-branch'),
      gradYear: document.getElementById('hint-mentor-grad-year'),
      linkedin: document.getElementById('hint-mentor-linkedin')
    };

    function setHint(key, message) {
      const el = hints[key];
      const input = fields[key];
      if (!el || !input) return;
      if (message) {
        el.textContent = message;
        el.className = 'mentor-field-hint is-error';
        input.setAttribute('aria-invalid', 'true');
      } else {
        el.textContent = '';
        el.className = 'mentor-field-hint';
        input.removeAttribute('aria-invalid');
      }
    }

    function validateField(key) {
      const input = fields[key];
      if (!input) return true;
      const val = input.value.trim();

      if (key === 'name') {
        if (val.length < 2) { setHint(key, 'Please enter your full name.'); return false; }
      } else if (key === 'email') {
        if (!isValidEmail(val)) { setHint(key, 'Please enter a valid email address.'); return false; }
      } else if (key === 'phone') {
        if (!isValidPhone(val)) { setHint(key, 'Please enter a valid phone number (8–15 digits).'); return false; }
      } else if (key === 'designation') {
        if (val.length < 2) { setHint(key, 'Please enter your current designation.'); return false; }
      } else if (key === 'org') {
        if (val.length < 2) { setHint(key, 'Please enter your organization.'); return false; }
      } else if (key === 'college') {
        if (val.length < 2) { setHint(key, 'Please enter your college or institute.'); return false; }
      } else if (key === 'branch') {
        if (val.length < 2) { setHint(key, 'Please enter your branch or specialization.'); return false; }
      } else if (key === 'gradYear') {
        const yr = Number(val);
        if (!/^\d{4}$/.test(val) || yr < 1970 || yr > 2035) {
          setHint(key, 'Enter a 4-digit graduation year (1970–2035).');
          return false;
        }
      } else if (key === 'linkedin') {
        if (!isValidLinkedInUrl(val)) {
          setHint(key, 'Enter a valid LinkedIn link (e.g. https://www.linkedin.com/in/...).');
          return false;
        }
        input.value = normalizeLinkedInUrl(val);
      }

      setHint(key, '');
      return true;
    }

    Object.keys(fields).forEach((key) => {
      const input = fields[key];
      if (!input) return;
      input.addEventListener('input', () => {
        if (input.getAttribute('aria-invalid') === 'true') validateField(key);
      });
      input.addEventListener('blur', () => {
        if (input.value.trim()) validateField(key);
      });
    });

    const submitBtn = form.querySelector('button[type="submit"]');
    const originalBtnText = submitBtn ? submitBtn.textContent : 'Complete Mentor Onboarding';

    form.addEventListener('submit', async (e) => {
      e.preventDefault();

      let allValid = true;
      let firstInvalid = null;
      for (const key of Object.keys(fields)) {
        const ok = validateField(key);
        if (!ok) {
          allValid = false;
          if (!firstInvalid) firstInvalid = fields[key];
        }
      }
      if (!allValid) {
        if (firstInvalid) firstInvalid.focus();
        return;
      }

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Submitting Mentor Profile...';
      }
      const errorBanner = document.getElementById('mentor-form-error');
      if (errorBanner) {
        errorBanner.hidden = true;
        errorBanner.textContent = '';
      }

      const payload = {
        fullName: fields.name.value.trim(),
        email: fields.email.value.trim().toLowerCase(),
        phone: fields.phone.value.trim(),
        designation: fields.designation.value.trim(),
        organization: fields.org.value.trim(),
        college: fields.college.value.trim(),
        branch: fields.branch.value.trim(),
        graduationYear: Number(fields.gradYear.value.trim()),
        linkedinUrl: normalizeLinkedInUrl(fields.linkedin.value.trim())
      };

      try {
        await submitMentorApplication(payload);
        form.style.display = 'none';
        successState.style.display = 'block';

        const summaryEl = document.getElementById('mentor-submitted-summary');
        if (summaryEl) {
          summaryEl.innerHTML = `
            <div class="mentor-summary-row"><span>Name</span><span>${escapeHtml(payload.fullName)}</span></div>
            <div class="mentor-summary-row"><span>Email</span><span>${escapeHtml(payload.email)}</span></div>
            <div class="mentor-summary-row"><span>Phone</span><span>${escapeHtml(payload.phone)}</span></div>
            <div class="mentor-summary-row"><span>Role &amp; Org</span><span>${escapeHtml(payload.designation)} · ${escapeHtml(payload.organization)}</span></div>
            <div class="mentor-summary-row"><span>College (Branch)</span><span>${escapeHtml(payload.college)} (${escapeHtml(payload.branch)})</span></div>
            <div class="mentor-summary-row"><span>Graduation Year</span><span>${escapeHtml(String(payload.graduationYear))}</span></div>
            <div class="mentor-summary-row"><span>LinkedIn</span><a href="${escapeHtml(payload.linkedinUrl)}" target="_blank" rel="noopener noreferrer">View Profile</a></div>
          `;
        }
      } catch (err) {
        console.error('[MCC Mentor Onboarding] Submission failed:', err);
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = originalBtnText;
        }
        if (errorBanner) {
          errorBanner.textContent = 'Could not save your profile to the database. Please check your details and try again (' + (err.message || 'connection error') + ').';
          errorBanner.hidden = false;
        }
      }
    });

    const resetBtn = document.getElementById('mentor-reset-btn');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        form.reset();
        Object.keys(fields).forEach((key) => {
          setHint(key, '');
          const fieldWrap = fields[key]?.closest('.form-field');
          if (fieldWrap) fieldWrap.classList.remove('is-filled');
        });
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = originalBtnText;
        }
        successState.style.display = 'none';
        form.style.display = 'block';
      });
    }
  });
})();
