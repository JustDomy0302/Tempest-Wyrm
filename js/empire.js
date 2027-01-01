// Empire screen: the three layer maps, the building panel and the layer chooser.
import { t } from "./i18n.js?v=202701011130";
import { playSound } from "./audio.js?v=202701011130";
import { isTestMode } from "./settings.js?v=202701011130";
import { addXp } from "./activities.js?v=202701011130";
import { timeLeft } from "./witch.js?v=202701011130";
import { LAYER_BUILDINGS, BUILDINGS, PRODUCERS, ORES, ensureEmpire, settle, ratePerHour, capacity, oreCapacity, upgradeCost, upgradeProblem, startUpgrade, buildMinutes, ready, collect } from "./empire_rules.js?v=202701011130";

const $ = (sel) => document.querySelector(sel);
const nf = new Intl.NumberFormat("en-US");
const ICON = { wood: "assets/ui/empire/icon_wood.svg", stone: "assets/ui/empire/icon_stone.svg", gold: "assets/ui/icons/coin_gold.webp", xp: "assets/ui/empire/icon_xp.svg" };
for (const c of ["green", "blue", "red", "purple"]) ICON[c] = `assets/ui/witch/fruit_${c}.webp`;
for (const c of ORES) ICON[c] = `assets/ui/empire/icon_${c}.svg`;
const BAR = { 1: ["wood", "stone", "gold"], 2: ["green", "blue", "red", "purple", "wood", "stone"], 3: ["crystal", "iron", "goldbar", "wood", "stone"] };
const layerProducers = (layer) => LAYER_BUILDINGS[layer].filter((id) => PRODUCERS[id]);

// The two map pictures. Positions are pixels on the drawings they were measured on:
// plate = centre and size of the painted name plate, hit = the area of the building.
const MAPS = {
  portrait: {
    src: "assets/ui/empire/map_portrait.webp", size: [1449, 2576],
    layer: [232, 104, 390, 112], close: [1343, 105, 132, 132],
    plate: { citadel: [646, 342, 196, 74], academy: [1215, 835, 218, 74], lumber: [181, 1117, 266, 74], quarry: [1250, 1316, 280, 74], goldpit: [143, 1605, 208, 74], vault: [904, 1895, 292, 74] },
    hit: { citadel: [475, 200, 1215, 950], academy: [780, 750, 1280, 1210], lumber: [30, 1150, 800, 1540], quarry: [620, 1320, 1420, 1800], goldpit: [0, 1630, 700, 2050], vault: [470, 1930, 1280, 2340] }
  },
  landscape: {
    src: "assets/ui/empire/map_landscape.webp", size: [2576, 1449],
    layer: [182, 83, 300, 90], close: [2492, 84, 110, 110],
    plate: { academy: [986, 279, 208, 66], citadel: [1362, 275, 168, 66], lumber: [490, 626, 232, 66], quarry: [2048, 687, 250, 66], goldpit: [290, 916, 182, 66], vault: [1202, 983, 258, 66] },
    hit: { academy: [690, 220, 1075, 620], citadel: [1175, 110, 1930, 700], lumber: [380, 630, 1100, 930], quarry: [1460, 700, 2300, 1150], goldpit: [200, 900, 760, 1200], vault: [820, 1010, 1360, 1360] }
  }
};

// Layer 2: the orchards; the Pet Arena and the Zoo Sanctuary keep their painted plates and only show "Coming soon".
const MAPS2 = {
  portrait: {
    src: "assets/ui/empire/map2_portrait.webp", size: [1449, 2576],
    layer: [243, 110, 380, 112], close: [1350, 100, 110, 110],
    plate: { apple: [333, 1330, 500, 85], blueberry: [1070, 1631, 376, 85], crimson: [331, 1959, 461, 85], plum: [1058, 2343, 453, 85] },
    hit: { petarena: [55, 290, 625, 880], sanctuary: [590, 390, 1420, 1080], apple: [70, 910, 690, 1380], blueberry: [670, 1140, 1400, 1690], crimson: [50, 1360, 800, 2000], plum: [600, 1760, 1390, 2400] }
  },
  landscape: {
    src: "assets/ui/empire/map2_landscape.webp", size: [2576, 1449],
    layer: [243, 108, 370, 110], close: [2478, 98, 100, 100],
    plate: { apple: [582, 541, 453, 76], blueberry: [1956, 549, 337, 76], crimson: [884, 1203, 412, 76], plum: [1644, 1308, 412, 76] },
    hit: { petarena: [550, 140, 1060, 540], sanctuary: [1000, 230, 1690, 760], apple: [360, 505, 940, 900], blueberry: [1560, 515, 2140, 990], crimson: [690, 830, 1270, 1310], plum: [1270, 880, 1870, 1350] }
  }
};

// Layer 3: the mines.
const MAPS3 = {
  portrait: {
    src: "assets/ui/empire/map3_portrait.webp", size: [1449, 2576],
    layer: [185, 83, 300, 95], close: [1367, 87, 110, 110],
    plate: { hub: [724, 453, 379, 74], crystalvein: [285, 872, 268, 74], deepvault: [1174, 916, 289, 74], goldvein: [327, 1491, 231, 74], metalvein: [1126, 1641, 244, 74] },
    hit: { hub: [420, 420, 1010, 1150], crystalvein: [25, 840, 620, 1440], deepvault: [860, 885, 1425, 1540], goldvein: [80, 1460, 740, 2080], metalvein: [720, 1610, 1360, 2280] }
  },
  landscape: {
    src: "assets/ui/empire/map3_landscape.webp", size: [2576, 1449],
    layer: [181, 83, 300, 95], close: [2492, 84, 110, 110],
    plate: { hub: [1191, 260, 278, 60], crystalvein: [610, 352, 191, 60], deepvault: [2050, 420, 218, 60], goldvein: [676, 856, 174, 60], metalvein: [1902, 872, 179, 60] },
    hit: { hub: [980, 190, 1680, 900], crystalvein: [170, 290, 910, 800], deepvault: [1740, 300, 2300, 860], goldvein: [340, 800, 1140, 1330], metalvein: [1385, 820, 2080, 1340] }
  }
};
const LAYERS = { 1: MAPS, 2: MAPS2, 3: MAPS3 };
const CHOOSER = { 1: "layers", 2: "layers2", 3: "layers3" }; // the chooser picture with that layer ticked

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
const amount = (n) => (n >= 10000 ? `${(n / 1000).toFixed(n >= 100000 ? 0 : 1)}k` : nf.format(Math.floor(n)));

export function initEmpire({ show, onSave, onClose }) {
  let ch = null;
  let mode = "";
  let layer = 1;
  let picked = ""; // building shown in the panel
  let busy = false;
  let timer = 0;
  let clock = 0;
  const screen = $("#screen-empire");

  function toast(msg) {
    const el = $("#em-toast");
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(timer);
    timer = setTimeout(() => { el.hidden = true; }, 2400);
  }

  const snapshot = () => ({ empire: structuredClone(ch.empire), gold: ch.gold, xp: ch.xp, level: ch.level, unspentPoints: ch.unspentPoints });
  async function save(before) {
    try {
      await onSave(ch);
      return true;
    } catch {
      Object.assign(ch, before);
      toast(t("error.save"));
      return false;
    }
  }

  // percent box of a rectangle given in map pixels
  const mapData = () => LAYERS[layer][mode];
  function place(el, x, y, w, h) {
    const [W, H] = mapData().size;
    el.style.left = `${(x / W) * 100}%`;
    el.style.top = `${(y / H) * 100}%`;
    el.style.width = `${(w / W) * 100}%`;
    el.style.height = `${(h / H) * 100}%`;
  }

  function build() {
    const map = mapData();
    screen.dataset.layer = String(layer);
    const box = $("#em-map");
    $("#em-map-img").src = map.src;
    const [lx, ly, lw, lh] = map.layer;
    place($("#em-layer"), lx - lw / 2, ly - lh / 2, lw, lh);
    const [cx, cy, cw, chh] = map.close;
    place($("#em-close"), cx - cw / 2, cy - chh / 2, cw, chh);
    box.querySelectorAll(".em-hit, .em-plate, .em-bubble").forEach((el) => el.remove());
    for (const id of Object.keys(map.hit)) {
      const [x0, y0, x1, y1] = map.hit[id];
      const hit = node("button", "em-hit");
      hit.type = "button";
      hit.dataset.id = id;
      hit.setAttribute("aria-label", t(`empire.${id}`));
      place(hit, x0, y0, x1 - x0, y1 - y0);
      box.append(hit);
      if (!map.plate[id]) continue;
      const [px, py, pw, ph] = map.plate[id];
      const plate = node("button", "em-plate");
      plate.type = "button";
      plate.dataset.id = id;
      place(plate, px - pw / 2, py - ph / 2, pw, ph);
      box.append(plate);
      if (PRODUCERS[id]) {
        const bubble = node("button", "em-bubble");
        bubble.type = "button";
        bubble.dataset.collect = id;
        bubble.style.left = `${(px / map.size[0]) * 100}%`;
        bubble.style.top = `${((py + ph / 2 + 4) / map.size[1]) * 100}%`;
        bubble.append(image(ICON[PRODUCERS[id]]), node("b"));
        box.append(bubble);
      }
    }
  }

  function fit() {
    if (screen.hidden || !ch) return;
    const next = innerWidth > innerHeight ? "landscape" : "portrait";
    if (next !== mode) { mode = next; screen.dataset.layout = mode; build(); paint(); }
    const [W, H] = mapData().size;
    const bar = mode === "portrait" ? $("#em-bar").offsetHeight + 8 : 0;
    const width = Math.min(innerWidth, ((innerHeight - bar) * W) / H);
    $("#em-map").style.width = `${width}px`;
    $("#em-map").style.height = `${(width * H) / W}px`;
  }
  window.addEventListener("resize", fit);

  function paintBar() {
    const e = ch.empire;
    const chips = BAR[layer].map((kind) => {
      const cap = kind === "wood" || kind === "stone" ? capacity(e.levels.vault) : ORES.includes(kind) ? oreCapacity(e.levels.deepvault) : 0;
      const have = kind === "gold" ? ch.gold || 0 : e[kind];
      const el = node("span", `em-res${cap && have >= cap ? " full" : ""}`);
      el.dataset.res = kind;
      el.title = t(`empire.res.${kind}`);
      // the other layers show wood and stone without the capacity, to keep the bar short
      const short = !cap || (layer !== 1 && (kind === "wood" || kind === "stone"));
      el.append(image(ICON[kind]), node("b", "", short ? amount(have) : `${amount(have)} / ${amount(cap)}`));
      return el;
    });
    const all = node("button", "em-all", t("empire.collectAll"));
    all.type = "button";
    all.id = "em-all";
    all.disabled = !layerProducers(layer).some((id) => ready(ch, id) > 0);
    $("#em-bar").replaceChildren(...chips, all);
  }

  function paintMap() {
    const e = ch.empire;
    for (const plate of screen.querySelectorAll(".em-plate")) {
      const id = plate.dataset.id;
      const building = e.build?.id === id;
      plate.classList.toggle("building", building);
      plate.classList.toggle("can", !upgradeProblem(ch, id));
      plate.replaceChildren(node("span", "", t(`empire.${id}`)), node("b", "", building ? timeLeft(e.build.until) : `Lv ${e.levels[id]}`));
    }
    for (const bubble of screen.querySelectorAll(".em-bubble")) {
      const n = ready(ch, bubble.dataset.collect);
      bubble.hidden = n < 1;
      bubble.querySelector("b").textContent = amount(n);
      bubble.setAttribute("aria-label", `${t("empire.collect")}: ${amount(n)} ${t(`empire.res.${PRODUCERS[bubble.dataset.collect]}`)}`);
    }
  }

  function costChip(kind, need, have) {
    const el = node("span", `em-cost${have < need ? " poor" : ""}`);
    el.append(image(ICON[kind]), node("b", "", amount(need)));
    return el;
  }

  function paintPanel() {
    const panel = $("#em-panel");
    panel.hidden = !picked;
    if (!picked) return;
    const id = picked;
    const soon = !BUILDINGS.includes(id);
    panel.toggleAttribute("data-soon", soon);
    $("#em-art").src = `assets/ui/empire/${id}.webp`;
    $("#em-name").textContent = t(`empire.${id}`);
    if (soon) { $("#em-level").textContent = t("city.soon"); return; }
    const e = ch.empire;
    const level = e.levels[id];
    const problem = upgradeProblem(ch, id);
    const building = e.build?.id === id;
    const maxed = problem === "max";
    $("#em-level").textContent = maxed ? `Lv ${level} · ${t("smith.max")}` : `Lv ${level} → ${level + 1}`;
    $("#em-desc").textContent = t(`empire.desc.${id}`);

    const kind = PRODUCERS[id];
    const info = $("#em-info");
    const line = (now, next) => `${now}${maxed ? "" : `  →  ${next}`}`;
    if (kind) {
      const per = kind === "wood" || kind === "stone" ? 1 : 24;
      const rate = (l) => `${amount(Math.round(ratePerHour(id, l, ch.level) * per))} ${t(`empire.res.${kind}`)} / ${t(per === 1 ? "empire.hour" : "empire.day")}`;
      info.textContent = line(rate(level), rate(level + 1));
    } else if (id === "vault" || id === "deepvault") {
      const cap = id === "vault" ? capacity : oreCapacity;
      info.textContent = line(`${t("empire.capacity")} ${amount(cap(level))}`, amount(cap(level + 1)));
    } else info.textContent = t(id === "hub" ? "empire.hubInfo" : "empire.citadelInfo", { n: level });

    const take = $("#em-collect");
    take.hidden = !kind;
    if (kind) {
      const n = ready(ch, id);
      take.disabled = n < 1;
      take.replaceChildren(node("span", "", t("empire.collect")), image(ICON[kind]), node("b", "", amount(n)));
    }

    const costs = $("#em-costs");
    costs.hidden = maxed || building;
    if (!costs.hidden) {
      const cost = upgradeCost(ch, id);
      costs.replaceChildren(costChip("wood", cost.wood, e.wood), costChip("stone", cost.stone, e.stone), costChip("gold", cost.gold, ch.gold || 0), node("span", "em-time", `⏳ ${isTestMode() ? "0m" : timeLeft(Date.now() + buildMinutes(level) * 60000)}`));
    }
    const go = $("#em-upgrade");
    go.disabled = !!problem;
    go.textContent = building ? t("empire.building", { time: timeLeft(e.build.until) }) : t("empire.upgrade");
    const why = $("#em-why");
    why.textContent = building || !problem ? "" : t(`empire.problem.${problem}`, { name: e.build ? t(`empire.${e.build.id}`) : "" });
  }

  function paint() {
    if (!ch || !mode) return;
    paintBar();
    paintMap();
    paintPanel();
  }

  async function take(ids) {
    if (busy) return;
    busy = true;
    try {
      const before = snapshot();
      const got = [];
      let levels = 0;
      let full = false;
      for (const id of ids) {
        const n = collect(ch, id);
        if (PRODUCERS[id] === "xp" && n) levels += addXp(ch, n);
        if (n) got.push(`+${amount(n)} ${t(`empire.res.${PRODUCERS[id]}`)}`);
        if (ready(ch, id) > 0) full = true;
      }
      if (!got.length) return toast(t(full ? "empire.full" : "empire.nothing"));
      if (!(await save(before))) return;
      playSound("hit");
      toast([got.join(", "), levels ? t("empire.levelUp", { n: ch.level }) : "", full ? t("empire.full") : ""].filter(Boolean).join(" · "));
    } finally {
      busy = false;
      paint();
    }
  }

  async function upgrade() {
    if (busy || !picked) return;
    busy = true;
    try {
      const before = snapshot();
      const id = picked;
      const problem = startUpgrade(ch, id, Date.now(), isTestMode());
      if (problem) return;
      if (!(await save(before))) return;
      playSound("hit");
      toast(t(ch.empire.build ? "empire.started" : "empire.done", { name: t(`empire.${id}`) }));
    } finally {
      busy = false;
      paint();
    }
  }

  function tick() {
    if (screen.hidden) { clearInterval(clock); clock = 0; return; }
    if (busy) return;
    const done = settle(ch);
    if (done) {
      toast(t("empire.done", { name: t(`empire.${done}`) }));
      onSave(ch).catch(() => toast(t("error.save")));
    }
    paint();
  }

  const openPanel = (id) => { picked = id; paint(); };
  $("#em-map").addEventListener("click", (event) => {
    const bubble = event.target.closest("[data-collect]");
    if (bubble) return take([bubble.dataset.collect]);
    const el = event.target.closest(".em-hit, .em-plate");
    if (el) openPanel(el.dataset.id);
  });
  $("#em-bar").addEventListener("click", (event) => { if (event.target.closest("#em-all")) take(layerProducers(layer)); });
  $("#em-collect").addEventListener("click", () => take([picked]));
  $("#em-upgrade").addEventListener("click", upgrade);
  $("#em-panel").addEventListener("click", (event) => { if (event.target.id === "em-panel" || event.target.closest("#em-panel-close")) openPanel(""); });
  $("#em-close").addEventListener("click", () => { if (!busy) { clearInterval(clock); clock = 0; onClose(); } });

  function setLayer(next) {
    $("#em-layers").hidden = true;
    if (next === layer) return;
    layer = next;
    picked = "";
    build();
    paint();
    fit();
    fit(); // the resource bar comes back only after the first painting
  }
  $("#em-layer").addEventListener("click", () => {
    $("#em-layers-img").src = `assets/ui/empire/${CHOOSER[layer]}.webp`;
    $("#em-layers").hidden = false;
  });
  $("#em-layers").addEventListener("click", (event) => {
    const row = event.target.closest("[data-layer]");
    if (!row) { if (event.target.id === "em-layers") $("#em-layers").hidden = true; return; }
    setLayer(Number(row.dataset.layer));
  });

  return {
    open(character) {
      ch = character;
      picked = "";
      layer = 1;
      $("#em-toast").hidden = true;
      $("#em-layers").hidden = true;
      const fresh = !ch.empire?.at?.apple; // also an empire from before the orchards and mines
      ensureEmpire(ch);
      const done = settle(ch);
      // a new empire starts producing now, so it has to be stored
      if (fresh || done) onSave(ch).catch(() => toast(t("error.save")));
      show("empire");
      mode = "";
      paint();
      fit();
      fit(); // the resource bar has its height only after the first painting
      if (done) toast(t("empire.done", { name: t(`empire.${done}`) }));
      clearInterval(clock);
      clock = setInterval(tick, 1000);
    }
  };
}
