import { FIREBASE_BASE } from "./auth.js?v=202701021221";

// Characters are stored per account, several per account.
// Two backends: Firestore (live) and localStorage (demo).
// Which character was used last is remembered per device (not important data).

function createDemoStorage() {
  const keyFor = (uid) => `tw_demo_chars_${uid}`;
  const read = (uid) => {
    try {
      const raw = localStorage.getItem(keyFor(uid));
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch {
      return [];
    }
  };
  return {
    async listCharacters(uid) {
      return read(uid).sort((a, b) => a.createdAt - b.createdAt);
    },
    async saveCharacter(uid, character) {
      const list = read(uid).filter((c) => c.id !== character.id);
      list.push(character);
      localStorage.setItem(keyFor(uid), JSON.stringify(list));
    },
    async deleteCharacter(uid, id) {
      const list = read(uid).filter((c) => c.id !== id);
      localStorage.setItem(keyFor(uid), JSON.stringify(list));
    }
  };
}

async function createFirestoreStorage(app) {
  const fs = await import(`${FIREBASE_BASE}/firebase-firestore.js`);
  // Items carry optional fields that can be undefined (art, epicSet); Firestore rejects those unless told to skip them.
  const db = fs.initializeFirestore(app, { ignoreUndefinedProperties: true });
  return {
    async listCharacters(uid) {
      const snap = await fs.getDocs(fs.collection(db, "users", uid, "characters"));
      return snap.docs.map((d) => d.data()).sort((a, b) => a.createdAt - b.createdAt);
    },
    async saveCharacter(uid, character) {
      await fs.setDoc(fs.doc(db, "users", uid, "characters", character.id), character);
    },
    async deleteCharacter(uid, id) {
      await fs.deleteDoc(fs.doc(db, "users", uid, "characters", id));
    }
  };
}

export async function createStorage(auth) {
  const backend = auth.mode === "firebase" ? await createFirestoreStorage(auth.app) : createDemoStorage();
  const lastKey = (uid) => `tw_last_char_${uid}`;
  return {
    ...backend,
    getLastCharacterId(uid) {
      try { return localStorage.getItem(lastKey(uid)); } catch { return null; }
    },
    setLastCharacterId(uid, id) {
      try { localStorage.setItem(lastKey(uid), id); } catch { /* nothing to do */ }
    }
  };
}
