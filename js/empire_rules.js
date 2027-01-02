// Empire: Layer 1 economy, Layer 2 zoo and orchards, Layer 3 mines; production over real time. Every layer has its own
// main building, materials and builders. Pure logic, no UI.
import { goldPerStamina, xpPerStamina, niceRound } from "./economy.js?v=202701021121";

export const LAYER_BUILDINGS = {
  1: ["citadel", "academy", "lumber", "quarry", "goldpit", "vault"],
  2: ["sanctuary", "apple", "blueberry", "crimson", "plum"],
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
export const ORCHARDS = ["apple", "blueberry", "crimson", "plum"]; // they grow with the Zoo Sanctuary
export const MAIN_BUILDING = { 1: "citadel", 2: "sanctuary", 3: "hub" };
export const layerOf = (id) => Number(Object.keys(LAYER_BUILDINGS).find((l) => LAYER_BUILDINGS[l].includes(id)));
// Pets by the fruit colour they eat, in unlocking order: a later one is the stronger one.
export const PETS = {
  red: ["scorpion", "lion", "fox", "serpent", "phoenix"],
  purple: ["hydra", "dragon", "seahorse", "moth", "axolotl"],
  green: ["turtle", "deer", "toad", "imp", "panther"],
  blue: ["stingray", "beetle", "angler", "dragon", "phoenix"]
};
export const MAX_PET = 100;
export const EMPIRE_LEVEL = 20; // hero level that opens the Empire, with the first two pets of every colour
const PET_BONUS = 0.002; // extra orchard production per pet level of that colour
export const MAX_BUILDING = 15;
export const BUFFER_HOURS = 24; // producers stop after a day without collecting
export const START_STOCK = { wood: 200, stone: 160, green: 10, blue: 10, red: 10, purple: 10, crystal: 0, iron: 0, goldbar: 0 };
const PER_DAY = { green: 8, blue: 8, red: 8, purple: 8, crystal: 6, iron: 10, goldbar: 2 }; // at level 1
const STAMINA_DAY = 360;
const HOUR = 3600000;

export function ensureEmpire(ch, now = Date.now()) {
  const e = (ch.empire ||= {});
  e.levels ||= {};
  // saves from before the Zoo: it starts at the best orchard the player already had
  e.levels.sanctuary ||= Math.max(1, ...ORCHARDS.map((id) => e.levels[id] || 1));
  for (const id of BUILDINGS) e.levels[id] ||= 1;
  for (const id of ORCHARDS) e.levels[id] = e.levels.sanctuary;
  e.pets ||= {};
  for (const kind in START_STOCK) e[kind] ??= START_STOCK[kind];
  e.buf ||= {};
  e.at ||= {};
  for (const id of Object.keys(PRODUCERS)) { e.buf[id] ??= 0; e.at[id] ??= now; }
  e.builds ||= {};
  if (e.build) { // one shared builder before: move it to its own layer
    const id = ORCHARDS.includes(e.build.id) ? "sanctuary" : e.build.id;
    e.builds[layerOf(id)] = { id, until: e.build.until };
  }
  delete e.build;
  return e;
}

// The main building of the layer: no other building there may pass its level.
export const leaderOf = (id) => (id === MAIN_BUILDING[layerOf(id)] ? "" : MAIN_BUILDING[layerOf(id)]);

export const petsUnlocked = (chLevel) => (chLevel < EMPIRE_LEVEL ? 0 : Math.min(5, 2 + Math.floor((chLevel - EMPIRE_LEVEL) / 10)));
export const petUnlockLevel = (index) => EMPIRE_LEVEL + Math.max(0, index - 1) * 10;
export const petLevel = (ch, key) => ensureEmpire(ch).pets[key] || 1;
export const petFood = (level) => Math.round(2 + level * 0.4); // fruit for the next level
export function petBonus(ch, colour) {
  const names = PETS[colour].slice(0, petsUnlocked(ch.level));
  return names.reduce((sum, name) => sum + petLevel(ch, `${colour}_${name}`), 0) * PET_BONUS;
}

// Why a pet can not be fed: "", "locked", "max" or "noFruit".
export function feedProblem(ch, key) {
  const [colour, name] = key.split("_");
  if (PETS[colour].indexOf(name) >= petsUnlocked(ch.level)) return "locked";
  const level = petLevel(ch, key);
  if (level >= MAX_PET) return "max";
  return ensureEmpire(ch)[colour] < petFood(level) ? "noFruit" : "";
}

// Feeds up to "times" levels into a pet and returns how many it gained.
export function feedPet(ch, key, times = 1, now = Date.now()) {
  settle(ch, now); // what has grown so far grew with the old bonus
  const colour = key.split("_")[0];
  let gained = 0;
  while (gained < times && !feedProblem(ch, key)) {
    const level = petLevel(ch, key);
    ch.empire[colour] -= petFood(level);
    ch.empire.pets[key] = level + 1;
    gained++;
  }
  return gained;
}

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

// Production per hour of a building at a level, with the pets' help for the orchards.
export function rateOf(ch, id, level) {
  const rate = ratePerHour(id, level, ch.level);
  return ORCHARDS.includes(id) ? rate * (1 + petBonus(ch, PRODUCERS[id])) : rate;
}

function produce(ch, until) {
  const e = ch.empire;
  for (const id of Object.keys(PRODUCERS)) {
    const hours = Math.max(0, until - e.at[id]) / HOUR;
    const rate = rateOf(ch, id, e.levels[id]);
    const cap = rate * BUFFER_HOURS;
    // an amount above the cap (from a faster rate before) is never taken away
    if (e.buf[id] < cap) e.buf[id] = Math.min(cap, e.buf[id] + rate * hours);
    e.at[id] = Math.max(e.at[id], until);
  }
}

// Brings production and construction up to "now". Returns the ids of the buildings that just finished.
export function settle(ch, now = Date.now()) {
  const e = ensureEmpire(ch, now);
  const done = [];
  for (const [layer, build] of Object.entries(e.builds).sort((a, b) => a[1].until - b[1].until)) {
    if (build.until > now) continue;
    produce(ch, build.until);
    e.levels[build.id] += 1;
    delete e.builds[layer];
    ensureEmpire(ch, now); // the orchards follow the Zoo
    done.push(build.id);
  }
  produce(ch, now);
  return done;
}

// Each layer is paid with its own materials (plus the hero's gold): wood and stone on Layer 1,
// the same amount of all four fruits on Layer 2, the three ores on Layer 3.
const ORE_COST = { crystal: 12, iron: 20, goldbar: 4 }; // at level 1, about two days of mining
const FRUIT_COST = 16; // of each fruit at level 1, two days of an orchard

export function upgradeCost(ch, id) {
  const level = ensureEmpire(ch).levels[id];
  const grow = Math.pow(level, 1.8);
  const mult = id === "citadel" ? 1.5 : id === "hub" ? 1.2 : id === "vault" || id === "deepvault" ? 0.8 : 1;
  const cost = {};
  if (layerOf(id) === 2) for (const kind of FRUITS) cost[kind] = niceRound(FRUIT_COST * grow);
  else if (layerOf(id) === 3) for (const kind of ORES) cost[kind] = niceRound(ORE_COST[kind] * grow * mult);
  else {
    cost.wood = niceRound(150 * grow * mult);
    cost.stone = niceRound(120 * grow * mult);
  }
  cost.gold = niceRound(goldPerStamina(ch.level) * 40 * level);
  return cost;
}

export const buildMinutes = (level) => Math.round(5 * Math.pow(level, 2.2));

// Why a building can not be upgraded: "", "zoo", "max", "citadel", "sanctuary", "hub", "busy", "vault", "deepvault" or "no" + the missing resource.
export function upgradeProblem(ch, id) {
  const e = ensureEmpire(ch);
  const level = e.levels[id];
  if (ORCHARDS.includes(id)) return "zoo";
  if (level >= MAX_BUILDING) return "max";
  const leader = leaderOf(id);
  if (leader && level >= e.levels[leader]) return leader;
  if (e.builds[layerOf(id)]) return "busy";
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
  e.builds[layerOf(id)] = { id, until: instant ? now : now + buildMinutes(e.levels[id]) * 60000 };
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

// ---------- Pet Arena ----------
// Colour fights colour: the highest-level pet of that colour goes in. Wins pay that colour's fruit.
export const ARENA_WINS = 10; // rewarded wins per day, all colours together
export const ARENA_FRUIT = 3;

export function champion(ch, colour) {
  let best = null;
  PETS[colour].slice(0, petsUnlocked(ch.level)).forEach((name, index) => {
    const level = petLevel(ch, `${colour}_${name}`);
    if (!best || level >= best.level) best = { key: `${colour}_${name}`, index, level }; // a tie goes to the later, stronger one
  });
  return best;
}

export const petPower = (index, level) => (level + 10) * (1 + 0.12 * index);

const dayKey = (now) => new Date(now).toLocaleDateString("sv-SE");
export function arenaWins(ch, now = Date.now()) {
  const record = ensureEmpire(ch).arena;
  return record?.day === dayKey(now) ? record.wins : 0;
}

// A pet's numbers in a fight. It attacks like one of the classes (with that class's first weapon).
export function petFighter(pet, classId) {
  const damage = Math.round(petPower(pet.index, pet.level));
  return { ...pet, classId, img: `assets/pets/${pet.key}.webp`, damage, maxHp: Math.round(petPower(pet.index, pet.level) * 6), critPct: 20, critMult: 1.5 };
}

// The whole fight, decided at once; the log is what the fight screen plays ("a" is the player's side).
export function duel(me, foe, rng = Math.random) {
  const both = [me, foe];
  const hp = [me.maxHp, foe.maxHp];
  const log = [];
  let side = rng() < 0.5 ? 0 : 1;
  while (hp[0] > 0 && hp[1] > 0) {
    const crit = rng() * 100 < both[side].critPct;
    const dmg = Math.round(both[side].damage * (0.8 + rng() * 0.4) * (crit ? both[side].critMult : 1));
    hp[1 - side] = Math.max(0, hp[1 - side] - dmg);
    log.push({ side: side ? "b" : "a", dmg, crit, hpA: hp[0], hpB: hp[1] });
    side = 1 - side;
  }
  return { log, won: hp[0] > 0 };
}

// One fight against a wild pet of the same colour. Returns null when there is no pet or no win left today.
export function petFight(ch, colour, now = Date.now(), rng = Math.random) {
  const classes = ["warrior", "hunter", "necromancer", "druid"];
  settle(ch, now);
  const mine = champion(ch, colour);
  const wins = arenaWins(ch, now);
  if (!mine || wins >= ARENA_WINS) return null;
  const names = PETS[colour];
  const index = Math.max(0, Math.min(names.length - 1, mine.index + Math.floor(rng() * 3) - 1));
  const level = Math.max(1, Math.min(MAX_PET, mine.level + Math.floor(rng() * 6) - 4)); // mostly a touch weaker
  const me = petFighter(mine, ch.classId || "warrior");
  const foe = petFighter({ key: `${colour}_${names[index]}`, index, level }, classes[Math.floor(rng() * classes.length)]);
  const result = duel(me, foe, rng);
  if (result.won) ch.empire[colour] += ARENA_FRUIT;
  ch.empire.arena = { day: dayKey(now), wins: wins + (result.won ? 1 : 0) };
  return { color: colour, me, foe, ...result };
}
