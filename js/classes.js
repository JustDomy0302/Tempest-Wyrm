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
    start: { attack: 10, endurance: 9, critPct: 13, critDmgPct: 100, defensePct: 19 },
    passive: { type: "rage", belowHpPct: 50, damageMult: 1.4 },
    perAttack: 9, perStamina: 90
  },
  hunter: {
    start: { attack: 12, endurance: 9, critPct: 13, critDmgPct: 120, defensePct: 5 },
    passive: { type: "dodge", chancePct: 30 },
    perAttack: 7, perStamina: 106
  },
  necromancer: {
    start: { attack: 10, endurance: 11, critPct: 6, critDmgPct: 100, defensePct: 3 },
    passive: { type: "lifesteal", pct: 25 },
    perAttack: 20, perStamina: 37
  },
  druid: {
    start: { attack: 10, endurance: 11, critPct: 9, critDmgPct: 100, defensePct: 10 },
    passive: { type: "multihit", hits: 2, damageMult: 0.55 },
    perAttack: 11, perStamina: 90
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
