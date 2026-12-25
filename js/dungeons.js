import { t } from "./i18n.js";

// Dungeon map: 9 dungeons on one map, climbed from the bottom (frozen gate) to the top (dragon keep).
// Each dungeon has MAX_LEVEL levels. Progress lives on the character (ch.dungeons[id] = { level, cleared }).
// Rules for unlocking and for the fights themselves are not designed yet: for now a dungeon unlocks when the one before it is cleared.
// p = position on the portrait map, l = on the landscape map (percent of the picture).

export const MAX_LEVEL = 10;

const P = (x, y) => [+((x / 1449) * 100).toFixed(2), +((y / 2576) * 100).toFixed(2)];
const L = (x, y) => [+((x / 2576) * 100).toFixed(2), +((y / 1449) * 100).toFixed(2)];

export const DUNGEONS = [
  { id: "frostgate", color: "blue", p: P(395, 2400), l: L(381, 1295) },
  { id: "rimespire", color: "blue", p: P(351, 1888), l: L(593, 905) },
  { id: "mossgrave", color: "green", p: P(988, 2218), l: L(1014, 1032) },
  { id: "venomfire", color: "green", p: P(1168, 1760), l: L(1446, 949) },
  { id: "emberforge", color: "red", p: P(577, 1548), l: L(1887, 1251) },
  { id: "magmahold", color: "red", p: P(1050, 1330), l: L(2194, 907) },
  { id: "duskspire", color: "purple", p: P(510, 1110), l: L(1830, 622) },
  { id: "voidgate", color: "purple", p: P(1075, 854), l: L(1476, 568) },
  { id: "stormcrown", color: "blue", p: P(808, 543), l: L(1085, 430) }
];

export function dungeonState(ch, index) {
  const saved = (ch && ch.dungeons && ch.dungeons[DUNGEONS[index].id]) || {};
  const level = Math.min(MAX_LEVEL, Math.max(1, Number(saved.level) || 1));
  const cleared = !!saved.cleared;
  const unlocked = index === 0 || dungeonState(ch, index - 1).cleared;
  return { unlocked, level, cleared };
}

const $ = (sel, root = document) => root.querySelector(sel);
let character = null;
let inited = false;
let toastTimer = 0;

function toast(message) {
  const el = $("#dg-toast");
  el.textContent = message;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 2200);
}

const name = (i) => t(`dg.${DUNGEONS[i].id}`);

function build() {
  const map = $("#dg-map");
  DUNGEONS.forEach((d, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = `dg-node ${d.color}`;
    b.dataset.i = String(i);
    b.style.setProperty("--px", `${d.p[0]}%`);
    b.style.setProperty("--py", `${d.p[1]}%`);
    b.style.setProperty("--lx", `${d.l[0]}%`);
    b.style.setProperty("--ly", `${d.l[1]}%`);
    b.innerHTML = `<img class="dg-lock" src="assets/dungeons/lock_${d.color}.webp" alt=""><img class="dg-tile" src="assets/dungeons/tile_${d.color}.webp" alt=""><span class="dg-prog"><b></b>/${MAX_LEVEL}</span>`;
    map.append(b);
  });
}

function paint() {
  DUNGEONS.forEach((d, i) => {
    const b = $(`.dg-node[data-i="${i}"]`);
    const s = dungeonState(character, i);
    b.classList.toggle("locked", !s.unlocked);
    b.classList.toggle("open", s.unlocked);
    $("b", b).textContent = String(s.level);
    b.setAttribute("aria-label", `${name(i)}${s.unlocked ? ` ${s.level}/${MAX_LEVEL}` : ""}`);
  });
}

export function openDungeons(ch, show) {
  character = ch;
  if (!inited) {
    inited = true;
    build();
    $("#dg-close").addEventListener("click", () => show("city"));
    $("#dg-map").addEventListener("click", (event) => {
      const node = event.target.closest(".dg-node");
      if (!node) return;
      const i = Number(node.dataset.i);
      const s = dungeonState(character, i);
      if (!s.unlocked) toast(t("dg.locked", { name: name(i), prev: name(i - 1) }));
      else toast(t("dg.open", { name: name(i), level: s.level, max: MAX_LEVEL }));
    });
  }
  paint();
  show("dungeons");
}
