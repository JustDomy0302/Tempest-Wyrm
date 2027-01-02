// Blacksmith rules: a worn piece can be raised to +15, one chosen stat per level. Pure logic, no UI.
import { ensureEmpire } from "./empire_rules.js?v=202701021057";
import { weaponPrice, niceRound } from "./economy.js?v=202701021057";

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
export function upgradeCost(item) {
  return niceRound(Math.max(100, weaponPrice(item.reqLevel || 1)) * 0.1 * (upgradeLevel(item) + 1));
}

// Wood and stone for the next level (made by the Empire).
export function upgradeMaterials(item) {
  const lv = item.reqLevel || 1;
  const step = upgradeLevel(item) + 1;
  return { wood: niceRound((10 + lv * 0.6) * step), stone: niceRound((8 + lv * 0.45) * step) };
}

export function withUpgrade(item, key) {
  const old = item.upgrade || { level: 0, stats: {}, spentGold: 0, materials: {} };
  const materials = { ...old.materials };
  for (const [id, n] of Object.entries(upgradeMaterials(item))) materials[id] = (materials[id] || 0) + n;
  return { ...item, upgrade: { ...old, level: old.level + 1, stats: { ...old.stats, [key]: (old.stats[key] || 0) + upgradeGain(item, key) }, spentGold: old.spentGold + upgradeCost(item), materials } };
}

// Upgrades the worn piece. Returns "" or the reason: "none", "max", "noGold", "noWood", "noStone".
export function applyUpgrade(ch, slot, key) {
  const item = ch.equipped?.[slot];
  if (!item || !UPGRADE_STATS.includes(key)) return "none";
  if (upgradeLevel(item) >= MAX_UPGRADE) return "max";
  const cost = upgradeCost(item);
  if ((ch.gold || 0) < cost) return "noGold";
  const need = upgradeMaterials(item);
  const stock = ensureEmpire(ch);
  if (stock.wood < need.wood) return "noWood";
  if (stock.stone < need.stone) return "noStone";
  stock.wood -= need.wood;
  stock.stone -= need.stone;
  ch.gold -= cost;
  ch.equipped[slot] = withUpgrade(item, key);
  return "";
}

// Gives back the materials of a sold item (this may go over the vault's capacity).
export function refundMaterials(ch, item) {
  const spent = Object.entries(item.upgrade?.materials || {});
  if (!spent.length) return;
  const stock = ensureEmpire(ch);
  for (const [id, n] of spent) stock[id] = (stock[id] || 0) + Math.floor(n * MATERIAL_REFUND);
}
