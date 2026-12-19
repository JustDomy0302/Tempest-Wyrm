// Pure combat engine: no UI, no storage, so the game and the simulator use the same code.
// A fight is a series of rounds. In every round both sides hit once, one after the other
// (who starts is drawn at random), then damage-over-time effects tick at the end of the round.
import { getClass } from "./classes.js";
import { RULES, clamp } from "./stats.js";

export const COMBAT = {
  maxRounds: 50, // draw after this many rounds
  damageSpread: 0.1 // damage varies by +-10%
};

// Builds a fighter from class, level and how the stat points were spent.
// attackShare: share (0..1) of the points per level that went into Attack, the rest into Endurance.
export function buildFighter(classId, level, attackShare = 0.5) {
  const cls = getClass(classId);
  const start = cls.start;
  const points = (level - 1) * RULES.pointsPerLevel;
  const attackPoints = Math.round(points * attackShare);
  const attack = start.attack + attackPoints;
  const endurance = start.endurance + (points - attackPoints);
  const passive = cls.passive;
  return {
    classId,
    maxHp: Math.round(endurance * cls.perStamina + level * RULES.hpPerLevel),
    damage: RULES.baseWeaponDamage + attack * cls.perAttack,
    critPct: clamp(start.critPct, 0, RULES.caps.critPct),
    critMult: 1 + clamp(start.critDmgPct, 0, RULES.caps.critDmgPct) / 100,
    defensePct: clamp(start.defensePct, 0, RULES.caps.defensePct),
    dodgePct: passive.type === "dodge" ? clamp(passive.chancePct, 0, RULES.caps.dodgePct) : 0,
    passive
  };
}

function newState(f) {
  return { f, hp: f.maxHp, dots: [] }; // dots: effects running on this fighter
}

const roll = (rng, pct) => rng() * 100 < pct;

// One hit (dmgMult scales the whole hit, used by the multihit passive): dodge, rage, crit, defense, then the passive effects.
function attack(att, def, rng, log, dmgMult = 1) {
  if (roll(rng, def.f.dodgePct)) {
    log && log.push(`${def.f.classId} dodges`);
    return;
  }
  const p = att.f.passive;
  const base = att.f.damage * (1 + (rng() * 2 - 1) * COMBAT.damageSpread);
  let dmg = base * dmgMult;
  if (p.type === "rage" && att.hp < (att.f.maxHp * p.belowHpPct) / 100) dmg *= p.damageMult;
  if (roll(rng, att.f.critPct)) dmg *= att.f.critMult;
  dmg = Math.max(1, Math.round(dmg * (1 - def.f.defensePct / 100))); // whole numbers only
  def.hp -= dmg;
  log && log.push(`${att.f.classId} hits for ${dmg}`);

  if (p.type === "lifesteal") att.hp = Math.min(att.f.maxHp, att.hp + Math.round((dmg * p.pct) / 100));
  if (p.type === "dot") {
    // One dot per attacker at a time: a new hit refreshes it.
    def.dots = def.dots.filter((d) => d.source !== att);
    def.dots.push({ source: att, left: p.rounds, tick: (att.f.damage * p.damagePct) / 100 });
  }
}

// End-of-round tick: effects hurt their target (defense applies).
function tickDots(target) {
  for (const d of target.dots) {
    target.hp -= d.tick * (1 - target.f.defensePct / 100);
    d.left -= 1;
  }
  target.dots = target.dots.filter((d) => d.left > 0);
}

// Plays a fight. Returns { winner: 'a' | 'b' | 'draw', rounds, hpA, hpB }
export function fight(fa, fb, rng = Math.random, log = null) {
  const a = newState(fa);
  const b = newState(fb);
  const aFirst = rng() < 0.5;
  for (let round = 1; round <= COMBAT.maxRounds; round++) {
    const order = aFirst ? [[a, b], [b, a]] : [[b, a], [a, b]];
    for (const [att, def] of order) {
      const hits = att.f.passive.type === "multihit" ? att.f.passive.hits : 1;
      const mult = att.f.passive.type === "multihit" ? att.f.passive.damageMult : 1;
      for (let h = 0; h < hits && def.hp > 0; h++) attack(att, def, rng, log, mult);
      if (def.hp <= 0) return { winner: def === a ? "b" : "a", rounds: round, hpA: a.hp, hpB: b.hp };
    }
    tickDots(a);
    tickDots(b);
    if (a.hp <= 0 && b.hp <= 0) return { winner: "draw", rounds: round, hpA: a.hp, hpB: b.hp };
    if (a.hp <= 0) return { winner: "b", rounds: round, hpA: a.hp, hpB: b.hp };
    if (b.hp <= 0) return { winner: "a", rounds: round, hpA: a.hp, hpB: b.hp };
  }
  return { winner: "draw", rounds: COMBAT.maxRounds, hpA: a.hp, hpB: b.hp };
}
