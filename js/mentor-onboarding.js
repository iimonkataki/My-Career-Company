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

  let firestoreDb = null;
  let isFirebaseInitialized = false;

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
