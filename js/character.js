import { getClass } from "./classes.js";
import { EMPTY_BONUSES } from "./stats.js";

export const NAME_MIN = 3;
export const NAME_MAX = 16;

// Betűk (bármely nyelv), számok, szóköz, kötőjel, alsó vonal; betűvel vagy számmal kezdődik és végződik.
const NAME_RE = /^[\p{L}\p{N}][\p{L}\p{N} _-]*[\p{L}\p{N}]$/u;

// Üres szöveget ad vissza, ha a név rendben van, különben a hibaüzenetet.
export function validateName(rawName) {
  const name = rawName.trim();
  if (name.length < NAME_MIN || name.length > NAME_MAX) {
    return `A név ${NAME_MIN}-${NAME_MAX} karakter hosszú legyen.`;
  }
  if (!NAME_RE.test(name)) {
    return "A név csak betűt, számot, szóközt, kötőjelet és alsó vonalat tartalmazhat, és betűvel vagy számmal kezdődjön és végződjön.";
  }
  return "";
}

export function createCharacter(rawName, classId) {
  const cls = getClass(classId);
  if (!cls) throw new Error("Ismeretlen osztály");
  const nameError = validateName(rawName);
  if (nameError) throw new Error(nameError);

  return {
    name: rawName.trim(),
    classId: cls.id,
    level: 1,
    xp: 0,
    attack: cls.start.attack,
    endurance: cls.start.endurance,
    unspentPoints: 0,
    bonuses: { ...EMPTY_BONUSES },
    createdAt: Date.now()
  };
}
