# assets/ – a játékban használt képek és hangok

Mi hova kerül:

| Mappa | Tartalom |
| --- | --- |
| `backgrounds/` | Hátterek: főmenü, város, helyszínek (fogadó, aréna, kazamata, ...) |
| `characters/` | Játékos-osztályok és szereplők (pl. kovács, boszorkány, városőr) |
| `enemies/` | Ellenfelek és szörnyek (aréna, kazamata) |
| `items/` | Tárgyikonok: fegyverek, páncélok, főzetek, hátasok |
| `ui/` | Gombok, keretek, panelek, kis ikonok (pénz, életerő, ...) |
| `sounds/` | Zene és hangeffektek |

Közös szabályok:

- **Fájlnév:** csak kisbetű, számjegy, `_` és `-`. Szóköz és ékezet nélkül.
  Minta: `<mit>_<állapot>.png`, például `warrior_idle.png`, `sword_common.png`.
- **Formátum:** átlátszó hátterű képekhez PNG vagy WebP, hátterekhez WebP vagy JPG.
- **Szöveg nélkül:** a képekbe ne legyen beleégetve szöveg vagy gombfelirat, azt a kód rakja rá.
- **Méret:** telefonon fontos a gyors betöltés, ezért ne legyenek feleslegesen nagyok (lásd az almappák útmutatóját).
- **Csak saját készítésű vagy szabadon felhasználható anyag** kerüljön ide. Más játékok grafikája,
  szereplői, hangjai és zenéi ne.
