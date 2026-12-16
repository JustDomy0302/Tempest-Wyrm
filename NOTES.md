# Tempest-Wyrm – jegyzetek

Böngészőben és telefonon is működő, Shakes and Fidget-szerű játék, saját változat.
Ez a fájl viszi a fonalat: mi van kész, mit döntöttünk, mi jön ezután.

## Terv

1. Először az alap játék, extra dolgok nélkül.
2. Ha az alap tökéletes, jöhetnek az új mechanikák.

## Alap funkciók

- Városőr (vagy egy alternatívája)
- Fogadó küldetésekkel
- Fegyverbolt, Varázsbolt, Hátasbolt
- Kazamata, Aréna
- Levél, Céh
- Boszorkány, Kovács
- Dicsőségcsarnok

## Fiókrendszer

- Az alap játék előtt fiókrendszer kell (mint az SF account): regisztráció, belépés.
- A karakter a fiókhoz kötődik, a mentés felhőben él, így telefonon és gépen is ugyanaz.

## Technológia (javaslat, még nem végleges)

- HTML + CSS + JavaScript, reszponzív, statikus oldalként (GitHub Pages).
- Fiók és adatbázis: Firebase (vagy Supabase), a jelszókezelést a szolgáltató végzi.

## Grafika

- Mappák (mindegyikben `README.md` írja le, mi kerül oda, milyen formátumban és néven):
  - `design/`: UI tervek, referenciaképek (a játék nem tölti be)
  - `assets/backgrounds/`, `assets/characters/`, `assets/enemies/`, `assets/items/`, `assets/ui/`, `assets/sounds/`
- A szövegek és a gombok kódból készülnek, nem a képbe égetve, hogy kattinthatók és reszponzívak legyenek.
- Csak saját készítésű vagy szabadon felhasználható anyag kerül a repóba. A játék önálló: saját név, saját osztályok, saját grafika.

## UI tervek (`design/`)

Kész tervek: bejelentkezés, regisztráció, főmenü, karakterkészítés (telefonon két lépésben), fekvő és álló változatban. Stílus: viharos, kék-villámos sárkányos fantasy, a cím Tempest Wyrm.

Döntések a tervekkel kapcsolatban:

- Fajok (Werewolf, Minotaur, Demonlord, Fungal, Crystal, Dragonkin): csak külsők, nincs fajbónusz. (A terveken még Lupine és Demon szerepel, a végleges nevek Werewolf és Demonlord.) A karakterkészítő menüben nem jelennek meg statok, azok csak a játékban látszanak.
- Kasztok: Warrior, Hunter, Necromancer, Druid. A 10. szinten mindegyiknél 2 specializáció közül lehet választani (4x2 = 8 variáció). A kódban lévő 3 osztály (Harcos, Orvlövész, Mágus) ideiglenes tervezet, ezt le kell cserélni.
- Belépés: egyelőre csak e-mail és jelszó, külön felhasználónév nincs.
- Egy fiókon több karakter lehet (karakterválasztó). Ehhez a tárolást át kell építeni (jelenleg egy fiók = egy karakter).
- Kijelentkezés: weben gomb a főmenüben, mobilon is kell valami hasonló (pl. menügomb a sarokban). A "Quit" helyett ez kerül a menübe.
- Nyelv: a játék alapnyelve angol, minden szöveg a kódból jön (nyelvi fájlból), így később fordítható.
- Képek: megvannak a 6 faj portréja, a 4 kaszt ikonja és a logó. Az eredetik (fekete vagy szürke háttérrel) a `design/source/` mappában vannak, a játékban használható, átlátszó hátterű WebP változatok itt:
  - Fajok: `assets/characters/race_<név>.webp` (768 px) és `race_<név>_thumb.webp` (256 px), név: werewolf, minotaur, demonlord, fungal, crystal, dragonkin
  - Kasztok: `assets/ui/class_<név>.webp` (256 px), név: warrior, hunter, necromancer, druid
  - Logó: `assets/ui/logo_tempest_wyrm.webp` (1024 px széles, kivágva)
  - Még hiányzik: háttér (álló és fekvő, UI nélkül), panelkeret, címszalag, gombok.
- Nyitott: a 8 specializáció és a balance rendszer közös kitalálása (javaslat: harcszimulátor, ami a 8 variáció egymás elleni győzelmi arányát méri).

Szöveg nélküli assetek, amik a megvalósításhoz kellenek (a tervekből nem vághatók ki tisztán):

- háttér álló (1080x1920) és fekvő (1920x1080) változatban, UI nélkül
- logó átlátszó háttérrel
- panelkeret (nyújtható) és címszalag
- gombok: elsődleges, másodlagos, lenyomott, szöveg nélkül
- 6 faj portréja (átlátszó, 512x512), 4 kaszt ikonja (128x128)
- a karakterportré kerete

## Nyitott kérdések

- Mi legyen a Városőr (aranyért végzett munka, őrjárat, más)?
- Az alap egyjátékos legyen gépi játékosokkal, vagy kezdettől valódi játékosok?
- Belépés: e-mail és jelszó, vagy Google-fiókkal is?

## Döntések

- Belépés: e-mail és jelszó (Google-belépés nincs).
- Statok: Támadás, Kitartás (alap statok), Krit %, Krit Dmg %, Védelem %.
- Az Életerő és a Sebzés származtatott érték: részben a Kitartásból / Támadásból, a többi felszerelésből, hátasból, főzetekből (lesznek főzetek).
- Szintenként 5 pont, ezt csak a Támadásra és a Kitartásra lehet költeni (az 5 egy hangolható szám: `RULES.pointsPerLevel` a `js/stats.js`-ben).
- A Krit %, Krit Dmg % és Védelem % a felszerelésből, a legyőzött kazamatákból és a céhportálokból jön.
- Korlátok: Krit % és Védelem % legfeljebb 50%, Krit Dmg legfeljebb +200% (az alap +100%, vagyis kétszeres sebzés; a legerősebb krit háromszoros).
- Minden osztály fix kezdőértékekkel indul, és másképp is működik.

## Képletek (tervezet, `js/stats.js`)

- Életerő = Kitartás x 10 + szint x 5 + bónusz
- Sebzés = fegyver sebzése (fegyver nélkül 2) + Támadás + bónusz
- A bónuszok a karakter `bonuses` mezőjében gyűlnek: `hp`, `damage`, `critPct`, `critDmgPct`, `defensePct`.

## Osztályok

- A 4 osztály kezdőértékei a `js/specs.js`-ben vannak (a `js/classes.js` onnan veszi): Warrior, Hunter, Necromancer, Druid.
- A 8 specializáció a 10. szinten választható, a számaik szintén a `js/specs.js`-ben (a karakterben a `specId` mező erre vár, egyelőre `null`).

## Állapot

- Kész: belépés/regisztráció/jelszó-visszaállítás, főmenü, karakterválasztó (max 6 karakter/fiók), karakterkészítés (6 faj, 4 kaszt, név, nincs statkiírás), karakterlap, kijelentkezés a ☰ menüből (mobilon is). A felület angol, a szövegek a `js/lang/en.js`-ben vannak (új nyelv: másold le a fájlt, és vedd fel a `js/i18n.js`-ben).
- Kék viharos téma a feltöltött háttérrel, keretekkel, szalaggal, gombokkal (`assets/ui/`, `assets/backgrounds/`). Álló és fekvő kijelzőn is működik.
- Két működési mód: amíg a `js/config.js` üres, DEMÓ módban fut (fiókok és karakterek csak az adott böngészőben, tesztelésre). Kitöltött Firebase adatokkal éles fiókokat és Firestore mentést használ (`users/{uid}/characters/{id}`, szabályok: `firestore.rules`).
- Nincs még: testreszabás (szín, jegyek, szarv/fül stílus) a tervekben szereplő csúszkákkal; karakter törlése; a "Start adventure" mögötti tényleges játék.
- A főmenü harmadik gombja (a terven "Quit") weben "Log out".

## Firebase beállítás (teendő, amikor éles fiókok kellenek)

1. console.firebase.google.com: új projekt létrehozása.
2. Build, Authentication, Sign-in method: az **E-mail/jelszó** bekapcsolása.
3. Project settings, Your apps, Web (`</>`): az app regisztrálása, a kapott `apiKey`, `authDomain`, `projectId`, `appId` beírása a `js/config.js`-be.
4. Authentication, Settings, Authorized domains: a játék címének hozzáadása (GitHub Pages esetén `justdomy0302.github.io`).
5. GitHub Pages bekapcsolása: a repó Settings, Pages részén a `main` ág gyökere.

## Következő lépések

1. Város képernyő a helyszínekkel (a "Start adventure" ide vezet)
2. Szintlépés és a pontok elköltése (Támadás, Kitartás), specializáció választás a 10. szinten
3. Harcrendszer (Aréna, Kazamata): a `js/combat.js` bekötése
4. Karakter törlése, testreszabás a tervek csúszkáival

## Specializációk (tervezet, a 10. szinten választható; számok a szimulátorral hangolandók)

Általános: a kitérés (dodge) beépített mechanika. Nincsenek aktív képességek (spellek): specializációnként csak 1 passzív, a könnyebb játékmenetért. A csavart később más részben vezetjük be.

- Warrior / tank (pajzs): 30% kitérés, sok életerő, kevés sebzés.
- Warrior / Berserker: 50% életerő alatt sokat üt.
- Hunter / kitérős: 50% kitérés.
- Hunter / sebző: kisebb kitérési esély, több sebzés, DoT (2 kör).
- Necromancer / életszívó: sok életerő, kevesebb sebzés, életszívás.
- Necromancer / idéző: 50% eséllyel idéz egy lényt, ami 2 körig üti az ellenfelet a saját sebzés felével.
- Druid / tank: sok életerő, kevés sebzés; találatnál 3 körös vérzés, ami sebez és gyógyít is.
- Druid / balance: sebez, DoT-ot rak fel, ami szintén sebez.
- Döntés: nincsenek aktív képességek, csak specializációnként egy passzív. A kitérés csak a specializációkból jön, fix %-kal (felszerelésből nem).
- Megjegyzés: a Druid / tank a sima támadásával is sebez, a vérzés a találatán fut, így van sebzése.

## Harcmotor és balance szimulátor

- `js/combat.js`: tiszta harcmotor (kitérés, krit, védelem, DoT, vérzés, életszívás, idézés). A felek felváltva ütnek, a kezdőt sorsolás dönti el, a kör végén a hatások tickelnek, 50 kör után döntetlen.
- `js/specs.js`: a 4 osztály kezdőértékei és a 8 specializáció számai (hpMult, damageMult, dodgePct, passzív). Még nincs bekötve a UI-ba és a karakterkészítésbe.
- `node tools/simulate.mjs [szint] [harcok] [támadás-arány]`: 8x8 nyerési arány mátrix (alapból 3 statelosztással: 20/50/80% a pontokból Támadásra).
- `node tools/tune.mjs [iteráció]`: automata hangoló, a számokat a 50%-os nyerési arány felé tolja (a kitérés és a passzív típusa fix).
- Állapot (10. szint, 50-50 statelosztás): a specek átlagos nyerési aránya 37-63%, 15 párosítás van a 40-60% sávon kívül. Támadás-nehéz építésnél (80%) a Berserker és a Guardian erősödik, a Sharpshooter gyengül. Ez részben szerkezeti: a sok sebzést adó specek jobban profitálnak az extra Támadásból. A számok első körös tervezetek, a felszerelés és a %-statok bevezetése után újra kell hangolni.
