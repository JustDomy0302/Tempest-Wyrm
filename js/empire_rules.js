// Empire: Layer 1 economy, Layer 2 orchards, Layer 3 mines; production over real time, one construction at a time. Pure logic, no UI.
import { goldPerStamina, xpPerStamina, niceRound } from "./economy.js?v=202701021040";

export const LAYER_BUILDINGS = {
  1: ["citadel", "academy", "lumber", "quarry", "goldpit", "vault"],
  2: ["apple", "blueberry", "crimson", "plum"],
  3: ["hub", "crystalvein", "goldvein", "metalvein", "deepvault"]
};
export const BUILDINGS = Object.values(LAYER_BUILDINGS).flat();
export const PRODUCERS = {
  lumber: "wood", quarry: "stone", goldpit: "gold", academy: "xp",
  apple: "green", blueberry: "blue", crimson: "red", plum: "purple",
  crystalvein: "crystal", goldvein: "goldbar", metalvein: "iron"
};
export const FRUITS = ["green", "blue", "red", "purple"];
export const ORES = ["crystal", "iron", "goldbar"];
export const MAX_BUILDING = 15;
export const BUFFER_HOURS = 24; // producers stop after a day without collecting
export const START_STOCK = { wood: 200, stone: 160, green: 10, blue: 10, red: 10, purple: 10, crystal: 0, iron: 0, goldbar: 0 };
const PER_DAY = { green: 8, blue: 8, red: 8, purple: 8, crystal: 6, iron: 10, goldbar: 2 }; // at level 1
const STAMINA_DAY = 360;
const HOUR = 3600000;

export function ensureEmpire(ch, now = Date.now()) {
  const e = (ch.empire ||= {});
  e.levels ||= {};
  for (const id of BUILDINGS) e.levels[id] ||= 1;
  for (const kind in START_STOCK) e[kind] ??= START_STOCK[kind];
  e.buf ||= {};
  e.at ||= {};
  for (const id of Object.keys(PRODUCERS)) { e.buf[id] ??= 0; e.at[id] ??= now; }
  e.build ??= null;
  return e;
}

// The building whose level no other may pass: the Hub leads the mines, the Citadel everything else.
export const leaderOf = (id) => (id === "citadel" ? "" : id !== "hub" && LAYER_BUILDINGS[3].includes(id) ? "hub" : "citadel");

export function ratePerHour(id, level, chLevel) {
  if (id === "lumber") return 20 * Math.pow(level, 1.2);
  if (id === "quarry") return 15 * Math.pow(level, 1.2);
  // gold and EXP follow the hero's level: per building level, 2% of a day's tavern gold and 1% of its EXP
  if (id === "goldpit") return Math.max(3, goldPerStamina(chLevel) * STAMINA_DAY * 0.02) * level / 24;
  if (id === "academy") return xpPerStamina(chLevel) * STAMINA_DAY * 0.01 * level / 24;
  return ((PER_DAY[PRODUCERS[id]] || 0) * Math.pow(level, 1.2)) / 24;
}

export const oreCapacity = (vaultLevel) => niceRound(100 * Math.pow(vaultLevel, 1.5));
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

// Each layer is paid with its own materials (plus the hero's gold): wood and stone on Layer 1,
// an orchard's own fruit on Layer 2, the three ores on Layer 3.
const ORE_COST = { crystal: 12, iron: 20, goldbar: 4 }; // at level 1, about two days of mining
const FRUIT_COST = 16; // at level 1, two days of that orchard

export function upgradeCost(ch, id) {
  const level = ensureEmpire(ch).levels[id];
  const grow = Math.pow(level, 1.8);
  const mult = id === "citadel" ? 1.5 : id === "hub" ? 1.2 : id === "vault" || id === "deepvault" ? 0.8 : 1;
  const cost = {};
  if (LAYER_BUILDINGS[2].includes(id)) cost[PRODUCERS[id]] = niceRound(FRUIT_COST * grow);
  else if (LAYER_BUILDINGS[3].includes(id)) for (const kind of ORES) cost[kind] = niceRound(ORE_COST[kind] * grow * mult);
  else {
    cost.wood = niceRound(150 * grow * mult);
    cost.stone = niceRound(120 * grow * mult);
  }
  cost.gold = niceRound(goldPerStamina(ch.level) * 40 * level);
  return cost;
}

export const buildMinutes = (level) => Math.round(5 * Math.pow(level, 2.2));

// Why a building can not be upgraded: "", "max", "citadel", "hub", "busy", "vault", "deepvault" or "no" + the missing resource.
export function upgradeProblem(ch, id) {
  const e = ensureEmpire(ch);
  const level = e.levels[id];
  if (level >= MAX_BUILDING) return "max";
  const leader = leaderOf(id);
  if (leader && level >= e.levels[leader]) return leader;
  if (e.build) return "busy";
  const cost = upgradeCost(ch, id);
  const short = Object.keys(cost).filter((kind) => kind !== "gold" && e[kind] < cost[kind]);
  // a price the store can not even hold asks for a bigger store first
  if (short.some((kind) => (kind === "wood" || kind === "stone") && cost[kind] > capacity(e.levels.vault))) return "vault";
  if (short.some((kind) => ORES.includes(kind) && cost[kind] > oreCapacity(e.levels.deepvault))) return "deepvault";
  if (short.length) return "no" + short[0][0].toUpperCase() + short[0].slice(1);
  if ((ch.gold || 0) < cost.gold) return "noGold";
  return "";
}

export function startUpgrade(ch, id, now = Date.now(), instant = false) {
  settle(ch, now);
  const problem = upgradeProblem(ch, id);
  if (problem) return problem;
  const e = ch.empire;
  const cost = upgradeCost(ch, id);
  for (const [kind, n] of Object.entries(cost)) {
    if (kind === "gold") ch.gold -= n;
    else e[kind] -= n;
  }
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
  } else if (ORES.includes(kind)) {
    n = Math.max(0, Math.min(n, oreCapacity(e.levels.deepvault) - e[kind]));
    e[kind] += n;
  } else if (FRUITS.includes(kind)) {
    e[kind] += n;
  } else if (kind === "gold") ch.gold = (ch.gold || 0) + n;
  e.buf[id] -= n;
  return n;
}
