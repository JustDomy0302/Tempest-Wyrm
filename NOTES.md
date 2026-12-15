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

- A képek külön fájlként kerülnek az `assets/` mappába, beszédes nevekkel (pl. `warrior_idle.png`).
- A szövegek és a gombok kódból készülnek, nem a képbe égetve, hogy kattinthatók és reszponzívak legyenek.

## Nyitott kérdések

- Mi legyen a Városőr (aranyért végzett munka, őrjárat, más)?
- Az alap egyjátékos legyen gépi játékosokkal, vagy kezdettől valódi játékosok?
- Belépés: e-mail és jelszó, vagy Google-fiókkal is?

## Döntések

- Belépés: e-mail és jelszó (Google-belépés nincs).

## Állapot

- Kész: login felület (belépés, regisztráció, jelszó-visszaállítás). Fájlok: `index.html`, `css/style.css`, `js/app.js`, `js/auth.js`, `js/config.js`.
- Két működési mód: amíg a `js/config.js` üres, DEMÓ módban fut (fiókok csak az adott böngészőben, tesztelésre). Kitöltött Firebase adatokkal éles fiókokat használ.
- Tesztelve demó módban telefon-méretű nézeten: regisztráció, belépés, kilépés, hibás jelszó, dupla regisztráció, jelszó-visszaállítás, munkamenet megtartása frissítés után.
- Még nincs kipróbálva Firebase-szel (a Firebase projekt még nincs létrehozva).

## Firebase beállítás (teendő, amikor éles fiókok kellenek)

1. console.firebase.google.com: új projekt létrehozása.
2. Build, Authentication, Sign-in method: az **E-mail/jelszó** bekapcsolása.
3. Project settings, Your apps, Web (`</>`): az app regisztrálása, a kapott `apiKey`, `authDomain`, `projectId`, `appId` beírása a `js/config.js`-be.
4. Authentication, Settings, Authorized domains: a játék címének hozzáadása (GitHub Pages esetén `justdomy0302.github.io`).
5. GitHub Pages bekapcsolása: a repó Settings, Pages részén a `main` ág gyökere.

## Következő lépések

1. Karakterkészítés (név, osztály, alap statok, mentés a fiókhoz)
2. Főmenü / város képernyő a helyszínekkel
