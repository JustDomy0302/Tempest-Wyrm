# assets/dungeons/

A Kazamata térkép: `map_portrait.webp` (álló, 1200x2133) és `map_landscape.webp` (fekvő, 2000x1125). A térképbe beégetett lakat-jelölők helyét a `js/dungeons.js` tartalmazza (`DUNGEONS[].p` és `.l`, a kép százalékában), a játék ezekre rak rá saját csempét.

- `lock_<szín>.webp`: lezárt kazamata (blue, green, red, purple).
- `tile_<szín>.webp`: feloldott kazamata, szám nélkül. Az "aktuális szint / 10" feliratot a kód írja rá (`.dg-prog`), a 10 a maximum.
- A 9 kazamata alulról felfelé halad: Frostgate Keep, Rimespire, Mossgrave Ruins, Venomfire Altar, Emberforge, Magmahold Citadel, Duskspire Sanctum, Voidgate, Stormcrown Keep (nevek a `js/lang/en.js`-ben, átírhatók).
- Feloldás (egyelőre): az első nyitva van, a többi akkor, ha az előzőt teljesítetted (10/10). A harcrendszer még nincs meg.
