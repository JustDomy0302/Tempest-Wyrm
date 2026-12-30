// Blacksmith rules: a worn piece can be raised to +15, one chosen stat per level. Pure logic, no UI.
import { weaponPrice, niceRound } from "./economy.js?v=202612301039";

export const MAX_UPGRADE = 15;
export const UPGRADE_STATS = ["attack", "stamina", "critPct", "critDmgPct"];
// Share of the spent materials that comes back when an upgraded item is sold (gold comes from the item price only).
export const MATERIAL_REFUND = 0.9;

export const upgradeLevel = (item) => item?.upgrade?.level || 0;
export const upgradedName = (item) => (upgradeLevel(item) ? `${item.name} +${upgradeLevel(item)}` : item.name);

// What one level adds, by the item's level requirement.
export function upgradeGain(item, key) {
  const lv = item.reqLevel || 1;
  if (key === "attack") return Math.max(1, Math.round((1.1 + 0.55 * lv) * 0.08));
  if (key === "stamina") return Math.max(1, Math.round((0.35 + 0.16 * lv) * 0.12));
  if (key === "critPct") return 1;
  return 2; // critDmgPct
}

// Gold for the next level: grows with the item's level and with the upgrade level.
// TODO after the beta: add materials (they will come from the Empire buildings).
export function upgradeCost(item) {
  return niceRound(Math.max(100, weaponPrice(item.reqLevel || 1)) * 0.1 * (upgradeLevel(item) + 1));
}

export function withUpgrade(item, key) {
  const old = item.upgrade || { level: 0, stats: {}, spentGold: 0, materials: {} };
  return { ...item, upgrade: { ...old, level: old.level + 1, stats: { ...old.stats, [key]: (old.stats[key] || 0) + upgradeGain(item, key) }, spentGold: old.spentGold + upgradeCost(item) } };
}

// Upgrades the worn piece. Returns "" or the reason: "none", "max", "noGold".
export function applyUpgrade(ch, slot, key) {
  const item = ch.equipped?.[slot];
  if (!item || !UPGRADE_STATS.includes(key)) return "none";
  if (upgradeLevel(item) >= MAX_UPGRADE) return "max";
  const cost = upgradeCost(item);
  if ((ch.gold || 0) < cost) return "noGold";
  ch.gold -= cost;
  ch.equipped[slot] = withUpgrade(item, key);
  return "";
}

// Gives back the materials of a sold item.
export function refundMaterials(ch, item) {
  for (const [id, n] of Object.entries(item.upgrade?.materials || {})) {
    ch.materials = ch.materials || {};
    ch.materials[id] = (ch.materials[id] || 0) + Math.floor(n * MATERIAL_REFUND);
  }
}
