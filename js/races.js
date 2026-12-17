// The 6 races. Cosmetic only: no racial bonuses.
export const RACE_IDS = ["werewolf", "minotaur", "demonlord", "fungal", "crystal", "dragonkin"];

export const RACES = RACE_IDS.map((id) => ({
  id,
  nameKey: `race.${id}`,
  image: `assets/characters/race_${id}.webp`,
  thumb: `assets/characters/race_${id}_thumb.webp`
}));

export function getRace(id) {
  return RACES.find((r) => r.id === id) || null;
}

// Each race has 4 selectable colors: index 0 is the base look, 1-3 are recolors.
export const COLOR_COUNT = 4;
// Swatch colors (UI only), in the same order as the artwork.
export const RACE_COLORS = {
  werewolf: ["#9a4a32", "#a9afb8", "#2c2c33", "#7a5a3e"],
  minotaur: ["#7a4a28", "#d8cdb4", "#26221f", "#a8452a"],
  demonlord: ["#b8322a", "#3a78c8", "#8a3fc0", "#3f9a4a"],
  fungal: ["#4e9a3c", "#d9a02c", "#8a4cc0", "#3a8fc0"],
  dragonkin: ["#c0392b", "#3a5fc0", "#3f9a3f", "#3a3438"],
  crystal: ["#3a9ad8", "#2fbf8a", "#d84a3a", "#9a5ad8"]
};

export function clampColor(i) {
  const n = Number(i);
  return Number.isInteger(n) && n >= 0 && n < COLOR_COUNT ? n : 0;
}

// Armored portrait for a class + race + color. Falls back to the plain race art.
export function portraitUrl(classId, raceId, colorIdx = 0, thumb = false) {
  if (!classId || !raceId) return "";
  return `assets/characters/${classId}_${raceId}_${clampColor(colorIdx)}${thumb ? "_thumb" : ""}.webp`;
}
