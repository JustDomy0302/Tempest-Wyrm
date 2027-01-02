// City screen (main game screen) and the character info screen.
// The web layout comes first, the phone (portrait) layout is derived from it in css/style.css.
import { t } from "./i18n.js?v=202701021544";
import { getClass } from "./classes.js?v=202701021544";
import { portraitUrl } from "./races.js?v=202701021544";
import { computeStats, xpForLevel } from "./stats.js?v=202701021544";
import { initShop } from "./shop.js?v=202701021544";
import { initPlaces } from "./places.js?v=202701021544";
import { openSettings, isTestMode } from "./settings.js?v=202701021544";
import { initDungeons, dungeonState } from "./dungeons.js?v=202701021544";
import { initWitch, timeLeft, potionLine } from "./witch.js?v=202701021544";
import { EMPIRE_LEVEL } from "./empire_rules.js?v=202701021544";
import { initEmpire } from "./empire.js?v=202701021544";
import { activePotions, potionById } from "./witch_rules.js?v=202701021544";
import { initSmith } from "./smith.js?v=202701021544";
import { upgradedName, upgradeLevel } from "./upgrade.js?v=202701021544";
import { initArena } from "./arena.js?v=202701021544";
import { BAG_SIZE, bagCount, rarityOf } from "./items.js?v=202701021544";
import { ensureGear, equipProblem, equipFromBag, unequip, applyEnchant } from "./equip.js?v=202701021544";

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
// Why a town location is still closed, or "". Test mode opens everything.
function lockReason(character, id) {
  if (isTestMode()) return "";
  if (id === "empire" && character.level < EMPIRE_LEVEL) return t("city.locked", { n: EMPIRE_LEVEL });
  if ((id === "blacksmith" || id === "witch") && !(dungeonState(character, 0).cleared && dungeonState(character, 1).cleared)) return t("city.lockedDungeons");
  return "";
}

export function renderCity(character) {
  for (const el of document.querySelectorAll("#loc-list .loc")) el.classList.toggle("locked", !!lockReason(character, el.dataset.loc));
  $("#city-portrait").src = portraitUrl(character.classId, character.raceId, character.colorIdx, true);
  $("#city-name").textContent = character.name;
  $("#city-level").textContent = t("city.level", { level: character.level });
  fillBar($("#city-exp"), character.xp || 0, xpForLevel(character.level));
  $("#city-gold").textContent = nf.format(character.gold || 0);
  $("#city-tempest").textContent = nf.format(character.tempestCoins || 0);
  paintPotions(character);
}

// Running potions under the name in the town: icon + time left, a tap tells the effect.
function paintPotions(character) {
  $("#city-potions").replaceChildren(...activePotions(character).map((p) => {
    const def = potionById(p.id);
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "hud-potion";
    const img = new Image();
    img.src = `assets/ui/witch/${def.icon}.webp`;
    img.alt = "";
    const left = document.createElement("span");
    left.textContent = timeLeft(p.until);
    chip.append(img, left);
    chip.title = potionLine(def);
    chip.addEventListener("click", () => toast(`${potionLine(def)} · ${timeLeft(p.until)}`));
    return chip;
  }));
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

// which row of the character screen each potion colours (damage sits under Attack, health under Stamina)
const POTION_ROW = { dmg: "attack", hp: "stamina", crit: "crit", critdmg: "critdmg" };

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
    const boost = activePotions(ch).map((p) => potionById(p.id)).find((p) => POTION_ROW[p.id] === row.id);
    if (boost) {
      li.classList.add("boosted", `boost-${boost.id}`);
      const vial = document.createElement("img");
      vial.className = "vial";
      vial.src = `assets/ui/witch/${boost.icon}.webp`;
      vial.alt = potionLine(boost);
      vial.title = potionLine(boost);
      label.append(vial);
    }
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
  $("#char-title").textContent = t("char.title");
  $("#char-inv-btn").classList.toggle("active", inv);
  if (inv) {
    $("#inv-gold").textContent = nf.format(ch.gold || 0);
    $("#inv-tempest").textContent = nf.format(ch.tempestCoins || 0);
    buildBag();
    paintDetail();
  }
}

let _artList = null;
const artList = () => (_artList ||= fetch("assets/items/index.json").then((r) => (r.ok ? r.json() : [])).then((a) => new Set(a)).catch(() => new Set()));

const SLOT_STAT = { attack: "stat.attack", stamina: "stat.stamina", damage: "stat.damage", hp: "stat.health", critPct: "stat.crit", critDmgPct: "stat.critDmg", armorPct: "stat.armor" };
const statLine = (key, value) => `+${nf.format(value)}${key === "attack" || key === "stamina" || key === "damage" || key === "hp" ? "" : "%"} ${t(SLOT_STAT[key])}`;

let sel = null; // { where: "bag", uid } | { where: "equip", slot }
let applyUid = null; // scroll waiting for a target

// Icon of an item: real art when it exists, glyph otherwise.
function fillArt(el, item) {
  el.textContent = GLYPH[item.slot] || "✦";
  const key = item.art || (item.kind === "enchant" ? item.id : `${item.classId}_${item.slot}`);
  artList().then((list) => {
    if (!list.has(key)) return;
    const img = new Image();
    img.alt = "";
    img.onload = () => { img.style.transform = centreShift(img); el.textContent = ""; el.append(img); };
    img.src = `assets/items/${key}.webp`;
  });
}

// The art is not always centred inside its own image: measure the visible part and shift it to the middle of the slot.
function centreShift(img) {
  try {
    const n = 64, c = document.createElement("canvas");
    c.width = c.height = n;
    const g = c.getContext("2d", { willReadFrequently: true });
    g.drawImage(img, 0, 0, n, n);
    const d = g.getImageData(0, 0, n, n).data;
    let x0 = n, y0 = n, x1 = -1, y1 = -1;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (d[(y * n + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) return "";
    const dx = (n - 1 - (x0 + x1)) / 2 / n * 100, dy = (n - 1 - (y0 + y1)) / 2 / n * 100;
    return `translate(${dx.toFixed(1)}%, ${dy.toFixed(1)}%)`;
  } catch (e) { return ""; }
}

const selectedItem = () => {
  if (!sel || !ch) return null;
  return sel.where === "equip" ? (ch.equipped || {})[sel.slot] : (ch.bag || []).find((it) => it.uid === sel.uid);
};

function buildBag() {
  const grid = $("#inv-grid");
  grid.replaceChildren();
  for (const b of document.querySelectorAll(".inv-tab")) b.classList.toggle("active", b.dataset.tab === bagTab);
  const items = ((ch && ch.bag) || []).filter((it) => (bagTab === "items" ? it.kind === "enchant" : it.kind === "gear"));
  $("#bag-cap").textContent = `${bagCount(ch, bagTab === "items" ? "enchant" : "gear")} / ${BAG_SLOTS}`;
  for (let i = 0; i < BAG_SLOTS; i++) {
    const cell = document.createElement("div");
    const item = items[i];
    cell.className = `bag-slot${item ? ` has ${rarityOf(item)}` : ""}`;
    if (item) {
      fillArt(cell, item);
      cell.title = item.name;
      if (sel && sel.where === "bag" && sel.uid === item.uid) cell.classList.add("sel");
      if (applyUid && item.kind === "gear") cell.classList.add("target");
      cell.addEventListener("click", () => onBagClick(item));
    }
    grid.append(cell);
  }
  fitInvGrid();
}

// 15 places as 5 columns x 3 rows or 3 columns x 5 rows, whichever gives the bigger icons in the box that is there.
function fitInvGrid() {
  const grid = $("#inv-grid");
  if (!grid || !grid.clientWidth || !grid.clientHeight) return;
  const cs = getComputedStyle(grid);
  const gap = 6;
  const w = grid.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const h = grid.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  let best = { size: 0, cols: 5 };
  for (const cols of [5, 3]) {
    const rows = BAG_SLOTS / cols;
    const size = Math.floor(Math.min((w - (cols - 1) * gap) / cols, (h - (rows - 1) * gap) / rows));
    if (size > best.size) best = { size, cols };
  }
  const size = Math.max(24, best.size);
  grid.style.gap = `${gap}px`;
  grid.style.gridTemplateColumns = `repeat(${best.cols}, ${size}px)`;
  grid.style.gridAutoRows = `${size}px`;
  grid.style.justifyContent = "center";
  grid.style.alignContent = "center";
  grid.style.overflow = "hidden";
}
window.addEventListener("resize", () => { if (mode === "inventory") fitInvGrid(); });

async function persist() {
  try { await saveFn(ch); } catch { /* shown by the caller's save handler */ }
}

function refreshInv() {
  paintCharacter();
  paintSlots();
  buildBag();
  paintDetail();
}

function onBagClick(item) {
  if (applyUid && item.kind === "gear") return finishApply({ where: "bag", uid: item.uid });
  sel = { where: "bag", uid: item.uid };
  applyUid = null;
  buildBag();
  paintDetail();
}

function onSlotClick(slot) {
  if (applyUid) return ch.equipped[slot] ? finishApply({ where: "equip", slot }) : undefined;
  if (!ch.equipped[slot]) return;
  sel = { where: "equip", slot };
  if (mode !== "inventory") setMode("inventory");
  else { paintSlots(); buildBag(); paintDetail(); }
}

async function finishApply(target) {
  if (applyEnchant(ch, applyUid, target)) {
    applyUid = null;
    sel = target.where === "equip" ? { where: "equip", slot: target.slot } : { where: "bag", uid: target.uid };
    await persist();
    refreshInv();
    flash(t("equip.enchanted"));
  }
}

function flash(text) {
  const note = $("#inv-note");
  if (note) note.textContent = text;
}

function closeButton(onClose) {
  const x = document.createElement("button");
  x.type = "button";
  x.className = "inv-x";
  x.setAttribute("aria-label", t("equip.cancel"));
  x.textContent = "✕";
  x.addEventListener("click", onClose);
  return x;
}

function paintDetail() {
  const box = $("#inv-detail");
  box.replaceChildren();
  const item = selectedItem();
  if (applyUid) {
    const p = document.createElement("p");
    p.className = "pick";
    p.textContent = t("equip.pick");
    const cancel = document.createElement("button");
    cancel.type = "button";
    cancel.className = "btn";
    cancel.textContent = t("equip.cancel");
    cancel.addEventListener("click", () => { applyUid = null; buildBag(); paintDetail(); });
    box.append(closeButton(() => { applyUid = null; buildBag(); paintDetail(); }), p, cancel);
    box.hidden = false;
    return;
  }
  if (!item) { box.hidden = true; return; }
  box.hidden = false;
  box.append(closeButton(() => { sel = null; paintSlots(); buildBag(); paintDetail(); }));
  const title = document.createElement("strong");
  title.className = `name ${rarityOf(item)}`;
  title.textContent = upgradedName(item);
  const list = document.createElement("ul");
  for (const [key, value] of Object.entries(item.stats || {})) {
    const li = document.createElement("li");
    li.textContent = statLine(key, value);
    list.append(li);
  }
  if (upgradeLevel(item)) {
    const li = document.createElement("li");
    li.className = "ench";
    li.textContent = t("smith.bonus", { line: Object.entries(item.upgrade.stats).map(([k, v]) => statLine(k, v)).join(", ") });
    list.append(li);
  }
  if (item.enchant) {
    const li = document.createElement("li");
    li.className = "ench";
    li.textContent = t("equip.enchant", { line: Object.entries(item.enchant.stats).map(([k, v]) => statLine(k, v)).join(", ") });
    list.append(li);
  }
  const req = document.createElement("p");
  req.className = "req";
  req.textContent = t("shop.reqLevel", { level: item.reqLevel });
  req.classList.toggle("bad", item.reqLevel > ch.level);
  const note = document.createElement("p");
  note.id = "inv-note";
  note.className = "note";
  const actions = document.createElement("div");
  actions.className = "actions";
  const button = (label, onClick, disabled = false) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "btn primary";
    b.textContent = label;
    b.disabled = disabled;
    b.addEventListener("click", onClick);
    return b;
  };
  if (sel.where === "equip") {
    actions.append(button(t("equip.unequip"), async () => {
      if (!unequip(ch, sel.slot)) return flash(t("equip.bagFull"));
      sel = null;
      await persist();
      refreshInv();
    }));
  } else if (item.kind === "gear") {
    const problem = equipProblem(ch, item);
    if (problem) note.textContent = t(problem);
    actions.append(button(t("equip.equip"), async () => {
      if (!equipFromBag(ch, item.uid)) return;
      sel = { where: "equip", slot: item.slot };
      await persist();
      refreshInv();
    }, !!problem));
  } else if (item.kind === "enchant") {
    actions.append(button(t("equip.apply"), () => { applyUid = item.uid; buildBag(); paintDetail(); }));
  }
  box.append(title, list, req, note, actions);
}

export function renderCharacter(character, nextMode = "stats") {
  ch = character;
  cls = getClass(ch.classId);
  draft = { attack: ch.attack, endurance: ch.endurance, points: ch.unspentPoints || 0 };
  $("#char-portrait").src = portraitUrl(ch.classId, ch.raceId, ch.colorIdx);
  $("#char-debug").hidden = !/[?&]debug\b/.test(location.search);
  ensureGear(ch);
  sel = null;
  applyUid = null;
  paintCharacter();
  paintSlots();
  setMode(nextMode);
}

// Centres of the 8 sockets painted into assets/ui/ring_equipment.webp (measured, % of the picture), clockwise from the top.
const SLOT_POS = [[49.9, 14.2], [77.4, 25.2], [86.9, 50.6], [77.4, 76.1], [49.9, 85.7], [22.5, 76.1], [12.9, 50.6], [22.5, 25.2]];

function paintSlots() {
  const wrap = $("#ring-slots");
  wrap.replaceChildren();
  SLOTS.forEach((id, i) => {
    const slot = document.createElement("button");
    slot.type = "button";
    slot.className = "slot";
    slot.style.left = `${SLOT_POS[i][0]}%`;
    slot.style.top = `${SLOT_POS[i][1]}%`;
    const item = ch && ch.equipped && ch.equipped[id];
    if (item) {
      slot.classList.add("has", rarityOf(item));
      fillArt(slot, item);
      slot.title = item.name;
    } else {
      slot.textContent = t(`slot.${id}`);
    }
    if (sel && sel.where === "equip" && sel.slot === id) slot.classList.add("sel");
    slot.addEventListener("click", () => onSlotClick(id));
    wrap.append(slot);
  });
}

// ---------- Wiring ----------
export function initGame({ show, onMenu, onSave }) {
  saveFn = onSave;
  buildCity();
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

  const places = initPlaces({ show, onSave: (c) => saveFn(c), onClose: () => { renderCity(ch); show("city"); } });

  const dungeons = initDungeons({ show, play: places.play, onSave: (c) => saveFn(c), onClose: () => { renderCity(ch); show("city"); } });

  const arena = initArena({ show, play: places.play, onSave: (c) => saveFn(c), onClose: () => { renderCity(ch); show("city"); } });

  const smith = initSmith({ show, onSave: (c) => saveFn(c), onClose: () => { renderCity(ch); show("city"); } });

  const witch = initWitch({ show, onSave: (c) => saveFn(c), onClose: () => { renderCity(ch); show("city"); } });

  const empire = initEmpire({ show, play: places.play, onSave: (c) => saveFn(c), onClose: () => { renderCity(ch); show("city"); } });

  $("#loc-list").addEventListener("click", (event) => {
    const loc = event.target.closest(".loc");
    if (!loc) return;
    if (ch && (loc.dataset.loc === "weapon" || loc.dataset.loc === "magic")) shop.open(ch, loc.dataset.loc);
    else if (ch && loc.dataset.loc === "townguard") places.openGuard(ch);
    else if (ch && loc.dataset.loc === "tavern") places.openTavern(ch);
    else if (ch && loc.dataset.loc === "dungeons") dungeons.open(ch);
    else if (ch && loc.dataset.loc === "arena") arena.open(ch);
    else if (ch && lockReason(ch, loc.dataset.loc)) toast(lockReason(ch, loc.dataset.loc));
    else if (ch && loc.dataset.loc === "blacksmith") smith.open(ch);
    else if (ch && loc.dataset.loc === "witch") witch.open(ch);
    else if (ch && loc.dataset.loc === "empire") empire.open(ch);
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
    } else if (kind === "settings") openSettings(show);
    else toast(t("city.soon"));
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
