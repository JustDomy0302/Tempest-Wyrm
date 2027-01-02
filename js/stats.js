// A statok számolása. Minden szabály itt él, hogy egy helyen lehessen hangolni.
//
// Alap statok: Támadás, Kitartás (a szintenkénti pontokat ezekre lehet költeni).
// Származtatott értékek:
//   Életerő = Kitartás * (osztályonként: perStamina) + szint * hpPerLevel + bónusz (felszerelés, hátas, főzet)
//   Sebzés  = fegyver sebzése + Támadás * (osztályonként: perAttack) + bónusz (felszerelés, főzet)
// A %-os statok az osztály kezdőértékéből és a bónuszokból (felszerelés, kazamaták,
// céhportálok) jönnek, és korlátozva vannak.
import { potionBonuses } from "./witch_rules.js?v=202701021544";

export const RULES = {
  pointsPerLevel: 5,
  hpPerLevel: 25,
  baseWeaponDamage: 10, // amíg nincs fegyver, ökölharc
  caps: { critPct: 50, defensePct: 50, critDmgPct: 200, dodgePct: 50 }
};

// EXP needed to go from `level` to the next one: see js/economy.js.
export { xpForLevel } from "./economy.js?v=202701021544";

export const EMPTY_BONUSES = Object.freeze({
  attack: 0,
  stamina: 0,
  critPct: 0,
  critDmgPct: 0,
  defensePct: 0
});

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

// Adds up the stats of equipped gear, with the enchant and the blacksmith upgrade of each piece.
export function gearBonuses(character) {
  const total = { ...EMPTY_BONUSES };
  for (const item of Object.values(character.equipped || {})) {
    if (!item) continue;
    for (const part of [item.stats, item.enchant && item.enchant.stats, item.upgrade && item.upgrade.stats]) {
      for (const [key, value] of Object.entries(part || {})) {
        const k = key === "armorPct" ? "defensePct" : key;
        if (k in total) total[k] += value; // unknown (old save) keys are ignored
      }
    }
  }
  return total;
}

export function computeStats(character, cls) {
  const base = { ...EMPTY_BONUSES, ...(character.bonuses || {}) };
  const gear = gearBonuses(character);
  const bonuses = Object.fromEntries(Object.keys(EMPTY_BONUSES).map((k) => [k, base[k] + gear[k]]));
  const weaponDamage = RULES.baseWeaponDamage; // flat base damage; gear adds Attack and Stamina points instead
  const attack = character.attack + bonuses.attack;
  const endurance = character.endurance + bonuses.stamina;
  const level = character.level;

  const potion = potionBonuses(character);
  const critDmgPct = clamp(cls.start.critDmgPct + bonuses.critDmgPct + potion.critDmgPct, 0, RULES.caps.critDmgPct);

  return {
    attack,
    endurance,
    hp: Math.round((endurance * cls.perStamina + level * RULES.hpPerLevel) * (1 + potion.hpPct / 100)),
    damage: Math.round((weaponDamage + attack * cls.perAttack) * (1 + potion.dmgPct / 100)),
    critPct: clamp(cls.start.critPct + bonuses.critPct + potion.critPct, 0, RULES.caps.critPct),
    critDmgPct,
    critMultiplier: 1 + critDmgPct / 100,
    defensePct: clamp(cls.start.defensePct + bonuses.defensePct, 0, RULES.caps.defensePct)
  };
}
