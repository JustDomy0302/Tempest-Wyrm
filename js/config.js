// Firebase webes beállítások.
// Amíg az apiKey üres, a játék DEMÓ módban fut (fiókok csak az adott eszközön, a böngészőben).
// Az értékeket a Firebase konzolon találod: Project settings -> Your apps -> Web app -> Config.
// Ezek az adatok nem titkosak (a webes Firebase-ben ez a szokás), a védelmet a Firebase
// biztonsági szabályai és az engedélyezett domainek adják.
export const firebaseConfig = {
  apiKey: "AIzaSyCbx0zuemQSGQvSa3xYpYE-vxIUcFOr0Us",
  authDomain: "tempest-wyrm.firebaseapp.com",
  projectId: "tempest-wyrm",
  appId: "1:44088955518:web:1e4257815eb5b862f57e2f",

};

// Hivatkozások a Settings képernyő gombjaihoz. Amíg üresek, a gomb "Coming soon" üzenetet mutat.
export const LINKS = {
  faq: "",
  support: "",
  discord: ""
};
