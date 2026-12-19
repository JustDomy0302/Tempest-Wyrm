// Town Guard and Tavern quests: timed activities that pay EXP, gold and loot. Pure logic, no UI.
// All numbers here are placeholders to tune later.
import { RULES, xpForLevel } from "./stats.js";
import { BAG_SIZE, lootItem, sellPrice } from "./items.js";

export const MAX_LEVEL = 50;
export const STAMINA_MAX = 300;
export const STAMINA_REFILL = 100;
export const STAMINA_REFILL_COST = 20; // Tempest Coins
export const STAMINA_REGEN_MIN = 4; // minutes per stamina point
export const MIN_HOURS = 1;
export const MAX_HOURS = 10;

const round5 = (n) => Math.max(5, Math.round(n / 5) * 5);
const goldScale = (level) => 1 + 0.25 * (level - 1);

// Guard posts: rewards per hour, scaled by level.
export const GUARD_POSTS = [
  { id: "golden", name: "Golden Vault Spire", art: "assets/places/guard_golden.webp", xpShare: 0.03, gold: 40 },
  { id: "storm", name: "Storm Rune Bastion", art: "assets/places/guard_storm.webp", xpShare: 0.12, gold: 10 }
];

export function guardRates(post, level) {
  return { xp: round5(post.xpShare * xpForLevel(level)), gold: round5(post.gold * goldScale(level)) };
}

// Tavern quests: the duration is always a tenth of the stamina cost (minutes = cost / 10).
export const QUESTS = [
  { id: "ashpeak", name: "Ashpeak Ruins", art: "assets/places/quest_ashpeak.webp", cost: 50, xpShare: 0.2, gold: 60, lootPct: 28 },
  { id: "stormfen", name: "Stormfen Catacombs", art: "assets/places/quest_stormfen.webp", cost: 80, xpShare: 0.3, gold: 40, lootPct: 42 }
];

export const questMinutes = (quest) => quest.cost / 10;

export function questRewards(quest, level) {
  return { xp: round5(quest.xpShare * xpForLevel(level)), gold: round5(quest.gold * goldScale(level)) };
}

export function ensureActivityState(ch, now = Date.now()) {
  if (!ch.stamina) ch.stamina = { value: STAMINA_MAX, at: now };
  if (ch.activity === undefined) ch.activity = null;
  return ch;
}

// Stamina refills by itself over time.
export function staminaNow(ch, now = Date.now()) {
  ensureActivityState(ch, now);
  const gained = Math.floor((now - ch.stamina.at) / (STAMINA_REGEN_MIN * 60000));
  return Math.min(STAMINA_MAX, ch.stamina.value + Math.max(0, gained));
}

function setStamina(ch, value, now) {
  ch.stamina = { value: Math.max(0, Math.min(STAMINA_MAX, value)), at: now };
}

export function refillStamina(ch, now = Date.now()) {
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
  const quest = QUESTS.find((q) => q.id === questId);
  if (!quest || ch.activity) return "busy";
  const cur = staminaNow(ch, now);
  if (cur < quest.cost) return "noStamina";
  setStamina(ch, cur - quest.cost, now);
  const rw = questRewards(quest, ch.level);
  ch.activity = { type: "quest", id: quest.id, name: quest.name, startedAt: now, endsAt: now + questMinutes(quest) * 60000, xp: rw.xp, gold: rw.gold, loot: rng() * 100 < quest.lootPct };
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
    item = lootItem(ch, rng);
    if ((ch.bag || []).length < BAG_SIZE) ch.bag.push(item);
    else { soldFor = sellPrice(item); ch.gold += soldFor; }
  }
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
