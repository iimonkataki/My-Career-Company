/* Career Readiness Score™ · Google sign-in (Firebase Auth, same project as Resume Fit Score). */
import { firebaseConfig } from './crs-config.js?v=1.0';

let impl = null;
const TEST = typeof window !== 'undefined' && window.__CRS_TEST__ && ['localhost', '127.0.0.1'].includes(location.hostname) ? window.__CRS_TEST__ : null;

export async function initAuth(onChange) {
  if (TEST) {
    // Local automated tests only (never active on www.mycareercompany.com).
    let user = TEST.user || null;
    impl = {
      current: () => user,
      token: async () => TEST.token,
      signIn: async () => { user = TEST.signInAs || TEST.user; onChange(user); },
      signOut: async () => { user = null; onChange(null); },
    };
    setTimeout(() => onChange(user), 0);
    return;
  }
  const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
  const { initializeApp } = await import(SDK + 'firebase-app.js');
  const A = await import(SDK + 'firebase-auth.js');
  const app = initializeApp(firebaseConfig, 'crs-portal');
  const auth = A.getAuth(app);
  await A.setPersistence(auth, A.browserLocalPersistence);
  const provider = new A.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try { await A.getRedirectResult(auth); } catch (e) { console.warn('[CRS] redirect sign-in', e && e.code); }
  impl = {
    current: () => auth.currentUser,
    token: async () => (auth.currentUser ? auth.currentUser.getIdToken() : null),
    signIn: async () => {
      try { await A.signInWithPopup(auth, provider); }
      catch (e) {
        const code = (e && e.code) || '';
        if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') return A.signInWithRedirect(auth, provider);
        if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return null;
        throw e;
      }
    },
    signOut: async () => A.signOut(auth),
  };
  A.onAuthStateChanged(auth, (u) => onChange(u));
}
export const currentUser = () => (impl ? impl.current() : null);
export const getToken = () => (impl ? impl.token() : Promise.resolve(null));
export const signIn = () => impl.signIn();
export const signOutUser = () => impl.signOut();
