// Tavern enemy catalog: art in assets/enemies/<color>_<id>.webp. Not class specific - the fight style
// (class) is rolled at random per quest. Colors: purple, green, red, blue, yellow (7 each).
export const ENEMIES = [
  { id: "shade_wraith", name: "Shade Wraith", color: "purple" },
  { id: "gloom_bat", name: "Gloom Bat", color: "purple" },
  { id: "void_raven", name: "Void Raven", color: "purple" },
  { id: "rune_golem", name: "Rune Golem", color: "purple" },
  { id: "plague_hound", name: "Plague Hound", color: "purple" },
  { id: "duskhorn_beetle", name: "Duskhorn Beetle", color: "purple" },
  { id: "mossback_gargoyle", name: "Mossback Gargoyle", color: "purple" },
  { id: "bog_toad", name: "Bog Toad", color: "green" },
  { id: "blight_mantis", name: "Blight Mantis", color: "green" },
  { id: "thornwood_revenant", name: "Thornwood Revenant", color: "green" },
  { id: "sewer_ratling", name: "Sewer Ratling", color: "green" },
  { id: "venom_cobra", name: "Venom Cobra", color: "green" },
  { id: "toxic_jellyfish", name: "Toxic Jellyfish", color: "green" },
  { id: "mossback_tortoise", name: "Mossback Tortoise", color: "green" },
  { id: "magma_crawler", name: "Magma Crawler", color: "red" },
  { id: "cinder_drake", name: "Cinder Drake", color: "red" },
  { id: "inferno_skull", name: "Inferno Skull", color: "red" },
  { id: "ashen_imp", name: "Ashen Imp", color: "red" },
  { id: "lava_wyrm", name: "Lava Wyrm", color: "red" },
  { id: "ember_raven", name: "Ember Raven", color: "red" },
  { id: "hellfire_hound", name: "Hellfire Hound", color: "red" },
  { id: "frostbarnacle_brute", name: "Frostbarnacle Brute", color: "blue" },
  { id: "rime_owl", name: "Rime Owl", color: "blue" },
  { id: "abyss_angler", name: "Abyss Angler", color: "blue" },
  { id: "glacier_wyrm", name: "Glacier Wyrm", color: "blue" },
  { id: "frost_chameleon", name: "Frost Chameleon", color: "blue" },
  { id: "wendigo_stag", name: "Wendigo Stag", color: "blue" },
  { id: "icescale_pangolin", name: "Icescale Pangolin", color: "blue" },
  { id: "amber_mantis", name: "Amber Mantis", color: "yellow" },
  { id: "lantern_angler", name: "Lantern Angler", color: "yellow" },
  { id: "tarnished_owl", name: "Tarnished Owl", color: "yellow" },
  { id: "sulfur_bat", name: "Sulfur Bat", color: "yellow" },
  { id: "aurum_stag", name: "Aurum Stag", color: "yellow" },
  { id: "voltaic_axolotl", name: "Voltaic Axolotl", color: "yellow" },
  { id: "gilded_crow", name: "Gilded Crow", color: "yellow" }
];
export const enemyImg = (e) => `assets/enemies/${e.color}_${e.id}.webp`;

const hash = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
// Stable pick for a given seed (the quest id), so the board preview and the fight show the same monster.
// Each Tavern quest area belongs to one monster colour (matches the colour of its background); fireice is a mix of two.
export const AREA_COLORS = {
  canyon: ["purple"], crystals: ["purple"], vortex: ["purple"],
  bamboo: ["green"], greenlava: ["green"], greenstorm: ["green"], jungle: ["green"], swamp: ["green"],
  firearena: ["red"], lava: ["red"],
  castle: ["blue"], crystalcave: ["blue"], geyser: ["blue"], icestorm: ["blue"], quarry: ["blue"], seacave: ["blue"], snow: ["blue"],
  autumn: ["yellow"], desert: ["yellow"],
  fireice: ["blue", "red"]
};

// area (optional): only monsters of that area's colour; unknown areas use all 35
export function pickEnemy(seed, area = null) {
  const colors = AREA_COLORS[area];
  const pool = colors ? ENEMIES.filter((e) => colors.includes(e.color)) : ENEMIES;
  return pool[hash(seed) % pool.length];
}
export const pickFightClass = (seed, classIds) => classIds[hash(`cls${seed}`) % classIds.length];
