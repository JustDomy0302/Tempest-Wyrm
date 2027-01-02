// Blacksmith screen: pick a worn piece, pick a stat, pay gold for +1.
import { t } from "./i18n.js?v=202701021221";
import { getClass } from "./classes.js?v=202701021221";
import { computeStats } from "./stats.js?v=202701021221";
import { GEAR_SLOTS } from "./items.js?v=202701021221";
import { playSound } from "./audio.js?v=202701021221";
import { ensureEmpire } from "./empire_rules.js?v=202701021221";
import { MAX_UPGRADE, UPGRADE_STATS, upgradeLevel, upgradedName, upgradeCost, upgradeMaterials, UPGRADE_MATERIALS, withUpgrade, applyUpgrade } from "./upgrade.js?v=202701021221";

const $ = (sel) => document.querySelector(sel);
const nf = new Intl.NumberFormat("en-US");
const ORDER = ["weapon", "helmet", "shoulders", "chestplate", "gloves", "belt", "pants", "boots"].filter((s) => GEAR_SLOTS.includes(s));
// picture, label and computed value of every upgradeable stat
const ROWS = {
  attack: { icon: "stat_attack", label: "arena.dmg", value: (s) => s.damage },
  stamina: { icon: "stat_stamina", label: "arena.hp", value: (s) => s.hp },
  critPct: { icon: "stat_crit", label: "arena.crit", value: (s) => s.critPct, pct: true },
  critDmgPct: { icon: "stat_critdmg", label: "smith.critDmg", value: (s) => s.critDmgPct, pct: true }
};
// design sizes of the two layouts; the whole stage is scaled to fit the window
const SIZE = { portrait: [400, 850], landscape: [1280, 720] };

const list = (url) => fetch(url).then((r) => (r.ok ? r.json() : [])).then((a) => new Set(a)).catch(() => new Set());
let _art = null;
const artLists = () => (_art ||= Promise.all([list("assets/items/index.json"), list("assets/items_big/index.json")]));
const artKey = (item) => item.art || `${item.classId}_${item.slot}`;

function node(tag, cls, text) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text !== undefined) el.textContent = text;
  return el;
}

function setArt(img, key, big) {
  img.dataset.key = key;
  artLists().then(([small, large]) => {
    if (img.dataset.key !== key) return;
    const src = big && large.has(key) ? `assets/items_big/${key}.webp` : small.has(key) ? `assets/items/${key}.webp` : "";
    img.hidden = !src;
    if (src) img.src = src;
  });
}

export function initSmith({ show, onSave, onClose }) {
  let ch = null;
  let slot = "weapon";
  let stat = "attack";
  let busy = false;
  let timer = 0;
  const screen = $("#screen-blacksmith");

  function fit() {
    if (screen.hidden) return;
    const mode = innerWidth > innerHeight ? "landscape" : "portrait";
    const [w, h] = SIZE[mode];
    screen.dataset.layout = mode;
    const stage = $("#sm-stage");
    stage.style.zoom = String(Math.min(innerWidth / w, innerHeight / h, 1.6));
  }
  window.addEventListener("resize", fit);

  function toast(msg) {
    const el = $("#sm-toast");
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(timer);
    timer = setTimeout(() => { el.hidden = true; }, 2200);
  }

  function slotButton(s) {
    const item = ch.equipped?.[s];
    const btn = node("button", `sm-slot${s === slot ? " on" : ""}${item ? "" : " empty"}`);
    btn.type = "button";
    btn.dataset.slot = s;
    const box = node("span", "sm-box");
    const img = node("img");
    img.alt = "";
    img.hidden = true;
    setArt(img, item ? artKey(item) : s === "weapon" ? `${ch.classId}_${s}` : `${ch.classId}_set1_${s}`, false);
    box.append(img);
    if (upgradeLevel(item)) box.append(node("b", "", `+${upgradeLevel(item)}`));
    btn.append(box, node("span", "sm-label", t(`smith.slot.${s}`)));
    btn.addEventListener("click", () => { slot = s; paint(); });
    return btn;
  }

  function statRow(key, item, now) {
    const def = ROWS[key];
    const maxed = !item || upgradeLevel(item) >= MAX_UPGRADE;
    const next = maxed ? now : computeStats({ ...ch, equipped: { ...ch.equipped, [slot]: withUpgrade(item, key) } }, getClass(ch.classId));
    const a = def.value(now), b = def.value(next), unit = def.pct ? "%" : "";
    const capped = !maxed && b === a;
    const row = node("button", `sm-row${key === stat ? " on" : ""}`);
    row.type = "button";
    row.dataset.stat = key;
    row.disabled = capped;
    const icon = node("img");
    icon.src = `assets/ui/icons/${def.icon}.webp`;
    icon.alt = "";
    row.append(icon, node("span", "sm-stat", `${t(def.label)}:`), node("b", "", `${nf.format(a)}${unit}`));
    if (!maxed && !capped) row.append(node("i", "", "➜"), node("b", "new", `${nf.format(b)}${unit}`), node("em", "", `+${nf.format(b - a)}${unit}`));
    else if (capped) row.append(node("em", "", t("smith.max")));
    row.addEventListener("click", () => { stat = key; paint(); });
    return row;
  }

  function paint() {
    const item = ch.equipped?.[slot] || null;
    const now = computeStats(ch, getClass(ch.classId));
    const level = upgradeLevel(item);
    const maxed = !!item && level >= MAX_UPGRADE;
    // a stat at its cap can not be picked
    const usable = (key) => !item || maxed || ROWS[key].value(computeStats({ ...ch, equipped: { ...ch.equipped, [slot]: withUpgrade(item, key) } }, getClass(ch.classId))) !== ROWS[key].value(now);
    if (!usable(stat)) stat = UPGRADE_STATS.find(usable) || stat;

    $("#sm-name").textContent = item ? upgradedName(item) : t("smith.empty");
    const big = $("#sm-item");
    big.hidden = true;
    if (item) setArt(big, artKey(item), true); else delete big.dataset.key;
    $("#sm-slots").replaceChildren(...ORDER.map(slotButton));
    $("#sm-level").replaceChildren(...(!item ? [node("b", "", "—")]
      : maxed ? [node("b", "", `LVL ${level}`), node("small", "", t("smith.max"))]
      : [node("b", "", `LVL ${level}`), node("i", "", "➜"), node("b", "new", String(level + 1)), node("small", "", t("smith.maxOf", { max: MAX_UPGRADE }))]));
    $("#sm-stats").replaceChildren(...UPGRADE_STATS.map((key) => statRow(key, item, now)));
    const cost = item && !maxed ? upgradeCost(item) : 0;
    const price = $("#sm-cost");
    price.textContent = cost ? nf.format(cost) : "—";
    price.classList.toggle("poor", cost > (ch.gold || 0));
    $("#sm-gold").textContent = nf.format(ch.gold || 0);
    const need = item && !maxed ? upgradeMaterials(item) : null;
    const stock = ensureEmpire(ch);
    let poor = false;
    for (const id of UPGRADE_MATERIALS) {
      const el = $(`#sm-${id}`);
      el.textContent = need ? `${nf.format(need[id])} / ${nf.format(Math.floor(stock[id]))}` : "—";
      el.classList.toggle("poor", !!need && stock[id] < need[id]);
      if (need && stock[id] < need[id]) poor = true;
    }
    $("#sm-upgrade").disabled = !item || maxed || cost > (ch.gold || 0) || poor;
  }

  $("#sm-upgrade").addEventListener("click", async () => {
    if (busy) return;
    busy = true;
    try {
      const before = { gold: ch.gold, item: ch.equipped?.[slot], empire: structuredClone(ch.empire) };
      const problem = applyUpgrade(ch, slot, stat);
      if (problem) return toast(t(problem === "noGold" ? "shop.noGold" : problem.startsWith("no") && problem !== "none" ? `empire.problem.${problem}` : "smith.max"));
      try {
        await onSave(ch);
      } catch {
        ch.gold = before.gold;
        ch.empire = before.empire;
        ch.equipped[slot] = before.item;
        toast(t("error.save"));
        return paint();
      }
      playSound("hit");
      paint();
      const big = $("#sm-item");
      big.classList.remove("hit");
      void big.offsetWidth;
      big.classList.add("hit");
      toast(t("smith.done", { name: upgradedName(ch.equipped[slot]) }));
    } finally {
      busy = false;
    }
  });
  $("#sm-close").addEventListener("click", () => { if (!busy) onClose(); });

  return {
    open(character) {
      ch = character;
      slot = "weapon";
      $("#sm-toast").hidden = true;
      show("blacksmith");
      paint();
      fit();
    }
  };
}
