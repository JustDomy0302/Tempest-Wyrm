// The 4 classes. Each has fixed start stats and exactly ONE passive (no spells, no specializations).
// Balance numbers (passives, damage per Attack point, HP per Stamina point) come from the 2026-12-18 recalculation.
// Check with: node tools/simulate.mjs
//
// Passives (see js/combat.js):
//   rage      below belowHpPct of max health the damage is multiplied by damageMult
//   dodge     chancePct chance to avoid an incoming hit completely
//   lifesteal heals pct % of the damage dealt by each hit
//   multihit  attacks hits times per round, every hit does damageMult of the normal damage
//   dot       every hit also puts a damage-over-time on the enemy: damagePct % of the hit's
//             base damage per round for rounds rounds (a new hit refreshes it)
export const CLASS_IDS = ["warrior", "hunter", "necromancer", "druid"];

const DATA = {
  warrior: {
    start: { attack: 10, endurance: 8, critPct: 12, critDmgPct: 100, defensePct: 20 },
    passive: { type: "rage", belowHpPct: 50, damageMult: 1.32 },
    perAttack: 18, perStamina: 185
  },
  hunter: {
    start: { attack: 12, endurance: 9, critPct: 12, critDmgPct: 120, defensePct: 5 },
    passive: { type: "dodge", chancePct: 31 },
    perAttack: 14, perStamina: 205
  },
  necromancer: {
    start: { attack: 10, endurance: 11, critPct: 4, critDmgPct: 100, defensePct: 3 },
    passive: { type: "lifesteal", pct: 24 },
    perAttack: 42, perStamina: 70
  },
  druid: {
    start: { attack: 10, endurance: 11, critPct: 11, critDmgPct: 100, defensePct: 10 },
    passive: { type: "multihit", hits: 2, damageMult: 0.59 },
    perAttack: 20, perStamina: 175
  }
};

export const CLASSES = CLASS_IDS.map((id) => ({
  id,
  nameKey: `class.${id}`,
  descKey: `class.${id}.desc`,
  passiveKey: `class.${id}.passive`,
  icon: `assets/ui/class_${id}.webp`,
  start: DATA[id].start,
  passive: DATA[id].passive,
  perAttack: DATA[id].perAttack,
  perStamina: DATA[id].perStamina
}));

export function getClass(id) {
  return CLASSES.find((c) => c.id === id) || null;
}
