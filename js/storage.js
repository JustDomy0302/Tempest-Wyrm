import { FIREBASE_BASE } from "./auth.js";

// Karakter mentése és betöltése a fiókhoz kötve (egy fiók = egy karakter, egyelőre).
// Két háttér: Firestore (éles) és localStorage (demó).

function createDemoStorage() {
  const keyFor = (uid) => `tw_demo_char_${uid}`;
  return {
    async loadCharacter(uid) {
      try {
        const raw = localStorage.getItem(keyFor(uid));
        return raw ? JSON.parse(raw) : null;
      } catch {
        return null;
      }
    },
    async saveCharacter(uid, character) {
      localStorage.setItem(keyFor(uid), JSON.stringify(character));
    }
  };
}

async function createFirestoreStorage(app) {
  const fs = await import(`${FIREBASE_BASE}/firebase-firestore.js`);
  const db = fs.getFirestore(app);
  return {
    async loadCharacter(uid) {
      const snap = await fs.getDoc(fs.doc(db, "characters", uid));
      return snap.exists() ? snap.data() : null;
    },
    async saveCharacter(uid, character) {
      await fs.setDoc(fs.doc(db, "characters", uid), character);
    }
  };
}

export async function createStorage(auth) {
  if (auth.mode === "firebase") return createFirestoreStorage(auth.app);
  return createDemoStorage();
}
