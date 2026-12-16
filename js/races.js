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
