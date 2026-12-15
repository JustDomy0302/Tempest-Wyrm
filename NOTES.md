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

## Következő lépések

1. Login (regisztráció és belépés) felület
2. Karakterkészítés (név, osztály, alap statok, mentés a fiókhoz)
