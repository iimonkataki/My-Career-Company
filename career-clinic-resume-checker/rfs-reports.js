/* =====================================================================================================
 * rfs-reports.js · My Career Company · Resume Fit Score v4.4 (browser)
 *  1. Report gate: anyone can use the portal; when "Run Diagnostic" scores a resume, people without access
 *     are asked to sign in with Google or leave an email. Their report is saved and unlocks once access is
 *     approved. People with access see the report straight away (unchanged).
 *  2. "My Reports" tab (only for people with access): every report generated with their email.
 *  3. Access tab (co-founders): "Waiting for access" list with a one-click "Grant access".
 *  4. v4.2 check limits: 2 checks per email (co-founders unlimited). The 3rd attempt shows a
 *     "Request more checks" dialog; co-founders add checks from the Access tab.
 *  5. v4.3: access is granted ONLY by a co-founder from the Access tab (never automatically). The Access tab shows
 *     whether emails go out from support@mycareercompany.com, and lists anyone who has access without a co-founder
 *     having granted it, with a Revoke button.
 *  6. v4.4: one-time UPI payment (₹100 = access for 2 checks). After "Generate diagnostic report", the pop-up offers
 *     Google sign-in, or a payment form (email, name, UPI transaction ID, screenshot) next to the UPI QR code.
 *     Co-founders see the payment details and screenshot under Access → Waiting for access, and grant or reject.
 * Needs: auth-guard.js v4.1 (window.AuthGuard), rfs-client.js (window.RFSClient, window.RFSv3Bridge),
 *        and script.js exposing window.RFSShowStoredReport(report) (see RFS_v4.1_UPDATE.md).
 * Load order in index.html: … rfs-client.js → rfs-reports.js → script.js
 * ===================================================================================================== */
(function () {
  'use strict';
  var doc = document;
  var S = { guestEmail: '', wrapped: false, myReportsLoaded: false };
  /* ---------------------------------------------------------------- v4.4 payment settings (change here only) */
  // The QR code below encodes exactly PAY.LINK. If the UPI ID or amount changes, the QR must be regenerated (see the update guide).
  var PAY = {
    UPI_ID: "ibontkataki@oksbi",
    PAYEE_NAME: "My Career Company",
    PRICE: 100,
    CHECKS: 2,
    LINK: "upi://pay?pa=ibontkataki@oksbi&pn=My%20Career%20Company&am=100.00&cu=INR&tn=Resume%20Fit%20Score%20access",
    QR_SVG: "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 49 49\" shape-rendering=\"crispEdges\"><rect width=\"49\" height=\"49\" fill=\"#fff\"/><path fill=\"#000\" d=\"M4 4h7v1h-7zM13 4h1v1h-1zM18 4h2v1h-2zM22 4h4v1h-4zM27 4h4v1h-4zM32 4h1v1h-1zM34 4h2v1h-2zM38 4h7v1h-7zM4 5h1v1h-1zM10 5h1v1h-1zM18 5h5v1h-5zM25 5h1v1h-1zM28 5h5v1h-5zM38 5h1v1h-1zM44 5h1v1h-1zM4 6h1v1h-1zM6 6h3v1h-3zM10 6h1v1h-1zM12 6h2v1h-2zM18 6h1v1h-1zM23 6h1v1h-1zM25 6h1v1h-1zM27 6h2v1h-2zM30 6h1v1h-1zM38 6h1v1h-1zM40 6h3v1h-3zM44 6h1v1h-1zM4 7h1v1h-1zM6 7h3v1h-3zM10 7h1v1h-1zM12 7h3v1h-3zM18 7h1v1h-1zM20 7h2v1h-2zM26 7h1v1h-1zM28 7h4v1h-4zM33 7h2v1h-2zM36 7h1v1h-1zM38 7h1v1h-1zM40 7h3v1h-3zM44 7h1v1h-1zM4 8h1v1h-1zM6 8h3v1h-3zM10 8h1v1h-1zM12 8h1v1h-1zM14 8h1v1h-1zM16 8h1v1h-1zM18 8h2v1h-2zM21 8h1v1h-1zM23 8h2v1h-2zM27 8h4v1h-4zM32 8h2v1h-2zM35 8h2v1h-2zM38 8h1v1h-1zM40 8h3v1h-3zM44 8h1v1h-1zM4 9h1v1h-1zM10 9h1v1h-1zM12 9h2v1h-2zM15 9h1v1h-1zM17 9h2v1h-2zM22 9h1v1h-1zM24 9h1v1h-1zM28 9h1v1h-1zM31 9h2v1h-2zM34 9h1v1h-1zM36 9h1v1h-1zM38 9h1v1h-1zM44 9h1v1h-1zM4 10h7v1h-7zM12 10h1v1h-1zM14 10h1v1h-1zM16 10h1v1h-1zM18 10h1v1h-1zM20 10h1v1h-1zM22 10h1v1h-1zM24 10h1v1h-1zM26 10h1v1h-1zM28 10h1v1h-1zM30 10h1v1h-1zM32 10h1v1h-1zM34 10h1v1h-1zM36 10h1v1h-1zM38 10h7v1h-7zM12 11h1v1h-1zM15 11h1v1h-1zM17 11h1v1h-1zM20 11h1v1h-1zM23 11h6v1h-6zM30 11h1v1h-1zM36 11h1v1h-1zM4 12h1v1h-1zM6 12h5v1h-5zM13 12h1v1h-1zM17 12h2v1h-2zM23 12h1v1h-1zM26 12h1v1h-1zM28 12h4v1h-4zM33 12h4v1h-4zM38 12h5v1h-5zM4 13h1v1h-1zM8 13h1v1h-1zM11 13h2v1h-2zM14 13h3v1h-3zM18 13h1v1h-1zM21 13h5v1h-5zM27 13h1v1h-1zM32 13h2v1h-2zM35 13h2v1h-2zM38 13h1v1h-1zM40 13h2v1h-2zM43 13h2v1h-2zM4 14h1v1h-1zM7 14h1v1h-1zM9 14h2v1h-2zM13 14h1v1h-1zM15 14h1v1h-1zM24 14h3v1h-3zM28 14h1v1h-1zM31 14h2v1h-2zM34 14h1v1h-1zM36 14h2v1h-2zM39 14h3v1h-3zM5 15h1v1h-1zM8 15h2v1h-2zM11 15h2v1h-2zM15 15h1v1h-1zM17 15h1v1h-1zM23 15h1v1h-1zM25 15h2v1h-2zM30 15h3v1h-3zM37 15h1v1h-1zM39 15h1v1h-1zM41 15h1v1h-1zM4 16h1v1h-1zM6 16h1v1h-1zM8 16h1v1h-1zM10 16h2v1h-2zM13 16h2v1h-2zM17 16h1v1h-1zM19 16h1v1h-1zM21 16h1v1h-1zM23 16h2v1h-2zM29 16h2v1h-2zM33 16h2v1h-2zM39 16h1v1h-1zM41 16h2v1h-2zM44 16h1v1h-1zM4 17h1v1h-1zM6 17h1v1h-1zM8 17h1v1h-1zM11 17h3v1h-3zM15 17h1v1h-1zM18 17h2v1h-2zM23 17h6v1h-6zM30 17h1v1h-1zM32 17h4v1h-4zM37 17h1v1h-1zM39 17h2v1h-2zM44 17h1v1h-1zM4 18h1v1h-1zM6 18h1v1h-1zM8 18h1v1h-1zM10 18h1v1h-1zM13 18h2v1h-2zM17 18h1v1h-1zM19 18h2v1h-2zM24 18h1v1h-1zM26 18h1v1h-1zM28 18h1v1h-1zM30 18h4v1h-4zM38 18h1v1h-1zM41 18h2v1h-2zM7 19h3v1h-3zM13 19h1v1h-1zM15 19h2v1h-2zM24 19h2v1h-2zM27 19h2v1h-2zM30 19h1v1h-1zM34 19h1v1h-1zM36 19h1v1h-1zM38 19h4v1h-4zM43 19h2v1h-2zM4 20h4v1h-4zM9 20h2v1h-2zM12 20h2v1h-2zM15 20h1v1h-1zM18 20h4v1h-4zM24 20h1v1h-1zM26 20h1v1h-1zM29 20h1v1h-1zM31 20h1v1h-1zM33 20h2v1h-2zM36 20h2v1h-2zM42 20h1v1h-1zM44 20h1v1h-1zM5 21h1v1h-1zM8 21h2v1h-2zM13 21h3v1h-3zM19 21h1v1h-1zM24 21h3v1h-3zM30 21h1v1h-1zM32 21h1v1h-1zM35 21h1v1h-1zM37 21h2v1h-2zM40 21h1v1h-1zM42 21h1v1h-1zM44 21h1v1h-1zM4 22h1v1h-1zM8 22h1v1h-1zM10 22h3v1h-3zM14 22h1v1h-1zM16 22h2v1h-2zM20 22h3v1h-3zM24 22h2v1h-2zM28 22h2v1h-2zM31 22h1v1h-1zM33 22h2v1h-2zM37 22h1v1h-1zM41 22h1v1h-1zM7 23h1v1h-1zM14 23h1v1h-1zM20 23h1v1h-1zM24 23h4v1h-4zM32 23h1v1h-1zM34 23h1v1h-1zM37 23h1v1h-1zM44 23h1v1h-1zM5 24h3v1h-3zM9 24h2v1h-2zM12 24h3v1h-3zM16 24h3v1h-3zM20 24h1v1h-1zM22 24h2v1h-2zM26 24h2v1h-2zM29 24h3v1h-3zM33 24h2v1h-2zM39 24h1v1h-1zM42 24h3v1h-3zM4 25h1v1h-1zM7 25h1v1h-1zM9 25h1v1h-1zM11 25h1v1h-1zM16 25h2v1h-2zM19 25h1v1h-1zM22 25h4v1h-4zM27 25h1v1h-1zM31 25h3v1h-3zM36 25h3v1h-3zM40 25h2v1h-2zM44 25h1v1h-1zM4 26h4v1h-4zM10 26h1v1h-1zM12 26h2v1h-2zM15 26h1v1h-1zM18 26h2v1h-2zM22 26h1v1h-1zM24 26h2v1h-2zM29 26h1v1h-1zM31 26h1v1h-1zM33 26h1v1h-1zM36 26h1v1h-1zM38 26h1v1h-1zM41 26h1v1h-1zM4 27h1v1h-1zM7 27h3v1h-3zM11 27h1v1h-1zM13 27h1v1h-1zM18 27h1v1h-1zM20 27h1v1h-1zM22 27h2v1h-2zM25 27h2v1h-2zM31 27h1v1h-1zM36 27h1v1h-1zM40 27h1v1h-1zM5 28h1v1h-1zM8 28h1v1h-1zM10 28h1v1h-1zM13 28h2v1h-2zM18 28h4v1h-4zM26 28h1v1h-1zM29 28h5v1h-5zM35 28h1v1h-1zM37 28h1v1h-1zM42 28h3v1h-3zM4 29h1v1h-1zM6 29h1v1h-1zM11 29h2v1h-2zM14 29h1v1h-1zM17 29h2v1h-2zM20 29h1v1h-1zM22 29h6v1h-6zM35 29h2v1h-2zM38 29h3v1h-3zM43 29h2v1h-2zM8 30h1v1h-1zM10 30h5v1h-5zM18 30h1v1h-1zM20 30h1v1h-1zM22 30h1v1h-1zM24 30h1v1h-1zM28 30h2v1h-2zM31 30h2v1h-2zM39 30h2v1h-2zM4 31h1v1h-1zM6 31h3v1h-3zM11 31h2v1h-2zM15 31h2v1h-2zM18 31h1v1h-1zM22 31h1v1h-1zM25 31h1v1h-1zM27 31h1v1h-1zM31 31h1v1h-1zM37 31h2v1h-2zM40 31h2v1h-2zM5 32h2v1h-2zM8 32h3v1h-3zM13 32h3v1h-3zM17 32h1v1h-1zM21 32h1v1h-1zM27 32h1v1h-1zM29 32h3v1h-3zM33 32h2v1h-2zM36 32h1v1h-1zM42 32h1v1h-1zM4 33h3v1h-3zM9 33h1v1h-1zM11 33h3v1h-3zM16 33h3v1h-3zM20 33h1v1h-1zM22 33h8v1h-8zM32 33h1v1h-1zM35 33h4v1h-4zM40 33h1v1h-1zM43 33h2v1h-2zM4 34h1v1h-1zM9 34h2v1h-2zM12 34h2v1h-2zM15 34h1v1h-1zM17 34h3v1h-3zM21 34h2v1h-2zM24 34h3v1h-3zM30 34h3v1h-3zM34 34h1v1h-1zM36 34h1v1h-1zM38 34h3v1h-3zM42 34h1v1h-1zM4 35h1v1h-1zM7 35h2v1h-2zM11 35h1v1h-1zM15 35h2v1h-2zM18 35h1v1h-1zM23 35h1v1h-1zM25 35h1v1h-1zM30 35h1v1h-1zM34 35h1v1h-1zM38 35h1v1h-1zM41 35h1v1h-1zM4 36h2v1h-2zM10 36h1v1h-1zM12 36h1v1h-1zM15 36h2v1h-2zM18 36h4v1h-4zM24 36h1v1h-1zM26 36h1v1h-1zM28 36h1v1h-1zM30 36h2v1h-2zM33 36h8v1h-8zM42 36h2v1h-2zM12 37h2v1h-2zM16 37h4v1h-4zM21 37h1v1h-1zM23 37h1v1h-1zM25 37h1v1h-1zM35 37h2v1h-2zM40 37h2v1h-2zM43 37h2v1h-2zM4 38h7v1h-7zM13 38h2v1h-2zM16 38h2v1h-2zM19 38h1v1h-1zM21 38h1v1h-1zM30 38h2v1h-2zM34 38h3v1h-3zM38 38h1v1h-1zM40 38h1v1h-1zM42 38h1v1h-1zM4 39h1v1h-1zM10 39h1v1h-1zM12 39h1v1h-1zM14 39h1v1h-1zM16 39h1v1h-1zM19 39h8v1h-8zM28 39h1v1h-1zM30 39h2v1h-2zM34 39h1v1h-1zM36 39h1v1h-1zM40 39h2v1h-2zM44 39h1v1h-1zM4 40h1v1h-1zM6 40h3v1h-3zM10 40h1v1h-1zM12 40h1v1h-1zM15 40h1v1h-1zM17 40h2v1h-2zM23 40h1v1h-1zM26 40h4v1h-4zM31 40h2v1h-2zM36 40h5v1h-5zM42 40h1v1h-1zM44 40h1v1h-1zM4 41h1v1h-1zM6 41h3v1h-3zM10 41h1v1h-1zM12 41h1v1h-1zM15 41h3v1h-3zM19 41h4v1h-4zM24 41h2v1h-2zM27 41h1v1h-1zM29 41h1v1h-1zM35 41h1v1h-1zM39 41h1v1h-1zM41 41h1v1h-1zM43 41h2v1h-2zM4 42h1v1h-1zM6 42h3v1h-3zM10 42h1v1h-1zM12 42h1v1h-1zM14 42h1v1h-1zM16 42h1v1h-1zM19 42h1v1h-1zM25 42h2v1h-2zM29 42h3v1h-3zM34 42h1v1h-1zM38 42h1v1h-1zM40 42h2v1h-2zM4 43h1v1h-1zM10 43h1v1h-1zM14 43h1v1h-1zM16 43h7v1h-7zM25 43h1v1h-1zM30 43h1v1h-1zM34 43h3v1h-3zM38 43h3v1h-3zM43 43h1v1h-1zM4 44h7v1h-7zM12 44h3v1h-3zM16 44h2v1h-2zM19 44h1v1h-1zM21 44h1v1h-1zM26 44h1v1h-1zM28 44h4v1h-4zM33 44h1v1h-1zM37 44h2v1h-2zM41 44h2v1h-2z\"/></svg>"
  };
  var MAX_SHOT = 420000;   // max characters of the compressed screenshot (≈ 310 KB), well under the server limit


  /* ---------------------------------------------------------------- helpers */
  function $(id) { return doc.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function status() {
    var A = window.AuthGuard;
    if (A && typeof A.authStatus === 'function') return A.authStatus();
    return { signedIn: !!(A && A.isAuthorized && A.isAuthorized()), hasAccess: !!(A && A.isAuthorized && A.isAuthorized()), isCoFounder: !!(A && A.isCoFounder && A.isCoFounder()), email: '' };
  }
  function validEmail(e) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(e || '').trim()); }
  async function callServer(action, payload) {   // tolerant of the RFSClient response envelope
    if (!window.RFSClient || typeof window.RFSClient.call !== 'function') throw new Error('The report service is not available. Please refresh the page.');
    var r = await window.RFSClient.call(action, payload || {});
    if (r && r.ok === false) throw new Error(r.error || r.message || 'Request failed');
    return r && r.data !== undefined && r.ok !== undefined ? r.data : r;
  }
  function fmtDate(iso) { try { return new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch (e) { return String(iso || ''); } }

  /* ---------------------------------------------------------------- styles (brand: forest green #073D32, champagne gold #D4AF7C) */
  var CSS = '' +
    '.rfsr-overlay{position:fixed;inset:0;background:rgba(3,24,19,.72);z-index:100000;display:flex;align-items:center;justify-content:center;padding:18px}' +
    '.rfsr-modal{background:#0B4F43;color:#fff;border:1px solid rgba(212,175,124,.45);border-radius:16px;max-width:520px;width:100%;padding:28px 28px 22px;box-shadow:0 24px 60px rgba(0,0,0,.45);font-family:Montserrat,Arial,sans-serif}' +
    '.rfsr-modal h3{margin:0 0 8px;font-size:22px;color:#fff}.rfsr-eyebrow{font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#D4AF7C;font-weight:700;margin-bottom:6px}' +
    '.rfsr-modal p{margin:0 0 14px;line-height:1.55;font-size:14px;opacity:.92}.rfsr-btn{display:block;width:100%;box-sizing:border-box;padding:12px 16px;border-radius:10px;font-weight:700;font-size:15px;cursor:pointer;margin:8px 0;border:1px solid #D4AF7C;font-family:inherit}' +
    '.rfsr-btn-primary{background:#D4AF7C;color:#073D32}.rfsr-btn-ghost{background:transparent;color:#fff;border-color:rgba(255,255,255,.35)}.rfsr-btn:disabled{opacity:.6;cursor:wait}' +
    '.rfsr-or{display:flex;align-items:center;gap:10px;margin:14px 0 6px;font-size:12px;opacity:.7}.rfsr-or:before,.rfsr-or:after{content:"";flex:1;height:1px;background:rgba(255,255,255,.25)}' +
    '.rfsr-in{width:100%;box-sizing:border-box;padding:11px 12px;border-radius:9px;border:1px solid rgba(255,255,255,.3);background:rgba(0,0,0,.2);color:#fff;font:inherit;font-size:14px}' +
    '.rfsr-err{color:#ffb4b4;font-size:13px;min-height:18px;margin:4px 0 0}.rfsr-note{font-size:12px;opacity:.7;margin-top:10px}.rfsr-steps{margin:6px 0 14px 18px;padding:0;font-size:14px;line-height:1.6}' +
    '.rfsr-section{max-width:1100px;margin:28px auto;padding:0 18px}.rfsr-card{background:rgba(255,255,255,.04);border:1px solid rgba(212,175,124,.3);border-radius:14px;padding:22px 24px;margin-bottom:16px}' +
    '.rfsr-h2{font-size:26px;margin:0 0 6px}.rfsr-sub{opacity:.8;margin:0 0 18px;font-size:14px}.rfsr-table{width:100%;border-collapse:collapse;font-size:14px}' +
    '.rfsr-table th{text-align:left;font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:#D4AF7C;padding:10px 8px;border-bottom:1px solid rgba(255,255,255,.15)}' +
    '.rfsr-table td{padding:12px 8px;border-bottom:1px solid rgba(255,255,255,.08);vertical-align:middle}.rfsr-chip{display:inline-block;padding:3px 10px;border-radius:999px;font-size:12px;font-weight:700;border:1px solid rgba(212,175,124,.55);color:#D4AF7C}' +
    '.rfsr-view{padding:7px 14px;border-radius:8px;border:1px solid #D4AF7C;background:#D4AF7C;color:#073D32;font-weight:700;cursor:pointer;font-family:inherit}' +
    '.rfsr-tag{font-size:11px;padding:2px 8px;border-radius:6px;background:rgba(255,255,255,.1);margin-left:6px}.rfsr-warn{background:rgba(229,160,83,.25);color:#f5d0a0}.rfsr-ok{background:rgba(120,200,160,.2);color:#bfead3}' +
    '@media (max-width:640px){.rfsr-table thead{display:none}.rfsr-table tr{display:block;padding:10px 0;border-bottom:1px solid rgba(255,255,255,.1)}.rfsr-table td{display:block;border:0;padding:4px 0}}';
  CSS += '.rfsr-toast{position:fixed;right:18px;bottom:18px;z-index:100001;background:#0B4F43;color:#fff;border:1px solid rgba(212,175,124,.6);border-radius:12px;padding:12px 16px;font:14px Montserrat,Arial,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.35);max-width:340px}' +
    '.rfsr-usage{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:-6px 0 16px;font-size:14px}.rfsr-num{width:64px;padding:6px 8px;border-radius:7px;border:1px solid rgba(255,255,255,.3);background:rgba(0,0,0,.2);color:#fff;font:inherit}' +
    '.rfsr-textarea{min-height:70px;resize:vertical}';
  CSS += '.rfsr-modal.rfsr-wide{max-width:900px;max-height:92vh;overflow:auto}.rfsr-paygrid{display:grid;grid-template-columns:1.15fr .85fr;gap:18px;align-items:start;margin-top:6px}' +
    '.rfsr-payform label{display:block;font-size:12px;font-weight:700;letter-spacing:.04em;margin:10px 0 4px;color:#D4AF7C}.rfsr-payform .rfsr-in{margin:0}' +
    '.rfsr-qrcard{background:#fff;color:#073D32;border-radius:14px;padding:16px;text-align:center}.rfsr-qrtitle{font-weight:800;font-size:18px;margin-bottom:6px}' +
    '.rfsr-qr{width:200px;height:200px;margin:0 auto}.rfsr-qr svg{width:100%;height:100%;display:block}.rfsr-qrsub{font-weight:700;margin:8px 0 6px}' +
    '.rfsr-upi{display:flex;align-items:center;justify-content:center;gap:8px;flex-wrap:wrap;margin:8px 0 4px;padding:10px 12px;border-radius:9px;background:#073D32;color:#fff;font-size:13px;word-break:break-all}.rfsr-copy{font:inherit;font-size:12px;font-weight:700;padding:4px 10px;border-radius:6px;border:1px solid #fff;background:#fff;color:#073D32;cursor:pointer}' +
    '.rfsr-paysteps{text-align:left;font-size:12.5px;line-height:1.5;margin:8px 0 0 16px;padding:0}.rfsr-prev{display:none;max-height:90px;max-width:100%;margin-top:8px;border-radius:6px;border:1px solid rgba(255,255,255,.3)}' +
    '.rfsr-row2{display:flex;gap:10px;flex-wrap:wrap}.rfsr-row2 .rfsr-btn{flex:1;min-width:200px}.rfsr-shotbig{max-width:100%;max-height:70vh;border-radius:8px;display:block;margin:10px auto}' +
    '.rfsr-st{display:inline-block;font-size:11px;font-weight:700;padding:2px 8px;border-radius:6px;margin-left:4px}.rfsr-st-submitted{background:rgba(229,160,83,.25);color:#f5d0a0}.rfsr-st-approved{background:rgba(120,200,160,.2);color:#bfead3}.rfsr-st-rejected{background:rgba(229,83,83,.25);color:#ffb4b4}' +
    '@media (max-width:720px){.rfsr-paygrid{grid-template-columns:1fr}.rfsr-qrcard{order:-1}}';
  function toast(msg) { injectCss(); var t = doc.createElement('div'); t.className = 'rfsr-toast'; t.textContent = msg; doc.body.appendChild(t); setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 6000); }
  function quotaLine(q) {
    if (!q || q.unlimited) return '';
    return q.remaining > 0 ? 'You have ' + q.remaining + ' of ' + q.allowed + ' Resume Fit Score check' + (q.allowed === 1 ? '' : 's') + ' left.'
      : 'You have used all ' + q.allowed + ' of your Resume Fit Score checks.';
  }
  function injectCss() { if ($('rfsr-css')) return; var st = doc.createElement('style'); st.id = 'rfsr-css'; st.textContent = CSS; doc.head.appendChild(st); }

  /* ---------------------------------------------------------------- modal */
  function modal(html, wide) {
    closeModal(); injectCss();
    var o = doc.createElement('div'); o.className = 'rfsr-overlay'; o.id = 'rfsrOverlay'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true');
    o.innerHTML = '<div class="rfsr-modal' + (wide ? ' rfsr-wide' : '') + '">' + html + '</div>'; doc.body.appendChild(o); return o;
  }
  function closeModal() { var o = $('rfsrOverlay'); if (o && o.parentNode) o.parentNode.removeChild(o); }

  /* ---------------------------------------------------------------- 1. report gate (runs when the diagnostic asks the server to score) */
  /* ---------------------------------------------------------------- v4.4 payment block (form + QR) */
  function payBlock(o) {
    var em = esc(o.email || '');
    return '<div class="rfsr-paygrid"><div class="rfsr-payform">' +
      '<label for="rfsrPEmail">Email</label><input type="email" class="rfsr-in" id="rfsrPEmail" autocomplete="email" placeholder="you@example.com" value="' + em + '"' + (o.locked ? ' readonly' : '') + '>' +
      '<label for="rfsrPName">Full name</label><input type="text" class="rfsr-in" id="rfsrPName" autocomplete="name" maxlength="80" placeholder="As on your payment app">' +
      '<label for="rfsrPTxn">UPI transaction ID / UTR</label><input type="text" class="rfsr-in" id="rfsrPTxn" maxlength="40" placeholder="12-digit number shown after paying" autocomplete="off">' +
      '<label for="rfsrPShot">Payment screenshot</label><input type="file" class="rfsr-in" id="rfsrPShot" accept="image/*"><img class="rfsr-prev" id="rfsrPPrev" alt="Screenshot preview">' +
      '<button type="button" class="rfsr-btn rfsr-btn-primary" id="rfsrPSubmit" style="margin-top:14px">' + esc(o.button) + '</button><div class="rfsr-err" id="rfsrPErr"></div></div>' +
      '<div class="rfsr-qrcard"><div class="rfsr-qrtitle">Scan &amp; pay ₹' + PAY.PRICE + '</div><div class="rfsr-qr" role="img" aria-label="UPI QR code to pay ₹' + PAY.PRICE + ' to ' + esc(PAY.UPI_ID) + '">' + PAY.QR_SVG + '</div>' +
      '<div class="rfsr-qrsub">' + esc(o.qrLine) + '</div>' +
      '<div class="rfsr-upi"><span>UPI ID: <b>' + esc(PAY.UPI_ID) + '</b></span><button type="button" class="rfsr-copy" id="rfsrCopyUpi">Copy</button></div>' +
      '<ol class="rfsr-paysteps"><li>Scan the QR code with any UPI app (GPay, PhonePe, Paytm, BHIM) and pay ₹' + PAY.PRICE + '.</li><li>Enter your details, the UPI transaction ID and a screenshot of the payment.</li><li>We verify the payment and email you as soon as it is approved.</li></ol></div></div>';
  }
  function compressShot(file) {
    return new Promise(function (resolve, reject) {
      if (!file) { reject(new Error('Please upload a screenshot of the payment.')); return; }
      if (!/^image\//.test(file.type || '')) { reject(new Error('Please upload the screenshot as an image (JPG or PNG).')); return; }
      if (file.size > 15 * 1024 * 1024) { reject(new Error('That file is too large (max 15 MB).')); return; }
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        try {
          URL.revokeObjectURL(url);
          var side = 1400, out = '', W0 = img.naturalWidth || img.width, H0 = img.naturalHeight || img.height;
          for (var k = 0; k < 7; k++) {
            var sc = Math.min(1, side / Math.max(W0, H0)), w = Math.max(1, Math.round(W0 * sc)), h = Math.max(1, Math.round(H0 * sc));
            var cv = doc.createElement('canvas'); cv.width = w; cv.height = h; var cx = cv.getContext('2d');
            cx.fillStyle = '#fff'; cx.fillRect(0, 0, w, h); cx.drawImage(img, 0, 0, w, h);
            out = cv.toDataURL('image/jpeg', k < 3 ? 0.82 - k * 0.1 : 0.6);
            if (out.length <= MAX_SHOT) break;
            side = Math.round(side * 0.78);
          }
          if (out.length > MAX_SHOT) reject(new Error('The screenshot could not be made small enough. Please crop it and try again.')); else resolve(out);
        } catch (e) { reject(new Error('This image could not be read. Please upload a JPG or PNG screenshot.')); }
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('This image could not be read. Please upload a JPG or PNG screenshot (iPhone HEIC photos may not work).')); };
      img.src = url;
    });
  }
  /** Wires the payment form. o.purpose: 'access' | 'moreChecks'. Calls o.onDone({ email, name, paymentId, duplicate }) after the server accepts it. */
  function wirePay(o) {
    var shot = '', err = function (m) { var e = $('rfsrPErr'); if (e) e.textContent = m || ''; };
    var f = $('rfsrPShot');
    if (f) f.addEventListener('change', async function () {
      shot = ''; err(''); var pv = $('rfsrPPrev'); if (pv) pv.style.display = 'none';
      try { shot = await compressShot(f.files && f.files[0]); if (pv) { pv.src = shot; pv.style.display = 'block'; } } catch (e) { err(e.message); f.value = ''; }
    });
    var cp = $('rfsrCopyUpi');
    if (cp) cp.addEventListener('click', function () {
      var done = function () { cp.textContent = 'Copied ✓'; setTimeout(function () { cp.textContent = 'Copy'; }, 1800); };
      try { navigator.clipboard.writeText(PAY.UPI_ID).then(done, done); } catch (e) { done(); }
    });
    var b = $('rfsrPSubmit'); if (!b) return;
    b.addEventListener('click', async function () {
      var email = ($('rfsrPEmail').value || '').trim().toLowerCase(), name = ($('rfsrPName').value || '').replace(/\s+/g, ' ').trim();
      var txn = ($('rfsrPTxn').value || '').toUpperCase().replace(/[\s\-]/g, '');
      if (!validEmail(email)) { err('Please enter a valid email address.'); return; }
      if (name.length < 2) { err('Please enter your full name.'); return; }
      if (!/^[A-Z0-9]{8,35}$/.test(txn)) { err('Please enter the UPI transaction ID / UTR exactly as shown in your payment app (usually 12 digits).'); return; }
      if (!shot) { err('Please upload a screenshot of the payment.'); return; }
      b.disabled = true; var label = b.textContent; b.textContent = 'Submitting…'; err('');
      try {
        var payload = { name: name, txnId: txn, screenshot: shot, purpose: o.purpose };
        if (!status().signedIn) payload.guestEmail = email;
        var r = await callServer('submitPayment', payload);
        S.guestEmail = email;
        o.onDone({ email: (r && r.email) || email, name: name, paymentId: r && r.paymentId, duplicate: !!(r && r.duplicate) });
      } catch (e) { b.disabled = false; b.textContent = label; err(e.message); }
    });
  }

  /* ---------------------------------------------------------------- 1. report gate (runs when the diagnostic asks the server to score) */
  function gate() {
    return new Promise(function (resolve) {
      if (status().hasAccess) { resolve({ mode: 'access' }); return; }
      var done = function (v) { closeModal(); resolve(v); };
      var render = function () {
        var st = status();
        if (st.hasAccess) { done({ mode: 'access' }); return; }
        var top = st.signedIn
          ? '<p>You are signed in as <b>' + esc(st.email) + '</b>, but your access is not approved yet.</p>' +
            '<div class="rfsr-row2"><button type="button" class="rfsr-btn rfsr-btn-ghost" id="rfsrSave">I have already paid: just save this report</button>' +
            '<button type="button" class="rfsr-btn rfsr-btn-ghost" id="rfsrSwitch">Use a different Google account</button></div>'
          : '<button type="button" class="rfsr-btn rfsr-btn-primary" id="rfsrGoogle">Continue with Google</button>' +
            '<p class="rfsr-note" style="margin:4px 0 0">Already have access? Sign in and your report opens straight away.</p>';
        modal('<div class="rfsr-eyebrow">Your report is ready</div><h3>Sign in or get access to view your report</h3>' + top +
          '<div class="rfsr-or">' + (st.signedIn ? 'get access with a one-time payment' : 'or get access with a one-time payment') + '</div>' +
          payBlock({ email: st.signedIn ? st.email : S.guestEmail, locked: st.signedIn, button: 'Submit payment details', qrLine: 'Pay ₹' + PAY.PRICE + ' to get access for ' + PAY.CHECKS + ' Resume Fit Score checks' }) +
          '<p class="rfsr-note">The report you just generated is your first check. We save only the generated report and your payment details, tagged to your email.</p>' +
          '<div class="rfsr-err" id="rfsrErr"></div><button type="button" class="rfsr-btn rfsr-btn-ghost" id="rfsrCancel" style="border:0;opacity:.75">Cancel</button>', true);
        var on = function (id, fn) { var x = $(id); if (x) x.addEventListener('click', fn); };
        on('rfsrCancel', function () { done({ mode: 'cancel' }); });
        on('rfsrSave', function () { done({ mode: 'pending' }); });
        var google = async function () {
          var bt = $('rfsrGoogle') || $('rfsrSwitch'); if (bt) bt.disabled = true;
          try {
            if (status().signedIn && window.AuthGuard && window.AuthGuard.signOut) await window.AuthGuard.signOut();
            if (window.AuthGuard && window.AuthGuard.signInWithGoogle) await window.AuthGuard.signInWithGoogle();
            var now = status();
            if (now.hasAccess) done({ mode: 'access' });
            else if (now.signedIn) render();                 // signed in without access → same pop-up, email filled in
            else if (bt) bt.disabled = false;
          } catch (e) { if (bt) bt.disabled = false; var er = $('rfsrErr'); if (er) er.textContent = 'Sign-in could not be completed. Please try again.'; }
        };
        on('rfsrGoogle', google); on('rfsrSwitch', google);
        wirePay({ purpose: 'access', onDone: function (info) { done({ mode: status().signedIn ? 'pending' : 'guest', email: info.email, paid: info }); } });
      };
      render();
    });
  }

  // Wrap RFSv3Bridge.score: ask for sign-in / email first; guests send their email with the request.
  function wrapScore() {
    if (S.wrapped || !window.RFSv3Bridge || typeof window.RFSv3Bridge.score !== 'function') return;
    var orig = window.RFSv3Bridge.score;
    window.RFSv3Bridge.score = async function (opts) {
      var g = await gate();
      if (g.mode === 'cancel') return { cancelled: true };
      var o = Object.assign({}, opts || {});
      if (g.mode === 'guest') o.guestEmail = g.email;               // server saves it under this email (pending)
      var r;
      try { r = await orig.call(this, o); }
      catch (e) {   // the payment is already recorded: never show a bare error after someone has paid
        if (g.paid) return { pending: true, paymentSubmitted: true, scoreFailed: true, email: g.email, verified: g.mode !== 'guest' };
        throw e;
      }
      if (r && g.paid) { r.paymentSubmitted = true; r.payerName = g.paid.name; }
      if (r && r.quota && !r.quota.unlimited && !r.pending && !r.limitReached) setTimeout(function () { toast(quotaLine(r.quota)); }, 800);
      return r;
    };
    S.wrapped = true;
  }

  /** Called by script.js right after scoring. Returns true when there is no report to render. */
  function handleNonReport(res) {
    if (!res) return false;
    if (res.cancelled) return true;
    if (res.limitReached && !res.paymentSubmitted) { showLimitDialog(res); return true; }
    if (res.paymentSubmitted) {
      modal('<div class="rfsr-eyebrow">Payment details received</div><h3>Thank you' + (res.payerName ? ', ' + esc(res.payerName.split(' ')[0]) : '') + '!</h3>' +
        '<p>' + (res.scoreFailed ? 'We have your payment details. The report could not be generated just now; once your access is approved you can run it again (it will not count against your checks).'
          : res.limitReached ? 'We have your payment details. You already have reports waiting for <b>' + esc(res.email) + '</b>; you will see them in My Reports once your access is approved.'
          : 'Your report is saved for <b>' + esc(res.email) + '</b>.') + '</p>' +
        '<ol class="rfsr-steps"><li>We verify your ₹' + PAY.PRICE + ' payment and email <b>' + esc(res.email) + '</b> when your access is approved.</li>' +
        '<li>Sign in with Google using <b>' + esc(res.email) + '</b>.</li><li>Open <b>My Reports</b> to see your report. You get ' + PAY.CHECKS + ' checks in total.</li></ol>' +
        '<button type="button" class="rfsr-btn rfsr-btn-primary" id="rfsrOk">OK</button>');
      $('rfsrOk').addEventListener('click', closeModal);
      return true;
    }
    if (res.limitReached) { showLimitDialog(res); return true; }
    if (!res.pending) return false;
    var st = status(), guest = !res.verified;
    modal('<div class="rfsr-eyebrow">Report saved</div><h3>Your report is ready, waiting for access</h3>' +
      '<p>' + esc(res.message || 'Your report has been generated and saved.') + '</p>' +
      '<ol class="rfsr-steps"><li>Our team reviews your request (you will get an email at <b>' + esc(res.email) + '</b>).</li>' +
      '<li>Once access is approved, sign in with Google using <b>' + esc(res.email) + '</b>.</li>' +
      '<li>Open the <b>My Reports</b> tab to see this report and every report you generate.</li></ol>' +
      (guest && !st.signedIn ? '<button type="button" class="rfsr-btn rfsr-btn-ghost" id="rfsrSignInNow">Sign in with Google now</button>' : '') +
      '<button type="button" class="rfsr-btn rfsr-btn-primary" id="rfsrOk">OK</button>');
    var ok = $('rfsrOk'); if (ok) ok.addEventListener('click', closeModal);
    var si = $('rfsrSignInNow'); if (si) si.addEventListener('click', async function () { closeModal(); if (window.AuthGuard) await window.AuthGuard.signInWithGoogle(); });
    return true;
  }

  /** v4.2: the 3rd check (or beyond the person's limit). v4.4: pay ₹100 for 2 more checks, or send a free request. */
  function showLimitDialog(res) {
    var st = status(), em = res.email || st.email || S.guestEmail;
    modal('<div class="rfsr-eyebrow">Check limit reached</div><h3>You have used your ' + esc(res.allowed || PAY.CHECKS) + ' checks</h3>' +
      '<p>Each email address gets ' + esc(res.allowed || PAY.CHECKS) + ' Resume Fit Score checks. ' + (st.hasAccess ? 'Your earlier reports are in <b>My Reports</b>. ' : '') +
      'Pay ₹' + PAY.PRICE + ' for ' + PAY.CHECKS + ' more checks for <b>' + esc(em) + '</b>.</p>' +
      payBlock({ email: em, locked: true, button: 'Submit payment details', qrLine: 'Pay ₹' + PAY.PRICE + ' for ' + PAY.CHECKS + ' more Resume Fit Score checks' }) +
      '<details style="margin-top:14px"><summary style="cursor:pointer">Or send a request without paying</summary>' +
      '<textarea class="rfsr-in rfsr-textarea" id="rfsrMsg" maxlength="500" placeholder="Optional: tell us why (e.g. applying to 3 more roles this month)" style="margin-top:8px"></textarea>' +
      '<button type="button" class="rfsr-btn rfsr-btn-ghost" id="rfsrReq">Request more checks</button><div class="rfsr-err" id="rfsrErr"></div></details>' +
      (st.hasAccess ? '<button type="button" class="rfsr-btn rfsr-btn-ghost" id="rfsrGoReports">Open My Reports</button>' : '') +
      '<button type="button" class="rfsr-btn rfsr-btn-ghost" id="rfsrClose" style="border:0;opacity:.75">Close</button>', true);
    $('rfsrClose').addEventListener('click', closeModal);
    var go = $('rfsrGoReports'); if (go) go.addEventListener('click', function () { closeModal(); showMyReports(); });
    $('rfsrReq').addEventListener('click', function () { requestMore(em, ($('rfsrMsg').value || '').trim()); });
    wirePay({ purpose: 'moreChecks', onDone: function (info) {
      modal('<div class="rfsr-eyebrow">Payment details received</div><h3>Thank you!</h3><p>We will verify your ₹' + PAY.PRICE + ' payment and add ' + PAY.CHECKS + ' more checks for <b>' + esc(info.email) + '</b>. You will get an email when they are added.</p>' +
        '<button type="button" class="rfsr-btn rfsr-btn-primary" id="rfsrOk2">OK</button>');
      $('rfsrOk2').addEventListener('click', closeModal);
    } });
  }
  async function requestMore(email, message) {
    var b = $('rfsrReq'); if (b) { b.disabled = true; b.textContent = 'Sending…'; }
    try {
      var payload = { message: message || '' }; if (!status().signedIn) payload.guestEmail = email;
      await callServer('requestMoreChecks', payload);
      modal('<div class="rfsr-eyebrow">Request sent</div><h3>We have received your request</h3><p>Our team will review it and email <b>' + esc(email) + '</b> as soon as more checks are added.</p>' +
        '<button type="button" class="rfsr-btn rfsr-btn-primary" id="rfsrOk2">OK</button>');
      $('rfsrOk2').addEventListener('click', closeModal);
    } catch (e) {
      if (b) { b.disabled = false; b.textContent = 'Request more checks'; }
      var er = $('rfsrErr'); if (er) er.textContent = e.message;
    }
  }

  /* ---------------------------------------------------------------- 2. My Reports tab */
  function ensureTab() {
    injectCss();
    var nav = $('headerNav'), diagBtn = $('navBtnDiagnostic');
    if (nav && !$('navBtnMyReports')) {
      var b = doc.createElement('button'); b.type = 'button'; b.className = 'nav-tab'; b.id = 'navBtnMyReports'; b.style.display = 'none';
      b.innerHTML = '<span class="nav-icon">📄</span><span class="nav-text">My Reports</span><span class="repo-count-pill" id="headerMyReportsCount" style="display:none">0</span>';
      if (diagBtn && diagBtn.nextSibling) nav.insertBefore(b, diagBtn.nextSibling); else nav.appendChild(b);
      b.addEventListener('click', showMyReports);
      ['navBtnDiagnostic', 'navBtnRepository', 'navBtnAccess'].forEach(function (id) {   // leaving My Reports
        var x = $(id); if (x) x.addEventListener('click', hideMyReports, true);
      });
    }
    var main = $('mainApp');
    if (main && !$('myReportsSection')) {
      var sec = doc.createElement('section'); sec.className = 'rfsr-section'; sec.id = 'myReportsSection'; sec.style.display = 'none';
      sec.innerHTML = '<div class="rfsr-card"><div class="rfsr-eyebrow">Resume Fit Score™</div><h2 class="rfsr-h2">My Reports</h2>' +
        '<p class="rfsr-sub" id="myReportsSub">All diagnostic reports generated with your email.</p><div class="rfsr-usage" id="myReportsUsage"></div><div id="myReportsBody"></div></div>';
      var repo = $('repositorySection'); if (repo) main.insertBefore(sec, repo); else main.appendChild(sec);
    }
  }
  function setTabVisibility() {
    var st = status(), b = $('navBtnMyReports'), nav = $('headerNav');
    if (!b) return;
    b.style.display = st.hasAccess ? 'inline-flex' : 'none';
    if (nav && st.hasAccess) nav.classList.remove('single-tab');
    if (!st.hasAccess) { hideMyReports(); S.myReportsLoaded = false; }
    else if (!S.myReportsLoaded) loadCount();
  }
  function showMyReports() {
    if (!status().hasAccess) return;
    ['heroSection', 'diagnosticInputPanel', 'diagnosticResults', 'repositorySection', 'accessSection'].forEach(function (id) { var x = $(id); if (x) x.style.display = 'none'; });
    ['navBtnDiagnostic', 'navBtnRepository', 'navBtnAccess'].forEach(function (id) { var x = $(id); if (x) x.classList.remove('active'); });
    var b = $('navBtnMyReports'); if (b) b.classList.add('active');
    var sec = $('myReportsSection'); if (sec) sec.style.display = 'block';
    loadMyReports(); try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { /* ignore */ }
  }
  function hideMyReports() {
    var sec = $('myReportsSection'); if (sec) sec.style.display = 'none';
    var b = $('navBtnMyReports'); if (b) b.classList.remove('active');
  }
  async function loadCount() {
    try { var d = await callServer('myReports', {}); S.myReportsLoaded = true; var p = $('headerMyReportsCount'); if (p && d && d.reports) { p.textContent = String(d.reports.length); p.style.display = d.reports.length ? '' : 'none'; } } catch (e) { /* silent */ }
  }
  async function loadMyReports() {
    var body = $('myReportsBody'), sub = $('myReportsSub'); if (!body) return;
    body.innerHTML = '<p class="rfsr-sub">Loading your reports…</p>';
    try {
      var d = await callServer('myReports', {}), list = (d && d.reports) || [];
      if (sub) sub.textContent = 'All diagnostic reports generated with ' + (d.email || status().email) + '.';
      var us = $('myReportsUsage'), q = d && d.quota;
      if (us) {
        us.innerHTML = q && !q.unlimited ? '<span class="rfsr-chip">Checks used: ' + esc(q.used) + ' of ' + esc(q.allowed) + '</span>' +
          (q.remaining > 0 ? '<span style="opacity:.8">' + esc(quotaLine(q)) + '</span>' : '<button type="button" class="rfsr-view" id="rfsrMoreBtn">Request more checks</button>') : '';
        var mb = $('rfsrMoreBtn'); if (mb) mb.addEventListener('click', function () { showLimitDialog({ email: d.email, allowed: q.allowed, used: q.used }); });
      }
      var p = $('headerMyReportsCount'); if (p) { p.textContent = String(list.length); p.style.display = list.length ? '' : 'none'; }
      if (!list.length) { body.innerHTML = '<p>No reports yet. Go to <b>Diagnostic Engine</b>, upload your resume, choose your target role and click <b>Run Diagnostic</b>. Every report you generate will appear here.</p>'; return; }
      body.innerHTML = '<table class="rfsr-table"><thead><tr><th>Generated</th><th>Target JD</th><th>Score</th><th></th></tr></thead><tbody>' +
        list.map(function (r) {
          return '<tr><td>' + esc(fmtDate(r.createdAt)) + '</td><td>' + esc(r.jdTitle) + (r.domain ? '<br><span style="opacity:.7;font-size:12px">' + esc(r.domain) + (r.level ? ' · ' + esc(r.level) : '') + '</span>' : '') + '</td>' +
            '<td><b style="font-size:18px">' + esc(r.score) + '</b> <span class="rfsr-chip">' + esc(r.band) + '</span></td>' +
            '<td style="text-align:right"><button type="button" class="rfsr-view" data-id="' + esc(r.reportId) + '">View report</button></td></tr>';
        }).join('') + '</tbody></table>';
      Array.prototype.forEach.call(body.querySelectorAll('.rfsr-view'), function (b) { b.addEventListener('click', function () { openReport(b.getAttribute('data-id'), b); }); });
    } catch (e) { body.innerHTML = '<p class="rfsr-err">Could not load your reports: ' + esc(e.message) + '</p>'; }
  }
  async function openReport(id, btn) {
    if (btn) { btn.disabled = true; btn.textContent = 'Opening…'; }
    try {
      var d = await callServer('getReport', { reportId: id });
      if (typeof window.RFSShowStoredReport !== 'function') throw new Error('Report viewer not available. Please refresh the page.');
      hideMyReports();
      window.RFSShowStoredReport(d.report, { reportId: d.reportId, createdAt: d.createdAt });
    } catch (e) { alert('Could not open this report: ' + e.message); }
    finally { if (btn) { btn.disabled = false; btn.textContent = 'View report'; } }
  }

  /* ---------------------------------------------------------------- 3. Access tab: waiting for access (co-founders) */
  function payCell(pm) {
    if (!pm) return '<span style="opacity:.7">No payment yet</span>';
    var label = { submitted: 'To verify', approved: 'Approved', rejected: 'Rejected' }[pm.status] || pm.status;
    return '<b>₹' + esc(pm.amount || PAY.PRICE) + '</b> · UPI <b>' + esc(pm.txnId) + '</b><span class="rfsr-st rfsr-st-' + esc(pm.status) + '">' + esc(label) + '</span>' +
      '<br><span style="opacity:.7;font-size:12px">' + esc(fmtDate(pm.submittedAt)) + '</span>' +
      (pm.duplicateOf ? '<br><span class="rfsr-tag rfsr-warn">⚠ same transaction ID already used by ' + esc(pm.duplicateOf) + '</span>' : '') +
      (pm.status === 'rejected' && pm.note ? '<br><span style="opacity:.7;font-size:12px">Reason: ' + esc(pm.note) + '</span>' : '');
  }
  function payButtons(pm) {
    if (!pm) return '';
    return (pm.hasProof ? '<button type="button" class="rfsr-view" data-shot="' + esc(pm.paymentId) + '" style="background:transparent;color:#D4AF7C">View screenshot</button> ' : '') +
      (pm.status === 'submitted' ? '<button type="button" class="rfsr-view" data-reject="' + esc(pm.paymentId) + '" style="background:transparent;color:#ffb4b4;border-color:#e57373">Reject</button> ' : '');
  }
  async function showShot(paymentId) {
    modal('<div class="rfsr-eyebrow">Payment screenshot</div><h3>Loading…</h3>', true);
    try {
      var d = await callServer('getPaymentProof', { paymentId: paymentId });
      modal('<div class="rfsr-eyebrow">Payment screenshot</div><h3>' + esc(d.name) + '</h3><p>' + esc(d.email) + ' · UPI transaction ID <b>' + esc(d.txnId) + '</b></p>' +
        '<p class="rfsr-note">Check that this payment of ₹' + PAY.PRICE + ' appears in the UPI app of ' + esc(PAY.UPI_ID) + ' before granting access.</p>' +
        '<img class="rfsr-shotbig" alt="Payment screenshot" src="' + esc(d.dataUrl) + '"><button type="button" class="rfsr-btn rfsr-btn-primary" id="rfsrOk3">Close</button>', true);
      $('rfsrOk3').addEventListener('click', closeModal);
    } catch (e) { modal('<h3>Could not load the screenshot</h3><p class="rfsr-err">' + esc(e.message) + '</p><button type="button" class="rfsr-btn rfsr-btn-primary" id="rfsrOk3">Close</button>'); $('rfsrOk3').addEventListener('click', closeModal); }
  }
  async function loadWaitingList() {
    if (!status().isCoFounder) return;
    var acc = $('accessSection'); if (!acc) return;
    var box = $('rfsrWaiting');
    if (!box) { box = doc.createElement('div'); box.id = 'rfsrWaiting'; box.className = 'rfsr-card'; box.style.margin = '0 auto 18px'; box.style.maxWidth = '1100px'; acc.insertBefore(box, acc.firstChild); }
    box.innerHTML = '<div class="rfsr-eyebrow">Resume Fit Score requests</div><h3 style="margin:0 0 6px">Waiting for access</h3><p>Loading…</p>';
    try {
      var d = await callServer('pendingAccess', {}), list = (d && d.waiting) || [];
      var allowed = window.AuthGuard && window.AuthGuard.fetchAllowedUsers ? await window.AuthGuard.fetchAllowedUsers() : [];
      var cofs = ((window.AuthGuard && window.AuthGuard.coFounderEmails) || []).map(function (e) { return String(e).toLowerCase(); });
      var has = {}; (allowed || []).forEach(function (u) { var st = String(u.status || 'active').toLowerCase(); if (['revoked', 'pending', 'requested', 'disabled', 'inactive'].indexOf(st) < 0) has[String(u.email || u.id || '').toLowerCase()] = 1; });
      cofs.forEach(function (e) { has[e] = 1; });
      var review = (allowed || []).filter(function (u) {   // v4.3: access that no co-founder granted
        var e = String(u.email || u.id || '').toLowerCase(), by = String(u.grantedBy || '').toLowerCase();
        return e && has[e] && cofs.indexOf(e) < 0 && cofs.indexOf(by) < 0;
      });
      list = list.filter(function (w) { return !has[w.email]; });
      var paidN = list.filter(function (w) { return w.payment && w.payment.status === 'submitted'; }).length;
      var eh = d && d.emailHealth;
      var healthHtml = !eh ? '' : eh.ok ? '<p class="rfsr-note" style="margin:0 0 12px">✓ Automated emails are sent from <b>' + esc(eh.required) + '</b>.</p>'
        : '<p class="rfsr-err" style="margin:0 0 12px;padding:10px 12px;border:1px solid #e57373;border-radius:8px">⚠ Emails are NOT being sent: the scoring backend runs as <b>' + esc(eh.runningAs) + '</b>. Redeploy the Apps Script web app while signed in as <b>' + esc(eh.required) + '</b> (Execute as: Me).</p>';
      var html = list.length ? '<table class="rfsr-table"><thead><tr><th>Person</th><th>Payment (₹' + PAY.PRICE + ' for ' + PAY.CHECKS + ' checks)</th><th>Reports</th><th></th></tr></thead><tbody>' + list.map(function (w) {
        var nm = w.payment && w.payment.name ? '<b>' + esc(w.payment.name) + '</b><br>' : '';
        return '<tr><td>' + nm + esc(w.email) + (w.verified ? '<span class="rfsr-tag rfsr-ok">Google-verified</span>' : '<span class="rfsr-tag rfsr-warn">typed by a guest</span>') + '</td>' +
          '<td>' + payCell(w.payment) + '</td>' +
          '<td>' + esc(w.reports) + (w.latestJd ? '<br><span style="opacity:.7;font-size:12px">' + esc(w.latestJd) + '</span>' : '') + '</td>' +
          '<td style="text-align:right">' + payButtons(w.payment) + '<button type="button" class="rfsr-view" data-email="' + esc(w.email) + '" data-name="' + esc((w.payment && w.payment.name) || '') + '">Grant access</button></td></tr>'; }).join('') + '</tbody></table>' +
        '<p class="rfsr-note">Before granting, open <b>View screenshot</b> and confirm the ₹' + PAY.PRICE + ' payment with that transaction ID in the UPI app of ' + esc(PAY.UPI_ID) + '. "Typed by a guest" means the email was entered without signing in.</p>'
        : '<p>No one is waiting right now.</p>';
      var reviewHtml = review.length ? '<h3 style="margin:22px 0 6px">Review: access not granted by a co-founder (' + review.length + ')</h3><p class="rfsr-sub">These emails have access, but no co-founder granted it. Revoke anyone who should not have access.</p>' +
        '<table class="rfsr-table"><thead><tr><th>Email</th><th>Granted by</th><th>Granted at</th><th></th></tr></thead><tbody>' + review.map(function (u) {
          var e = String(u.email || u.id || '').toLowerCase();
          return '<tr><td>' + esc(e) + '</td><td>' + esc(u.grantedBy || 'unknown') + '</td><td>' + esc(u.grantedAt ? fmtDate(u.grantedAt) : '—') + '</td><td style="text-align:right"><button type="button" class="rfsr-view" data-revoke="' + esc(e) + '">Revoke</button></td></tr>'; }).join('') + '</tbody></table>' : '';
      var more = (d && d.moreChecks) || [];
      var moreHtml = '<h3 style="margin:22px 0 6px">Requests for more checks (' + more.length + ')</h3><p class="rfsr-sub">People who used their checks and asked or paid for more. Adding checks emails them.</p>' +
        (more.length ? '<table class="rfsr-table"><thead><tr><th>Email</th><th>Used</th><th>Payment / message</th><th></th></tr></thead><tbody>' + more.map(function (r) {
          return '<tr><td>' + esc(r.email) + (r.verified ? '<span class="rfsr-tag rfsr-ok">Google-verified</span>' : '<span class="rfsr-tag rfsr-warn">typed by a guest</span>') + '<br><span style="opacity:.7;font-size:12px">' + esc(fmtDate(r.requestedAt)) + '</span></td>' +
            '<td>' + esc(r.used) + ' of ' + esc(r.allowed) + '</td><td>' + (r.payment ? payCell(r.payment) : esc(r.message || '—')) + '</td>' +
            '<td style="text-align:right;white-space:nowrap">' + payButtons(r.payment) + '<input type="number" class="rfsr-num" min="1" max="50" value="' + PAY.CHECKS + '" data-n="' + esc(r.email) + '"> <button type="button" class="rfsr-view" data-more="' + esc(r.email) + '">Add checks</button></td></tr>'; }).join('') + '</tbody></table>'
          : '<p>No requests right now.</p>') +
        '<div class="rfsr-usage" style="margin-top:14px"><span>Add checks for any email:</span><input type="email" class="rfsr-in" id="rfsrAddEmail" placeholder="name@example.com" style="max-width:260px">' +
        '<input type="number" class="rfsr-num" id="rfsrAddN" min="1" max="50" value="' + PAY.CHECKS + '"><button type="button" class="rfsr-view" id="rfsrAddBtn">Add checks</button></div>';
      box.innerHTML = '<div class="rfsr-eyebrow">Resume Fit Score requests</div>' + healthHtml +
        '<h3 style="margin:0 0 6px">Waiting for access (' + list.length + (paidN ? ' · ' + paidN + ' paid, to verify' : '') + ')</h3>' +
        '<p class="rfsr-sub">People who generated a report or paid, but cannot see reports yet. Only you (co-founders) can grant access; granting gives ' + PAY.CHECKS + ' checks and sends one "access approved" email from support@mycareercompany.com.</p>' +
        html + reviewHtml + moreHtml;
      var each = function (sel, fn) { Array.prototype.forEach.call(box.querySelectorAll(sel), fn); };
      each('[data-shot]', function (b) { b.addEventListener('click', function () { showShot(b.getAttribute('data-shot')); }); });
      each('[data-reject]', function (b) {
        b.addEventListener('click', async function () {
          var reason = prompt('Reason for rejecting this payment (sent to the person):', 'We could not find this transaction ID in our UPI account.');
          if (reason === null) return;
          b.disabled = true; b.textContent = 'Rejecting…';
          try { await callServer('rejectPayment', { paymentId: b.getAttribute('data-reject'), reason: reason }); b.textContent = 'Rejected ✓'; setTimeout(loadWaitingList, 1000); }
          catch (e) { b.disabled = false; b.textContent = 'Reject'; alert('Could not reject: ' + e.message); }
        });
      });
      each('[data-revoke]', function (b) {
        b.addEventListener('click', async function () {
          var em = b.getAttribute('data-revoke'); if (!confirm('Revoke access for ' + em + '?')) return;
          b.disabled = true; b.textContent = 'Revoking…';
          try { await window.AuthGuard.revokeUserAccess(em); b.textContent = 'Revoked ✓'; setTimeout(loadWaitingList, 1000); }
          catch (e) { b.disabled = false; b.textContent = 'Revoke'; alert('Could not revoke: ' + e.message); }
        });
      });
      each('[data-email]', function (b) {
        b.addEventListener('click', async function () {
          var em = b.getAttribute('data-email'); b.disabled = true; b.textContent = 'Granting…';
          try {
            var gr = await window.AuthGuard.grantUserAccess(em, { name: b.getAttribute('data-name') || '', role: 'Evaluator / Candidate', source: 'Resume Fit Score request' });
            b.textContent = gr && gr.emailResult && gr.emailResult.sent ? 'Access granted ✓ · email sent' : 'Access granted ✓ · email NOT sent';
            setTimeout(loadWaitingList, 1500);
          } catch (e) { b.disabled = false; b.textContent = 'Grant access'; alert('Could not grant access: ' + e.message); }
        });
      });
      var addChecks = async function (email, n, btn) {
        if (!validEmail(email)) { alert('Please enter a valid email.'); return; }
        btn.disabled = true; btn.textContent = 'Adding…';
        try { var g2 = await callServer('grantChecks', { email: email, add: Number(n) || PAY.CHECKS }); btn.textContent = 'Added ✓ (' + g2.quota.remaining + ' left)'; setTimeout(loadWaitingList, 1500); }
        catch (e) { btn.disabled = false; btn.textContent = 'Add checks'; alert('Could not add checks: ' + e.message); }
      };
      each('[data-more]', function (b) { b.addEventListener('click', function () { var em = b.getAttribute('data-more'), inp = box.querySelector('input[data-n="' + em + '"]'); addChecks(em, inp ? inp.value : PAY.CHECKS, b); }); });
      var ab = $('rfsrAddBtn'); if (ab) ab.addEventListener('click', function () { addChecks(($('rfsrAddEmail').value || '').trim().toLowerCase(), $('rfsrAddN').value, ab); });
    } catch (e) { box.innerHTML = '<p class="rfsr-err">Could not load the waiting list: ' + esc(e.message) + '</p>'; }
  }

  /* ---------------------------------------------------------------- init */
  function init() {
    ensureTab(); wrapScore(); setTabVisibility();
    var acc = $('navBtnAccess'); if (acc) acc.addEventListener('click', function () { setTimeout(loadWaitingList, 60); });
  }
  window.addEventListener('cc-auth-changed', function () { ensureTab(); setTabVisibility(); });
  wrapScore();                                   // as early as possible (rfs-client.js is already loaded)
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init); else init();

  window.RFSReports = { gate: gate, handleNonReport: handleNonReport, showMyReports: showMyReports, loadMyReports: loadMyReports, loadWaitingList: loadWaitingList, VERSION: 'reports-4.4.0' };
})();
