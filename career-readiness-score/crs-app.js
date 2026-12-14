/* My Career Company · Career Readiness Score™ portal · app (crs-portal-1.2.0)
 * Tabs: Diagnostic Engine (everyone) · My Reports (signed in) · Report Repository and Access (5 co-founders).
 * Scoring happens on the private Apps Script service; this file never sees answer keys. */
import { ADMIN_EMAILS, SUPPORT_EMAIL, PORTAL_VERSION, PDF_LIB_URL, PDF_LIB_SRI } from './crs-config.js?v=1.2';
import { initAuth, currentUser, signIn, signOutUser } from './crs-auth.js?v=1.2';
import { call, engineConfigured } from './crs-api.js?v=1.2';
import { CRS_QUESTIONS as Q } from './crs-questions.js?v=1.2';

const TEST = window.__CRS_TEST__ && ['localhost', '127.0.0.1'].includes(location.hostname) ? window.__CRS_TEST__ : null;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const LETTERS = 'ABCDEFGH';
const DIM_ICON = { RP: '📄', CM: '🗣️', BK: '📈', GD: '👥', CS: '🧩', PI: '🎤', RR: '🎯' };
const DIM_WHAT = {
  RP: 'Resume judgement, your own resume and LinkedIn, and professional outreach.',
  CM: 'Professional emails, summarising, grammar and judgement in live conversations.',
  BK: 'Margins and data, policy basics, cash logic, competitive response and news habits.',
  GD: 'Opening a discussion, getting in with value, and summarising well.',
  CS: 'Market sizing, problem structuring, hypotheses and case framing.',
  PI: 'STAR answers, tough questions, your introduction and honesty under pressure.',
  RR: 'Knowledge and evidence for your target role family, plus workplace judgement.',
};
const S = { user: null, who: null, view: 'diagnostic', draft: null, step: 0, pendingStart: false, pendingSubmit: false, last: null, lastPdf: null, myReports: null, admin: null, access: null };

// ---------------------------------------------------------------- DOM helpers
function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  Object.entries(attrs || {}).forEach(([k, v]) => {
    if (v === null || v === undefined || v === false) return;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'style') el.setAttribute('style', v);
    else el.setAttribute(k, v === true ? '' : v);
  });
  kids.flat().forEach((c) => { if (c !== null && c !== undefined && c !== false) el.append(c.nodeType ? c : document.createTextNode(String(c))); });
  return el;
}
const esc = (s) => String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let toastTimer;
function toast(msg, err = false) {
  const t = $('#toast'); t.textContent = msg; t.className = 'toast show' + (err ? ' err' : '');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.className = 'toast'; }, err ? 6000 : 3200);
}
function modal(content, { wide = true } = {}) {
  const root = $('#modalRoot'); root.innerHTML = '';
  const close = () => { root.innerHTML = ''; document.removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  const card = h('div', { class: 'modal-card', role: 'dialog', 'aria-modal': 'true', style: wide ? '' : 'max-width:520px' }, h('button', { class: 'modal-close', 'aria-label': 'Close', onclick: close }, '×'), content);
  const m = h('div', { class: 'modal', onclick: (e) => { if (e.target === m) close(); } }, card);
  root.append(m);
  return close;
}
function busy(btn, on, label) {
  if (!btn) return;
  if (on) { btn.dataset.label = btn.textContent; btn.disabled = true; btn.textContent = label || 'Please wait…'; }
  else { btn.disabled = false; if (btn.dataset.label) btn.textContent = btn.dataset.label; }
}
const isCoFounderEmail = () => !!(S.user && ADMIN_EMAILS.includes(String(S.user.email || '').toLowerCase()));
const isAdmin = () => isCoFounderEmail() && (!S.who || S.who.isAdmin !== false);
const bandChip = (band) => {
  const b = String(band || '').toUpperCase();
  const cls = b === 'PLACEMENT READY' || b === 'STRONG' ? 'chip-strong' : (b === 'MODERATE' ? 'chip-moderate' : 'chip-needs');
  return h('span', { class: 'chip ' + cls, text: b.charAt(0) + b.slice(1).toLowerCase() });
};

// ---------------------------------------------------------------- header, tabs, routing
function renderHeaderUser() {
  const box = $('#headerUser'); box.innerHTML = '';
  if (!S.user) { box.append(h('button', { class: 'btn-secondary btn-sm', id: 'btnSignInTop', onclick: doSignIn }, 'Sign in')); return; }
  const email = S.user.email || '';
  const name = S.user.displayName || email.split('@')[0] || email;
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w.charAt(0).toUpperCase()).join('') || email.charAt(0).toUpperCase();
  const avatar = h('span', { class: 'auth-admin-avatar' },
    S.user.photoURL
      ? h('img', { class: 'auth-admin-avatar-img', src: S.user.photoURL, alt: '', referrerpolicy: 'no-referrer' })
      : h('span', { class: 'auth-admin-avatar-initials', text: initials }));
  const tagText = isCoFounderEmail() ? '👑 Co-Founder' : '👤 Verified User';
  const pill = h('div', { class: 'auth-admin-pill', title: email },
    avatar,
    h('div', { class: 'auth-admin-info' },
      h('span', { class: 'auth-admin-name', text: name }),
      h('span', { class: 'auth-admin-tag' + (isCoFounderEmail() ? '' : ' is-user'), text: tagText })),
    h('button', { class: 'btn-admin-signout', type: 'button', onclick: async () => { await signOutUser(); toast('Signed out.'); } }, 'Sign Out'));
  box.append(pill);
}
function renderTabs() {
  $('#tab-repository').hidden = !isAdmin(); $('#tab-access').hidden = !isAdmin();
  const setBadge = (id, n) => { const b = $(id); b.hidden = !n; b.textContent = String(n || 0); };
  setBadge('#badge-reports', S.who ? S.who.myReports : 0);
  setBadge('#badge-repository', S.admin ? S.admin.length : 0);
  setBadge('#badge-access', S.access ? S.access.entries.filter((e) => e.status === 'active').length + S.access.admins.length : 0);
  if (S.user && S.who && !isAdmin() && (S.view === 'repository' || S.view === 'access')) setView('diagnostic');
}
function setView(view, push = true) {
  S.view = view;
  ['diagnostic', 'my-reports', 'repository', 'access'].forEach((v) => { $('#view-' + v).hidden = v !== view; });
  $$('.nav-tab').forEach((t) => { const on = t.dataset.view === view; t.classList.toggle('active', on); t.setAttribute('aria-selected', String(on)); });
  if (push && location.hash !== '#' + view) history.replaceState(null, '', view === 'diagnostic' ? location.pathname : '#' + view);
  if (view === 'my-reports') renderMyReports();
  if (view === 'repository') renderRepository(true);
  if (view === 'access') renderAccess(true);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
function viewFromHash() {
  const v = location.hash.replace('#', '');
  return ['my-reports', 'repository', 'access', 'diagnostic'].includes(v) ? v : 'diagnostic';
}

// ---------------------------------------------------------------- auth
async function doSignIn() {
  try { await signIn(); } catch (e) { toast('Sign-in failed: ' + (e.message || e.code || e), true); }
}
async function onAuth(u) {
  S.user = u || null; S.who = null; S.admin = null; S.access = null;
  renderHeaderUser(); renderTabs();
  if (!S.user) { if (S.draft && !$('#wizard').hidden) renderStep(); if (S.view !== 'diagnostic') setView(S.view, false); return; }
  if (S.pendingStart) showGate('verifying');
  try {
    S.who = await call('whoami');
    renderTabs();
    if (isAdmin()) loadAdminCounts();
  } catch (e) {
    toast(e.message, true);
    if (S.pendingStart) showGate('error', e.message);
    S.pendingSubmit = false;
    return;
  }
  if (S.view !== 'diagnostic') setView(S.view, false);
  if (S.draft) { try { localStorage.removeItem('crs-draft-v1:anon'); } catch { /* ignore */ } saveNow(); if (!$('#wizard').hidden) renderStep(); }
  let resumed = false;
  try { resumed = sessionStorage.getItem('crs-pending-submit') === '1'; sessionStorage.removeItem('crs-pending-submit'); } catch { /* ignore */ }
  if (resumed && !S.draft) { const d = loadDraft(); if (d) { S.draft = d; S.step = STEPS.length - 1; d.visited = STEPS.length - 1; openWizard(); S.pendingSubmit = true; } }
  if (S.pendingSubmit) { S.pendingSubmit = false; submit(); return; }
  if (S.pendingStart) { S.pendingStart = false; startFlow(); }
}
async function loadAdminCounts() {
  try { S.admin = (await call('adminList')).reports; S.access = await call('accessList'); renderTabs(); } catch (e) { console.warn('[CRS] admin counts', e.message); }
}

// ---------------------------------------------------------------- landing + gate
function renderLanding() {
  const box = $('#dimCards'); box.innerHTML = '';
  Q.parts.forEach((p) => box.append(h('div', { class: 'card dim-card' }, h('div', { class: 'ic', text: DIM_ICON[p.code] }), h('span', { class: 'w', text: p.weight + '%' }), h('h3', { text: p.name }), h('p', { text: DIM_WHAT[p.code] }))));
  box.append(h('div', { class: 'card dim-card card-alt' }, h('div', { class: 'ic', text: '🏁' }), h('span', { class: 'w', text: '100' }), h('h3', { text: 'Your Career Readiness Score™' }), h('p', { text: 'The weighted total of all seven. Personal Interview and Role Readiness carry the most weight (20% each) because they decide final offers.' })));
}
function showOnly(id) { ['landing', 'gate', 'wizard', 'result'].forEach((x) => { $('#' + x).hidden = x !== id; }); }
const GBTN = '<svg viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';
function brandRow() { return h('div', { class: 'gate-brand' }, h('img', { src: '/ResumeFitScore/brand-logo.png', alt: 'My Career Company', onerror: "this.onerror=null;this.src='/assets/brand-logo.png'" }), h('span', { html: '<b>MY CAREER COMPANY</b>Career Clinic • Career Readiness Score™' })); }
function showGate(kind, msg) {
  showOnly('gate'); const g = $('#gate'); g.innerHTML = '';
  const card = h('div', { class: 'gate' }, brandRow());
  if (kind === 'verifying') card.append(h('div', { class: 'spinner' }), h('p', { text: 'Verifying your access…' }));
  else if (kind === 'signin') {
    card.append(h('div', { class: 'icon', text: '🔒' }), h('h2', { text: 'Sign in to start' }),
      h('p', { html: 'The <b>Career Readiness Score™</b> is available to students of partner institutes and programme participants. Sign in with the Google account your institute or My Career Company registered.' }),
      h('button', { class: 'btn-google', id: 'btnGoogle', html: GBTN + '<span>Sign in with Google</span>', onclick: () => { S.pendingStart = true; doSignIn(); } }),
      h('div', { class: 'small', text: 'Choose from all active Google accounts or add a new account.' }),
      h('div', { class: 'actions', style: 'justify-content:center' }, h('button', { class: 'btn-ghost', onclick: () => showOnly('landing') }, '← Back')));
  } else if (kind === 'denied') {
    card.append(h('div', { class: 'icon', text: '⛔' }), h('h2', { text: 'Access not yet granted' }),
      h('p', { html: 'The account <b>' + esc(S.user && S.user.email) + '</b> is not on the access list for the Career Readiness Score™ yet.' }),
      h('p', { html: 'Sign in with the email your institute registered, or write to <a href="mailto:' + SUPPORT_EMAIL + '?subject=Career%20Readiness%20Score%20access">' + SUPPORT_EMAIL + '</a> with your name and institute.' }),
      h('button', { class: 'btn-secondary', onclick: async () => { await signOutUser(); S.pendingStart = true; doSignIn(); } }, 'Switch account / add another Google account'));
  } else if (kind === 'limit') {
    card.append(h('div', { class: 'icon', text: '⏳' }), h('h2', { text: 'Daily limit reached' }),
      h('p', { text: 'You have generated ' + S.who.reportsToday + ' reports in the last 24 hours (the limit is ' + S.who.maxPerDay + '). Your reports are in My Reports. The most useful retake is after a few weeks of focused practice.' }),
      h('div', { class: 'actions', style: 'justify-content:center' }, h('button', { class: 'btn-secondary', onclick: () => setView('my-reports') }, 'Open My Reports'),
        h('button', { class: 'btn-ghost', onclick: async () => { await signOutUser(); startFlow(); } }, 'Use a different Google account')));
  } else {
    card.append(h('div', { class: 'icon', text: '⚠️' }), h('h2', { text: 'Something went wrong' }), h('p', { text: msg || 'Please try again.' }),
      h('button', { class: 'btn-secondary', onclick: () => { S.pendingStart = true; onAuth(currentUser()); } }, 'Try again'));
  }
  g.append(card);
}
function startFlow() {
  if (!engineConfigured()) { toast('The scoring service is not connected yet (ENGINE_URL in crs-config.js).', true); return; }
  if (S.user && S.who && !S.who.allowed) { showGate('denied'); return; }
  if (S.user && S.who && !S.who.isAdmin && S.who.reportsToday >= S.who.maxPerDay) { showGate('limit'); return; }
  const d = loadDraft();
  if (d && Object.keys(d.answers || {}).length + Object.keys(d.profile || {}).length > 1) {
    showGate('verifying'); const g = $('#gate'); g.innerHTML = '';
    g.append(h('div', { class: 'gate' }, brandRow(), h('div', { class: 'icon', text: '📝' }), h('h2', { text: 'Welcome back' }),
      h('p', { text: 'You have an unfinished assessment saved on this device (' + countAnswered(d) + ' of ' + Q.items.length + ' scored questions answered).' }),
      h('div', { class: 'actions', style: 'justify-content:center' },
        h('button', { class: 'btn-primary', id: 'btnResume', onclick: () => { S.draft = d; S.step = d.step || 0; openWizard(); } }, 'Resume where I left off'),
        h('button', { class: 'btn-ghost', onclick: () => { if (confirm('Discard your saved answers and start again?')) { clearDraft(); S.draft = newDraft(); S.step = 0; openWizard(); } } }, 'Start again'))));
    return;
  }
  S.draft = newDraft(); S.step = 0; openWizard();
}

// ---------------------------------------------------------------- draft (saved in this browser)
const draftKey = () => 'crs-draft-v1:' + String((S.user && S.user.email) || 'anon').toLowerCase();
function newDraft() { return { v: 1, startedAt: Date.now(), activeMs: 0, lastActive: Date.now(), step: 0, consent: false, share: false, profile: { name: (S.user && S.user.displayName) || '' }, self: {}, answers: {}, clNone: {}, visited: 0 }; }
function loadDraft() {
  try {
    for (const k of [draftKey(), 'crs-draft-v1:anon']) { const d = JSON.parse(localStorage.getItem(k) || 'null'); if (d && d.v === 1) return d; }
  } catch { /* storage unavailable */ }
  return null;
}
function clearDraft() { try { localStorage.removeItem(draftKey()); localStorage.removeItem('crs-draft-v1:anon'); } catch { /* storage unavailable */ } }
let saveTimer;
function touch() {
  const d = S.draft, now = Date.now(), delta = now - (d.lastActive || now);
  if (delta > 0 && delta < 120000) d.activeMs = (d.activeMs || 0) + delta;
  d.lastActive = now; d.step = S.step;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 250);
}
function saveNow() {
  clearTimeout(saveTimer);
  if (!S.draft) return;
  try { localStorage.setItem(draftKey(), JSON.stringify(S.draft)); const s = $('#savedNote'); if (s) s.textContent = '✓ Saved on this device'; } catch { /* storage full or blocked */ }
}
function countAnswered(d) { return Q.items.filter((it) => isAnswered(it, d)).length; }

// ---------------------------------------------------------------- wizard structure
const STEPS = [{ key: 'consent', label: 'Start' }, { key: 'profile', label: 'Part A · Profile' }, { key: 'self', label: 'Part B · Self-ratings' }]
  .concat(Q.parts.map((p, i) => ({ key: p.code, label: 'Part ' + (i + 1) + ' · ' + p.name, part: p }))).concat([{ key: 'review', label: 'Submit' }]);
const P = Object.fromEntries(Q.profile.map((p) => [p.id, p]));
const familyName = (c) => (Q.families.find((f) => f[0] === c) || [c, c])[1];
const branchQs = (it, d) => { const fam = it.which === 'primary' ? d.profile['A-07'] : d.profile['A-08']; return fam && Q.branch[fam] ? Q.branch[fam].slice(0, it.n) : null; };

function openWizard() {
  showOnly('wizard'); renderStep(); window.scrollTo({ top: 0 });
}
function renderStep() {
  const d = S.draft, st = STEPS[S.step]; d.visited = Math.max(d.visited || 0, S.step);
  const w = $('#wizard'); w.innerHTML = '';
  const pct = Math.round(countAnswered(d) / Q.items.length * 100);
  const mins = Math.round((d.activeMs || 0) / 60000);
  const chips = h('div', { class: 'wiz-steps' }, STEPS.map((s, i) => h('button', { type: 'button', class: (i === S.step ? 'cur' : (i < (d.visited || 0) ? 'done' : '')), disabled: i > (d.visited || 0) ? true : null, onclick: () => { if (i <= (d.visited || 0)) { S.step = i; renderStep(); window.scrollTo({ top: 0 }); } } }, s.label)));
  const top = h('div', { class: 'wiz-top' }, h('div', { class: 'wiz-row' }, h('span', { html: '<b>' + esc(st.label) + '</b> · step ' + (S.step + 1) + ' of ' + STEPS.length }), h('span', { text: pct + '% of scored questions answered · ' + mins + ' min' })),
    h('div', { class: 'progress' }, h('i', { style: 'width:' + pct + '%' })), chips);
  const body = h('div', { id: 'stepBody' });
  if (st.key === 'consent') stepConsent(body, d);
  else if (st.key === 'profile') stepProfile(body, d);
  else if (st.key === 'self') stepSelf(body, d);
  else if (st.key === 'review') stepReview(body, d);
  else stepPart(body, d, st.part);
  const nav = h('div', { class: 'wiz-nav' },
    S.step > 0 ? h('button', { class: 'btn-ghost', type: 'button', onclick: () => { S.step--; touch(); renderStep(); window.scrollTo({ top: 0 }); } }, '← Back') : h('button', { class: 'btn-ghost', type: 'button', onclick: () => showOnly('landing') }, '← Home'),
    h('span', { class: 'saved', id: 'savedNote', text: 'Your answers are saved on this device as you go' }),
    st.key === 'review' ? (S.user ? h('button', { class: 'btn-primary', id: 'btnSubmit', type: 'button', onclick: submit }, 'Submit for scoring →')
      : h('button', { class: 'btn-google', id: 'btnSubmit', type: 'button', html: GBTN + '<span>Sign in with Google &amp; see my report →</span>', onclick: submit }))
      : h('button', { class: 'btn-primary', id: 'btnNext', type: 'button', onclick: next }, S.step === STEPS.length - 2 ? 'Review & submit →' : 'Save & continue →'));
  w.append(h('div', { class: 'wizard' }, top, body, nav));
}
function next() {
  const bad = validateStep(S.step);
  if (bad.length) { toast(bad.length === 1 ? 'Please complete the highlighted question.' : 'Please complete the ' + bad.length + ' highlighted questions.', true); const el = document.getElementById('q-' + bad[0]); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
  S.step++; touch(); saveNow(); renderStep(); window.scrollTo({ top: 0 });
}
function banner(title, meta, sub) { return h('div', { class: 'part-banner' }, h('div', {}, h('h2', { text: title }), h('p', { text: sub })), h('div', { class: 'meta', text: meta })); }
function qCard(id, label, tag, ...kids) { return h('div', { class: 'q', id: 'q-' + id }, h('div', { class: 'q-head' }, h('span', { class: 'q-id', text: id }), h('div', {}, h('div', { class: 'q-text', text: label }), tag ? h('div', { class: 'q-tag', text: tag }) : null)), ...kids, h('div', { class: 'q-err', hidden: true })); }
function markInvalid(id, msg) { const el = document.getElementById('q-' + id); if (!el) return; el.classList.add('invalid'); const e = el.querySelector('.q-err'); if (e) { e.hidden = false; e.textContent = msg; } }
function clearInvalid(id) { const el = document.getElementById('q-' + id); if (!el) return; el.classList.remove('invalid'); const e = el.querySelector('.q-err'); if (e) e.hidden = true; }

// ---------------------------------------------------------------- steps
function stepConsent(body, d) {
  const pre = S.who && S.who.prefill && (S.who.prefill.institute || S.who.prefill.programme);
  body.append(banner('Before you begin', '~30 MIN · 36 QUESTIONS', 'Seven scored parts, plus a short profile and self-ratings.'),
    h('div', { class: 'callout', html: '<b>How it works:</b> every question has a set answer format, such as tick one, tick all that apply, most and least effective, rank, or tick what is true. There are no written answers and no right answers to Part A and Part B. Your answers are scored on My Career Company’s private server and your report appears instantly.' }),
    h('div', { class: 'card', style: 'margin-bottom:14px' }, h('h3', { text: 'Tips for an accurate report' }), h('ul', { class: 'tips', html:
      '<li><b>One quiet sitting of about 30 minutes</b> works best. If you are interrupted, come back on this device and resume.</li>' +
      '<li><b>Answer as you would really act,</b> not as you think you should.</li><li><b>Tick only what you could show right now</b> in checklists. Some lines check for over-claiming.</li>' +
      '<li><b>In “Tick ALL that apply”, wrong ticks cancel right ones.</b></li><li><b>Pen and paper</b> are enough for the calculations.</li>' }),
      pre ? h('div', { class: 'prefill' }, S.who.prefill.institute ? h('span', { text: '🏛️ ' + S.who.prefill.institute }) : null, S.who.prefill.programme ? h('span', { text: '🎓 ' + S.who.prefill.programme }) : null, h('span', { text: '✉️ ' + S.user.email }))
        : h('div', { class: 'prefill' }, h('span', { text: S.user ? '✉️ ' + S.user.email : '🔓 No sign-up needed to start. Sign in free with any Google account at the end to see your report.' }))));
  const c1 = h('label', { class: 'opt' + (d.consent ? ' sel' : '') }, h('input', { type: 'checkbox', id: 'cConsent', checked: d.consent || null, onchange: (e) => { d.consent = e.target.checked; c1.classList.toggle('sel', d.consent); clearInvalid('consent'); touch(); } }),
    h('span', { html: 'I agree that My Career Company may process my answers to score this assessment and prepare my report. My report is visible only to me and the My Career Company team, is stored securely in My Career Company’s Google Workspace, and is never shared with recruiters. I can ask for my data to be deleted by writing to ' + SUPPORT_EMAIL + '.' }));
  const c2 = h('label', { class: 'opt' + (d.share ? ' sel' : '') }, h('input', { type: 'checkbox', id: 'cShare', checked: d.share || null, onchange: (e) => { d.share = e.target.checked; c2.classList.toggle('sel', d.share); touch(); } }),
    h('span', { text: 'Optional: I also agree that My Career Company may share my results with my institute’s placement team to plan support for my batch.' }));
  body.append(qCard('consent', 'Consent', 'Required to continue', h('div', { class: 'opts' }, c1, c2)));
}
function radioGroup(id, options, value, onPick, letters = true) {
  const box = h('div', { class: 'opts', role: 'radiogroup' });
  options.forEach((o, i) => {
    const lab = h('label', { class: 'opt' + (value === i ? ' sel' : '') },
      h('input', { type: 'radio', name: 'r-' + id, value: String(i), checked: value === i ? true : null, onchange: () => { $$('.opt', box).forEach((x) => x.classList.remove('sel')); lab.classList.add('sel'); onPick(i); clearInvalid(id); touch(); } }),
      letters ? h('span', { class: 'l', text: LETTERS[i] + '.' }) : null, h('span', { text: o }));
    box.append(lab);
  });
  return box;
}
function checkGroup(id, options, values, onChange, { max, noneLabel, noneOn, onNone } = {}) {
  const box = h('div', { class: 'opts' }); const vals = new Set(values || []);
  let noneInput;
  options.forEach((o, i) => {
    const lab = h('label', { class: 'opt' + (vals.has(i) ? ' sel' : '') });
    const inp = h('input', { type: 'checkbox', value: String(i), checked: vals.has(i) ? true : null, onchange: (e) => {
      if (e.target.checked) { if (max && vals.size >= max) { e.target.checked = false; toast('Tick up to ' + max + '.', true); return; } vals.add(i); } else vals.delete(i);
      lab.classList.toggle('sel', e.target.checked);
      if (noneInput && vals.size) { noneInput.checked = false; noneInput.closest('.opt').classList.remove('sel'); onNone(false); }
      onChange(Array.from(vals).sort((a, b) => a - b)); clearInvalid(id); touch();
    } });
    lab.append(inp, h('span', { class: 'l', text: LETTERS[i] + '.' }), h('span', { text: o })); box.append(lab);
  });
  if (noneLabel) {
    const lab = h('label', { class: 'opt' + (noneOn ? ' sel' : ''), style: 'border-style:dashed' });
    noneInput = h('input', { type: 'checkbox', checked: noneOn ? true : null, onchange: (e) => {
      lab.classList.toggle('sel', e.target.checked); onNone(e.target.checked);
      if (e.target.checked) { vals.clear(); $$('input', box).forEach((x) => { if (x !== noneInput) { x.checked = false; x.closest('.opt').classList.remove('sel'); } }); onChange([]); }
      clearInvalid(id); touch();
    } });
    lab.append(noneInput, h('span', { text: noneLabel })); box.append(lab);
  }
  return box;
}
function familySelect(id, d) {
  const sel = h('select', { id: 'sel-' + id, onchange: (e) => { d.profile[id] = e.target.value || undefined; delete d.answers[id === 'A-07' ? 'RR-01' : 'RR-02']; clearInvalid(id); touch(); } }, h('option', { value: '', text: 'Choose a role family…' }),
    Q.families.map(([c, n]) => h('option', { value: c, text: c + ' · ' + n, selected: d.profile[id] === c ? true : null })));
  return sel;
}
function stepProfile(body, d) {
  const pf = d.profile; const pre = (S.who && S.who.prefill) || {};
  body.append(banner('Part A · Student profile', 'UNSCORED · ~4 MIN', 'Context for your report and for routing you to the right role questions.'));
  body.append(qCard('A-01', P['A-01'].q, 'Type your name as it should appear on your report', h('input', { type: 'text', id: 'inName', maxlength: '80', value: pf.name || '', oninput: (e) => { pf.name = e.target.value; clearInvalid('A-01'); touch(); } })));
  body.append(qCard('A-02', P['A-02'].q, S.user ? 'From your Google sign-in' : 'Filled in when you sign in at the end',
    S.user ? h('input', { type: 'email', value: S.user.email, readonly: true }) : h('div', { class: 'callout', style: 'margin:0', html: 'You will sign in with <b>any Google account</b> (free) just before your report. Your report is tagged to that email, so only you can open it.' })));
  const instField = pre.institute ? h('div', { class: 'prefill' }, h('span', { text: '🏛️ ' + pre.institute + ' (pre-filled)' }))
    : h('div', { class: 'field' }, h('label', { text: 'Institute and campus *' }), h('input', { type: 'text', id: 'inInstitute', maxlength: '120', placeholder: 'e.g. SPJIMR, Mumbai', value: pf.institute || '', oninput: (e) => { pf.institute = e.target.value; clearInvalid('INST'); touch(); } }));
  const progField = pre.programme ? h('div', { class: 'prefill' }, h('span', { text: '🎓 ' + pre.programme + ' (pre-filled)' }))
    : h('div', { class: 'field' }, h('label', { text: 'Programme' }), h('select', { id: 'inProgramme', onchange: (e) => { pf.programme = e.target.value; touch(); } }, ['', 'MBA', 'PGDM', 'MMS', 'PGPM / PGP', 'EPGP / one-year MBA', 'Other'].map((o) => h('option', { value: o, text: o || 'Choose…', selected: pf.programme === o ? true : null }))));
  body.append(qCard('INST', 'Your institute and programme', pre.institute ? 'Pre-filled by My Career Company' : 'Institute is required', h('div', { class: 'codes', style: 'grid-template-columns:2fr 1fr' }, instField, progField)));
  body.append(qCard('A-03', P['A-03'].q, 'Tick ONE', radioGroup('A-03', P['A-03'].options, pf['A-03'], (i) => { pf['A-03'] = i; }, false)));
  body.append(qCard('A-04', P['A-04'].q, 'Tick one or two', checkGroup('A-04', P['A-04'].options, pf['A-04'], (v) => { pf['A-04'] = v; }, { max: 2 })));
  body.append(qCard('A-05', P['A-05'].q, 'Tick ONE', radioGroup('A-05', P['A-05'].options, pf['A-05'], (i) => { pf['A-05'] = i; }, false)));
  body.append(qCard('A-06', P['A-06'].q, 'Tick ONE · never scored', radioGroup('A-06', P['A-06'].options, pf['A-06'], (i) => { pf['A-06'] = i; }, false)));
  const famTbl = h('div', { class: 'data-tbl-wrap' }, h('table', { class: 'stim-tbl', style: 'width:100%' }, h('thead', {}, h('tr', {}, h('th', { text: 'Code' }), h('th', { text: 'Role family' }))), h('tbody', {}, Q.families.map(([c, n]) => h('tr', {}, h('td', { text: c }), h('td', { text: n, style: 'text-align:left' }))))));
  body.append(h('div', { class: 'subhead', text: 'Your target roles' }), h('details', { class: 'callout' }, h('summary', { text: 'See all 12 role families' }), famTbl));
  body.append(qCard('A-07', P['A-07'].q, 'Your role-specific questions come from this family', familySelect('A-07', d)));
  body.append(qCard('A-08', P['A-08'].q, 'Your back-up or second track', familySelect('A-08', d)));
  const indSel = (k) => h('select', { id: 'ind-' + k, onchange: (e) => { const arr = (pf['A-09'] || [null, null, null]).slice(0, 3); while (arr.length < 3) arr.push(null); arr[k] = e.target.value || null; pf['A-09'] = arr; clearInvalid('A-09'); touch(); } },
    h('option', { value: '', text: k === 0 ? 'First choice (required)…' : (k === 1 ? 'Second choice (optional)…' : 'Third choice (optional)…') }),
    Q.industries.map(([c, n]) => h('option', { value: c, text: c + ' · ' + n, selected: (pf['A-09'] || [])[k] === c ? true : null })));
  body.append(qCard('A-09', P['A-09'].q, 'Choose one to three, in order of preference', h('div', { class: 'codes' }, indSel(0), indSel(1), indSel(2))));
  body.append(qCard('A-10', P['A-10'].q, 'Tick ONE', radioGroup('A-10', P['A-10'].options, pf['A-10'], (i) => { pf['A-10'] = i; }, false)));
}
function stepSelf(body, d) {
  body.append(banner('Part B · Self-assessment', 'UNSCORED · ~2 MIN', 'Rate how ready you feel today in each dimension.'), h('div', { class: 'callout', text: Q.selfNote }));
  const tbl = h('table', { class: 'grid-tbl' }, h('thead', {}, h('tr', {}, h('th', { text: 'Dimension' }), Q.selfScale.map((s, i) => h('th', { html: (i + 1) + '<br>' + esc(s) })))));
  const tb = h('tbody'); tbl.append(tb);
  Q.parts.forEach((p) => {
    tb.append(h('tr', {}, h('td', { html: '<b>' + esc(p.name) + '</b>' }), [1, 2, 3, 4, 5].map((v) => h('td', { class: 'c' }, h('input', { type: 'radio', name: 'self-' + p.code, 'aria-label': p.name + ' ' + v, checked: d.self[p.code] === v ? true : null, onchange: () => { d.self[p.code] = v; clearInvalid('B-01'); touch(); } })))));
  });
  body.append(qCard('B-01', 'Rate yourself from 1 (very weak) to 5 (excellent)', 'One rating per row', h('div', { class: 'data-tbl-wrap' }, tbl)));
}
function stimEl(stim) {
  if (!stim) return null;
  if (Array.isArray(stim)) return h('div', { class: 'stim' }, stim.map((p) => h('p', { text: p })));
  if (stim.table) return h('div', { class: 'data-tbl-wrap' }, h('table', { class: 'stim-tbl' }, h('thead', {}, h('tr', {}, stim.table[0].map((c) => h('th', { text: c })))), h('tbody', {}, stim.table.slice(1).map((r) => h('tr', {}, r.map((c) => h('td', { text: c })))))), stim.caption ? h('div', { class: 'q-tag', text: stim.caption }) : null);
  return null;
}
function renderItem(it, d) {
  const a = d.answers, tag = (Q.formats[it.type] || [''])[0];
  if (it.type === 'sc' || it.type === 'bf') return qCard(it.id, it.q, tag, stimEl(it.stim), radioGroup(it.id, it.options, a[it.id], (i) => { a[it.id] = i; }));
  if (it.type === 'ms') return qCard(it.id, it.q, tag + ' · wrong ticks cancel right ones', stimEl(it.stim), checkGroup(it.id, it.options, a[it.id], (v) => { a[it.id] = v; }));
  if (it.type === 'cl') return qCard(it.id, it.q, tag, checkGroup(it.id, it.items, a[it.id], (v) => { a[it.id] = v; }, { noneLabel: 'None of these are true for me today', noneOn: !!d.clNone[it.id], onNone: (on) => { d.clNone[it.id] = on; if (on) a[it.id] = []; } }));
  if (it.type === 'ml') {
    const cur = a[it.id] || {};
    const tbl = h('table', { class: 'grid-tbl' }, h('thead', {}, h('tr', {}, h('th', { text: 'Option' }), h('th', { text: 'Most' }), h('th', { text: 'Least' }))));
    const tb = h('tbody'); tbl.append(tb);
    it.options.forEach((o, i) => tb.append(h('tr', {}, h('td', { html: '<b style="color:var(--color-gold)">' + LETTERS[i] + '.</b> ' + esc(o) }),
      ['most', 'least'].map((k) => h('td', { class: 'c' }, h('input', { type: 'radio', name: it.id + '-' + k, 'aria-label': k + ' ' + LETTERS[i], checked: cur[k] === i ? true : null, onchange: () => { const v = Object.assign({}, a[it.id] || {}); v[k] = i; a[it.id] = v; clearInvalid(it.id); touch(); } }))))));
    return qCard(it.id, it.q, 'Tick ONE most effective and ONE least effective (different options)', stimEl(it.stim), h('div', { class: 'data-tbl-wrap' }, tbl));
  }
  if (it.type === 'rk') {
    const cur = a[it.id] || {}; const n = it.items.length;
    const tbl = h('table', { class: 'grid-tbl' }, h('thead', {}, h('tr', {}, h('th', { text: 'Option' }), h('th', { text: 'Rank' }))));
    const tb = h('tbody'); tbl.append(tb);
    it.items.forEach(([lab, txt]) => tb.append(h('tr', {}, h('td', { html: '<b style="color:var(--color-gold)">' + esc(lab) + '.</b> ' + esc(txt) }),
      h('td', { class: 'c' }, h('select', { 'aria-label': 'Rank for ' + lab, 'data-rk': lab, onchange: (e) => { const v = Object.assign({}, a[it.id] || {}); if (e.target.value) v[lab] = Number(e.target.value); else delete v[lab]; a[it.id] = v; clearInvalid(it.id); touch(); } },
        h('option', { value: '', text: '–' }), Array.from({ length: n }, (_, k) => h('option', { value: String(k + 1), text: String(k + 1), selected: cur[lab] === k + 1 ? true : null })))))));
    return qCard(it.id, it.q, 'Rank · use each number once (1 = best / first)', stimEl(it.stim), h('div', { class: 'data-tbl-wrap' }, tbl));
  }
  if (it.type === 'branch') {
    const qs = branchQs(it, d);
    if (!qs) return qCard(it.id, it.q, tag, h('div', { class: 'callout', text: 'Choose your ' + (it.which === 'primary' ? 'primary' : 'secondary') + ' role family in Part A first.' }));
    const fam = it.which === 'primary' ? d.profile['A-07'] : d.profile['A-08'];
    const arr = Array.isArray(a[it.id]) ? a[it.id] : [];
    const wrap = h('div', {}, h('div', { class: 'callout', html: 'Questions for <b>' + esc(fam + ' · ' + familyName(fam)) + '</b> (' + (it.which === 'primary' ? 'your primary target' : 'your second track') + ').' }));
    qs.forEach((bq, k) => {
      wrap.append(h('div', { style: 'margin:12px 0 6px;font-weight:600' }, (k + 1) + '. ' + bq.q),
        radioGroup(it.id + '-' + k, bq.options, arr[k], (i) => { const v = (Array.isArray(a[it.id]) ? a[it.id] : []).slice(); while (v.length < qs.length) v.push(null); v[k] = i; a[it.id] = v; clearInvalid(it.id); }));
    });
    return qCard(it.id, it.which === 'primary' ? 'Role knowledge: your primary role family' : 'Role knowledge: your second track', 'Tick ONE for each question', wrap);
  }
  return qCard(it.id, it.q, '');
}
function stepPart(body, d, part) {
  const idx = Q.parts.indexOf(part) + 1;
  body.append(banner('Part ' + idx + ' · ' + part.name, part.weight + '% OF CRS · ~' + part.mins + ' MIN', part.blurb));
  Q.items.filter((it) => it.dim === part.code).forEach((it) => {
    if (part.code === 'RP' && Q.rpSections[it.id]) body.append(h('div', { class: 'subhead', text: Q.rpSections[it.id] }));
    body.append(renderItem(it, d));
  });
}
function isAnswered(it, d) {
  const v = d.answers[it.id];
  if (it.type === 'sc' || it.type === 'bf') return Number.isInteger(v);
  if (it.type === 'ms') return Array.isArray(v) && v.length > 0;
  if (it.type === 'cl') return (Array.isArray(v) && v.length > 0) || !!d.clNone[it.id];
  if (it.type === 'ml') return !!v && Number.isInteger(v.most) && Number.isInteger(v.least) && v.most !== v.least;
  if (it.type === 'rk') { if (!v) return false; const r = it.items.map(([l]) => v[l]); return r.every((x) => Number.isInteger(x)) && new Set(r).size === r.length; }
  if (it.type === 'branch') { const qs = branchQs(it, d); return !!qs && Array.isArray(v) && v.length === qs.length && v.every((x) => Number.isInteger(x)); }
  return false;
}
function itemProblem(it, d) {
  const v = d.answers[it.id];
  if (it.type === 'ml' && v && Number.isInteger(v.most) && v.most === v.least) return 'Most and least must be different options.';
  if (it.type === 'rk' && v) { const r = it.items.map(([l]) => v[l]).filter((x) => Number.isInteger(x)); if (new Set(r).size !== r.length) return 'Use each rank only once.'; }
  if (it.type === 'cl') return 'Tick what is true, or tick “None of these”.';
  if (it.type === 'branch' && !branchQs(it, d)) return 'Choose your role families in Part A first.';
  return 'Please answer this question.';
}
function validateProfile(d, mark) {
  const p = d.profile, bad = [], pre = (S.who && S.who.prefill) || {};
  const m = (id, msg) => { bad.push(id); if (mark) markInvalid(id, msg); };
  if (!String(p.name || '').trim()) m('A-01', 'Please type your full name.');
  if (!pre.institute && !String(p.institute || '').trim()) m('INST', 'Please type your institute.');
  ['A-03', 'A-05', 'A-06', 'A-10'].forEach((id) => { if (!Number.isInteger(p[id])) m(id, 'Please choose one option.'); });
  if (!Array.isArray(p['A-04']) || !p['A-04'].length) m('A-04', 'Tick one or two.');
  if (!p['A-07']) m('A-07', 'Choose your primary role family.');
  if (!p['A-08']) m('A-08', 'Choose your second-track role family.');
  else if (p['A-08'] === p['A-07']) m('A-08', 'Choose a different family from your primary one.');
  const inds = (p['A-09'] || []).filter(Boolean);
  if (!inds.length) m('A-09', 'Choose at least your first-choice industry.');
  else if (new Set(inds).size !== inds.length) m('A-09', 'Choose different industries.');
  return bad;
}
function validateStep(i) {
  const st = STEPS[i], d = S.draft, bad = [];
  if (st.key === 'consent') { if (!d.consent) { bad.push('consent'); markInvalid('consent', 'Please give consent to continue.'); } }
  else if (st.key === 'profile') return validateProfile(d, true);
  else if (st.key === 'self') { if (Q.parts.some((p) => !Number.isInteger(d.self[p.code]))) { bad.push('B-01'); markInvalid('B-01', 'Rate every dimension.'); } }
  else if (st.part) Q.items.filter((it) => it.dim === st.part.code).forEach((it) => { if (!isAnswered(it, d)) { bad.push(it.id); markInvalid(it.id, itemProblem(it, d)); } });
  return bad;
}
function stepReview(body, d) {
  body.append(banner('Review and submit', 'ALMOST DONE', 'Check every part is complete, then submit for scoring.'));
  const list = h('div', { class: 'review-list' });
  const rows = [['Consent', d.consent ? 'Given' : 'Missing', !!d.consent, 0], ['Part A · Profile', validateProfile(d, false).length ? 'Incomplete' : 'Complete', !validateProfile(d, false).length, 1],
    ['Part B · Self-ratings', Q.parts.every((p) => Number.isInteger(d.self[p.code])) ? 'Complete' : 'Incomplete', Q.parts.every((p) => Number.isInteger(d.self[p.code])), 2]];
  Q.parts.forEach((p, i) => { const its = Q.items.filter((it) => it.dim === p.code), n = its.filter((it) => isAnswered(it, d)).length; rows.push(['Part ' + (i + 1) + ' · ' + p.name, n + ' of ' + its.length + ' answered', n === its.length, 3 + i]); });
  rows.forEach(([label, status, ok, step]) => list.append(h('div', {}, h('span', { text: label }), h('span', {}, h('span', { class: ok ? 'okk' : 'bad', text: (ok ? '✓ ' : '✗ ') + status }), ok ? null : h('button', { class: 'btn-link', onclick: () => { S.step = step; renderStep(); } }, 'Fix')))));
  body.append(list, h('div', { class: 'callout', style: 'margin-top:14px', html: S.user
    ? 'When you submit, your answers are scored on My Career Company’s private server. Your report appears here, a PDF is emailed to <b>' + esc(S.user.email) + '</b> from ' + SUPPORT_EMAIL + ', and it is saved in <b>My Reports</b>. Only this Google account can open it.'
    : '<b>Last step: sign in to see your report.</b> Sign in with any Google account; it is free and there is nothing to pay. Your answers are sent for scoring only after you sign in, and your report is tagged to that email: only you (and the My Career Company team) can open it. A PDF copy is emailed to you from ' + SUPPORT_EMAIL + '.' }));
}
function buildSubmission(d) {
  const answers = {};
  Q.items.forEach((it) => {
    const v = d.answers[it.id];
    if (it.type === 'cl' || it.type === 'ms') answers[it.id] = Array.isArray(v) ? v : [];
    else if (it.type === 'branch') { const qs = branchQs(it, d); answers[it.id] = (v || []).slice(0, qs ? qs.length : 0); }
    else answers[it.id] = v;
  });
  const p = d.profile, pre = (S.who && S.who.prefill) || {};
  return { consent: !!d.consent, shareWithInstitute: !!d.share, minutes: Math.round((d.activeMs || 0) / 6000) / 10,
    profile: { name: String(p.name || '').trim(), 'A-03': p['A-03'], 'A-04': p['A-04'], 'A-05': p['A-05'], 'A-06': p['A-06'], 'A-07': p['A-07'], 'A-08': p['A-08'],
      'A-09': (p['A-09'] || []).filter(Boolean), 'A-10': p['A-10'], institute: pre.institute ? '' : String(p.institute || '').trim(), programme: pre.programme ? '' : String(p.programme || '') },
    self: d.self, answers };
}
async function submit() {
  const d = S.draft;
  for (let i = 0; i < STEPS.length - 1; i++) { if (validateStep(i).length) { S.step = i; renderStep(); validateStep(i); toast('Please complete this part before submitting.', true); return; } }
  if (!S.user) {
    S.pendingSubmit = true; saveNow();
    try { sessionStorage.setItem('crs-pending-submit', '1'); } catch { /* ignore */ }
    await doSignIn();
    if (!currentUser()) { S.pendingSubmit = false; try { sessionStorage.removeItem('crs-pending-submit'); } catch { /* ignore */ } }
    return;
  }
  if (!S.who) { S.pendingSubmit = true; onAuth(currentUser()); return; }
  if (!S.who.allowed) { modal(h('div', {}, h('h2', { text: 'Not open to this account yet' }), h('p', { style: 'margin:10px 0', text: 'The assessment is currently limited to registered students, and ' + S.user.email + ' is not on the list. Your answers are saved on this device. Sign in with your registered email, or write to ' + SUPPORT_EMAIL + '.' }),
    h('button', { class: 'btn-secondary', onclick: async () => { $('#modalRoot').innerHTML = ''; await signOutUser(); S.pendingSubmit = true; doSignIn(); } }, 'Use a different Google account')), { wide: false }); return; }
  if (!S.who.isAdmin && S.who.reportsToday >= S.who.maxPerDay) { modal(h('div', {}, h('h2', { text: 'Daily limit reached' }), h('p', { style: 'margin:10px 0', text: S.user.email + ' has already generated ' + S.who.reportsToday + ' reports in the last 24 hours (the limit is ' + S.who.maxPerDay + ' per Google account per day). Your answers are saved on this device, so you can submit them tomorrow.' }),
    h('button', { class: 'btn-secondary', onclick: () => { $('#modalRoot').innerHTML = ''; setView('my-reports'); } }, 'Open My Reports')), { wide: false }); return; }
  const btn = $('#btnSubmit'); busy(btn, true, 'Scoring…');
  showOnly('result'); const r = $('#result'); r.innerHTML = '';
  r.append(h('div', { class: 'gate' }, h('div', { class: 'spinner' }), h('h2', { text: 'Scoring your responses' }), h('p', { text: 'Your answers are being scored on My Career Company’s private server. This usually takes a few seconds.' })));
  let out;
  try { out = await call('submit', { submission: buildSubmission(d) }, { timeout: 120000, retry: false }); }
  catch (e) {
    showOnly('wizard'); busy($('#btnSubmit'), false);
    modal(h('div', {}, h('h2', { text: 'We could not score your assessment' }), h('p', { style: 'margin:10px 0', text: e.message }),
      h('p', { class: 'hero-note', text: 'Your answers are still saved on this device. If the problem was your connection, check My Reports first (in case it went through), then try again.' })), { wide: false });
    return;
  }
  clearDraft(); S.draft = null; S.last = out.report; S.lastPdf = null;
  if (S.who) { S.who.myReports = (S.who.myReports || 0) + 1; S.who.reportsToday = (S.who.reportsToday || 0) + 1; renderTabs(); }
  renderResult(out.report);
  makeAndSavePdf(out.report, $('#pdfStatus'));
}

// ---------------------------------------------------------------- report summary + PDF
function ringSvg(v) {
  const c = 2 * Math.PI * 52, off = c * (1 - v / 100);
  return '<svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" fill="none" stroke="rgba(212,175,124,0.16)" stroke-width="12"/><circle cx="60" cy="60" r="52" fill="none" stroke="#D4AF7C" stroke-width="12" stroke-linecap="round" stroke-dasharray="' + c.toFixed(2) + '" stroke-dashoffset="' + off.toFixed(2) + '"/></svg>';
}
function summaryCard(rep) {
  const card = h('div', { class: 'card' });
  const ring = h('div', { class: 'ring', html: ringSvg(rep.crs.display) + '<div class="lbl"><div><div class="num">' + rep.crs.display + '<small>/100</small></div><div class="band">' + esc(rep.crs.band) + '</div></div></div>' });
  card.append(h('div', { class: 'result-head' }, ring, h('div', {}, h('div', { class: 'section-eyebrow', text: 'Career Readiness Score™ · ' + rep.dateLabel }), h('h2', { style: 'font-size:22px;margin-bottom:8px', text: rep.student.name }), h('p', { text: rep.summary }), h('p', { class: 'hero-note', text: rep.crs.bandLine }))));
  const bars = h('div', { class: 'bars' });
  rep.dims.forEach((dd) => bars.append(h('div', { class: 'bar-row' + (dd.display < 60 ? ' gap' : '') }, h('span', { text: dd.name }), h('span', { class: 'track' }, h('i', { style: 'width:' + Math.max(0, Math.min(100, dd.score)) + '%' })), h('b', { text: String(dd.display) }))));
  card.append(bars);
  const weakest = rep.funnel.slice().sort((x, y) => x.value - y.value)[0];
  const focus = h('ul', { class: 'focus-list' }, rep.focus.slice(0, 3).map((f) => { const dd = rep.dims.find((x) => x.code === f.code); return h('li', { html: '<b>' + esc(f.name) + ' (' + f.display + ')</b>: ' + esc(dd && dd.moves[0] ? dd.moves[0] : f.why) }); }));
  card.append(h('div', { class: 'grid grid-2', style: 'margin-top:18px' },
    h('div', {}, h('div', { class: 'section-eyebrow', text: 'Focus first' }), rep.focus.length ? focus : h('p', { text: 'Every dimension is at Strength. Keep practising under pressure.' })),
    h('div', {}, h('div', { class: 'section-eyebrow', text: 'Where you would lose an offer' }), h('p', { html: '<b>' + esc(weakest.stage) + ': ' + weakest.value.toFixed(1) + ' (' + esc(weakest.status) + ')</b>. ' + esc(rep.funnelMsg.rest) }),
      h('div', { class: 'section-eyebrow', style: 'margin-top:14px', text: 'Self-report reliability: ' + rep.reliability.level }), h('p', { style: 'font-size:13px;color:var(--color-text-secondary)', text: rep.reliability.text }))));
  return card;
}
function renderResult(rep) {
  showOnly('result'); const r = $('#result'); r.innerHTML = '';
  const dl = h('button', { class: 'btn-primary', id: 'btnDownload', disabled: true, onclick: () => { if (S.lastPdf) downloadBytes(S.lastPdf, pdfName(rep)); } }, '⬇ Download PDF report');
  r.append(h('div', { class: 'hero-eyebrow', text: 'Career Readiness Score™ · Diagnostic report' }), h('h1', { class: 'hero-title', style: 'font-size:30px', text: 'Your report is ready' }),
    summaryCard(rep),
    h('div', { class: 'pdf-status', id: 'pdfStatus' }, h('span', { class: 'dot' }), h('span', { class: 'msg', text: 'Preparing your PDF report…' })),
    h('div', { class: 'actions' }, dl, h('button', { class: 'btn-secondary', onclick: () => setView('my-reports') }, '📄 Open My Reports'),
      h('button', { class: 'btn-ghost', onclick: () => { showOnly('landing'); window.scrollTo({ top: 0 }); } }, '↻ Back to home')),
    h('div', { class: 'disclaimer' }, h('span', { text: 'ⓘ' }), h('span', { text: 'A snapshot of your readiness on ' + rep.dateLabel + '. Not a prediction or guarantee of shortlisting, interviews or offers. My Career Company works alongside your institute’s placement team.' })));
  window.scrollTo({ top: 0 });
}
let pdfLibPromise = null;
function loadPdfLib() {
  if (window.PDFLib) return Promise.resolve(window.PDFLib);
  if (!pdfLibPromise) pdfLibPromise = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = (TEST && TEST.pdfLibUrl) || PDF_LIB_URL; s.integrity = PDF_LIB_SRI; s.crossOrigin = 'anonymous';
    s.onload = () => (window.PDFLib ? resolve(window.PDFLib) : reject(new Error('PDF library did not load.')));
    s.onerror = () => { pdfLibPromise = null; reject(new Error('Could not load the PDF library. Check your connection and try again.')); };
    document.head.append(s);
  });
  return pdfLibPromise;
}
async function buildPdf(rep) {
  const [PDFLib, assets, builder] = await Promise.all([loadPdfLib(), import('./crs-assets.js?v=1.2'), import('./crs-report-pdf.js?v=1.2')]);
  return builder.buildReportPdf(rep, PDFLib, assets.CRS_ASSETS);
}
function bytesToB64(bytes) { let s = ''; const CH = 0x8000; for (let i = 0; i < bytes.length; i += CH) s += String.fromCharCode.apply(null, bytes.subarray(i, i + CH)); return btoa(s); }
function b64ToBytes(b64) { const bin = atob(b64); const out = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return out; }
function pdfName(rep) { return 'Career_Readiness_Score_' + (String(rep.student.name || 'Student').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40) || 'Student') + '_' + rep.reportId + '.pdf'; }
function downloadBytes(bytes, name) {
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
  const a = h('a', { href: url, download: name }); document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
function setStatus(el, kind, msg, retry) {
  if (!el) return; el.className = 'pdf-status ' + (kind || ''); el.innerHTML = ''; el.append(h('span', { class: 'dot' }), h('span', { class: 'msg', text: msg }));
  if (retry) el.append(h('button', { class: 'btn-link', onclick: retry }, 'Try again'));
}
async function makeAndSavePdf(rep, statusEl) {
  try {
    setStatus(statusEl, '', 'Preparing your PDF report…');
    const bytes = await buildPdf(rep); S.lastPdf = bytes;
    const dl = $('#btnDownload'); if (dl) dl.disabled = false;
    setStatus(statusEl, '', 'Saving your report and emailing it to you…');
    const out = await call('savePdf', { reportId: rep.reportId, pdf: bytesToB64(bytes) }, { timeout: 120000, retry: false });
    setStatus(statusEl, 'ok', out.emailed ? 'Saved in My Reports and emailed to ' + rep.student.email + '.' : 'Saved in My Reports.');
  } catch (e) {
    setStatus(statusEl, 'err', 'Your report is saved, but the PDF step failed: ' + e.message + ' You can also download it later from My Reports.', () => makeAndSavePdf(rep, statusEl));
  }
}
/** Download for a stored report: use the saved PDF if there is one, otherwise rebuild it from the stored report and save it. */
async function downloadStored(reportId, btn) {
  busy(btn, true, 'Preparing…');
  try {
    const got = await call('getPdf', { reportId }, { timeout: 90000 });
    if (got.pdf) { downloadBytes(b64ToBytes(got.pdf), got.filename || reportId + '.pdf'); return; }
    const { report } = await call('getReport', { reportId });
    const bytes = await buildPdf(report);
    downloadBytes(bytes, pdfName(report));
    try { await call('savePdf', { reportId, pdf: bytesToB64(bytes) }, { timeout: 120000, retry: false }); } catch (e) { console.warn('[CRS] savePdf', e.message); }
  } catch (e) { toast(e.message, true); } finally { busy(btn, false); }
}
async function viewStored(reportId, btn) {
  busy(btn, true, 'Opening…');
  try {
    const { report } = await call('getReport', { reportId });
    modal(h('div', {}, summaryCard(report), h('div', { class: 'actions' }, h('button', { class: 'btn-primary', onclick: (e) => downloadStored(reportId, e.target) }, '⬇ Download PDF report'))));
  } catch (e) { toast(e.message, true); } finally { busy(btn, false); }
}
async function resend(reportId, btn) {
  busy(btn, true, 'Sending…');
  try { await call('resendEmail', { reportId }, { retry: false }); toast('Email sent.'); } catch (e) { toast(e.message, true); } finally { busy(btn, false); }
}

// ---------------------------------------------------------------- My Reports
function viewHead(eyebrow, title, text) { return h('div', { class: 'section-head' }, h('div', { class: 'section-eyebrow', text: eyebrow }), h('h2', { text: title }), h('p', { text: text })); }
function signInCard(msg) { return h('div', { class: 'gate' }, brandRow(), h('div', { class: 'icon', text: '🔒' }), h('h2', { text: 'Sign in' }), h('p', { text: msg }), h('button', { class: 'btn-google', html: GBTN + '<span>Sign in with Google</span>', onclick: doSignIn })); }
async function renderMyReports() {
  const v = $('#view-my-reports'); v.innerHTML = '';
  v.append(viewHead('Career Clinic • My Reports', 'My Reports', 'Every Career Readiness Score™ report generated with your Google account. Only you (and the My Career Company team) can see these.'));
  if (!S.user) { v.append(signInCard('Sign in to see your reports.')); return; }
  const box = h('div', {}, h('div', { class: 'gate', style: 'margin:10px auto' }, h('div', { class: 'spinner' }), h('p', { text: 'Loading your reports…' }))); v.append(box);
  try {
    const { reports } = await call('myReports'); S.myReports = reports;
    if (S.who) { S.who.myReports = reports.length; renderTabs(); }
    box.innerHTML = '';
    if (!reports.length) { box.append(h('div', { class: 'card empty' }, h('div', { class: 'icon', text: '📂' }), h('h3', { text: 'No reports yet' }), h('p', { text: 'Take the assessment to generate your first report.' }), h('div', { class: 'actions', style: 'justify-content:center' }, h('button', { class: 'btn-primary', onclick: () => { setView('diagnostic'); startFlow(); } }, 'Start your assessment →')))); return; }
    const tb = h('tbody');
    reports.forEach((r) => tb.append(h('tr', {}, h('td', { text: r.created }), h('td', { text: r.reportId }), h('td', { class: 'num', html: '<b>' + esc(r.crs) + '</b>' }), h('td', {}, bandChip(r.band)), h('td', { text: r.primary }),
      h('td', {}, h('div', { class: 'acts' }, h('button', { class: 'btn-secondary btn-sm', onclick: (e) => viewStored(r.reportId, e.target) }, 'View'), h('button', { class: 'btn-secondary btn-sm', onclick: (e) => downloadStored(r.reportId, e.target) }, '⬇ PDF'), h('button', { class: 'btn-ghost btn-sm', onclick: (e) => resend(r.reportId, e.target) }, '✉ Email me'))))));
    box.append(h('div', { class: 'tbl-wrap' }, h('table', { class: 'tbl' }, h('thead', {}, h('tr', {}, ['Date (IST)', 'Report ID', 'CRS', 'Band', 'Primary target', 'Actions'].map((x) => h('th', { text: x })))), tb)));
  } catch (e) { box.innerHTML = ''; box.append(h('div', { class: 'card empty' }, h('h3', { text: 'Could not load your reports' }), h('p', { text: e.message }))); }
}

// ---------------------------------------------------------------- Repository (co-founders)
const DIMS = Q.parts.map((p) => p.code);
const DIM_SHORT = { RP: 'Resume', CM: 'Comm.', BK: 'Business', GD: 'GD', CS: 'Case', PI: 'Interview', RR: 'Role' };
const csvCell = (v) => { let s = String(v === undefined || v === null ? '' : v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
function exportCsv(rows) {
  const head = ['Report ID', 'Created (IST)', 'Name', 'Email', 'College (assigned)', 'Institute (as typed)', 'Programme', 'Stage', 'Primary family', 'Secondary family', 'Target industries', 'Work experience', 'CRS', 'CRS (raw)', 'Band']
    .concat(Q.parts.map((p) => p.name)).concat(['Reliability', 'Minutes taken', 'PDF saved', 'Email status']);
  const lines = [head.map(csvCell).join(',')].concat(rows.map((r) => [r.reportId, r.created, r.name, r.email, r.college || '', r.institute, r.programme, r.stage, r.primary, r.secondary, r.industries, r.workex, r.crs, r.crsRaw, r.band]
    .concat(DIMS.map((k) => r.dims[k])).concat([r.reliability, r.minutes, r.hasPdf ? 'Y' : 'N', r.emailStatus]).map(csvCell).join(',')));
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob); const a = h('a', { href: url, download: 'CRS_reports_' + new Date().toISOString().slice(0, 10) + '.csv' }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000);
}
const cellColor = (v) => (v >= 75 ? '#7FD3A6' : v >= 60 ? '#D4AF7C' : v >= 45 ? '#E8A87C' : '#E78B8B');
const effCollege = (r) => (r.college ? r.college : (r.institute || 'Not provided'));
const isAssigned = (r) => !!r.college;
const avgOf = (rows, fn) => rows.reduce((a, r) => a + Number(fn(r) || 0), 0) / rows.length;
async function renderRepository(force) {
  const v = $('#view-repository'); v.innerHTML = '';
  if (!isAdmin()) { v.append(signInCard('This section is available to My Career Company co-founders only.')); return; }
  v.append(viewHead('Career Clinic • Institutional Archive', 'Report Repository & Archive', 'Every Career Readiness Score™ report, with responses and PDFs stored in support@mycareercompany.com’s Google Drive. Tick reports and assign the official college name, so the same college typed in different ways is averaged together.'),
    h('div', { class: 'prefill', style: 'margin-bottom:16px' }, h('span', { text: '🔒 Google Drive & Sheets (support@) linked' }), h('span', { text: '👥 Restricted to ' + ADMIN_EMAILS.length + ' co-founder accounts' })));
  const holder = h('div', {}, h('div', { class: 'gate', style: 'margin:10px auto' }, h('div', { class: 'spinner' }), h('p', { text: 'Loading reports…' }))); v.append(holder);
  try { if (force || !S.admin) S.admin = (await call('adminList')).reports; renderTabs(); } catch (e) { holder.innerHTML = ''; holder.append(h('div', { class: 'card empty' }, h('h3', { text: 'Could not load reports' }), h('p', { text: e.message }))); return; }
  holder.innerHTML = '';
  const all = S.admin;
  const selected = S.repoSel instanceof Set ? S.repoSel : (S.repoSel = new Set());
  Array.from(selected).forEach((id) => { if (!all.some((r) => r.reportId === id)) selected.delete(id); });
  const uniq = new Set(all.map((r) => String(r.email).toLowerCase())).size, avg = all.length ? avgOf(all, (r) => r.crsRaw).toFixed(1) : '–';
  const strong = all.filter((r) => Number(r.crs) >= 75).length, insts = new Set(all.map(effCollege)).size, unassigned = all.filter((r) => !isAssigned(r)).length;
  holder.append(h('div', { class: 'stats-row' }, [[all.length, 'Reports'], [uniq, 'Unique students'], [avg, 'Average CRS'], [strong, 'Strong or above (75+)'], [unassigned, 'College not yet assigned']].map(([n, l]) => h('div', { class: 'stat-card' }, h('div', { class: 'stat-num', text: String(n) }), h('div', { class: 'stat-label', text: l })))));
  const colleges = Array.from(new Set(all.map(effCollege))).sort((x, y) => x.localeCompare(y));
  const assignedNames = Array.from(new Set(all.filter(isAssigned).map((r) => r.college))).sort((x, y) => x.localeCompare(y));
  const fams = Array.from(new Set(all.map((r) => r.primary))).sort();
  const f = S.repoFilter || (S.repoFilter = { q: '', inst: '', band: '', fam: '', sort: 'new' });
  const search = h('input', { type: 'search', id: 'repoSearch', value: f.q, placeholder: 'Search name, email, report ID or college as typed…', oninput: (e) => { f.q = e.target.value.toLowerCase(); draw(); } });
  const sel = (opts, key, first) => h('select', { onchange: (e) => { f[key] = e.target.value; draw(); } }, h('option', { value: '', text: first }), opts.map((o) => h('option', { value: o[0], text: o[1], selected: f[key] === o[0] ? true : null })));
  const sortSel = h('select', { onchange: (e) => { f.sort = e.target.value; draw(); } }, [['new', 'Newest first'], ['old', 'Oldest first'], ['high', 'Highest CRS'], ['low', 'Lowest CRS']].map(([v2, l]) => h('option', { value: v2, text: l, selected: f.sort === v2 ? true : null })));
  let filtered = all;
  holder.append(h('div', { class: 'toolbar' }, search,
    sel([['__unassigned', 'Unassigned only']].concat(colleges.map((c) => [c, c])), 'inst', 'All colleges'),
    sel([['PLACEMENT READY', 'Placement ready'], ['STRONG', 'Strong'], ['MODERATE', 'Moderate'], ['NEEDS WORK', 'Needs work']], 'band', 'All bands'),
    sel(fams.map((x) => [x, x]), 'fam', 'All primary families'), sortSel,
    h('button', { class: 'btn-secondary btn-sm', onclick: () => exportCsv(filtered) }, '📥 Export CSV'), h('button', { class: 'btn-ghost btn-sm', onclick: () => renderRepository(true) }, '🔄 Refresh')));
  // selection panel: live averages + assign college
  const selBox = h('div', { class: 'card', id: 'selPanel', style: 'margin-bottom:14px' });
  const list = h('datalist', { id: 'collegeNames' }, assignedNames.map((n) => h('option', { value: n })));
  const nameIn = h('input', { type: 'text', id: 'collegeName', list: 'collegeNames', maxlength: '120', placeholder: 'Official college name, e.g. BVIMSR, Navi Mumbai' });
  holder.append(list, selBox);
  const tableBox = h('div', {}); const cohortBox = h('div', { class: 'section' }); holder.append(tableBox, cohortBox);
  async function assign(name) {
    const ids = Array.from(selected);
    if (!ids.length) { toast('Tick at least one report first.', true); return; }
    if (name !== '' && !name.trim()) { toast('Type the college name.', true); return; }
    const btn = name ? $('#btnAssignCollege') : $('#btnClearCollege'); busy(btn, true, 'Saving…');
    try {
      const out = await call('adminSetCollege', { reportIds: ids, college: name.trim() }, { retry: false });
      all.forEach((r) => { if (selected.has(r.reportId)) r.college = out.college; });
      toast(name ? 'College set to “' + out.college + '” for ' + out.updated + ' report(s).' : 'Assigned college cleared for ' + out.updated + ' report(s).');
      selected.clear(); renderRepository(false);
    } catch (e) { toast(e.message, true); busy(btn, false); }
  }
  function drawSel() {
    selBox.innerHTML = '';
    const rows = all.filter((r) => selected.has(r.reportId));
    if (!rows.length) {
      selBox.append(h('div', { class: 'section-eyebrow', text: 'Group reports into one college' }),
        h('p', { text: 'Tick the reports that belong to the same college (tip: search “bvim” and use the tick-all box in the table header), type the official name and click Assign. The college average and Institute analytics below then use your name instead of what each student typed.' }));
      return;
    }
    const typed = Array.from(new Set(rows.map((r) => r.institute || 'Not provided')));
    selBox.append(h('div', { class: 'section-eyebrow', text: rows.length + ' report' + (rows.length > 1 ? 's' : '') + ' selected · live averages' }),
      h('div', { class: 'stats-row', style: 'margin:10px 0' }, [[rows.length, 'Selected'], [new Set(rows.map((r) => String(r.email).toLowerCase())).size, 'Students'], [avgOf(rows, (r) => r.crsRaw).toFixed(1), 'Average CRS'],
        [Math.round(rows.filter((r) => Number(r.crs) >= 75).length / rows.length * 100) + '%', 'Strong+ share'], [typed.length, 'Different spellings']].map(([n, l]) => h('div', { class: 'stat-card' }, h('div', { class: 'stat-num', text: String(n) }), h('div', { class: 'stat-label', text: l })))),
      h('div', { class: 'cohort-bars', style: 'max-width:520px' }, DIMS.map((d2) => { const val = avgOf(rows, (r) => r.dims[d2]); return h('span', { title: DIM_SHORT[d2] + ' ' + val.toFixed(1), style: 'background:' + cellColor(val), text: DIM_SHORT[d2] + ' ' + Math.round(val) }); })),
      h('p', { class: 'hero-note', text: 'Typed by students: ' + typed.join(' · ') }),
      h('div', { class: 'toolbar', style: 'margin:12px 0 0' }, nameIn,
        h('button', { class: 'btn-primary btn-sm', id: 'btnAssignCollege', onclick: () => assign(nameIn.value || ' ') }, '🏛️ Assign college to selected'),
        h('button', { class: 'btn-ghost btn-sm', id: 'btnClearCollege', onclick: () => { if (confirm('Remove the assigned college from the selected reports?')) assign(''); } }, 'Clear assignment'),
        h('button', { class: 'btn-secondary btn-sm', id: 'btnInstReport', onclick: () => openInstitutionModal(rows) }, '📊 Generate institutional report'),
        h('button', { class: 'btn-ghost btn-sm', onclick: () => { selected.clear(); draw(); } }, 'Clear selection')));
  }
  function draw() {
    filtered = all.filter((r) => (!f.q || [r.name, r.email, r.reportId, r.institute, r.college].join(' ').toLowerCase().includes(f.q))
      && (!f.inst || (f.inst === '__unassigned' ? !isAssigned(r) : effCollege(r) === f.inst)) && (!f.band || r.band === f.band) && (!f.fam || r.primary === f.fam));
    const srt = { new: (a, b) => String(b.createdIso).localeCompare(String(a.createdIso)), old: (a, b) => String(a.createdIso).localeCompare(String(b.createdIso)), high: (a, b) => b.crsRaw - a.crsRaw, low: (a, b) => a.crsRaw - b.crsRaw }[f.sort];
    filtered = filtered.slice().sort(srt);
    tableBox.innerHTML = '';
    if (!filtered.length) { tableBox.append(h('div', { class: 'card empty' }, h('div', { class: 'icon', text: '📂' }), h('h3', { text: 'No reports found' }), h('p', { text: all.length ? 'No reports match your filters.' : 'Reports appear here as soon as students submit.' }))); }
    else {
      const allOn = filtered.every((r) => selected.has(r.reportId));
      const headBox = h('input', { type: 'checkbox', id: 'selAll', 'aria-label': 'Select all reports shown', checked: allOn ? true : null, onchange: (e) => { filtered.forEach((r) => { if (e.target.checked) selected.add(r.reportId); else selected.delete(r.reportId); }); draw(); } });
      const tb = h('tbody');
      filtered.forEach((r) => tb.append(h('tr', { style: selected.has(r.reportId) ? 'background:rgba(212,175,124,0.08)' : null },
        h('td', {}, h('input', { type: 'checkbox', class: 'rowSel', 'data-id': r.reportId, 'aria-label': 'Select report ' + r.reportId, checked: selected.has(r.reportId) ? true : null, onchange: (e) => { if (e.target.checked) selected.add(r.reportId); else selected.delete(r.reportId); draw(); } })),
        h('td', { text: r.created }), h('td', { html: '<b>' + esc(r.name) + '</b><br><span style="font-size:11.5px">' + esc(r.email) + '</span>' }),
        h('td', { style: 'min-width:190px', html: isAssigned(r) ? '<b>🏛️ ' + esc(r.college) + '</b>' + ((r.institute || '') !== r.college ? '<br><span style="font-size:11.5px">typed: ' + esc(r.institute || '–') + '</span>' : '')
          : esc(r.institute || '–') + '<br><span class="chip chip-needs" style="font-size:9.5px;padding:1px 7px">not assigned</span>' }),
        h('td', { text: r.primary }), h('td', { class: 'num', html: '<b>' + esc(r.crs) + '</b>' }), h('td', {}, bandChip(r.band)), h('td', { class: 'num', text: Math.round(r.dims.PI) }), h('td', { class: 'num', text: Math.round(r.dims.RR) }), h('td', { text: r.reliability }),
        h('td', { text: (r.hasPdf ? 'PDF ✓' : 'PDF –') + ' · ' + r.emailStatus }),
        h('td', {}, h('div', { class: 'acts' }, h('button', { class: 'btn-secondary btn-sm', onclick: (e) => viewStored(r.reportId, e.target) }, 'View'), h('button', { class: 'btn-secondary btn-sm', onclick: (e) => downloadStored(r.reportId, e.target) }, 'PDF'),
          h('button', { class: 'btn-ghost btn-sm', onclick: (e) => resend(r.reportId, e.target) }, 'Email'), h('button', { class: 'btn-danger btn-sm', onclick: () => confirmDelete(r) }, 'Delete'))))));
      tableBox.append(h('div', { class: 'tbl-wrap' }, h('table', { class: 'tbl' }, h('thead', {}, h('tr', {}, h('th', {}, headBox), ['Date (IST)', 'Student', 'College', 'Primary', 'CRS', 'Band', 'PI', 'RR', 'Reliability', 'PDF · email', 'Actions'].map((x) => h('th', { class: ['CRS', 'PI', 'RR'].includes(x) ? 'num' : null, text: x })))), tb)));
    }
    drawSel();
    cohortBox.innerHTML = '';
    const groups = {}; filtered.forEach((r) => { const k = (isAssigned(r) ? '1|' : '0|') + effCollege(r); (groups[k] = groups[k] || []).push(r); });
    const keys = Object.keys(groups).sort((a, b) => (b.charAt(0) - a.charAt(0)) || (groups[b].length - groups[a].length));
    if (!keys.length) return;
    const tb2 = h('tbody');
    keys.forEach((k) => { const g = groups[k], assigned = k.charAt(0) === '1', name = k.slice(2);
      tb2.append(h('tr', {}, h('td', { html: assigned ? '<b>🏛️ ' + esc(name) + '</b>' : esc(name) + '<br><span style="font-size:11px">as typed by student · not assigned</span>' }), h('td', { class: 'num', text: g.length }), h('td', { class: 'num', html: '<b>' + avgOf(g, (r) => r.crsRaw).toFixed(1) + '</b>' }),
        h('td', { class: 'num', text: Math.round(g.filter((r) => Number(r.crs) >= 75).length / g.length * 100) + '%' }),
        h('td', {}, h('div', { class: 'cohort-bars' }, DIMS.map((d2) => { const val = avgOf(g, (r) => r.dims[d2]); return h('span', { title: DIM_SHORT[d2] + ' ' + val.toFixed(1), style: 'background:' + cellColor(val), text: Math.round(val) }); }))))); });
    cohortBox.append(h('div', { class: 'section-head' }, h('div', { class: 'section-eyebrow', text: 'Cohort intelligence' }), h('h2', { style: 'font-size:20px', text: '🎓 Institute analytics' }), h('p', { text: 'College averages for the reports shown above. 🏛️ rows use the college name you assigned; other rows still use what students typed, so assign them to merge spellings. Dimension order: ' + DIMS.map((d2) => DIM_SHORT[d2]).join(' · ') + '.' })),
      h('div', { class: 'tbl-wrap' }, h('table', { class: 'tbl', id: 'cohortTable' }, h('thead', {}, h('tr', {}, ['College', 'Reports', 'Avg CRS', 'Strong+ share', 'Average by dimension'].map((x) => h('th', { class: ['Reports', 'Avg CRS', 'Strong+ share'].includes(x) ? 'num' : null, text: x })))), tb2)));
  }
  draw();
}
// ---------------------------------------------------------------- institutional report (co-founders)
function topOf(arr) { const c = {}; arr.forEach((x) => { if (x) c[x] = (c[x] || 0) + 1; }); return Object.keys(c).sort((a, b) => c[b] - c[a] || a.localeCompare(b))[0] || ''; }
function latestPerStudent(rows) {
  const m = {};
  rows.forEach((r) => { const k = String(r.email).toLowerCase(); if (!m[k] || String(r.createdIso) > String(m[k].createdIso)) m[k] = r; });
  return rows.filter((r) => m[String(r.email).toLowerCase()] === r);
}
function istYmd() { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); }
function istLong() { return new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date()); }
function openInstitutionModal(rows) {
  if (!rows.length) { toast('Tick at least one report first.', true); return; }
  const unique = latestPerStudent(rows), dups = rows.length - unique.length;
  const institution = topOf(rows.map(effCollege));
  const cohortGuess = [topOf(rows.map((r) => r.programme)), topOf(rows.map((r) => r.stage))].filter(Boolean).join(' · ');
  const fInst = h('input', { type: 'text', id: 'instName', maxlength: '120', value: institution });
  const fCohort = h('input', { type: 'text', id: 'instCohort', maxlength: '120', value: cohortGuess, placeholder: 'e.g. PGDM 2025–27 · final placements' });
  const fFor = h('input', { type: 'text', id: 'instFor', maxlength: '120', value: institution });
  const fDedupe = h('input', { type: 'checkbox', id: 'instDedupe', checked: dups ? true : null, disabled: dups ? null : true });
  const countLine = h('p', { class: 'hero-note' });
  const setCount = () => { const nUse = fDedupe.checked ? unique.length : rows.length; countLine.textContent = nUse + ' report' + (nUse === 1 ? '' : 's') + ' will be included' + (nUse < 10 ? '. Small selection: results for fewer than 10 students are indicative only.' : '.'); };
  fDedupe.addEventListener('change', setCount); setCount();
  const status = h('div', { class: 'pdf-status', id: 'instStatus', hidden: true }, h('span', { class: 'dot' }), h('span', { class: 'msg' }));
  const setSt = (kind, msg) => { status.hidden = false; status.className = 'pdf-status ' + (kind || ''); status.querySelector('.msg').textContent = msg; };
  let lastPdf = null, lastName = '';
  const again = h('button', { class: 'btn-ghost btn-sm', hidden: true, onclick: () => { if (lastPdf) downloadBytes(lastPdf, lastName); } }, '⬇ Download again');
  const go = h('button', { class: 'btn-primary', id: 'btnInstGenerate', onclick: async () => {
    const instName = fInst.value.trim(); if (!instName) { toast('Type the institution name.', true); return; }
    const use = fDedupe.checked ? unique : rows;
    busy(go, true, 'Generating…');
    try {
      const ids = use.map((r) => r.reportId), items = [], missing = [];
      for (let i = 0; i < ids.length; i += 15) {
        const chunk = ids.slice(i, i + 15);
        setSt('', 'Loading reports ' + Math.min(i + 15, ids.length) + ' of ' + ids.length + '…');
        try {
          const got = await call('adminGetReports', { reportIds: chunk }, { timeout: 120000 });
          got.reports.forEach((x) => items.push({ report: x.report, share: x.share }));
          missing.push(...got.missing);
        } catch (chunkErr) {
          // If one report in the batch has a corrupt/empty Drive JSON file, fall back per-report so valid reports still build
          for (let j = 0; j < chunk.length; j++) {
            setSt('', 'Checking report ' + (i + j + 1) + ' of ' + ids.length + '…');
            try {
              const one = await call('adminGetReports', { reportIds: [chunk[j]] }, { timeout: 60000 });
              one.reports.forEach((x) => items.push({ report: x.report, share: x.share }));
              missing.push(...one.missing);
            } catch (singleErr) {
              console.warn('[CRS] skipping unreadable report', chunk[j], singleErr && singleErr.message);
              missing.push(chunk[j]);
            }
          }
        }
      }
      if (!items.length) throw new Error('None of the selected reports could be loaded.');
      setSt('', 'Building the institutional report…');
      const [PDFLib, assets, instMod, instPdf] = await Promise.all([loadPdfLib(), import('./crs-assets.js?v=1.2'), import('./crs-institution.js?v=1.2'), import('./crs-institution-pdf.js?v=1.2')]);
      const ymd = istYmd();
      const meta = { institution: instName, cohort: fCohort.value.trim() || '\u2013', preparedFor: fFor.value.trim() || instName, preparedBy: 'My Career Company',
        reportId: 'CRS-INST-' + ymd.replace(/-/g, '') + '-' + Math.random().toString(16).slice(2, 8).toUpperCase(), dateLabel: istLong() };
      const data = instMod.buildInstitution(items, meta);
      const bytes = await instPdf.buildInstitutionPdf(data, PDFLib, assets.CRS_ASSETS, {});
      lastPdf = bytes; lastName = 'CRS_Institutional_Report_' + (instName.replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 50) || 'Institution') + '_' + ymd + '.pdf';
      downloadBytes(bytes, lastName); again.hidden = false;
      setSt('', 'Downloaded. Saving a copy to Google Drive…');
      await call('adminSaveInstitutionPdf', { pdf: bytesToB64(bytes), filename: lastName, institution: instName, count: items.length }, { timeout: 120000, retry: false });
      setSt('ok', 'Done: ' + items.length + ' reports included. Downloaded, and a copy is saved in Google Drive (MCC Career Readiness Score › Institutional reports (PDF)).' + (missing.length ? ' ' + missing.length + ' report(s) could not be found and were left out.' : ''));
    } catch (e) { setSt('err', (lastPdf ? 'Downloaded, but the Drive copy failed: ' : 'Could not generate the report: ') + e.message); }
    finally { busy(go, false); }
  } }, '📊 Generate and download PDF');
  modal(h('div', {}, h('div', { class: 'section-eyebrow', text: 'Institutional report' }), h('h2', { style: 'font-size:22px;margin-bottom:6px', text: 'Generate institutional report' }),
    h('p', { style: 'margin-bottom:14px;color:var(--color-text-secondary);font-size:13.5px', text: rows.length + ' report' + (rows.length === 1 ? '' : 's') + ' ticked, from ' + unique.length + ' student' + (unique.length === 1 ? '' : 's') + '. The report combines exactly these reports. Students are listed by name only if they agreed to share their results with their institute.' }),
    h('div', { class: 'field' }, h('label', { text: 'Institution name (cover and headers)' }), fInst),
    h('div', { class: 'field' }, h('label', { text: 'Cohort (for example: PGDM 2025–27 · final placements)' }), fCohort),
    h('div', { class: 'field' }, h('label', { text: 'Prepared for' }), fFor),
    h('label', { class: 'opt', style: 'margin-bottom:8px' }, fDedupe, h('span', { text: dups ? 'Use only the latest report for each student (' + dups + ' earlier report' + (dups === 1 ? '' : 's') + ' from the same students will be left out)' : 'Each student has one report in this selection' })),
    countLine, h('div', { class: 'actions' }, go, again), status), { wide: false });
}

function confirmDelete(r) {
  const inp = h('input', { type: 'text', placeholder: 'Type DELETE to confirm' });
  const btn = h('button', { class: 'btn-danger', onclick: async () => {
    if (inp.value.trim() !== 'DELETE') { toast('Type DELETE to confirm.', true); return; }
    busy(btn, true, 'Deleting…');
    try { await call('adminDelete', { reportId: r.reportId }, { retry: false }); close(); toast('Report deleted (files moved to Drive bin).'); S.admin = null; renderRepository(true); } catch (e) { toast(e.message, true); busy(btn, false); }
  } }, 'Delete report');
  const close = modal(h('div', {}, h('h2', { text: 'Delete this report?' }), h('p', { style: 'margin:10px 0', html: '<b>' + esc(r.name) + '</b> (' + esc(r.email) + ') · ' + esc(r.reportId) + '. The student will no longer see it. Its Drive files move to the bin (recoverable for 30 days).' }), inp, h('div', { class: 'actions' }, btn)), { wide: false });
}

// ---------------------------------------------------------------- Access (co-founders)
async function renderAccess(force) {
  const v = $('#view-access'); v.innerHTML = '';
  if (!isAdmin()) { v.append(signInCard('This section is available to My Career Company co-founders only.')); return; }
  v.append(viewHead('Administrative Console • Access Controller', 'Access Management & Institute Pre-fill', 'The Career Readiness Score™ is open to every student by default. Use grants to pre-fill a college’s institute and programme (for example the domain @spjimr.org), to send invitation emails, or to limit access if you switch to Restricted mode. Co-founders keep permanent access.'));
  const holder = h('div', {}, h('div', { class: 'gate', style: 'margin:10px auto' }, h('div', { class: 'spinner' }), h('p', { text: 'Loading access list…' }))); v.append(holder);
  try { if (force || !S.access) S.access = await call('accessList'); renderTabs(); } catch (e) { holder.innerHTML = ''; holder.append(h('div', { class: 'card empty' }, h('h3', { text: 'Could not load access' }), h('p', { text: e.message }))); return; }
  holder.innerHTML = '';
  const A = S.access, active = A.entries.filter((e) => e.status === 'active');
  const setMode = async (mode) => { try { await call('accessMode', { mode }, { retry: false }); toast(mode === 'open' ? 'Open mode: any signed-in Google account can take the assessment.' : 'Restricted mode: only granted accounts and domains.'); renderAccess(true); } catch (e) { toast(e.message, true); } };
  holder.append(h('div', { class: 'stats-row' }, [[active.length + A.admins.length, 'Total permitted entries'], [A.admins.length, 'Co-founders (admin)'], [active.filter((e) => e.type === 'email').length, 'Granted emails'], [active.filter((e) => e.type === 'domain').length, 'Granted domains'], [A.mode === 'open' ? 'Open' : 'Restricted', 'Access mode']].map(([n, l]) => h('div', { class: 'stat-card' }, h('div', { class: 'stat-num', text: String(n) }), h('div', { class: 'stat-label', text: l })))));
  holder.append(h('div', { class: 'card', style: 'margin-bottom:16px' }, h('h3', { text: 'Access mode' }), h('p', { text: 'Open (default): anyone can take the assessment and sign in free with any Google account to see their own report. Restricted: only the emails and domains below (plus co-founders). In both modes, a grant pre-fills the institute and programme on that student’s report.' }),
    h('div', { class: 'mode-toggle', style: 'margin-top:12px' }, h('button', { class: A.mode !== 'open' ? 'on' : '', onclick: () => setMode('restricted') }, '🔒 Restricted'), h('button', { class: A.mode === 'open' ? 'on' : '', onclick: () => { if (confirm('Open the assessment to ANY signed-in Google account?')) setMode('open'); } }, '🌐 Open to all'))));
  const fWho = h('input', { type: 'text', id: 'grantWho', placeholder: 'student@college.edu  or  @college.edu' }), fName = h('input', { type: 'text', placeholder: 'Optional' }), fInst = h('input', { type: 'text', placeholder: 'e.g. SPJIMR, Mumbai' }), fProg = h('input', { type: 'text', placeholder: 'e.g. PGDM' });
  const fInv = h('input', { type: 'checkbox', checked: true });
  const grantBtn = h('button', { class: 'btn-primary', id: 'btnGrant', onclick: async () => {
    const who = fWho.value.trim(); if (!who) { toast('Enter an email or @domain.', true); return; }
    busy(grantBtn, true, 'Granting…');
    try { const r = await call('accessGrant', { entries: [{ who, name: fName.value, institute: fInst.value, programme: fProg.value }], sendInvite: fInv.checked }, { retry: false });
      if (r.skipped.length) toast('Not a valid email or @domain: ' + r.skipped.join(', '), true); else toast('Access granted' + (r.invited ? ' and invitation emailed from ' + SUPPORT_EMAIL : '') + '.');
      renderAccess(true);
    } catch (e) { toast(e.message, true); busy(grantBtn, false); }
  } }, '✉️ Grant access & send invitation');
  const bulk = h('textarea', { rows: '6', placeholder: 'One per line:  email or @domain, name, institute, programme\nasha@iimx.ac.in, Asha Rao, IIM X, PGP\n@spjimr.org, , SPJIMR Mumbai, PGDM' });
  const bulkBtn = h('button', { class: 'btn-secondary', onclick: async () => {
    const entries = bulk.value.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => { const [who, name, institute, programme] = l.split(',').map((x) => (x || '').trim()); return { who, name, institute, programme }; });
    if (!entries.length) { toast('Paste at least one line.', true); return; }
    busy(bulkBtn, true, 'Granting…');
    try { const r = await call('accessGrant', { entries, sendInvite: fInv.checked }, { retry: false }); toast(r.granted + ' added, ' + r.updated + ' updated, ' + r.invited + ' invited' + (r.skipped.length ? ', ' + r.skipped.length + ' skipped' : '') + '.'); renderAccess(true); }
    catch (e) { toast(e.message, true); busy(bulkBtn, false); }
  } }, 'Grant all');
  holder.append(h('div', { class: 'grid grid-2' },
    h('div', { class: 'card' }, h('h3', { text: '➕ Grant access to a student or an institute' }), h('p', { text: 'An invitation email with the portal link is sent from ' + SUPPORT_EMAIL + ' (emails only, not domains).' }),
      h('div', { class: 'field', style: 'margin-top:12px' }, h('label', { text: 'Email address or @domain *' }), fWho), h('div', { class: 'field' }, h('label', { text: 'Full name' }), fName),
      h('div', { class: 'codes', style: 'grid-template-columns:1fr 1fr' }, h('div', { class: 'field' }, h('label', { text: 'Institute (pre-fills the report)' }), fInst), h('div', { class: 'field' }, h('label', { text: 'Programme' }), fProg)),
      h('label', { class: 'opt', style: 'margin-bottom:12px' }, fInv, h('span', { text: 'Send invitation email' })), grantBtn),
    h('div', { class: 'card' }, h('h3', { text: '📋 Bulk grant' }), h('p', { text: 'Paste a list from Excel or a CSV (one entry per line). The invitation setting on the left applies.' }), h('div', { class: 'field', style: 'margin-top:12px' }, bulk), bulkBtn)));
  const tb = h('tbody');
  A.admins.forEach((em) => tb.append(h('tr', {}, h('td', { html: '<b>' + esc(em) + '</b>' }), h('td', { text: 'email' }), h('td', { html: '<span class="chip chip-strong">Co-founder · admin</span>' }), h('td', { text: '–' }), h('td', { text: '–' }), h('td', { text: 'Permanent' }), h('td', { text: '–' }))));
  A.entries.forEach((e) => tb.append(h('tr', {}, h('td', { html: '<b>' + esc(e.who) + '</b>' + (e.name ? '<br><span style="font-size:11.5px">' + esc(e.name) + '</span>' : '') }), h('td', { text: e.type }),
    h('td', { html: e.status === 'active' ? '<span class="chip chip-developing">Active</span>' : '<span class="chip chip-gap">Revoked</span>' }), h('td', { text: e.institute || '–' }), h('td', { text: e.programme || '–' }),
    h('td', { text: (e.grantedOn || '') + (e.grantedBy ? ' · ' + e.grantedBy : '') + (e.invites ? ' · ' + e.invites + ' invite(s)' : '') }),
    h('td', {}, e.status === 'active'
      ? h('button', { class: 'btn-danger btn-sm', onclick: async (ev) => { if (!confirm('Revoke access for ' + e.who + '?')) return; busy(ev.target, true, '…'); try { await call('accessRevoke', { who: e.who }, { retry: false }); toast('Access revoked.'); renderAccess(true); } catch (er) { toast(er.message, true); busy(ev.target, false); } } }, 'Revoke')
      : h('button', { class: 'btn-ghost btn-sm', onclick: async (ev) => { busy(ev.target, true, '…'); try { await call('accessGrant', { entries: [{ who: e.who, name: e.name, institute: e.institute, programme: e.programme }], sendInvite: false }, { retry: false }); toast('Access restored.'); renderAccess(true); } catch (er) { toast(er.message, true); busy(ev.target, false); } } }, 'Restore')))));
  holder.append(h('div', { class: 'section' }, h('div', { class: 'section-head' }, h('h2', { style: 'font-size:20px', text: 'Authorised accounts and domains (' + (A.entries.length + A.admins.length) + ')' })),
    h('div', { class: 'tbl-wrap' }, h('table', { class: 'tbl' }, h('thead', {}, h('tr', {}, ['Account / domain', 'Type', 'Role & status', 'Institute', 'Programme', 'Granted', 'Actions'].map((x) => h('th', { text: x })))), tb))));
  const auditBox = h('div', {});
  holder.append(h('div', { class: 'section' }, h('button', { class: 'btn-ghost', onclick: async (ev) => {
    busy(ev.target, true, 'Loading…');
    try { const { entries } = await call('auditList'); auditBox.innerHTML = ''; const t2 = h('tbody'); entries.forEach((x) => t2.append(h('tr', {}, h('td', { text: x.at }), h('td', { text: x.actor }), h('td', { text: x.action }), h('td', { text: x.target }), h('td', { text: x.details }))));
      auditBox.append(h('div', { class: 'tbl-wrap', style: 'margin-top:12px' }, h('table', { class: 'tbl' }, h('thead', {}, h('tr', {}, ['When (IST)', 'By', 'Action', 'Target', 'Details'].map((x) => h('th', { text: x })))), t2))); }
    catch (e) { toast(e.message, true); } finally { busy(ev.target, false); }
  } }, '🧾 Show activity log'), auditBox));
}

// ---------------------------------------------------------------- boot
function boot() {
  renderLanding();
  $$('.nav-tab').forEach((t) => t.addEventListener('click', () => setView(t.dataset.view)));
  ['#btnStart', '#btnStart2'].forEach((id) => $(id).addEventListener('click', () => { startFlow(); window.scrollTo({ top: 0 }); }));
  $('#btnSignInTop').addEventListener('click', doSignIn);
  window.addEventListener('hashchange', () => setView(viewFromHash(), false));
  setView(viewFromHash(), false);
  window.addEventListener('beforeunload', (e) => { if (S.draft && !$('#wizard').hidden) { e.preventDefault(); e.returnValue = ''; } });
  console.log('[CRS] portal ' + PORTAL_VERSION);
  initAuth(onAuth).catch((e) => { console.error(e); toast('Sign-in could not start: ' + e.message, true); });
}
boot();
