import { firebaseConfig } from "./config.js?v=202612262011";

const FIREBASE_VERSION = "10.14.1";
export const FIREBASE_BASE = `https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}`;

// Returns the language key of the error message (see js/lang/en.js).
export function errorKey(err) {
  const code = err && err.code;
  return code && code.includes("/") && !code.startsWith("auth/internal") ? code : "error.generic";
}

function demoError(code) {
  const e = new Error(code);
  e.code = code;
  return e;
}

// ---------- Firebase háttér ----------
async function createFirebaseAuth() {
  const [{ initializeApp }, fb] = await Promise.all([
    import(`${FIREBASE_BASE}/firebase-app.js`),
    import(`${FIREBASE_BASE}/firebase-auth.js`)
  ]);
  const app = initializeApp(firebaseConfig);
  const auth = fb.getAuth(app);
  auth.languageCode = "en";

  return {
    mode: "firebase",
    app,
    onChange(cb) {
      fb.onAuthStateChanged(auth, (u) => cb(u ? { email: u.email, uid: u.uid } : null));
    },
    async register(email, password) {
      await fb.createUserWithEmailAndPassword(auth, email, password);
    },
    async login(email, password) {
      await fb.signInWithEmailAndPassword(auth, email, password);
    },
    async logout() {
      await fb.signOut(auth);
    },
    async resetPassword(email) {
      await fb.sendPasswordResetEmail(auth, email);
    }
  };
}

// ---------- Demó háttér (csak teszteléshez, localStorage) ----------
const USERS_KEY = "tw_demo_users";
const SESSION_KEY = "tw_demo_session";

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // privát módban a mentés meghiúsulhat, ilyenkor a demó nem őrzi meg az adatokat
  }
}

async function hashPassword(salt, password) {
  const text = `${salt}:${password}`;
  if (globalThis.crypto && crypto.subtle) {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
  }
  // Tartalék (csak demó): egyszerű FNV-1a hash, ha nincs biztonságos környezet.
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16);
}

function randomSalt() {
  if (globalThis.crypto && crypto.getRandomValues) {
    return Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, "0")).join("");
  }
  return String(Math.random()).slice(2);
}

function createDemoAuth() {
  let listener = () => {};
  const notify = (user) => listener(user);

  return {
    mode: "demo",
    onChange(cb) {
      listener = cb;
      const session = readJson(SESSION_KEY, null);
      cb(session && session.email ? { email: session.email, uid: session.email } : null);
    },
    async register(email, password) {
      const users = readJson(USERS_KEY, {});
      if (users[email]) throw demoError("demo/email-taken");
      const salt = randomSalt();
      users[email] = { salt, hash: await hashPassword(salt, password) };
      writeJson(USERS_KEY, users);
      writeJson(SESSION_KEY, { email });
      notify({ email, uid: email });
    },
    async login(email, password) {
      const users = readJson(USERS_KEY, {});
      const entry = users[email];
      if (!entry || (await hashPassword(entry.salt, password)) !== entry.hash) {
        throw demoError("demo/bad-credentials");
      }
      writeJson(SESSION_KEY, { email });
      notify({ email, uid: email });
    },
    async logout() {
      try { localStorage.removeItem(SESSION_KEY); } catch { /* nincs teendő */ }
      notify(null);
    },
    async resetPassword() {
      // Demó módban nincs e-mail küldés, a felület ugyanazt az üzenetet mutatja.
    }
  };
}

export async function createAuth() {
  if (firebaseConfig.apiKey) return createFirebaseAuth();
  return createDemoAuth();
}
