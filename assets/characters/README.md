# assets/characters/

A játékos osztályai és a városi szereplők (kovács, boszorkány, városőr, fogadós, ...).

- **Formátum:** PNG vagy WebP, **átlátszó háttérrel**.
- **Méret:** minden karakter azonos méretű legyen, pl. 256x256 px (vagy 512x512, ha részletesebb).
- **Animációhoz (később):** sprite sheet, rácsba rendezett képkockákkal. Ilyenkor írd le nekem
  a rács méretét (hány oszlop, hány sor).
- **Egységes stílus:** egy osztály összes képe ugyanazzal a stílusleírással készüljön.
- **Névminta:**
  - Osztályok: `class_harcos.png`, `class_orvlovesz.png`, `class_magus.png`
  - Állapotok: `class_harcos_idle.png`, `class_harcos_attack.png`
  - Szereplők: `npc_kovacs.png`, `npc_boszorkany.png`, `npc_varosor.png`
  - Fajok (a karakterkészítőhöz): `race_<név>.webp` (768 px) és `race_<név>_thumb.webp` (256 px).
    Fajok: werewolf, minotaur, demonlord, fungal, crystal, dragonkin.
    Az eredeti képek a `design/source/` mappában vannak.
  - Páncélos osztály-portrék (faj × szín): `<osztály>_<faj>_<szín>.webp` (768 px) és `_thumb.webp` (256 px).
    Osztály: warrior, hunter, necromancer, druid. Szín: 0 = alap, 1-3 = recolor
    (werewolf: szürke, fekete, barna; minotaur: krém, fekete, vörösbarna; demonlord: kék, lila, zöld;
    fungal: arany, lila, kék; dragonkin: kék, zöld, fekete; crystal: zöld, vörös, lila).
    Háttér nélkül (átlátszó). Kész: warrior, hunter, necromancer, druid (4 × 24 = 96 kép).
