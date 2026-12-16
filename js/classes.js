// The 4 classes. The start values live in specs.js (one source for the game and the simulator).
// Specializations (2 per class, chosen at level 10) are also defined in specs.js.
import { CLASSES as START } from "./specs.js";

export const CLASS_IDS = ["warrior", "hunter", "necromancer", "druid"];

export const CLASSES = CLASS_IDS.map((id) => ({
  id,
  nameKey: `class.${id}`,
  descKey: `class.${id}.desc`,
  icon: `assets/ui/class_${id}.webp`,
  start: START[id].start,
  special: null
}));

export function getClass(id) {
  return CLASSES.find((c) => c.id === id) || null;
}
