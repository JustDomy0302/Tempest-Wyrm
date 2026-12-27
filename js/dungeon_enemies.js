// Dungeon enemies: one handmade monster per dungeon level (art in assets/enemies/dungeon/<dungeon>_<NN>.webp).
// Dungeons that are not listed here still use random Tavern monsters of their colour.
export const DUNGEON_ENEMIES = {
  frostgate: [
    "Rimefang Drakeling", "Frostbound Revenant", "Permafrost Boar", "Hoarfrost Cultist", "Antlered Frost King",
    "Winter Banshee", "Runebound Lich", "Frostmaw Direwolf", "Glacier Ogre", "Frostgate Warlord"
  ],
  rimespire: [
    "Frostcrown Wyrmling", "Citadel Colossus", "Rimespire Hydra", "Winterfang Chimera", "Crystalback Crusher",
    "Shardmask Phantom", "Rime Queen", "Gearbound Golem", "Blizzard Alpha", "Rimespire Overlord"
  ],
  mossgrave: [
    "Mossbound Sentinel", "Blightfire Drake", "Graveborn Runelord", "Ruinheart Golem", "Mossgrave Gorgon",
    "Shackled Minotaur", "Runed Watcher", "Mossback Hydra", "Ruin Gargoyle", "Mossgrave Archfiend"
  ],
  venomfire: [
    "Cauldron Bonelord", "Runebound Lich King", "Antlered Bogbeast", "Caged Flame Warden", "Venomscale Wyrm",
    "Gearbound Colossus", "Masked Pyre Brute", "Stormfeather Harpy", "Ironjaw Reaver", "Venomfire Overlord"
  ],
  emberforge: [
    "Furnace Warden", "Magmascale Drake", "Crane Reaver", "Cogwork Sentinel", "Cinderhorn Demon",
    "Pyre Lich King", "Slagwing Gargoyle", "Cyclops Smelter", "Ashhide Minotaur", "Emberforge Overlord"
  ],
  magmahold: [
    "Crowned Ashbone", "Fallen Slag Seraph", "Cinderplate Knight", "Magmashell Crawler", "Emberrune Hexer",
    "Belltower Juggernaut", "Scorchfang Warlord", "Hollow Pyre Reaper", "Cogplague Doctor", "Magmahold Colossus"
  ],
  duskspire: [
    "Amethyst Golem King", "Shardscale Drake", "Dusk Crown Lich", "Spirebound Gargoyle", "Veilshard Mystic",
    "Crystalhorn Minotaur", "Spire Beholder", "Voidweb Crawler", "Cathedral Sentinel", "Duskspire Archangel"
  ],
  voidgate: [
    "Gatekeeper Golem", "Voidshroud Reaper", "Riftmane Beast", "Runering Lich", "Voidbound Warlord",
    "Cogvoid Automaton", "Rift Plague Doctor", "Shardwing Raven", "Riftscale Hydra", "Voidgate Devourer"
  ],
  stormcrown: [
    "Stormrune Gargoyle", "Thunder Axe Reaper", "Tempest Drake", "Cloudcastle Titan", "Stormhorn Knight",
    "Bastion Golem", "Belfry Lich King", "Thunder Serpent", "Stormcrown Warlord", "Tempest Wyrm"
  ]
};
export const dungeonEnemyArt = (dungeonId, level) => {
  const list = DUNGEON_ENEMIES[dungeonId];
  if (!list || !list[level - 1]) return null;
  return { name: list[level - 1], img: `assets/enemies/dungeon/${dungeonId}_${String(level).padStart(2, "0")}.webp` };
};
