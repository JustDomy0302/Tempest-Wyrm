// Tavern enemy catalog: art in assets/enemies/<color>_<id>.webp. Not class specific - the fight style
// (class) is rolled at random per quest. More colors (green, red, blue, yellow) are added as the art arrives.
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
  { id: "hellfire_hound", name: "Hellfire Hound", color: "red" }
];
export const enemyImg = (e) => `assets/enemies/${e.color}_${e.id}.webp`;

const hash = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
// Stable pick for a given seed (the quest id), so the board preview and the fight show the same monster.
export const pickEnemy = (seed) => ENEMIES[hash(seed) % ENEMIES.length];
export const pickFightClass = (seed, classIds) => classIds[hash(`cls${seed}`) % classIds.length];
