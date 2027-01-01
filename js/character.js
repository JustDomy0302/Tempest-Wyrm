import { getClass } from "./classes.js?v=202701011130";
import { getRace, clampColor } from "./races.js?v=202701011130";
import { EMPTY_BONUSES } from "./stats.js?v=202701011130";
import { makeStarterWeapon } from "./items.js?v=202701011130";
import { GOLD_VERSION, START_GOLD, START_TEMPEST_COINS } from "./economy.js?v=202701011130";

export const NAME_MIN = 3;
export const NAME_MAX = 16;
export const MAX_CHARACTERS = 6; // per account

// Letters (any language), numbers, space, hyphen, underscore; starts and ends with a letter or number.
const NAME_RE = /^[\p{L}\p{N}][\p{L}\p{N} _-]*[\p{L}\p{N}]$/u;

// Returns "" if the name is fine, otherwise the language key of the error message.
export function validateName(rawName) {
  const name = rawName.trim();
  if (name.length < NAME_MIN || name.length > NAME_MAX) return "validate.nameLength";
  if (!NAME_RE.test(name)) return "validate.nameChars";
  return "";
}

function newId() {
  if (globalThis.crypto && crypto.randomUUID) return crypto.randomUUID();
  return `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

export function createCharacter(rawName, raceId, classId, colorIdx = 0) {
  const cls = getClass(classId);
  if (!cls) throw new Error("Unknown class");
  if (!getRace(raceId)) throw new Error("Unknown race");
  if (validateName(rawName)) throw new Error("Invalid name");

  return {
    id: newId(),
    name: rawName.trim(),
    raceId,
    classId: cls.id,
    colorIdx: clampColor(colorIdx),
    level: 1,
    xp: 0,
    attack: cls.start.attack,
    endurance: cls.start.endurance,
    unspentPoints: 0,
    gold: START_GOLD,
    goldV: GOLD_VERSION,
    tempestCoins: START_TEMPEST_COINS,
    bag: [],
    equipped: { weapon: makeStarterWeapon(cls.id) },
    shops: {},
    bonuses: { ...EMPTY_BONUSES },
    createdAt: Date.now()
  };
}
