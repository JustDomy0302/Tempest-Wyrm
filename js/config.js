// Firebase webes beállítások.
// Amíg az apiKey üres, a játék DEMÓ módban fut (fiókok csak az adott eszközön, a böngészőben).
// Az értékeket a Firebase konzolon találod: Project settings -> Your apps -> Web app -> Config.
// Ezek az adatok nem titkosak (a webes Firebase-ben ez a szokás), a védelmet a Firebase
// biztonsági szabályai és az engedélyezett domainek adják.
export const firebaseConfig = {
  apiKey: "",
  authDomain: "",
  projectId: "",
  appId: "",

};

// Hivatkozások a Settings képernyő gombjaihoz. Amíg üresek, a gomb "Coming soon" üzenetet mutat.
export const LINKS = {
  faq: "",
  support: "",
  discord: ""
};
