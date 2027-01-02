// Weapon Shop and Magic Shop: one screen, two tabs (Shop / Inventory), shared logic.
import { isTestMode } from "./settings.js?v=202701021555";
import { t } from "./i18n.js?v=202701021555";
import { playSound } from "./audio.js?v=202701021555";
import { upgradedName, refundMaterials } from "./upgrade.js?v=202701021555";
import { BAG_SIZE, REFRESH_COST, bagHasRoom, bagKind, generateStock, rarityOf, sellPrice } from "./items.js?v=202701021555";

const $ = (selector, root = document) => root.querySelector(selector);
const nf = new Intl.NumberFormat("en-US");

const SHOPS = {
  weapon: { titleKey: "loc.weapon", scene: "assets/shops/weapon.webp", icon: "" },
  magic: { titleKey: "loc.magic", scene: "assets/shops/magic.webp", icon: "" }
};
const STAT_LABEL = { attack: "stat.attack", stamina: "stat.stamina", damage: "stat.damage", hp: "stat.health", critPct: "stat.crit", critDmgPct: "stat.critDmg", armorPct: "stat.armor" };
const STAT_ORDER = ["attack", "stamina", "damage", "hp", "critPct", "critDmgPct", "armorPct"];
const SLOT_GLYPH = { weapon: "⚔", helmet: "⛑", chestplate: "🛡", shoulders: "◭", gloves: "✋", belt: "➰", pants: "▥", boots: "👢", enchant: "✦" };

let ch = null; // the character being played
let shopId = "weapon";
let tab = "shop"; // "shop" | "inventory"
let selected = new Set(); // uids
let saveFn = async () => {};
let toastFn = () => {};
let toTown = () => {};

const itemById = (uid, list) => list.find((it) => it.uid === uid);
const shopState = () => {
  ch.shops = ch.shops || {};
  return ch.shops;
};

let _artIdx = null;
// assets/items/index.json lists the available art keys (e.g. ["warrior_weapon"]) so missing files are never requested
function artIndex() {
  if (!_artIdx) _artIdx = fetch("assets/items/index.json").then((r) => (r.ok ? r.json() : [])).then((a) => new Set(a)).catch(() => new Set());
  return _artIdx;
}

function ensureStock() {
  const state = shopState();
  const cur = state[shopId];
  if (!cur || cur.level !== ch.level || !Array.isArray(cur.items)) {
    state[shopId] = { level: ch.level, items: generateStock(shopId, ch) };
  } else if (cur.items.some((it) => !it)) {
    cur.items = restock(cur.items); // old saves: fill the slots that were left empty
  }
}

// Every empty (or just bought) slot gets a new item; the rest of the stock stays.
function restock(items, gone = () => false) {
  const fresh = generateStock(shopId, ch);
  return items.map((it, i) => (!it || gone(it) ? fresh[i] : it));
}

const statText = (key, value) => {
  const suffix = key === "critPct" || key === "critDmgPct" || key === "armorPct" ? "%" : "";
  return `+${nf.format(value)}${suffix} ${t(STAT_LABEL[key])}`;
};

function showTip(item, anchor) {
  const tip = $("#shop-tip");
  const lines = STAT_ORDER.filter((k) => item.stats[k]).map((k) => `<li>${statText(k, item.stats[k])}</li>`).join("");
  const price = tab === "inventory"
    ? t("shop.sellFor", { gold: nf.format(sellPrice(item)) })
    : t("shop.priceLine", { gold: nf.format(item.price) });
  tip.className = `shop-tip ${rarityOf(item)}`;
  tip.innerHTML = `<strong></strong><ul>${lines}</ul><p class="req"></p><p class="cost"><img src="assets/ui/icons/coin_gold.webp" alt=""><span></span></p>`;
  $("strong", tip).textContent = upgradedName(item);
  $(".req", tip).textContent = t("shop.reqLevel", { level: item.reqLevel });
  $(".req", tip).classList.toggle("bad", item.reqLevel > ch.level);
  $(".cost span", tip).textContent = price;
  tip.hidden = false;
  // place next to the item, inside the panel
  const panel = $(".shop-panel").getBoundingClientRect();
  const box = anchor.getBoundingClientRect();
  const w = tip.offsetWidth;
  const h = tip.offsetHeight;
  let left = box.left - panel.left + box.width / 2 - w / 2;
  let top = box.top - panel.top - h - 6;
  if (top < 4) top = box.bottom - panel.top + 6;
  left = Math.max(4, Math.min(panel.width - w - 4, left));
  tip.style.left = `${left}px`;
  tip.style.top = `${top}px`;
}
const hideTip = () => { $("#shop-tip").hidden = true; };

function slotEl(item, { priced }) {
  const el = document.createElement("button");
  el.type = "button";
  el.className = `shop-item ${item ? rarityOf(item) : "empty"}`;
  if (!item) { el.disabled = true; return el; }
  el.dataset.uid = item.uid;
  el.setAttribute("aria-label", item.name);
  if (selected.has(item.uid)) el.classList.add("selected");
  const art = document.createElement("span");
  art.className = "art";
  art.textContent = SLOT_GLYPH[item.slot] || "✦";
  // real item art: assets/items/<class>_<slot>.webp (or enchant id); falls back to the glyph while it is missing
  const artKey = item.art || (item.kind === "enchant" ? item.id : `${item.classId}_${item.slot}`);
  artIndex().then((list) => {
    if (!list.has(artKey)) return;
    const img = new Image();
    img.alt = "";
    img.onload = () => { art.textContent = ""; art.append(img); };
    img.src = `assets/items/${artKey}.webp`;
  });
  el.append(art);
  if (priced) {
    const price = document.createElement("span");
    price.className = "price";
    price.innerHTML = "<b></b>"; // no coin icon: the yellow number is the gold price, and long prices fit
    $("b", price).textContent = nf.format(item.price);
    if (item.price > (ch.gold || 0)) price.classList.add("poor");
    el.append(price);
  }
  return el;
}

function paintMoney() {
  $("#shop-gold").textContent = nf.format(ch.gold || 0);
  $("#shop-tempest").textContent = nf.format(ch.tempestCoins || 0);
}

function paint() {
  hideTip();
  const inv = tab === "inventory";
  const boxEl = $("#screen-shop .shop-box");
  // The Inventory tab keeps exactly the height of the Shop tab (the bag scrolls inside), so the window never grows.
  const shopH = !inv ? 0 : boxEl.classList.contains("fixed") ? boxEl.offsetHeight : boxEl.offsetHeight;
  paintMoney();
  for (const b of document.querySelectorAll("#screen-shop .shop-tab")) b.classList.toggle("active", b.dataset.tab === tab);
  $("#shop-refresh").hidden = inv;
  $("#shop-bag").hidden = !inv;
  $("#shop-action").textContent = t(inv ? "shop.sell" : "shop.confirm");
  $("#shop-refresh-cost").textContent = String(isTestMode() ? 0 : REFRESH_COST);
  $(".shop-main").classList.toggle("inv", inv);

  const grid = $("#shop-grid");
  const box = boxEl;
  if (!inv) { box.style.height = ""; box.classList.remove("fixed"); }
  else if (!box.classList.contains("fixed")) { box.style.height = `${shopH}px`; box.classList.add("fixed"); }
  grid.replaceChildren();
  if (inv) {
    const bag = shopBag();
    $("#shop-bag-text").textContent = t("shop.bag", { n: bag.length, max: BAG_SIZE });
    for (let i = 0; i < BAG_SIZE; i++) grid.append(slotEl(bag[i] || null, { priced: false }));
  } else {
    ensureStock();
    const stock = shopState()[shopId].items;
    for (let i = 0; i < Math.max(9, stock.length); i++) grid.append(slotEl(stock[i] || null, { priced: true }));
  }
  const list = inv ? shopBag() : shopState()[shopId].items.filter(Boolean);
  const picked = list.filter((it) => selected.has(it.uid));
  $("#shop-action").disabled = picked.length === 0;
  syncScroll();
}

// ---- custom scrollbar for the bag ----
function syncScroll() {
  const grid = $("#shop-grid");
  const bar = $("#shop-scroll");
  const need = grid.scrollHeight > grid.clientHeight + 2;
  bar.hidden = tab !== "inventory" || !need;
  if (bar.hidden) return;
  const track = $(".track", bar);
  const thumb = $(".thumb", bar);
  const room = track.clientHeight;
  const size = Math.max(36, (grid.clientHeight / grid.scrollHeight) * room);
  const max = grid.scrollHeight - grid.clientHeight;
  thumb.style.height = `${size}px`;
  thumb.style.top = `${max > 0 ? (grid.scrollTop / max) * (room - size) : 0}px`;
}

async function save() {
  try { await saveFn(ch); } catch { toastFn(t("error.save")); }
}

// The bag part this shop deals with: the Weapon Shop gear, the Magic Shop scrolls.
const shopBag = () => (ch.bag || []).filter((it) => bagKind(it) === (shopId === "magic" ? "enchant" : "gear"));

async function confirmAction() {
  if (tab === "shop") {
    const items = shopState()[shopId].items;
    const picked = items.filter((it) => it && selected.has(it.uid));
    const total = picked.reduce((sum, it) => sum + it.price, 0);
    ch.bag = ch.bag || [];
    if (!bagHasRoom(ch, shopId === "magic" ? "enchant" : "gear", picked.length)) return toastFn(t("shop.bagFull"));
    if (total > (ch.gold || 0)) return toastFn(t("shop.noGold"));
    ch.gold -= total;
    ch.bag.push(...picked);
    shopState()[shopId].items = restock(items, (it) => selected.has(it.uid));
    selected.clear();
    if (picked.length) playSound("coin");
    toastFn(t("shop.bought", { n: picked.length }));
  } else {
    const picked = shopBag().filter((it) => selected.has(it.uid));
    ch.gold = (ch.gold || 0) + picked.reduce((sum, it) => sum + sellPrice(it), 0);
    picked.forEach((it) => refundMaterials(ch, it));
    ch.bag = (ch.bag || []).filter((it) => !selected.has(it.uid));
    selected.clear();
    if (picked.length) playSound("coin");
    toastFn(t("shop.sold", { n: picked.length }));
  }
  paint();
  await save();
}

async function refresh() {
  if (!isTestMode()) {
    if ((ch.tempestCoins || 0) < REFRESH_COST) return toastFn(t("shop.noCoins"));
    ch.tempestCoins -= REFRESH_COST;
  }
  shopState()[shopId] = { level: ch.level, items: generateStock(shopId, ch) };
  selected.clear();
  paint();
  await save();
}

export function initShop({ show, onSave, toast, onClose }) {
  saveFn = onSave;
  toastFn = toast;
  toTown = onClose;

  const grid = $("#shop-grid");
  grid.addEventListener("click", (event) => {
    const el = event.target.closest(".shop-item");
    if (!el || el.disabled) return;
    const list = tab === "inventory" ? shopBag() : shopState()[shopId].items.filter(Boolean);
    const item = itemById(el.dataset.uid, list);
    if (!item) return;
    if (selected.has(item.uid)) selected.delete(item.uid); else selected.add(item.uid);
    el.classList.toggle("selected", selected.has(item.uid));
    $("#shop-action").disabled = !list.some((it) => selected.has(it.uid));
    showTip(item, el);
  });
  grid.addEventListener("pointerover", (event) => {
    if (event.pointerType !== "mouse") return;
    const el = event.target.closest(".shop-item");
    if (!el || el.disabled) return;
    const list = tab === "inventory" ? shopBag() : shopState()[shopId].items.filter(Boolean);
    const item = itemById(el.dataset.uid, list);
    if (item) showTip(item, el);
  });
  grid.addEventListener("pointerleave", () => { hideTip(); });
  grid.addEventListener("scroll", () => { hideTip(); syncScroll(); });
  window.addEventListener("resize", syncScroll);

  for (const b of document.querySelectorAll("#screen-shop .shop-tab")) {
    b.addEventListener("click", () => {
      if (tab === b.dataset.tab) return;
      tab = b.dataset.tab;
      selected.clear();
      grid.scrollTop = 0;
      paint();
    });
  }
  $("#shop-scroll .up").addEventListener("click", () => { grid.scrollBy({ top: -80, behavior: "smooth" }); });
  $("#shop-scroll .down").addEventListener("click", () => { grid.scrollBy({ top: 80, behavior: "smooth" }); });
  $("#shop-action").addEventListener("click", confirmAction);
  $("#shop-refresh").addEventListener("click", refresh);
  $("#shop-close").addEventListener("click", () => { hideTip(); toTown(); });
  $("#shop-debug").addEventListener("click", async () => {
    ch.gold = (ch.gold || 0) + 1000;
    ch.tempestCoins = (ch.tempestCoins || 0) + 50;
    paint();
    await save();
  });

  return {
    open(character, id) {
      ch = character;
      shopId = id;
      tab = "shop";
      selected = new Set();
      const shop = SHOPS[id];
      $("#shop-title").textContent = t(shop.titleKey);
      const icon = $("#shop-icon");
      icon.hidden = !shop.icon;
      icon.src = shop.icon;
      $("#shop-scene-img").src = shop.scene;
      $("#shop-scene-img").dataset.shop = shopId;
      $("#screen-shop").dataset.shop = id;
      $("#shop-debug").hidden = !/[?&]debug\b/.test(location.search);
      $("#shop-grid").scrollTop = 0;
      show("shop");
      paint();
    }
  };
}
