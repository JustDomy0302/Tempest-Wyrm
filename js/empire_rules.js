// Empire (Layer 1): six buildings, wood and stone, production over real time, one construction at a time. Pure logic, no UI.
import { goldPerStamina, xpPerStamina, niceRound } from "./economy.js?v=202612312028";

export const BUILDINGS = ["citadel", "academy", "lumber", "quarry", "goldpit", "vault"];
export const PRODUCERS = { lumber: "wood", quarry: "stone", goldpit: "gold", academy: "xp" };
export const MAX_BUILDING = 15;
export const BUFFER_HOURS = 24; // producers stop after a day without collecting
export const START_STOCK = { wood: 200, stone: 160 };
const STAMINA_DAY = 360;
const HOUR = 3600000;

export function ensureEmpire(ch, now = Date.now()) {
  const e = (ch.empire ||= {});
  e.levels ||= {};
  for (const id of BUILDINGS) e.levels[id] ||= 1;
  e.wood ??= START_STOCK.wood;
  e.stone ??= START_STOCK.stone;
  e.buf ||= {};
  e.at ||= {};
  for (const id of Object.keys(PRODUCERS)) { e.buf[id] ??= 0; e.at[id] ??= now; }
  e.build ??= null;
  return e;
}

export function ratePerHour(id, level, chLevel) {
  if (id === "lumber") return 20 * Math.pow(level, 1.2);
  if (id === "quarry") return 15 * Math.pow(level, 1.2);
  // gold and EXP follow the hero's level: per building level, 2% of a day's tavern gold and 1% of its EXP
  if (id === "goldpit") return Math.max(3, goldPerStamina(chLevel) * STAMINA_DAY * 0.02) * level / 24;
  if (id === "academy") return xpPerStamina(chLevel) * STAMINA_DAY * 0.01 * level / 24;
  return 0;
}

export const capacity = (vaultLevel) => niceRound(500 * Math.pow(vaultLevel, 1.5));

function produce(e, chLevel, until) {
  for (const id of Object.keys(PRODUCERS)) {
    const hours = Math.max(0, until - e.at[id]) / HOUR;
    const rate = ratePerHour(id, e.levels[id], chLevel);
    const cap = rate * BUFFER_HOURS;
    // an amount above the cap (from a faster rate before) is never taken away
    if (e.buf[id] < cap) e.buf[id] = Math.min(cap, e.buf[id] + rate * hours);
    e.at[id] = Math.max(e.at[id], until);
  }
}

// Brings production and construction up to "now". Returns the id of a building that just finished, or "".
export function settle(ch, now = Date.now()) {
  const e = ensureEmpire(ch, now);
  let done = "";
  if (e.build && e.build.until <= now) {
    produce(e, ch.level, e.build.until);
    done = e.build.id;
    e.levels[done] += 1;
    e.build = null;
  }
  produce(e, ch.level, now);
  return done;
}

export function upgradeCost(ch, id) {
  const level = ensureEmpire(ch).levels[id];
  const mult = id === "citadel" ? 1.5 : id === "vault" ? 0.8 : 1;
  return {
    wood: niceRound(150 * Math.pow(level, 1.8) * mult),
    stone: niceRound(120 * Math.pow(level, 1.8) * mult),
    gold: niceRound(goldPerStamina(ch.level) * 40 * level)
  };
}

export const buildMinutes = (level) => Math.round(5 * Math.pow(level, 2.2));

// Why a building can not be upgraded: "", "max", "citadel", "busy", "vault", "noWood", "noStone", "noGold".
export function upgradeProblem(ch, id) {
  const e = ensureEmpire(ch);
  const level = e.levels[id];
  if (level >= MAX_BUILDING) return "max";
  if (id !== "citadel" && level >= e.levels.citadel) return "citadel";
  if (e.build) return "busy";
  const cost = upgradeCost(ch, id);
  const cap = capacity(e.levels.vault);
  if (Math.max(cost.wood, cost.stone) > cap && Math.max(cost.wood - e.wood, cost.stone - e.stone) > 0) return "vault";
  if (e.wood < cost.wood) return "noWood";
  if (e.stone < cost.stone) return "noStone";
  if ((ch.gold || 0) < cost.gold) return "noGold";
  return "";
}

export function startUpgrade(ch, id, now = Date.now(), instant = false) {
  settle(ch, now);
  const problem = upgradeProblem(ch, id);
  if (problem) return problem;
  const e = ch.empire;
  const cost = upgradeCost(ch, id);
  e.wood -= cost.wood;
  e.stone -= cost.stone;
  ch.gold -= cost.gold;
  e.build = { id, until: instant ? now : now + buildMinutes(e.levels[id]) * 60000 };
  if (instant) settle(ch, now);
  return "";
}

export const ready = (ch, id) => Math.floor(ensureEmpire(ch).buf[id] || 0);

// Takes what a producer has made. Wood and stone only fit up to the vault's capacity.
// Returns the amount; EXP is returned only, the caller adds it to the hero.
export function collect(ch, id, now = Date.now()) {
  settle(ch, now);
  const e = ch.empire;
  const kind = PRODUCERS[id];
  if (!kind) return 0;
  let n = ready(ch, id);
  if (kind === "wood" || kind === "stone") {
    n = Math.max(0, Math.min(n, capacity(e.levels.vault) - e[kind]));
    e[kind] += n;
  } else if (kind === "gold") ch.gold = (ch.gold || 0) + n;
  e.buf[id] -= n;
  return n;
}
