// Economy: one place for the XP / gold / price curves. Pure functions, no imports.
//
// Design targets (all tunable here):
//  - Max level 100. Stamina regenerates 1 point / 4 min (360 / day), max stored 300.
//  - First day (~600 stamina used) -> level 13-15. Level 100 after about half a year of full use
//    (without dungeons, arena or guild bonuses): about 65 000 stamina in total.
//  - Quests last 1-5 minutes (cost 10-50 stamina; minutes = cost / 10).
//  - Gold starts small: a basic starter weapon costs 10 gold, then prices grow with the level.
export const MAX_LEVEL = 100;

// Stamina needed to level up from `level` (fitted to the targets above).
export const staminaPerLevel = (level) => 0.28 * Math.pow(level + 8, 1.866);

// What one stamina point is worth at a level.
export const xpPerStamina = (level) => 3 + 0.5 * level;
// Price curve base (what prices are built from). Prices and income are far below it: gold has to be worth
// something, so a shop can not be emptied every visit. Tune GOLD_INCOME / PRICE_DIVISOR to taste.
const goldCurve = (level) => 0.4 * Math.pow(level, 1.3);
export const GOLD_INCOME = 0.02;
export const goldPerStamina = (level) => Math.max(0.1, GOLD_INCOME * goldCurve(level));
const PRICE_DIVISOR = 55; // one level's worth of the price curve buys 55 starter-slot weapons

const round5 = (n) => Math.max(5, Math.round(n / 5) * 5);

// EXP to go from `level` to the next one.
export const xpForLevel = (level) => round5(staminaPerLevel(level) * xpPerStamina(level));

// Gold a character earns while leveling once (about one level's worth of stamina).
export const goldPerLevel = (level) => staminaPerLevel(level) * goldCurve(level); // price base, not income

// Price of a weapon whose level requirement is `reqLevel` (10 gold at the start).
export const weaponPrice = (reqLevel) => niceRound(goldPerLevel(reqLevel) / PRICE_DIVISOR);

// Every price ends in 0 or 5 and is at least 10.
export function niceRound(n) {
  const step = n < 200 ? 5 : n < 2000 ? 10 : 50;
  return Math.max(10, Math.round(n / step) * step);
}

// Saves from before the gold rework (gold and prices were ten times higher): scale them down once.
export const GOLD_VERSION = 2;
export function migrateGold(ch) {
  if (!ch || ch.goldV === GOLD_VERSION) return ch;
  ch.gold = Math.round((ch.gold || 0) / 10);
  const items = [...(ch.bag || []), ...Object.values(ch.equipped || {}), ...Object.values(ch.shops || {}).flatMap((s) => s?.items || [])];
  for (const item of new Set(items)) if (item && item.price) item.price = niceRound(item.price / 10);
  if (ch.activity && ch.activity.gold) ch.activity.gold = Math.max(1, Math.round(ch.activity.gold / 20)); // income dropped to a twentieth
  ch.goldV = GOLD_VERSION;
  return ch;
}

export const START_GOLD = 10;
export const START_TEMPEST_COINS = 20;
