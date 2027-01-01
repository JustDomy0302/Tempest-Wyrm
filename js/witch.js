// Witch screen: Scroll Fusion and Brew Blessing.
import { t } from "./i18n.js?v=202701020034";
import { playSound } from "./audio.js?v=202701020034";
import { FUSE_COUNT, POTIONS, potionById, activePotions, potionCost, POTION_FRUIT, brewProblem, brew, fuse, fuseKey, scrollValue, fusedValue } from "./witch_rules.js?v=202701020034";
import { ensureEmpire } from "./empire_rules.js?v=202701020034";
import { BAG_SIZE } from "./items.js?v=202701020034";

const $ = (sel) => document.querySelector(sel);
const nf = new Intl.NumberFormat("en-US");
// design sizes of the two layouts; the whole stage is scaled to fit the window
const SIZE = { portrait: [400, 850], landscape: [1280, 720] };

function node(tag, cls, text) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text !== undefined) el.textContent = text;
  return el;
}
function image(src, cls) {
  const img = node("img", cls);
  img.src = src;
  img.alt = "";
  return img;
}
const percent = (scroll) => (/Pct$/.test(Object.keys(scroll.stats)[0]) ? "%" : "");
export const timeLeft = (until, now = Date.now()) => {
  const min = Math.max(1, Math.ceil((until - now) / 60000));
  if (min >= 1440) return `${Math.floor(min / 1440)}d ${Math.floor((min % 1440) / 60)}h`;
  return min >= 60 ? `${Math.floor(min / 60)}h ${min % 60}m` : `${min}m`;
};
export const potionLine = (p) => t(`witch.effect.${p.id}`, { n: p.value });

export function initWitch({ show, onSave, onClose }) {
  let ch = null;
  let tab = "fuse";
  let picked = []; // scroll uids in the magic circle
  let made = null; // the scroll of the last fusion, shown in the middle
  let potion = "hp";
  let busy = false;
  let timer = 0;
  const screen = $("#screen-witch");

  function fit() {
    if (screen.hidden) return;
    const mode = innerWidth > innerHeight ? "landscape" : "portrait";
    const [w, h] = SIZE[mode];
    screen.dataset.layout = mode;
    $("#wt-stage").style.zoom = String(Math.min(innerWidth / w, innerHeight / h, 1.6));
  }
  window.addEventListener("resize", fit);

  function toast(msg) {
    const el = $("#wt-toast");
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(timer);
    timer = setTimeout(() => { el.hidden = true; }, 2200);
  }

  const scrolls = () => (ch.bag || []).filter((it) => it.kind === "enchant");
  const scrollArt = (s) => [image(`assets/items/${s.id}.webp`), node("b", "", `+${scrollValue(s)}${percent(s)}`)];

  // a tap takes the scroll and every identical one that fits in the circle; tapping it again lets it go
  function pick(scroll) {
    made = null;
    if (scroll.fused) return toast(t("witch.alreadyFused"));
    if (picked.includes(scroll.uid)) picked = [];
    else {
      const same = scrolls().filter((s) => !s.fused && fuseKey(s) === fuseKey(scroll) && s.uid !== scroll.uid);
      picked = [scroll, ...same.slice(0, FUSE_COUNT - 1)].map((s) => s.uid);
      if (picked.length < FUSE_COUNT) toast(t("witch.needMore", { n: FUSE_COUNT - picked.length }));
    }
    paint();
  }

  function paintFusion() {
    const list = scrolls();
    const chosen = picked.map((uid) => list.find((s) => s.uid === uid)).filter(Boolean);
    for (let i = 0; i < FUSE_COUNT; i++) {
      const box = $(`#wt-in${i}`);
      box.replaceChildren(...(chosen[i] ? scrollArt(chosen[i]) : []));
    }
    const out = $("#wt-out");
    out.classList.toggle("ready", chosen.length === FUSE_COUNT || !!made);
    out.classList.toggle("preview", !made && chosen.length > 0 && chosen.length < FUSE_COUNT);
    if (made) out.replaceChildren(...scrollArt(made));
    else if (chosen.length) out.replaceChildren(image(`assets/items/${chosen[0].id}.webp`), node("b", "", `+${fusedValue(scrollValue(chosen[0]))}${percent(chosen[0])}`));
    else out.replaceChildren();
    const shown = made || chosen[0];
    $("#wt-info").textContent = !shown ? t(list.length ? "witch.pickScroll" : "witch.noScrolls")
      : made ? `${made.name} +${scrollValue(made)}${percent(made)}`
      : `${shown.name} +${scrollValue(shown)}${percent(shown)} ➜ +${fusedValue(scrollValue(shown))}${percent(shown)}`;

    const cells = [];
    for (let i = 0; i < BAG_SIZE; i++) {
      const s = list[i];
      const cell = node("button", `wt-cell${s ? "" : " empty"}${s?.fused ? " fused" : ""}${s && picked.includes(s.uid) ? " on" : ""}`);
      cell.type = "button";
      cell.disabled = !s;
      if (s) {
        cell.append(...scrollArt(s));
        cell.setAttribute("aria-label", `${s.name} +${scrollValue(s)}`);
        cell.addEventListener("click", () => pick(s));
      }
      cells.push(cell);
    }
    $("#wt-scrolls").replaceChildren(...cells);
    $("#wt-fuse").disabled = chosen.length !== FUSE_COUNT;
  }

  function paintBrew() {
    const on = activePotions(ch);
    const tiles = POTIONS.map((p) => {
      const active = on.find((a) => a.id === p.id);
      const tile = node("button", `wt-potion${p.id === potion ? " on" : ""}`);
      tile.type = "button";
      tile.dataset.potion = p.id;
      const box = node("span", "wt-box");
      box.append(image(`assets/ui/witch/${p.icon}.webp`));
      tile.append(box, node("span", "wt-label", t(`witch.short.${p.id}`)), node("small", "", active ? timeLeft(active.until) : ""));
      tile.addEventListener("click", () => { potion = p.id; paint(); });
      return tile;
    });
    $("#wt-potions").replaceChildren(...tiles);
    const def = potionById(potion);
    $("#wt-vial").src = `assets/ui/witch/${def.icon}.webp`;
    $("#wt-fruit").src = `assets/ui/witch/fruit_${def.fruit}.webp`;
    $("#wt-fruit-name").textContent = t(`witch.fruit.${def.fruit}`);
    $("#wt-vial-name").textContent = t(`witch.potion.${potion}`);
    $("#wt-effect").replaceChildren(node("b", "", potionLine(def)), node("span", "", ` · ${t("witch.days")}`));
    const cost = potionCost(ch.level);
    const price = $("#wt-cost");
    price.textContent = nf.format(cost);
    price.classList.toggle("poor", cost > (ch.gold || 0));
    const stock = ensureEmpire(ch)[def.fruit];
    $("#wt-need-img").src = `assets/ui/witch/fruit_${def.fruit}.webp`;
    $("#wt-need").textContent = `${nf.format(stock)}/${POTION_FRUIT}`;
    $("#wt-need").classList.toggle("poor", stock < POTION_FRUIT);
    $("#wt-gold").textContent = nf.format(ch.gold || 0);
    const problem = brewProblem(ch, potion);
    $("#wt-note").textContent = problem === "full" ? t("witch.full") : problem === "noFruit" ? t("witch.noFruit") : on.some((a) => a.id === potion) ? t("witch.extend") : t("witch.active", { n: on.length });
    $("#wt-brew").disabled = !!problem;
  }

  function paint() {
    screen.dataset.tab = tab;
    for (const b of screen.querySelectorAll(".wt-tab")) b.classList.toggle("active", b.dataset.tab === tab);
    $("#wt-fusion").hidden = tab !== "fuse";
    $("#wt-brewing").hidden = tab !== "brew";
    if (tab === "fuse") paintFusion(); else paintBrew();
  }

  // runs one change of the character, saves it, and undoes it when the save fails
  async function change(action) {
    if (busy) return null;
    busy = true;
    try {
      const before = structuredClone({ gold: ch.gold, bag: ch.bag, potions: ch.potions, empire: ch.empire });
      const result = action();
      try {
        await onSave(ch);
      } catch {
        Object.assign(ch, before);
        toast(t("error.save"));
        return null;
      }
      return result;
    } finally {
      busy = false;
    }
  }

  $("#wt-fuse").addEventListener("click", async () => {
    const result = await change(() => fuse(ch, picked));
    if (result) {
      made = result;
      picked = [];
      playSound("hit");
      toast(t("witch.fused", { name: result.name }));
    }
    paint();
    const out = $("#wt-out");
    out.classList.remove("flash");
    void out.offsetWidth;
    if (result) out.classList.add("flash");
  });
  $("#wt-brew").addEventListener("click", async () => {
    const id = potion;
    const result = await change(() => brew(ch, id));
    if (result === "") {
      playSound("coin");
      toast(t("witch.brewed", { name: t(`witch.potion.${id}`) }));
    } else if (result) toast(t(result === "noGold" ? "shop.noGold" : result === "noFruit" ? "witch.noFruit" : "witch.full"));
    paint();
  });
  for (const b of screen.querySelectorAll(".wt-tab")) b.addEventListener("click", () => { tab = b.dataset.tab; paint(); });
  $("#wt-close").addEventListener("click", () => { if (!busy) onClose(); });

  return {
    open(character) {
      ch = character;
      tab = "fuse";
      picked = [];
      made = null;
      $("#wt-toast").hidden = true;
      show("witch");
      paint();
      fit();
    }
  };
}
