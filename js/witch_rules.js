// Witch rules: scroll fusion (3 identical scrolls -> 1 stronger) and potions. Pure logic, no UI.
import { ensureEmpire } from "./empire_rules.js?v=202701021555";
import { goldPerStamina, niceRound } from "./economy.js?v=202701021555";

export const FUSE_COUNT = 3;
export const FUSE_BONUS = 1.35; // value of the fused scroll compared with one of the three

export const POTION_DAYS = 3;
export const MAX_POTIONS = 2;
export const POTION_FRUIT = 10; // fruit from the Layer 2 orchards for one brew
const DAY = 86400000;
// hpPct / dmgPct multiply the final value, critPct / critDmgPct are added points
export const POTIONS = [
  { id: "hp", stat: "hpPct", value: 10, icon: "potion_hp", fruit: "red" },
  { id: "dmg", stat: "dmgPct", value: 10, icon: "potion_dmg", fruit: "blue" },
  { id: "crit", stat: "critPct", value: 5, icon: "potion_crit", fruit: "green" },
  { id: "critdmg", stat: "critDmgPct", value: 20, icon: "potion_critdmg", fruit: "purple" }
];
export const potionById = (id) => POTIONS.find((p) => p.id === id);

export const activePotions = (ch, now = Date.now()) => (ch.potions || []).filter((p) => p.until > now && potionById(p.id));

export function potionBonuses(ch, now = Date.now()) {
  const out = { hpPct: 0, dmgPct: 0, critPct: 0, critDmgPct: 0 };
  for (const p of activePotions(ch, now)) out[potionById(p.id).stat] += potionById(p.id).value;
  return out;
}

export const potionCost = (level) => niceRound(Math.max(20, goldPerStamina(level) * 250));

// "" or the reason why it can not be brewed: "full", "noFruit", "noGold".
export function brewProblem(ch, id, now = Date.now()) {
  const on = activePotions(ch, now);
  if (!on.some((p) => p.id === id) && on.length >= MAX_POTIONS) return "full";
  if (ensureEmpire(ch, now)[potionById(id).fruit] < POTION_FRUIT) return "noFruit";
  if ((ch.gold || 0) < potionCost(ch.level)) return "noGold";
  return "";
}

// Brews and drinks at once; the same potion again adds another POTION_DAYS.
export function brew(ch, id, now = Date.now()) {
  const problem = brewProblem(ch, id, now);
  if (problem) return problem;
  ch.gold -= potionCost(ch.level);
  ch.empire[potionById(id).fruit] -= POTION_FRUIT;
  const on = activePotions(ch, now);
  const old = on.find((p) => p.id === id);
  if (old) old.until += POTION_DAYS * DAY; else on.push({ id, until: now + POTION_DAYS * DAY });
  ch.potions = on;
  return "";
}

// Scrolls are identical when they have the same kind and the same value.
export const scrollValue = (s) => Object.values(s.stats)[0];
export const fuseKey = (s) => `${s.id}:${scrollValue(s)}`;
export const fusedValue = (v) => Math.max(v + 1, Math.round(v * FUSE_BONUS));

export function fusedScroll(parts) {
  const base = parts[0];
  const stat = Object.keys(base.stats)[0];
  return {
    ...base,
    uid: `f${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`,
    name: `Greater ${base.name}`,
    fused: true,
    reqLevel: Math.max(...parts.map((p) => p.reqLevel || 1)),
    stats: { [stat]: fusedValue(base.stats[stat]) },
    price: parts.reduce((sum, p) => sum + p.price, 0)
  };
}

// Replaces three identical bag scrolls with the fused one. Returns the new scroll or null.
export function fuse(ch, uids) {
  const parts = (ch.bag || []).filter((it) => it.kind === "enchant" && uids.includes(it.uid));
  if (parts.length !== FUSE_COUNT || parts.some((p) => p.fused || fuseKey(p) !== fuseKey(parts[0]))) return null;
  const out = fusedScroll(parts);
  const at = ch.bag.indexOf(parts[0]);
  ch.bag[at] = out;
  ch.bag = ch.bag.filter((it) => !parts.includes(it));
  return out;
}
