// Town Guard and Tavern quests: timed activities that pay EXP, gold and loot. Pure logic, no UI.
// All numbers here are placeholders to tune later.
import { RULES } from "./stats.js?v=202612312016";
import { isTestMode } from "./settings.js?v=202612312016";
import { xpForLevel, xpPerStamina, goldPerStamina, MAX_LEVEL } from "./economy.js?v=202612312016";
import { bagHasRoom, bagKind, lootItem, sellPrice } from "./items.js?v=202612312016";

export { MAX_LEVEL };
export const STAMINA_MAX = 300;
export const STAMINA_REFILL = 100;
export const STAMINA_REFILL_COST = 20; // Tempest Coins
export const STAMINA_REGEN_MIN = 4; // minutes per stamina point
export const MIN_HOURS = 1;
export const MAX_HOURS = 10;

const atLeast1 = (n) => Math.max(1, Math.round(n));

// Guard posts: rewards per hour. An hour is worth a few "stamina equivalents" of XP and gold (regeneration
// alone gives 15 stamina an hour, so standing guard stays a side income).
export const GUARD_POSTS = [
  { id: "golden", name: "Golden Vault Spire", art: "assets/places/guard_golden.webp", xpEq: 2.25, goldEq: 16 },
  { id: "storm", name: "Storm Rune Bastion", art: "assets/places/guard_storm.webp", xpEq: 9, goldEq: 4 }
];

export function guardRates(post, level) {
  return { xp: atLeast1(post.xpEq * xpPerStamina(level)), gold: atLeast1(post.goldEq * goldPerStamina(level)) };
}

// Tavern quests: 1-5 minutes. The duration is always a tenth of the stamina cost (minutes = cost / 10).
// The tavern board offers 3 quests with different lengths; every quest has its own random XP and gold
// multiplier, so the longest quest is not automatically the best per minute.
export const QUEST_AREAS = [
  { area: "desert", name: "Sunscar Ruins", art: "assets/places/q_desert.webp" },
  { area: "snow", name: "Frostpeak Pass", art: "assets/places/q_snow.webp" },
  { area: "bamboo", name: "Whispering Bamboo Grove", art: "assets/places/q_bamboo.webp" },
  { area: "crystalcave", name: "Prism Caverns", art: "assets/places/q_crystalcave.webp" },
  { area: "autumn", name: "Amberwood Graves", art: "assets/places/q_autumn.webp" },
  { area: "seacave", name: "Tidegrotto", art: "assets/places/q_seacave.webp" },
  { area: "geyser", name: "Steamcrater Lake", art: "assets/places/q_geyser.webp" },
  { area: "jungle", name: "Mistvine Ruins", art: "assets/places/q_jungle.webp" },
  { area: "fireice", name: "Cinderfrost Waste", art: "assets/places/q_fireice.webp" },
  { area: "quarry", name: "Stormquarry", art: "assets/places/q_quarry.webp" },
  { area: "icestorm", name: "Frostbolt Arena", art: "assets/places/q_icestorm.webp" },
  { area: "lava", name: "Ashpeak Caldera", art: "assets/places/q_lava.webp" },
  { area: "castle", name: "Thunderkeep Court", art: "assets/places/q_castle.webp" },
  { area: "firearena", name: "Emberthrone Pit", art: "assets/places/q_firearena.webp" },
  { area: "greenlava", name: "Venomflow Basin", art: "assets/places/q_greenlava.webp" },
  { area: "swamp", name: "Stormfen Catacombs", art: "assets/places/q_swamp.webp" },
  { area: "greenstorm", name: "Toxic Tempest", art: "assets/places/q_greenstorm.webp" },
  { area: "vortex", name: "Voidmaw Rift", art: "assets/places/q_vortex.webp" },
  { area: "canyon", name: "Violet Chasm", art: "assets/places/q_canyon.webp" },
  { area: "crystals", name: "Amethyst Obelisks", art: "assets/places/q_crystals.webp" }
];
export const BOARD_SIZE = 2;
const QUEST_XP_BONUS = 1.25;

export const questMinutes = (quest) => quest.minutes;

export function makeQuestBoard(rng = Math.random) {
  const mult = () => Math.round((0.75 + rng() * 0.55) * 20) / 20; // 0.75 ... 1.30
  for (let tries = 0; tries < 30; tries++) {
    const mins = [1, 2, 3, 4, 5].sort(() => rng() - 0.5).slice(0, BOARD_SIZE).sort((x, y) => x - y);
    const board = mins.map((m, i) => {
      const area = QUEST_AREAS[Math.floor(rng() * QUEST_AREAS.length)];
      return { id: `${area.area}-${m}-${Math.floor(rng() * 1e6)}`, area: area.area, name: area.name, art: area.art, minutes: m, cost: m * 10,
        xpMul: mult(), goldMul: mult(), lootPct: Math.max(5, Math.round(10 + m * 5 + (rng() * 10 - 4))) };
    });
    const best = board.reduce((b, q) => (q.xpMul > b.xpMul ? q : b));
    if (best !== board[board.length - 1] || tries === 29) return board; // the best XP / minute is not the longest quest
  }
}

export function ensureQuestBoard(ch) {
  if (!Array.isArray(ch.questBoard) || !ch.questBoard.length || !ch.questBoard[0].minutes || ch.questBoard.length !== BOARD_SIZE || ch.questBoard.some((q) => !QUEST_AREAS.some((a) => a.area === q.area))) ch.questBoard = makeQuestBoard();
  return ch.questBoard;
}

export function questRewards(quest, level) {
  return { xp: atLeast1(quest.cost * xpPerStamina(level) * quest.xpMul * QUEST_XP_BONUS), gold: atLeast1(quest.cost * goldPerStamina(level) * quest.goldMul) };
}

export function ensureActivityState(ch, now = Date.now()) {
  if (!ch.stamina) ch.stamina = { value: STAMINA_MAX, at: now };
  if (ch.activity === undefined) ch.activity = null;
  return ch;
}

// Stamina refills by itself over time.
export function staminaNow(ch, now = Date.now()) {
  if (isTestMode()) return STAMINA_MAX; // test mode: infinite stamina
  ensureActivityState(ch, now);
  const gained = Math.floor((now - ch.stamina.at) / (STAMINA_REGEN_MIN * 60000));
  return Math.min(STAMINA_MAX, ch.stamina.value + Math.max(0, gained));
}

function setStamina(ch, value, now) {
  ch.stamina = { value: Math.max(0, Math.min(STAMINA_MAX, value)), at: now };
}

export function refillStamina(ch, now = Date.now()) {
  if (isTestMode()) return "full";
  if ((ch.tempestCoins || 0) < STAMINA_REFILL_COST) return "noCoins";
  const cur = staminaNow(ch, now);
  if (cur >= STAMINA_MAX) return "full";
  ch.tempestCoins -= STAMINA_REFILL_COST;
  setStamina(ch, cur + STAMINA_REFILL, now);
  return "";
}

export const isBusy = (ch) => !!ch.activity;
export const isFinished = (ch, now = Date.now()) => !!ch.activity && now >= ch.activity.endsAt;
export const timeLeft = (ch, now = Date.now()) => (ch.activity ? Math.max(0, ch.activity.endsAt - now) : 0);

export function startGuard(ch, postId, hours, now = Date.now()) {
  ensureActivityState(ch, now);
  const post = GUARD_POSTS.find((p) => p.id === postId);
  if (!post || ch.activity) return "busy";
  const h = Math.max(MIN_HOURS, Math.min(MAX_HOURS, Math.round(hours)));
  const rate = guardRates(post, ch.level);
  ch.activity = { type: "guard", id: post.id, name: post.name, startedAt: now, endsAt: now + h * 3600000, xp: rate.xp * h, gold: rate.gold * h, loot: false };
  return "";
}

export function startQuest(ch, questId, now = Date.now(), rng = Math.random) {
  ensureActivityState(ch, now);
  const quest = ensureQuestBoard(ch).find((q) => q.id === questId);
  if (!quest || ch.activity) return "busy";
  const cur = staminaNow(ch, now);
  if (cur < quest.cost) return "noStamina";
  if (!isTestMode()) setStamina(ch, cur - quest.cost, now);
  const rw = questRewards(quest, ch.level);
  ch.activity = { type: "quest", id: quest.id, area: quest.area, name: quest.name, startedAt: now, endsAt: now + questMinutes(quest) * 60000, xp: rw.xp, gold: rw.gold, loot: rng() * 100 < quest.lootPct };
  return "";
}

// Adds EXP and applies level ups (5 stat points per level). Returns how many levels were gained.
export function addXp(ch, amount) {
  ch.xp = (ch.xp || 0) + amount;
  let gained = 0;
  while (ch.level < MAX_LEVEL && ch.xp >= xpForLevel(ch.level)) {
    ch.xp -= xpForLevel(ch.level);
    ch.level += 1;
    ch.unspentPoints = (ch.unspentPoints || 0) + RULES.pointsPerLevel;
    gained += 1;
  }
  if (ch.level >= MAX_LEVEL) ch.xp = Math.min(ch.xp, xpForLevel(ch.level) - 1);
  return gained;
}

// Pays out a finished activity. Returns a summary, or null if nothing is ready.
// Abandons a running guard duty (no reward). Quests cannot be cancelled.
export function cancelGuard(ch) {
  if (!ch.activity || ch.activity.type !== "guard") return false;
  ch.activity = null;
  return true;
}

export function claimActivity(ch, now = Date.now(), rng = Math.random) {
  if (!isFinished(ch, now)) return null;
  const act = ch.activity;
  ch.gold = (ch.gold || 0) + act.gold;
  const levels = addXp(ch, act.xp);
  let item = null;
  let soldFor = 0;
  if (act.loot) {
    item = act.item || lootItem(ch, rng); // the item shown in the fight rewards is the one that lands in the bag
    if (bagHasRoom(ch, bagKind(item))) ch.bag.push(item);
    else { soldFor = sellPrice(item); ch.gold += soldFor; }
  }
  if (act.type === "quest") ch.questBoard = makeQuestBoard(); // a fresh board after every quest
  ch.activity = null;
  return { gold: act.gold, xp: act.xp, levels, item, soldFor };
}

export function formatDuration(ms) {
  const total = Math.ceil(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h) return `${h}h ${String(m).padStart(2, "0")}m`;
  if (m) return `${m}m ${String(s).padStart(2, "0")}s`;
  return `${s}s`;
}
