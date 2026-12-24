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
- **UI keretek (használatban):** `frame_panel.webp` (9-slice panel, CSS `border-image`), `frame_portrait.webp` (karakterkeret, belül átlátszó), `ribbon_title.webp` (címszalag), `btn_normal.webp` és `btn_active.webp` (gombok, felirat nélkül). Eredeti képek: a csevegésben küldött fájlok feldolgozva; a kivágó szkript nem része a repónak.
- **Settings (`assets/ui/settings/`):** `frame.webp` (9-slice panelkeret), `close.webp` (X gomb), `knob.webp` (csúszka gyöngyszeme, a csúszka sávját CSS rajzolja), `toggle.webp` (értesítés kapcsoló; kikapcsolva CSS tükrözi és elszürkíti), `btn_faq/support/discord/logout.webp` (feliratos gombok). Az eredeti `bar.webp` (teljes csúszkasáv) tartalék. A FAQ/Support/Discord linkek a `js/config.js` `LINKS` objektumában vannak, amíg üresek, "Coming soon" jelenik meg.
