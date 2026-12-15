# assets/ui/

A felület elemei: gombok, keretek, panelek, logó, kis ikonok (pénz, életerő, támadás, ...).

- **Formátum:** PNG vagy WebP **átlátszó háttérrel**. Egyszerű, egyszínű ikonoknál SVG is jó.
- **Szöveg nélkül:** a gombfelirat a kódból jön, így kattintható marad és minden képernyőméreten jó.
- **Keretek és panelek:** ha a keret nyújtható (a sarkok maradnak, a közepe nyúlik), ezt jelezd,
  és adj meg egy példát a sarok méretére (pl. 32 px).
- **Gomb állapotok:** ha vannak, külön fájlba: normál, lenyomott, letiltott.
- **Logó:** külön fájlként, átlátszó háttérrel.
- **Névminta:** `logo.png`, `btn_primary.png`, `btn_primary_pressed.png`, `frame_panel.png`,
  `icon_gold.png`, `icon_hp.png`, `frame_rarity_rare.png`
- **Már itt van:** a logó (`logo_tempest_wyrm.webp`) és a kaszt-ikonok (`class_warrior.webp`,
  `class_hunter.webp`, `class_necromancer.webp`, `class_druid.webp`). Az eredetik a `design/source/` mappában vannak.
