// Equip / unequip / enchant rules. Pure logic on a character object (no UI).
import { bagHasRoom, GEAR_SLOTS, makeStarterWeapon } from "./items.js?v=202612261055";

// Old saves: make sure the character has an equipment record and a weapon.
export function ensureGear(ch) {
  if (!ch.bag) ch.bag = [];
  if (!ch.equipped) ch.equipped = { weapon: makeStarterWeapon(ch.classId) };
  return ch;
}

// Returns "" when the item can be worn, otherwise a message key.
export function equipProblem(ch, item) {
  if (!item || item.kind !== "gear") return "equip.notGear";
  if (item.classId && item.classId !== ch.classId) return "equip.wrongClass";
  if (item.reqLevel > ch.level) return "equip.lowLevel";
  return "";
}

export function equipFromBag(ch, uid) {
  const index = ch.bag.findIndex((it) => it.uid === uid);
  if (index < 0) return false;
  const item = ch.bag[index];
  if (equipProblem(ch, item)) return false;
  const old = ch.equipped[item.slot];
  ch.bag.splice(index, 1);
  if (old) ch.bag.splice(index, 0, old); // the worn piece takes the place in the bag
  ch.equipped[item.slot] = item;
  return true;
}

export function unequip(ch, slot) {
  const item = ch.equipped[slot];
  if (!item || !bagHasRoom(ch, "gear")) return false;
  delete ch.equipped[slot];
  ch.bag.push(item);
  return true;
}

// Puts a scroll from the bag onto a gear piece (one enchant per piece, a new one replaces the old).
// target: { where: "bag", uid } or { where: "equip", slot }
export function applyEnchant(ch, scrollUid, target) {
  const si = ch.bag.findIndex((it) => it.uid === scrollUid && it.kind === "enchant");
  if (si < 0) return false;
  const scroll = ch.bag[si];
  const piece = target.where === "equip" ? ch.equipped[target.slot] : ch.bag.find((it) => it.uid === target.uid);
  if (!piece || piece.kind !== "gear") return false;
  piece.enchant = { id: scroll.id, name: scroll.name, stats: { ...scroll.stats } };
  ch.bag.splice(si, 1);
  return true;
}

export { GEAR_SLOTS };
