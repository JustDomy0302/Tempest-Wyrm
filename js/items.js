// Item system: gear (class specific, 2 rarities) and enchants. Pure data and logic, no UI.
//
// An item looks like:
//   { uid, kind: "gear" | "enchant", id, name, slot, classId, rarity: "basic" | "epic",
//     reqLevel, stats: { attack, stamina, critPct, critDmgPct, armorPct }, price }
// Sell price is a quarter of the price. Stats go to character.bonuses (see bonusesFromItems).
import { CLASS_IDS } from "./classes.js?v=202612311000";
import { weaponPrice, niceRound } from "./economy.js?v=202612311000";

// The bag has two separate parts, each with BAG_SIZE places: equipment (gear) and items (scrolls).
export const BAG_SIZE = 15;
// scrolls are never epic (also for old saves that stored them as epic)
export const rarityOf = (item) => (item && item.kind === "enchant" ? "basic" : item.rarity);
export const bagKind = (item) => (item && item.kind === "enchant" ? "enchant" : "gear");
export const bagCount = (ch, kind) => ((ch && ch.bag) || []).filter((it) => bagKind(it) === kind).length;
export const bagHasRoom = (ch, kind, extra = 1) => bagCount(ch, kind) + extra <= BAG_SIZE;
export const REFRESH_COST = 10; // Tempest Coin
export const SHOP_SLOTS = 9;
export const SELL_RATIO = 0.25;
// Epic drops are switched off until the owner says otherwise.
const EPIC_ENABLED = false;
export const RARITIES = ["basic", "epic"];
export const GEAR_SLOTS = ["weapon", "helmet", "chestplate", "shoulders", "gloves", "belt", "pants", "boots"];

// Level requirements come in tiers: gear of a tier can only be offered once the character reached it.
export const TIERS = [1, 5, 10, 15, 20, 25, 30, 40, 50, 60, 70, 80, 90, 100];

const TIER_NAMES = ["Worn", "Iron", "Steel", "Runed", "Storm", "Tempest", "Wyrm", "Ancient", "Mythic", "Celestial", "Voidtouched", "Stormborn", "Primordial", "Eternal"];
const EPIC_SUFFIX = ["of Storms", "of Embers", "of the Wyrm", "of Frost", "of Thunder", "of Shadows"];

// Weapon and armor names per class.
const WEAPONS = {
  warrior: ["Sword", "Battle Axe", "Warhammer", "Mace"],
  hunter: ["Short Bow", "Crossbow", "Longbow", "Dagger"],
  necromancer: ["Bone Staff", "Scythe", "Skull Wand", "Grim Scepter"],
  druid: ["Gnarled Staff", "Thorn Claws", "Totem", "Moon Branch"]
};
// Fixed-art weapons (art key = assets/items/<art>.webp). Listed roughly from weakest to strongest look; each fits a tier.
const WEAPON_ART = {
  warrior: [
    ["Iron Shortsword", "warrior_weapon_01"], ["Hand Axe", "warrior_weapon_02"], ["Plain Saber", "warrior_weapon_03"],
    ["Riveted Axe", "warrior_weapon_04"], ["Twin-Blade Axe", "warrior_weapon_05"], ["Knight's Longsword", "warrior_weapon_06"],
    ["Desert Scimitar", "warrior_weapon_07"], ["Serrated Cleaver", "warrior_weapon_08"], ["Runed Gladius", "warrior_weapon_09"],
    ["Crescent War Axe", "warrior_weapon_10"], ["Jagged Reaver", "warrior_weapon_11"], ["Runed Battle Axe", "warrior_weapon_12"]
  ],
  hunter: [
    ["Worn Hunting Bow", "hunter_weapon_start", "hunter"], ["Oak Hunting Bow", "hunter_weapon_02", "hunter"], ["Darkwood Bow", "hunter_weapon_03", "hunter"],
    ["Ironbound Bow", "hunter_weapon_04", "hunter"], ["Thornwood Bow", "hunter_weapon_05", "hunter_2"], ["Bonegrip Bow", "hunter_weapon_06", "hunter_2"],
    ["Spiked Warbow", "hunter_weapon_07", "hunter_2"], ["Bone-Plate Bow", "hunter_weapon_08", "hunter_2"], ["Runed Steel Bow", "hunter_weapon_09", "hunter_3"],
    ["Elven Moonbow", "hunter_weapon_10", "hunter_3"], ["Bladed Reflex Bow", "hunter_weapon_11", "hunter_3"], ["Runed Stormbow", "hunter_weapon_12", "hunter_3"]
  ],
  necromancer: [
    ["Bone Staff", "necromancer_weapon_start"], ["Runed Femur", "necromancer_weapon_02"], ["Skull Crystal Staff", "necromancer_weapon_03"],
    ["Twig and Bone Staff", "necromancer_weapon_04"], ["Horned Skull Staff", "necromancer_weapon_05"], ["Jadestone Club", "necromancer_weapon_06"],
    ["Fanged Skull Staff", "necromancer_weapon_07", "necromancer_2"], ["Hand of the Grave", "necromancer_weapon_08", "necromancer_2"], ["Bone Crown Staff", "necromancer_weapon_09", "necromancer_2"],
    ["Lich Warden Staff", "necromancer_weapon_10", "necromancer_2"], ["Grave Scythe", "necromancer_weapon_11", "necromancer_3"], ["Spine Reaper", "necromancer_weapon_12", "necromancer_3"]
  ],
  druid: [
    ["Gnarled Staff", "druid_weapon_start"], ["Antler Amber Staff", "druid_weapon_02"], ["Sprout Crystal Staff", "druid_weapon_03"],
    ["Birchstone Staff", "druid_weapon_04"], ["Acorn Crystal Staff", "druid_weapon_05", "druid_2"], ["Verdant Gem Staff", "druid_weapon_06", "druid_2"],
    ["Runed Antler Staff", "druid_weapon_07", "druid_2"], ["Clover Bloom Staff", "druid_weapon_08", "druid_2"], ["Frostbirch Staff", "druid_weapon_09", "druid_3"],
    ["Staff of the Elder Grove", "druid_weapon_10", "druid_3"], ["Bramble Ruby Staff", "druid_weapon_11", "druid_3"], ["Stormwire Staff", "druid_weapon_12", "druid_3"]
  ]
};
// Projectile picture (assets/projectiles/<key>.webp) a weapon shoots; weapons without a third entry use their class picture.
export function projectileFor(artKey, classId) {
  const epic = /^([a-z]+)_epic(\d)_weapon$/.exec(artKey || "");
  if (epic) { const set = epicSetFor(epic[1], Number(epic[2])); if (set && set.projectile) return set.projectile; }
  for (const list of Object.values(WEAPON_ART)) { const w = list.find((x) => x[1] === artKey); if (w && w[2]) return w[2]; }
  return classId;
}

// Fixed-art armor sets: 4 per class, each covers the 7 armor slots (art key = <class>_set<n>_<slot>).
// A set is used from its tier band upward; bands with no uploaded set fall back to the newest one that exists.
// Armor sets per class. minLevel/maxLevel = item requirement levels where the set may drop.
const ARMOR_SETS = {
  warrior: [
    { n: 1, min: 1, max: 20, name: "Scrapper", slots: { helmet: "Rusty Kettle Helm", shoulders: "Patched Pauldrons", chestplate: "Patchwork Tunic", gloves: "Stitched Gloves", pants: "Patched Trousers", boots: "Mended Boots", belt: "Hooked Rope Belt" } },
    { n: 2, min: 10, max: 40, name: "Guardsman", slots: { helmet: "Guardsman Helm", shoulders: "Banded Pauldrons", chestplate: "Guardsman Cuirass", gloves: "Plated Gauntlets", pants: "Plated Greaves", boots: "Plated Sabatons", belt: "Studded War Belt" } },
    { n: 3, name: "Ironclad", slots: { helmet: "Ironclad Great Helm", shoulders: "Blackened Spaulder", chestplate: "Laced Plate Cuirass", gloves: "Ironclad Gauntlets", pants: "Ironclad Legguards", boots: "Ironclad Warboots", belt: "Brass Plated Belt" } },
    { n: 4, name: "Crowned Paladin", slots: { helmet: "Crowned Crusader Helm", shoulders: "Gilded Pauldrons", chestplate: "Gilded Cuirass", gloves: "Gilded Gauntlets", pants: "Gilded Legplates", boots: "Gilded Sabatons", belt: "Runed Plate Belt" } }
  ]
};
ARMOR_SETS.hunter = [
  { n: 1, name: "Wanderer", slots: { helmet: "Tattered Hood", shoulders: "Leather Spaulders", chestplate: "Wanderer's Jerkin", gloves: "Fingerless Gloves", pants: "Padded Leggings", boots: "Laced Trail Boots", belt: "Pouch Belt" } },
  { n: 2, name: "Masked Ranger", slots: { helmet: "Masked Hood", shoulders: "Reinforced Spaulders", chestplate: "Studded Plate Jerkin", gloves: "Steel Knuckle Gloves", pants: "Armored Leggings", boots: "Steel Toe Boots", belt: "Ranger's Utility Belt" } },
  { n: 3, name: "Forest Warden", slots: { helmet: "Warden's Greenhelm", shoulders: "Scaled Spaulders", chestplate: "Scalemail Jerkin", gloves: "Barred Archer Gloves", pants: "Splinted Leggings", boots: "Spurred Trail Boots", belt: "Bedroll Belt" } },
  { n: 4, name: "Raven Stalker", slots: { helmet: "Raven Mask Hood", shoulders: "Gilded Steel Spaulder", chestplate: "Stalker's Cuirass", gloves: "Reinforced Archer Gauntlet", pants: "Stalker's Legguards", boots: "Plated Stalker Boots", belt: "Tusk Pouch Belt" } }
];
ARMOR_SETS.necromancer = [
  { n: 1, name: "Grave Scrap", slots: { helmet: "Stitched Burial Hood", shoulders: "Patched Shroud Mantle", chestplate: "Gravedigger's Tunic", gloves: "Wrapped Fingerless Gloves", pants: "Patched Rag Trousers", boots: "Bound Grave Boots", belt: "Frayed Rope Belt" } },
  { n: 2, name: "Bonecaller", slots: { helmet: "Riveted Bone Hood", shoulders: "Bone-Lashed Pauldron", chestplate: "Charnel Harness Tunic", gloves: "Bonebuckle Wrapped Gauntlet", pants: "Kneepatched Trousers", boots: "Buckled Crypt Boots", belt: "Braided Ossuary Belt" } },
  { n: 3, name: "Crypt Acolyte", slots: { helmet: "Pale Acolyte Hood", shoulders: "Mulberry Plated Pauldron", chestplate: "Reliquary Corset Tunic", gloves: "Mulberry Leather Gloves", pants: "Laced Greave Trousers", boots: "Steel Capped Crypt Boots", belt: "Alchemist's Caged Belt" } },
  { n: 4, name: "Lich Harbinger", slots: { helmet: "Shadowed Iron Cowl", shoulders: "Ribcage Pauldron", chestplate: "Ossuary Chain Cuirass", gloves: "Bonejoint Gauntlet", pants: "Harbinger Legguards", boots: "Talon Spur Boots", belt: "Skullclasp Reliquary Belt" } }
];

ARMOR_SETS.druid = [
  { n: 1, name: "Moss Wanderer", slots: { helmet: "Leafstrewn Moss Hood", shoulders: "Mossy Hide Pauldron", chestplate: "Acorn Patchwork Tunic", gloves: "Wrapped Hide Mitts", pants: "Patchwork Wood Trousers", boots: "Mossy Trail Boots", belt: "Braided Vine Belt" } },
  { n: 2, name: "Antler Warden", slots: { helmet: "Antler Crowned Hood", shoulders: "Oakleaf Hide Pauldron", chestplate: "Acorn Leather Tunic", gloves: "Greenwrapped Hide Gauntlet", pants: "Kneeguard Wood Trousers", boots: "Hollow Oak Boots", belt: "Woven Heartwood Belt" } },
  { n: 3, name: "Elder Grove", slots: { helmet: "Stagbrow Leaf Hood", shoulders: "Pinecone Scale Pauldron", chestplate: "Leafcharm Harness Tunic", gloves: "Fernwrapped Leather Gauntlet", pants: "Padded Grove Trousers", boots: "Rootwalker Laced Boots", belt: "Oakleaf Buckle Belt" } },
  { n: 4, name: "Heartwood Stag", slots: { helmet: "Great Stag Oak Hood", shoulders: "Mossbark Tiered Pauldron", chestplate: "Acorn Medallion Tunic", gloves: "Carved Oakvine Gauntlet", pants: "Oakleaf Guard Trousers", boots: "Mossgrip Trail Boots", belt: "Antler Clasp Woven Belt" } }
];

// Epic sets: 5 per class, one per pair of dungeons (the last one for dungeon 9). Art key = <class>_epic<n>_<slot>.
// A set is only used once its art exists (add it to EPIC_SETS). Dungeons drop their own set, shops rarely sell it.
export const EPIC_SET_DUNGEONS = [["frostgate", "rimespire"], ["mossgrave", "venomfire"], ["emberforge", "magmahold"], ["duskspire", "voidgate"], ["stormcrown"]];
const SHOP_EPIC_CHANCE = 0.04;
const SHOP_EPIC_PRICE = 6; // shop epics cost this many times the basic price (the dungeon drops of the same set are found, not bought)
const EPIC_SETS = {
  warrior: [
    { n: 1, name: "Stormfrost", slots: { weapon: "Stormfrost Greatsword", helmet: "Stormfrost Crown Helm", shoulders: "Stormfrost Pauldrons", chestplate: "Stormfrost Cuirass", gloves: "Stormfrost Gauntlets", pants: "Stormfrost Greaves", boots: "Stormfrost Warboots", belt: "Stormfrost Chain Belt" } },
    { n: 2, name: "Wraithflame", slots: { weapon: "Wraithflame Greatsword", helmet: "Wraithflame Horned Helm", shoulders: "Wraithflame Crystal Pauldron", chestplate: "Wraithflame Soulcage Cuirass", gloves: "Wraithflame Gauntlets", pants: "Wraithflame Greaves", boots: "Wraithflame Warboots", belt: "Wraithflame Ringed Belt" } },
    { n: 3, name: "Magmaforged", slots: { weapon: "Magmaforged Greatsword", helmet: "Magmaforged Horned Helm", shoulders: "Magmaforged Crystal Pauldron", chestplate: "Magmaforged Furnace Cuirass", gloves: "Magmaforged Gauntlets", pants: "Magmaforged Greaves", boots: "Magmaforged Warboots", belt: "Magmaforged Rune Belt" } },
    { n: 4, name: "Voidstorm", slots: { weapon: "Voidstorm Greatsword", helmet: "Voidstorm Horned Helm", shoulders: "Voidstorm Crystal Pauldron", chestplate: "Voidstorm Rift Cuirass", gloves: "Voidstorm Gauntlets", pants: "Voidstorm Greaves", boots: "Voidstorm Warboots", belt: "Voidstorm Rune Belt" } },
    { n: 5, name: "Stormcrown", slots: { weapon: "Stormcrown Greatsword", helmet: "Stormcrown Crystal Helm", shoulders: "Stormcrown Crystal Pauldron", chestplate: "Stormcrown Tempest Cuirass", gloves: "Stormcrown Gauntlets", pants: "Stormcrown Greaves", boots: "Stormcrown Warboots", belt: "Stormcrown Rune Belt" } }
  ],
  hunter: [
    { n: 1, name: "Frostwild", projectile: "hunter_epic1", slots: { weapon: "Frostwild Bow", helmet: "Frostwild Antlered Hood", shoulders: "Frostwild Rune Mantle", chestplate: "Frostwild Stalker Vest", gloves: "Frostwild Shardclaw Gauntlets", pants: "Frostwild Runed Leggings", boots: "Frostwild Trackerboots", belt: "Frostwild Quiver Belt" } },
    { n: 2, name: "Mossfang", projectile: "hunter_epic2", slots: { weapon: "Mossfang Bow", helmet: "Mossfang Antlered Hood", shoulders: "Mossfang Rune Mantle", chestplate: "Mossfang Stalker Vest", gloves: "Mossfang Shardclaw Gauntlets", pants: "Mossfang Runed Leggings", boots: "Mossfang Trackerboots", belt: "Mossfang Quiver Belt" } },
    { n: 3, name: "Emberfang", projectile: "hunter_epic3", slots: { weapon: "Emberfang Bow", helmet: "Emberfang Antlered Hood", shoulders: "Emberfang Rune Mantle", chestplate: "Emberfang Stalker Vest", gloves: "Emberfang Shardclaw Gauntlets", pants: "Emberfang Runed Leggings", boots: "Emberfang Trackerboots", belt: "Emberfang Quiver Belt" } },
    { n: 4, name: "Voidfang", projectile: "hunter_epic4", slots: { weapon: "Voidfang Bow", helmet: "Voidfang Antlered Hood", shoulders: "Voidfang Rune Mantle", chestplate: "Voidfang Stalker Vest", gloves: "Voidfang Shardclaw Gauntlets", pants: "Voidfang Runed Leggings", boots: "Voidfang Trackerboots", belt: "Voidfang Quiver Belt" } },
    { n: 5, name: "Stormfang", projectile: "hunter_epic5", slots: { weapon: "Stormfang Bow", helmet: "Stormfang Antlered Hood", shoulders: "Stormfang Rune Mantle", chestplate: "Stormfang Stalker Vest", gloves: "Stormfang Shardclaw Gauntlets", pants: "Stormfang Runed Leggings", boots: "Stormfang Trackerboots", belt: "Stormfang Quiver Belt" } }
  ],
  necromancer: [
    { n: 1, name: "Frostbone", projectile: "necromancer_epic1", slots: { weapon: "Frostbone Scythe", helmet: "Frostbone Cowl", shoulders: "Frostbone Skull Mantle", chestplate: "Frostbone Ribcage Robe", gloves: "Frostbone Boneclaw Gauntlets", pants: "Frostbone Legguards", boots: "Frostbone Spine Boots", belt: "Frostbone Bone Girdle" } },
    { n: 2, name: "Plaguebone", projectile: "necromancer_epic2", slots: { weapon: "Plaguebone Scythe", helmet: "Plaguebone Cowl", shoulders: "Plaguebone Skull Mantle", chestplate: "Plaguebone Ribcage Robe", gloves: "Plaguebone Boneclaw Gauntlets", pants: "Plaguebone Legguards", boots: "Plaguebone Spine Boots", belt: "Plaguebone Bone Girdle" } },
    { n: 3, name: "Emberbone", projectile: "necromancer_epic3", slots: { weapon: "Emberbone Scythe", helmet: "Emberbone Cowl", shoulders: "Emberbone Skull Mantle", chestplate: "Emberbone Ribcage Robe", gloves: "Emberbone Boneclaw Gauntlets", pants: "Emberbone Legguards", boots: "Emberbone Spine Boots", belt: "Emberbone Bone Girdle" } },
    { n: 4, name: "Voidbone", projectile: "necromancer_epic4", slots: { weapon: "Voidbone Scythe", helmet: "Voidbone Cowl", shoulders: "Voidbone Skull Mantle", chestplate: "Voidbone Ribcage Robe", gloves: "Voidbone Boneclaw Gauntlets", pants: "Voidbone Legguards", boots: "Voidbone Spine Boots", belt: "Voidbone Bone Girdle" } },
    { n: 5, name: "Stormbone", projectile: "necromancer_epic5", slots: { weapon: "Stormbone Scythe", helmet: "Stormbone Cowl", shoulders: "Stormbone Skull Mantle", chestplate: "Stormbone Ribcage Robe", gloves: "Stormbone Boneclaw Gauntlets", pants: "Stormbone Legguards", boots: "Stormbone Spine Boots", belt: "Stormbone Bone Girdle" } }
  ],
  druid: [
    { n: 3, name: "Emberwild", projectile: "druid_epic3", slots: { weapon: "Emberwild Staff", helmet: "Emberwild Antler Cowl", shoulders: "Emberwild Antler Mantle", chestplate: "Emberwild Barkplate", gloves: "Emberwild Claw Gauntlets", pants: "Emberwild Greaves", boots: "Emberwild Stag Boots", belt: "Emberwild Totem Belt" } },
    { n: 1, name: "Frostgrove", projectile: "druid_epic1", slots: { weapon: "Frostgrove Staff", helmet: "Frostgrove Antler Cowl", shoulders: "Frostgrove Antler Mantle", chestplate: "Frostgrove Barkplate", gloves: "Frostgrove Claw Gauntlets", pants: "Frostgrove Greaves", boots: "Frostgrove Stag Boots", belt: "Frostgrove Totem Belt" } },
    { n: 2, name: "Mossgrove", projectile: "druid_epic2", slots: { weapon: "Mossgrove Staff", helmet: "Mossgrove Antler Cowl", shoulders: "Mossgrove Antler Mantle", chestplate: "Mossgrove Barkplate", gloves: "Mossgrove Claw Gauntlets", pants: "Mossgrove Greaves", boots: "Mossgrove Stag Boots", belt: "Mossgrove Totem Belt" } },
    { n: 4, name: "Voidgrove", projectile: "druid_epic4", slots: { weapon: "Voidgrove Staff", helmet: "Voidgrove Antler Cowl", shoulders: "Voidgrove Antler Mantle", chestplate: "Voidgrove Barkplate", gloves: "Voidgrove Claw Gauntlets", pants: "Voidgrove Greaves", boots: "Voidgrove Stag Boots", belt: "Voidgrove Totem Belt" } },
    { n: 5, name: "Stormgrove", projectile: "druid_epic5", slots: { weapon: "Stormgrove Staff", helmet: "Stormgrove Antler Cowl", shoulders: "Stormgrove Antler Mantle", chestplate: "Stormgrove Barkplate", gloves: "Stormgrove Claw Gauntlets", pants: "Stormgrove Greaves", boots: "Stormgrove Stag Boots", belt: "Stormgrove Totem Belt" } }
  ]
};
export const epicSetOfDungeon = (dungeonId) => EPIC_SET_DUNGEONS.findIndex((l) => l.includes(dungeonId)) + 1;
const epicSetFor = (classId, n) => (EPIC_SETS[classId] || []).find((s) => s.n === n) || null;
// Shop: only a set whose dungeons the character has fully cleared.
const epicSetForShop = (character, rng) => {
  const open = (EPIC_SETS[character.classId] || []).filter((s) => EPIC_SET_DUNGEONS[s.n - 1].every((id) => character.dungeons && character.dungeons[id] && character.dungeons[id].cleared));
  return open.length ? open[Math.floor(rng() * open.length)] : null;
};

const SET_BANDS = { 1: [1, 20], 2: [10, 40], 3: [10, 40], 4: [40, 100] };
function armorSet(classId, reqLevel, rng) {
  const sets = ARMOR_SETS[classId];
  if (!sets || !sets.length) return null;
  let fits = sets.filter((s) => reqLevel >= SET_BANDS[s.n][0] && reqLevel <= SET_BANDS[s.n][1]);
  if (!fits.length) fits = [sets.reduce((best, s) => (Math.abs(SET_BANDS[s.n][1] - reqLevel) < Math.abs(SET_BANDS[best.n][1] - reqLevel) ? s : best))];
  const set = fits[Math.floor(rng() * fits.length)];
  return { n: set.n, set };
}
const ARMOR_STYLE = { warrior: "Plate", hunter: "Leather", necromancer: "Bone", druid: "Bark" };
const SLOT_NAME = { helmet: "Helm", chestplate: "Chestplate", shoulders: "Pauldrons", gloves: "Gauntlets", belt: "Belt", pants: "Greaves", boots: "Boots" };

// How much of the armor budget each slot gets.
const SLOT_WEIGHT = { chestplate: 1.5, pants: 1.2, helmet: 1.0, shoulders: 1.0, gloves: 0.7, boots: 0.7, belt: 0.6 };

export const ENCHANTS = [
  { id: "attack", name: "Scroll of Attack", stat: "attack", base: 1.1, per: 0.36, priceMul: 1.2 },
  { id: "life", name: "Scroll of Stamina", stat: "stamina", base: 0.9, per: 0.22, priceMul: 1.0 },
  { id: "crit", name: "Scroll of Critical", stat: "critPct", base: 1, per: 0.06, priceMul: 1.4 },
  { id: "critdmg", name: "Scroll of Crit Damage", stat: "critDmgPct", base: 3, per: 0.3, priceMul: 1.6 }
];

export const STAT_KEYS = ["attack", "stamina", "critPct", "critDmgPct", "armorPct"];

const roundTo = (value, step) => Math.max(step, Math.round(value / step) * step);
let counter = 0;
// Every class starts with an equipped basic weapon. Base damage is flat now, so it only adds a point of Attack.
const STARTER = {
  warrior: ["Rusty Shortsword", "warrior_weapon_01"],
  hunter: ["Worn Hunting Bow", "hunter_weapon_start"],
  necromancer: ["Bone Staff", "necromancer_weapon_start"],
  druid: ["Gnarled Staff", "druid_weapon_start"]
};
export function makeStarterWeapon(classId) {
  const [name, art] = STARTER[classId] || STARTER.warrior;
  return { uid: newUid(), kind: "gear", id: `${classId}_weapon`, name, art, slot: "weapon", classId, rarity: "basic", reqLevel: 1, stats: { attack: 1 }, price: weaponPrice(1) };
}

export function newUid() {
  counter += 1;
  return `i${Date.now().toString(36)}${counter.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

// Highest tier the level allows, and the tiers a shop may offer (the two newest ones).
export function tiersForLevel(level) {
  const open = TIERS.filter((tier) => tier <= level);
  return open.slice(-2);
}

const pick = (rng, list) => list[Math.floor(rng() * list.length)];

// Picks a weapon whose position in the list fits the tier (neighbours allowed).
function weaponArt(rng, classId, tierIndex) {
  const list = WEAPON_ART[classId];
  const fits = list.filter((_, i) => Math.abs(Math.round((i * (TIERS.length - 1)) / (list.length - 1)) - tierIndex) <= 1);
  return pick(rng, fits.length ? fits : list);
}

function makeGear(rng, classId, slot, reqLevel, rarity, epicSet = null) {
  const tierIndex = Math.max(0, TIERS.indexOf(reqLevel));
  const setWeapon = slot === "weapon" && epicSet && epicSet.slots.weapon ? [epicSet.slots.weapon, `${classId}_epic${epicSet.n}_weapon`] : null;
  const art = slot === "weapon" ? setWeapon || (WEAPON_ART[classId] ? weaponArt(rng, classId, tierIndex) : null) : null;
  if (art) rarity = "basic";
  if (setWeapon || (epicSet && slot !== "weapon")) rarity = "epic";
  const epic = rarity === "epic" && (!art || !!setWeapon); // ordinary art weapons are all basic
  const armorArt = slot === "weapon" ? null : epicSet ? { n: epicSet.n, set: epicSet, epicSet: true } : armorSet(classId, reqLevel, rng);
  const stats = {};
  let name;
  if (slot === "weapon") {
    name = art ? art[0] : pick(rng, WEAPONS[classId]);
    stats.attack = Math.max(1, Math.round((2 + 1.1 * reqLevel) * (epic ? 1.2 : 1)));
  } else {
    name = armorArt && armorArt.set.slots[slot] ? armorArt.set.slots[slot] : `${ARMOR_STYLE[classId]} ${SLOT_NAME[slot]}`;
    stats.stamina = Math.max(1, Math.round((0.5 + 0.25 * reqLevel) * SLOT_WEIGHT[slot] * (epic ? 1.2 : 1)));
    if (SLOT_WEIGHT[slot] >= 1) stats.armorPct = Math.max(1, Math.round((0.7 + reqLevel * 0.12) * SLOT_WEIGHT[slot] * (epic ? 1.25 : 1)));
  }
  // Basic: 1-2 stats, Epic: 3-5 stats. Extra stats come from this pool.
  const extra = ["critPct", "critDmgPct", "stamina", "attack", "armorPct"].filter((key) => !(key in stats) && !(slot === "weapon" && key === "armorPct")); // weapons never roll Armor %
  const want = epic ? 3 + Math.floor(rng() * 3) : 1 + Math.floor(rng() * 2);
  while (Object.keys(stats).length < want && extra.length) {
    const key = extra.splice(Math.floor(rng() * extra.length), 1)[0];
    const lv = reqLevel;
    if (key === "critPct") stats.critPct = Math.max(1, Math.round((1 + lv * 0.12) * (epic ? 1.25 : 1)));
    if (key === "critDmgPct") stats.critDmgPct = roundTo((4 + lv * 0.9) * (epic ? 0.7 : 1), 1); // epic crit damage is halved compared with the old x1.4
    if (key === "stamina") stats.stamina = Math.max(1, Math.round((0.35 + 0.16 * lv) * (epic ? 1.25 : 1)));
    if (key === "attack") stats.attack = Math.max(1, Math.round((1.1 + 0.55 * lv) * (epic ? 1.25 : 1)));
    if (key === "armorPct") stats.armorPct = Math.max(1, Math.round((0.6 + lv * 0.1) * (epic ? 1.25 : 1)));
  }
  const prefix = art || armorArt ? "" : `${TIER_NAMES[tierIndex] || TIER_NAMES[TIER_NAMES.length - 1]} `;
  const suffix = epic && !setWeapon && !(armorArt && armorArt.epicSet) ? ` ${pick(rng, EPIC_SUFFIX)}` : "";
  const base = slot === "weapon" ? weaponPrice(reqLevel) : weaponPrice(reqLevel) * 0.64 * SLOT_WEIGHT[slot];
  const price = niceRound(base * (epic ? 3 : 1) * (1 + (Object.keys(stats).length - 1) * 0.15));
  return {
    uid: newUid(),
    kind: "gear",
    id: `${classId}_${slot}`,
    name: `${prefix}${name}${suffix}`,
    art: art ? art[1] : armorArt && armorArt.set.slots[slot] ? `${classId}_${armorArt.epicSet ? "epic" : "set"}${armorArt.n}_${slot}` : undefined,
    epicSet: setWeapon ? epicSet.n : armorArt && armorArt.epicSet ? armorArt.n : undefined,
    slot,
    classId,
    rarity,
    reqLevel,
    stats,
    price
  };
}

function makeEnchant(rng, template, reqLevel) {
  const tier = Math.max(0, TIERS.indexOf(reqLevel));
  const value = template.stat === "armorPct" || template.stat === "critPct" || template.stat === "attack" || template.stat === "stamina"
    ? Math.max(1, Math.round(template.base + template.per * reqLevel))
    : roundTo(template.base + template.per * reqLevel, template.stat === "critDmgPct" ? 1 : 5);
  return {
    uid: newUid(),
    kind: "enchant",
    id: template.id,
    name: template.name,
    slot: "enchant",
    classId: null,
    rarity: "basic", // scrolls have no epic version
    reqLevel,
    stats: { [template.stat]: value },
    price: niceRound(weaponPrice(reqLevel) * template.priceMul)
  };
}

// Stock of a shop for a character: 9 items, only what the level allows and (for gear) only the character's class.
export function generateStock(shopId, character, rng = Math.random) {
  const tiers = tiersForLevel(character.level);
  const items = [];
  for (let i = 0; i < SHOP_SLOTS; i++) {
    const reqLevel = tiers[tiers.length - 1 - (rng() < 0.35 ? 1 : 0)] || tiers[0];
    if (shopId === "magic") {
      items.push(makeEnchant(rng, ENCHANTS[i % ENCHANTS.length], reqLevel));
    } else {
      const slot = GEAR_SLOTS[(i + Math.floor(rng() * 3)) % GEAR_SLOTS.length];
      let set = rng() < SHOP_EPIC_CHANCE ? epicSetForShop(character, rng) : null; // rare epic set piece
      if (set && slot === "weapon" && !set.slots.weapon) set = null; // no epic weapon art for this class yet
      const rarity = EPIC_ENABLED && rng() < 0.2 ? "epic" : "basic";
      const piece = makeGear(rng, character.classId, slot, reqLevel, rarity, set);
      if (set) piece.price = niceRound((piece.price / 3) * SHOP_EPIC_PRICE); // shop epic set pieces are dear
      items.push(piece);
    }
  }
  if (shopId === "magic") {
    // The 5 enchants appear in random order, with repeats to fill 9 slots.
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [items[i], items[j]] = [items[j], items[i]];
    }
  }
  return items;
}

export const sellPrice = (item) => Math.max(5, Math.floor((item.price * SELL_RATIO) / 5) * 5); // ends in 0 or 5
export const canClassUse = (item, classId) => !item.classId || item.classId === classId;

// Adds up the stats of items (equipped gear later) into character bonuses.
export function bonusesFromItems(items) {
  const total = { attack: 0, stamina: 0, critPct: 0, critDmgPct: 0, defensePct: 0 };
  for (const item of items) {
    for (const [key, value] of Object.entries(item.stats || {})) {
      if (key === "armorPct" && item.slot === "weapon") continue; // old saves: weapons give no Armor %
      const k = key === "armorPct" ? "defensePct" : key;
      if (k in total) total[k] += value;
    }
  }
  return total;
}

export { CLASS_IDS };

// A random gear drop for a character (quest loot): the newest tier the level allows, always their class.
export function lootItem(character, rng = Math.random) {
  const tiers = tiersForLevel(character.level);
  const reqLevel = tiers[tiers.length - 1] || 1;
  const slot = GEAR_SLOTS[Math.floor(rng() * GEAR_SLOTS.length)];
  return makeGear(rng, character.classId, slot, reqLevel, EPIC_ENABLED && rng() < 0.2 ? "epic" : "basic");
}

// A guaranteed epic piece for the dungeons (works even while epic drops elsewhere are switched off).
// The set's weapon is part of the pool when the class has one.
// With a dungeon id the piece comes from that dungeon's epic set (when its art exists), never repeating a slot
// until every piece of the set was dropped (character.epicDrops[n] lists the slots already won).
export function epicLoot(character, dungeonId, rng = Math.random) {
  const tiers = tiersForLevel(character.level);
  const reqLevel = tiers[tiers.length - 1] || 1;
  const set = epicSetFor(character.classId, epicSetOfDungeon(dungeonId));
  const slots = GEAR_SLOTS.filter((slot) => slot !== "weapon" || (set && set.slots.weapon));
  let pool = slots;
  if (set) {
    const got = (character.epicDrops && character.epicDrops[set.n]) || [];
    const fresh = slots.filter((slot) => !got.includes(slot));
    if (fresh.length) pool = fresh;
  }
  return makeGear(rng, character.classId, pool[Math.floor(rng() * pool.length)], reqLevel, "epic", set);
}
