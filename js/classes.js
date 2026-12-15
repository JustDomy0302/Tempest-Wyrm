// Osztályok. Minden osztály fix kezdőértékekkel indul, és másképp is működik.
// Ez egy TERVEZET: az értékek és a különleges képességek könnyen átírhatók itt.
//
// start.attack / start.endurance: alap statok (Támadás, Kitartás)
// start.critPct / critDmgPct / defensePct: százalékos statok
//   (a Krit sebzés 100% = kétszeres sebzés krit esetén)
// special.ignoreDefensePct: az ellenfél Védelmének ennyi százalékát figyelmen kívül hagyja
export const CLASSES = [
  {
    id: "harcos",
    name: "Harcos",
    description: "Sok életerő és védelem, kevés krit.",
    start: { attack: 8, endurance: 12, critPct: 5, critDmgPct: 100, defensePct: 15 },
    special: null
  },
  {
    id: "orvlovesz",
    name: "Orvlövész",
    description: "Gyakori, erős kritek, de törékeny.",
    start: { attack: 12, endurance: 8, critPct: 15, critDmgPct: 120, defensePct: 5 },
    special: null
  },
  {
    id: "magus",
    name: "Mágus",
    description: "Nagy támadóerő, a varázslatai átütik az ellenfél védelmét.",
    start: { attack: 14, endurance: 7, critPct: 8, critDmgPct: 100, defensePct: 0 },
    special: { ignoreDefensePct: 25 }
  }
];

export function getClass(id) {
  return CLASSES.find((c) => c.id === id) || null;
}
