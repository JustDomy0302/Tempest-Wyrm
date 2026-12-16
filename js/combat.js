// Tiszta harcmotor: nincs benne UI és tárolás, így a játék és a szimulátor is használja.
// Egy harc körökből áll. Minden körben a két fél felváltva üt (a kezdőt sorsolás dönti el),
// majd a kör végén lejátszódnak a folyamatos hatások (DoT, vérzés, idézett lény).
import { SPECS, CLASSES } from './specs.js';
import { RULES, clamp } from './stats.js';

export const COMBAT = {
  maxRounds: 50, // ennyi kör után döntetlen
  damageSpread: 0.1 // a sebzés +-10%-ot ingadozik
};

// Harcos adatai szintből, specializációból és statpont-elosztásból.
// attackShare: a szintenként kapott pontok mekkora része megy a Támadásra (0..1).
export function buildFighter(specId, level, attackShare = 0.5) {
  const spec = SPECS[specId];
  const start = CLASSES[spec.classId].start;
  const points = (level - 1) * RULES.pointsPerLevel;
  const attackPoints = Math.round(points * attackShare);
  const attack = start.attack + attackPoints;
  const endurance = start.endurance + (points - attackPoints);
  return {
    specId,
    maxHp: Math.round((endurance * RULES.hpPerEndurance + level * RULES.hpPerLevel) * spec.hpMult),
    damage: (RULES.baseWeaponDamage + attack * RULES.damagePerAttack) * spec.damageMult,
    critPct: clamp(start.critPct, 0, RULES.caps.critPct),
    critMult: 1 + clamp(start.critDmgPct, 0, RULES.caps.critDmgPct) / 100,
    defensePct: clamp(start.defensePct, 0, RULES.caps.defensePct),
    dodgePct: spec.dodgePct,
    passive: spec.passive
  };
}

function newState(f) {
  return { f, hp: f.maxHp, effects: [] }; // effects: az ellenfélre rakott, rajtam futó hatások
}

function mitigate(amount, defender) {
  return amount * (1 - defender.f.defensePct / 100);
}

function roll(rng, pct) {
  return rng() * 100 < pct;
}

// Egy ütés: kitérés, krit, védelem, majd a passzívok hatása.
function attack(att, def, rng, log) {
  if (roll(rng, def.f.dodgePct)) {
    log && log.push(`${def.f.specId} kitér`);
    return;
  }
  let dmg = att.f.damage * (1 + (rng() * 2 - 1) * COMBAT.damageSpread);
  const p = att.f.passive;
  if (p && p.type === 'rage' && att.hp < (att.f.maxHp * p.belowHpPct) / 100) dmg *= p.damageMult;
  if (roll(rng, att.f.critPct)) dmg *= att.f.critMult;
  dmg = mitigate(dmg, def);
  def.hp -= dmg;
  log && log.push(`${att.f.specId} üt: ${dmg.toFixed(1)}`);

  if (!p) return;
  if (p.type === 'lifesteal') att.hp = Math.min(att.f.maxHp, att.hp + (dmg * p.pct) / 100);
  if (p.type === 'dot' || p.type === 'bleed') {
    // Egyszerre egy ilyen hatás van az ellenfélen, az új frissíti.
    def.effects = def.effects.filter((e) => e.source !== att || e.kind === 'minion');
    def.effects.push({ source: att, kind: p.type, left: p.rounds, tick: (att.f.damage * p.damagePct) / 100 });
  }
  if (p.type === 'summon' && roll(rng, p.chancePct)) {
    def.effects = def.effects.filter((e) => !(e.source === att && e.kind === 'minion'));
    def.effects.push({ source: att, kind: 'minion', left: p.rounds, tick: (att.f.damage * p.damagePct) / 100 });
  }
}

// Kör végi tick: a hatások kárt okoznak a gazdájukon (def), a vérzés gyógyít is.
function tickEffects(def) {
  for (const e of def.effects) {
    const dmg = mitigate(e.tick, def);
    def.hp -= dmg;
    if (e.kind === 'bleed') {
      const heal = (dmg * e.source.f.passive.healPct) / 100;
      e.source.hp = Math.min(e.source.f.maxHp, e.source.hp + heal);
    }
    e.left -= 1;
  }
  def.effects = def.effects.filter((e) => e.left > 0);
}

// Lejátssza a harcot. Visszaadja: { winner: 'a'|'b'|'draw', rounds, hpA, hpB }
export function fight(fa, fb, rng = Math.random, log = null) {
  const a = newState(fa);
  const b = newState(fb);
  const aFirst = rng() < 0.5;
  for (let round = 1; round <= COMBAT.maxRounds; round++) {
    const order = aFirst ? [[a, b], [b, a]] : [[b, a], [a, b]];
    for (const [att, def] of order) {
      attack(att, def, rng, log);
      if (def.hp <= 0) return { winner: def === a ? 'b' : 'a', rounds: round, hpA: a.hp, hpB: b.hp };
    }
    tickEffects(a);
    tickEffects(b);
    if (a.hp <= 0 && b.hp <= 0) return { winner: 'draw', rounds: round, hpA: a.hp, hpB: b.hp };
    if (a.hp <= 0) return { winner: 'b', rounds: round, hpA: a.hp, hpB: b.hp };
    if (b.hp <= 0) return { winner: 'a', rounds: round, hpA: a.hp, hpB: b.hp };
  }
  return { winner: 'draw', rounds: COMBAT.maxRounds, hpA: a.hp, hpB: b.hp };
}
