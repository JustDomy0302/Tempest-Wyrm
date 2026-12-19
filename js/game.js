// City screen (main game screen) and the character info screen.
// The web layout comes first, the phone (portrait) layout is derived from it in css/style.css.
import { t } from "./i18n.js";
import { getClass } from "./classes.js";
import { portraitUrl } from "./races.js";
import { computeStats, xpForLevel } from "./stats.js";
import { initShop } from "./shop.js";
import { BAG_SIZE } from "./items.js";

const $ = (selector, root = document) => root.querySelector(selector);
const nf = new Intl.NumberFormat("en-US");
const ICON = (name) => `assets/ui/icons/${name}.webp`;

// Town locations in the order they appear in the list. [id, icon file]
const LOCATIONS = [
  ["townguard", "loc_townguard"],
  ["tavern", "loc_tavern"],
  ["weapon", "loc_weapon"],
  ["magic", "loc_magic"],
  ["empire", "loc_empire"],
  ["dungeons", "loc_dungeons"],
  ["arena", "loc_arena"],
  ["blacksmith", "loc_blacksmith"],
  ["witch", "loc_witch"],
  ["mailbox", "loc_mailbox"],
  ["guild", "loc_guild"],
  ["fame", "loc_fame"]
];

// Equipment slots around the ring, clockwise from the top. Empty for now (no item system yet).
const SLOTS = ["helmet", "gloves", "belt", "boots", "weapon", "pants", "chestplate", "shoulders"];

let toastTimer = 0;
export function toast(message) {
  const el = $("#toast");
  el.textContent = message;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 1800);
}

function fillBar(bar, xp, max) {
  const pct = max > 0 ? Math.min(100, Math.floor((xp / max) * 100)) : 0;
  bar.style.setProperty("--p", `${pct}%`);
  $(".bar-text", bar).textContent = t("city.exp", { xp: nf.format(xp), max: nf.format(max), pct });
}

// ---------- City ----------
export function renderCity(character) {
  $("#city-portrait").src = portraitUrl(character.classId, character.raceId, character.colorIdx, true);
  $("#city-name").textContent = character.name;
  $("#city-level").textContent = t("city.level", { level: character.level });
  fillBar($("#city-exp"), character.xp || 0, xpForLevel(character.level));
  $("#city-gold").textContent = nf.format(character.gold || 0);
  $("#city-tempest").textContent = nf.format(character.tempestCoins || 0);
}

function buildCity() {
  const list = $("#loc-list");
  list.replaceChildren();
  for (const [id, icon] of LOCATIONS) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "loc";
    btn.dataset.loc = id;
    const img = document.createElement("img");
    img.src = ICON(icon);
    img.alt = "";
    const label = document.createElement("span");
    label.textContent = t(`loc.${id}`);
    btn.append(img, label);
    list.append(btn);
  }
}

// ---------- Character info ----------
let ch = null; // the real character
let cls = null;
let draft = null; // pending point spending: nothing is saved until Confirm
let saveFn = async () => {};

function statRows(stats) {
  const pct = (v) => `${nf.format(Math.round(v * 10) / 10)}%`;
  return [
    { id: "attack", icon: "stat_attack", label: t("stat.attack"), sub: t("stat.damageSub", { value: nf.format(stats.damage) }), value: nf.format(stats.attack), plus: "attack" },
    { id: "stamina", icon: "stat_stamina", label: t("stat.stamina"), sub: t("stat.healthSub", { value: nf.format(stats.hp) }), value: nf.format(stats.endurance), plus: "endurance" },
    { id: "crit", icon: "stat_crit", label: t("stat.crit"), value: pct(stats.critPct) },
    { id: "critdmg", icon: "stat_critdmg", label: t("stat.critDmg"), value: pct(stats.critDmgPct) },
    { id: "armor", icon: "stat_armor", label: t("stat.armor"), value: pct(stats.defensePct) }
  ];
}

function paintCharacter() {
  const stats = computeStats({ ...ch, attack: draft.attack, endurance: draft.endurance }, cls);
  const list = $("#stat-rows");
  list.replaceChildren();
  for (const row of statRows(stats)) {
    const li = document.createElement("li");
    li.className = "stat-row";
    const icon = document.createElement("img");
    icon.src = ICON(row.icon);
    icon.alt = "";
    const name = document.createElement("div");
    name.className = "stat-name";
    const label = document.createElement("strong");
    label.textContent = row.label;
    name.append(label);
    if (row.sub) {
      const sub = document.createElement("small");
      sub.textContent = row.sub;
      name.append(sub);
    }
    const value = document.createElement("b");
    value.className = "stat-value";
    value.textContent = row.value;
    li.append(icon, name, value);
    const slot = document.createElement("span");
    slot.className = "plus-slot";
    if (row.plus) {
      const plus = document.createElement("button");
      plus.type = "button";
      plus.className = "plus";
      plus.dataset.stat = row.plus;
      plus.disabled = draft.points <= 0;
      plus.setAttribute("aria-label", `${t("char.plus")}: ${row.label}`);
      slot.append(plus);
    }
    li.append(slot);
    list.append(li);
  }
  $("#char-points").textContent = String(draft.points);
  const changed = draft.attack !== ch.attack || draft.endurance !== ch.endurance;
  $("#char-confirm").disabled = !changed;
}

const BAG_SLOTS = BAG_SIZE;
let bagTab = "equipment"; // "equipment" | "items"
const GLYPH = { weapon: "⚔", helmet: "⛑", chestplate: "🛡", shoulders: "◭", gloves: "✋", belt: "➰", pants: "▥", boots: "👢", enchant: "✦" };
let mode = "stats"; // "stats" | "inventory"

function setMode(next) {
  mode = next;
  const inv = mode === "inventory";
  $("#char-stats").hidden = inv;
  $("#char-inv").hidden = !inv;
  $("#char-title").textContent = t(inv ? "char.titleInv" : "char.title");
  $("#char-inv-btn").classList.toggle("active", inv);
  if (inv) {
    $("#bag-cap").textContent = `${(ch.bag || []).length} / ${BAG_SLOTS}`;
    $("#inv-gold").textContent = nf.format(ch.gold || 0);
    $("#inv-tempest").textContent = nf.format(ch.tempestCoins || 0);
    buildBag();
  }
}

let _artList = null;
const artList = () => (_artList ||= fetch("assets/items/index.json").then((r) => (r.ok ? r.json() : [])).then((a) => new Set(a)).catch(() => new Set()));

function buildBag() {
  const grid = $("#inv-grid");
  grid.replaceChildren();
  const items = ((ch && ch.bag) || []).filter((it) => (bagTab === "items" ? it.kind === "enchant" : it.kind === "gear"));
  for (let i = 0; i < BAG_SLOTS; i++) {
    const cell = document.createElement("div");
    const item = items[i];
    cell.className = `bag-slot${item ? ` has ${item.rarity}` : ""}`;
    if (item) {
      cell.textContent = GLYPH[item.slot] || "✦";
      cell.title = item.name;
      const key = item.art || (item.kind === "enchant" ? item.id : `${item.classId}_${item.slot}`);
      artList().then((list) => {
        if (!list.has(key)) return;
        const img = new Image();
        img.alt = "";
        img.onload = () => { cell.textContent = ""; cell.append(img); };
        img.src = `assets/items/${key}.webp`;
      });
    }
    grid.append(cell);
  }
}

export function renderCharacter(character, nextMode = "stats") {
  ch = character;
  cls = getClass(ch.classId);
  draft = { attack: ch.attack, endurance: ch.endurance, points: ch.unspentPoints || 0 };
  $("#char-class-icon").src = cls ? cls.icon : "";
  $("#char-head-text").textContent = t("char.head", { level: ch.level, name: ch.name });
  $("#char-portrait").src = portraitUrl(ch.classId, ch.raceId, ch.colorIdx);
  fillBar($("#char-exp"), ch.xp || 0, xpForLevel(ch.level));
  $("#char-debug").hidden = !/[?&]debug\b/.test(location.search);
  paintCharacter();
  setMode(nextMode);
}

function buildSlots() {
  const wrap = $("#ring-slots");
  wrap.replaceChildren();
  SLOTS.forEach((id, i) => {
    const angle = (i * Math.PI) / 4; // 0 = top, clockwise
    const slot = document.createElement("div");
    slot.className = "slot";
    slot.style.left = `${50 + 36 * Math.sin(angle)}%`;
    slot.style.top = `${50 - 36 * Math.cos(angle)}%`;
    slot.textContent = t(`slot.${id}`);
    wrap.append(slot);
  });
}

// ---------- Wiring ----------
export function initGame({ show, onMenu, onSave }) {
  saveFn = onSave;
  buildCity();
  buildSlots();
  buildBag();

  let shopToastTimer = 0;
  const shop = initShop({
    show,
    onSave: (c) => saveFn(c),
    toast: (message) => {
      const el = $("#shop-toast");
      el.textContent = message;
      el.hidden = false;
      clearTimeout(shopToastTimer);
      shopToastTimer = setTimeout(() => { el.hidden = true; }, 1800);
    },
    onClose: () => { renderCity(ch); show("city"); }
  });

  $("#loc-list").addEventListener("click", (event) => {
    const loc = event.target.closest(".loc");
    if (!loc) return;
    if (ch && (loc.dataset.loc === "weapon" || loc.dataset.loc === "magic")) shop.open(ch, loc.dataset.loc);
    else toast(t("city.soon"));
  });

  const openCharacter = (nextMode = "stats") => {
    if (!ch) return;
    renderCharacter(ch, nextMode);
    show("character");
  };

  document.addEventListener("click", (event) => {
    const tool = event.target.closest("[data-tool]");
    if (!tool) return;
    const kind = tool.dataset.tool;
    if (kind === "character") openCharacter();
    else if (kind === "inventory") {
      // inside the character screen the button toggles between the stats and the bag
      if (tool.id === "char-inv-btn") setMode(mode === "inventory" ? "stats" : "inventory");
      else openCharacter("inventory");
    } else toast(t("city.soon")); // settings are built later
  });

  $("#stat-rows").addEventListener("click", (event) => {
    const plus = event.target.closest(".plus");
    if (!plus || draft.points <= 0) return;
    draft[plus.dataset.stat] += 1;
    draft.points -= 1;
    paintCharacter();
  });

  $("#char-confirm").addEventListener("click", async () => {
    ch.attack = draft.attack;
    ch.endurance = draft.endurance;
    ch.unspentPoints = draft.points;
    $("#char-confirm").disabled = true;
    try {
      await saveFn(ch);
    } catch {
      toast(t("error.save"));
    }
    renderCharacter(ch);
  });

  $("#char-close").addEventListener("click", () => {
    renderCharacter(ch); // throws away anything not confirmed
    show("city");
  });

  $("#inv-close").addEventListener("click", () => {
    renderCharacter(ch);
    show("city");
  });

  $("#char-inv").addEventListener("click", (event) => {
    const tab = event.target.closest(".inv-tab");
    if (!tab) return;
    for (const b of document.querySelectorAll(".inv-tab")) b.classList.toggle("active", b === tab);
    bagTab = tab.dataset.tab;
    buildBag();
  });

  $("#char-debug").addEventListener("click", async () => {
    ch.unspentPoints = (ch.unspentPoints || 0) + 5;
    try { await saveFn(ch); } catch { /* test helper only */ }
    renderCharacter(ch);
  });

  // Called by app.js when a character is opened from the city, so the sheet knows who it is.
  return {
    open(character) {
      ch = character;
      renderCity(character);
      show("city");
    }
  };
}
