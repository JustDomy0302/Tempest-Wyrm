// A 4 osztály és 8 specializáció adatai (balance tervezet).
// Egy specializációnak nincsenek aktív képességei, csak számszerű módosítói és egy passzívja.
// Minden szám hangolható; a tools/simulate.mjs szimulátor ezeket futtatja egymás ellen.
//
// start: osztály kezdőértékei (Támadás, Kitartás, Krit %, Krit Dmg %, Védelem %)
// A specializáció módosítói:
//   hpMult / damageMult: az Életerő és a Sebzés szorzója
//   dodgePct: kitérés esélye (csak specializációból jön, fix)
//   passive: a specializáció passzívja (lásd combat.js)
export const CLASSES = {
  warrior: { start: { attack: 8, endurance: 12, critPct: 5, critDmgPct: 100, defensePct: 15 } },
  hunter: { start: { attack: 12, endurance: 8, critPct: 15, critDmgPct: 120, defensePct: 5 } },
  necromancer: { start: { attack: 10, endurance: 10, critPct: 8, critDmgPct: 100, defensePct: 5 } },
  druid: { start: { attack: 10, endurance: 10, critPct: 8, critDmgPct: 100, defensePct: 5 } }
};

export const SPECS = {
  guardian: {
    classId: 'warrior',
    hpMult: 1.2,
    damageMult: 0.75,
    dodgePct: 30,
    passive: null // a pajzs a kitérés
  },
  berserker: {
    classId: 'warrior',
    hpMult: 1,
    damageMult: 1,
    dodgePct: 0,
    passive: { type: 'rage', belowHpPct: 50, damageMult: 1.45 }
  },
  evader: {
    classId: 'hunter',
    hpMult: 0.75,
    damageMult: 0.8,
    dodgePct: 50,
    passive: null
  },
  sharpshooter: {
    classId: 'hunter',
    hpMult: 0.85,
    damageMult: 0.9,
    dodgePct: 15,
    passive: { type: 'dot', rounds: 2, damagePct: 27 } // a sebzés %-a körönként
  },
  soulreaper: {
    classId: 'necromancer',
    hpMult: 1.25,
    damageMult: 0.85,
    dodgePct: 0,
    passive: { type: 'lifesteal', pct: 23 }
  },
  summoner: {
    classId: 'necromancer',
    hpMult: 1,
    damageMult: 0.95,
    dodgePct: 0,
    passive: { type: 'summon', chancePct: 50, rounds: 2, damagePct: 50 }
  },
  warden: {
    classId: 'druid',
    hpMult: 1.35,
    damageMult: 0.7,
    dodgePct: 0,
    passive: { type: 'bleed', rounds: 3, damagePct: 25, healPct: 65 }
  },
  stormcaller: {
    classId: 'druid',
    hpMult: 1,
    damageMult: 0.95,
    dodgePct: 0,
    passive: { type: 'dot', rounds: 2, damagePct: 35 }
  }
};
