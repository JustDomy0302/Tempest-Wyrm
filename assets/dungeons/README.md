# assets/dungeons/

A Kazamata térkép: `map_portrait.webp` (álló, 1200x2133) és `map_landscape.webp` (fekvő, 2000x1125). A térképbe beégetett lakat-jelölők helyét a `js/dungeons.js` tartalmazza (`DUNGEONS[].p` és `.l`, a kép százalékában), a játék ezekre rak rá saját csempét.

- `lock_<szín>.webp`: lezárt kazamata (blue, green, red, purple).
- `tile_<szín>.webp`: feloldott kazamata, szám nélkül. Az "aktuális szint / 10" feliratot a kód írja rá (`.dg-prog`), a 10 a maximum.
- A 9 kazamata alulról felfelé halad: Frostgate Keep, Rimespire, Mossgrave Ruins, Venomfire Altar, Emberforge, Magmahold Citadel, Duskspire Sanctum, Voidgate, Stormcrown Keep (nevek a `js/lang/en.js`-ben, átírhatók).
- Feloldás: az n. kazamata a 10*n. karakterszinten nyílik (10, 20, ... 90). Egy kazamata 10 szintes, minden szint egy harc egy ellenféllel, szintenként egyszer nyerhető meg. Jutalom: arany + XP, az 5. és 10. szinten biztos epic, a többin 50% epic esély (csak páncél-slot, mert a fegyverképek még mind basic-ek). Nincs stamina-költség. A számok a `js/dungeons.js`-ben vannak.
