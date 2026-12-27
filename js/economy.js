// Economy: one place for the XP / gold / price curves. Pure functions, no imports.
//
// Design targets (all tunable here):
//  - Max level 100. Stamina regenerates 1 point / 4 min (360 / day), max stored 300.
//  - First day (~600 stamina used) -> level 13-15. Level 100 after about half a year of full use
//    (without dungeons, arena or guild bonuses): about 65 000 stamina in total.
//  - Quests last 1-5 minutes (cost 10-50 stamina; minutes = cost / 10).
//  - Gold starts small: a basic starter weapon costs 5 gold, then prices grow with the level.
export const MAX_LEVEL = 100;

// Stamina needed to level up from `level` (fitted to the targets above).
export const staminaPerLevel = (level) => 0.28 * Math.pow(level + 8, 1.866);

// What one stamina point is worth at a level.
export const xpPerStamina = (level) => 3 + 0.5 * level;
// Price curve base (what prices are built from) and the real income, which is only a part of it:
// gold has to be worth something, so a shop can not be emptied every visit. Tune GOLD_INCOME to taste.
const goldCurve = (level) => 0.4 * Math.pow(level, 1.3);
export const GOLD_INCOME = 0.4;
export const goldPerStamina = (level) => GOLD_INCOME * goldCurve(level);

const round5 = (n) => Math.max(5, Math.round(n / 5) * 5);

// EXP to go from `level` to the next one.
export const xpForLevel = (level) => round5(staminaPerLevel(level) * xpPerStamina(level));

// Gold a character earns while leveling once (about one level's worth of stamina).
export const goldPerLevel = (level) => staminaPerLevel(level) * goldCurve(level); // price base, not income

// Price of a weapon whose level requirement is `reqLevel` (5 gold at the start). A full set of 8 pieces
// costs roughly what one level of questing pays at that level.
export const weaponPrice = (reqLevel) => Math.max(5, Math.round(goldPerLevel(reqLevel) / 5.5));

// Rounds prices nicely: whole gold when small, then steps of 5 / 10 / 50.
export function niceRound(n) {
  if (n < 20) return Math.max(1, Math.round(n));
  if (n < 200) return Math.round(n / 5) * 5;
  if (n < 2000) return Math.round(n / 10) * 10;
  return Math.round(n / 50) * 50;
}

export const START_GOLD = 20;
export const START_TEMPEST_COINS = 20;
