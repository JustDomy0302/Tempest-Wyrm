// A statok számolása. Minden szabály itt él, hogy egy helyen lehessen hangolni.
//
// Alap statok: Támadás, Kitartás (a szintenkénti pontokat ezekre lehet költeni).
// Származtatott értékek:
//   Életerő = Kitartás * (osztályonként: perStamina) + szint * hpPerLevel + bónusz (felszerelés, hátas, főzet)
//   Sebzés  = fegyver sebzése + Támadás * (osztályonként: perAttack) + bónusz (felszerelés, főzet)
// A %-os statok az osztály kezdőértékéből és a bónuszokból (felszerelés, kazamaták,
// céhportálok) jönnek, és korlátozva vannak.
export const RULES = {
  pointsPerLevel: 5,
  hpPerLevel: 25,
  baseWeaponDamage: 10, // amíg nincs fegyver, ökölharc
  caps: { critPct: 50, defensePct: 50, critDmgPct: 200, dodgePct: 50 }
};

// EXP needed to go from `level` to the next one (placeholder curve, tune later).
export function xpForLevel(level) {
  return Math.round(100 * Math.pow(level, 1.5));
}

export const EMPTY_BONUSES = Object.freeze({
  hp: 0,
  damage: 0,
  critPct: 0,
  critDmgPct: 0,
  defensePct: 0
});

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

// Adds up the stats of equipped gear and of the enchant on each piece.
export function gearBonuses(character) {
  const total = { ...EMPTY_BONUSES };
  for (const item of Object.values(character.equipped || {})) {
    if (!item) continue;
    for (const part of [item.stats, item.enchant && item.enchant.stats]) {
      for (const [key, value] of Object.entries(part || {})) total[key === "armorPct" ? "defensePct" : key] += value;
    }
  }
  return total;
}

export function computeStats(character, cls) {
  const base = { ...EMPTY_BONUSES, ...(character.bonuses || {}) };
  const gear = gearBonuses(character);
  const bonuses = Object.fromEntries(Object.keys(EMPTY_BONUSES).map((k) => [k, base[k] + gear[k]]));
  const weaponDamage = character.equipped && character.equipped.weapon ? 0 : RULES.baseWeaponDamage; // fists only without a weapon
  const level = character.level;

  const critDmgPct = clamp(cls.start.critDmgPct + bonuses.critDmgPct, 0, RULES.caps.critDmgPct);

  return {
    attack: character.attack,
    endurance: character.endurance,
    hp: Math.round(character.endurance * cls.perStamina + level * RULES.hpPerLevel + bonuses.hp),
    damage: Math.round(
      weaponDamage + character.attack * cls.perAttack + bonuses.damage
    ),
    critPct: clamp(cls.start.critPct + bonuses.critPct, 0, RULES.caps.critPct),
    critDmgPct,
    critMultiplier: 1 + critDmgPct / 100,
    defensePct: clamp(cls.start.defensePct + bonuses.defensePct, 0, RULES.caps.defensePct)
  };
}
