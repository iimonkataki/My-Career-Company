/* Career Readiness Score™ · calls to the private scoring service (Google Apps Script web app). */
import { ENGINE_URL } from './crs-config.js?v=1.0';
import { getToken } from './crs-auth.js?v=1.0';

const TEST = typeof window !== 'undefined' && window.__CRS_TEST__ && ['localhost', '127.0.0.1'].includes(location.hostname) ? window.__CRS_TEST__ : null;
const url = () => (TEST && TEST.engineUrl) || ENGINE_URL;
export const engineConfigured = () => !!(TEST && TEST.engineUrl) || /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(String(ENGINE_URL || ''));

/** Calls an action. Read-only actions retry once on network errors; writes never retry automatically. */
export async function call(action, payload = {}, { timeout = 90000, retry } = {}) {
  if (!engineConfigured()) throw new Error('The scoring service is not connected yet. Paste the Apps Script web app URL into ENGINE_URL in crs-config.js.');
  const idToken = await getToken();
  if (!idToken) throw new Error('Please sign in again.');
  const canRetry = retry !== undefined ? retry : ['whoami', 'myReports', 'getReport', 'getPdf', 'adminList', 'accessList', 'auditList'].includes(action);
  let lastErr;
  for (let attempt = 0; attempt < (canRetry ? 2 : 1); attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeout);
    try {
      const res = await fetch(url(), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action, idToken, ...payload }), signal: ctrl.signal, redirect: 'follow' });
      let out;
      try { out = await res.json(); } catch { throw new Error('The scoring service sent an unexpected reply. Please try again in a minute.'); }
      if (!out.ok) { const e = new Error(out.error || 'Something went wrong.'); e.server = true; throw e; }
      return out;
    } catch (e) {
      lastErr = e.name === 'AbortError' ? new Error('The scoring service took too long to reply. Please try again.') : e;
      if (e.server) throw lastErr;
      await new Promise((r) => setTimeout(r, 1500));
    } finally { clearTimeout(timer); }
  }
  throw lastErr;
}
