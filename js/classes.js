// The 4 classes. Each has fixed start stats and exactly ONE passive (no spells, no specializations).
// The passive numbers (marked "tuned") come from the balance simulator: node tools/tune.mjs
//
// Passives (see js/combat.js):
//   rage      below belowHpPct of max health the damage is multiplied by damageMult
//   dodge     chancePct chance to avoid an incoming hit completely
//   lifesteal heals pct % of the damage dealt by each hit
//   dot       every hit also puts a damage-over-time on the enemy: damagePct % of the hit's
//             base damage per round for rounds rounds (a new hit refreshes it)
export const CLASS_IDS = ["warrior", "hunter", "necromancer", "druid"];

const DATA = {
  warrior: {
    start: { attack: 8, endurance: 12, critPct: 5, critDmgPct: 100, defensePct: 15 },
    passive: { type: "rage", belowHpPct: 50, damageMult: 1.5 }
  },
  hunter: {
    start: { attack: 12, endurance: 8, critPct: 15, critDmgPct: 120, defensePct: 5 },
    passive: { type: "dodge", chancePct: 11 } // tuned
  },
  necromancer: {
    start: { attack: 10, endurance: 10, critPct: 8, critDmgPct: 100, defensePct: 5 },
    passive: { type: "lifesteal", pct: 30 } // tuned
  },
  druid: {
    start: { attack: 10, endurance: 10, critPct: 8, critDmgPct: 100, defensePct: 5 },
    passive: { type: "dot", rounds: 3, damagePct: 30 } // tuned
  }
};

export const CLASSES = CLASS_IDS.map((id) => ({
  id,
  nameKey: `class.${id}`,
  descKey: `class.${id}.desc`,
  passiveKey: `class.${id}.passive`,
  icon: `assets/ui/class_${id}.webp`,
  start: DATA[id].start,
  passive: DATA[id].passive
}));

export function getClass(id) {
  return CLASSES.find((c) => c.id === id) || null;
}
