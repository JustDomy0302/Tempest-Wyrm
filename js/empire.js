// Empire screen: the three layer maps, the building panel and the layer chooser.
import { t } from "./i18n.js?v=202701020048";
import { playSound } from "./audio.js?v=202701020048";
import { isTestMode } from "./settings.js?v=202701020048";
import { addXp } from "./activities.js?v=202701020048";
import { timeLeft } from "./witch.js?v=202701020048";
import { LAYER_BUILDINGS, BUILDINGS, PRODUCERS, ORES, ensureEmpire, settle, ratePerHour, capacity, oreCapacity, upgradeCost, upgradeProblem, startUpgrade, buildMinutes, ready, collect } from "./empire_rules.js?v=202701020048";

const $ = (sel) => document.querySelector(sel);
const nf = new Intl.NumberFormat("en-US");
const ICON = { wood: "assets/ui/empire/res_wood.webp", stone: "assets/ui/empire/res_stone.webp", gold: "assets/ui/icons/coin_gold.webp", xp: "assets/ui/empire/icon_xp.svg" };
for (const c of ["green", "blue", "red", "purple"]) ICON[c] = `assets/ui/witch/fruit_${c}.webp`;
for (const c of ORES) ICON[c] = `assets/ui/empire/res_${c}.webp`;
const BAR = { 1: ["wood", "stone", "gold"], 2: ["green", "blue", "red", "purple", "wood", "stone"], 3: ["crystal", "iron", "goldbar", "wood", "stone"] };
// The pets drawn so far, by the fruit colour they belong to; shown in the Zoo Sanctuary.
const PETS = {
  red: ["scorpion", "lion", "fox", "serpent", "phoenix"],
  purple: ["hydra", "dragon", "seahorse", "moth", "axolotl"],
  green: ["turtle", "deer", "toad", "imp", "panther"],
  blue: ["stingray", "beetle", "angler", "dragon", "phoenix"]
};
const layerProducers = (layer) => LAYER_BUILDINGS[layer].filter((id) => PRODUCERS[id]);

// Positions are pixels on a stage of the given size. Layer 1 is one drawing (its mountain belongs to it);
// Layers 2 and 3 are put together from the separate island and bridge pictures on the common storm background.
// plate = where the name card sits on the building; hit = the area of the building.
const MAPS = {
  portrait: {
    src: "assets/ui/empire/map1_portrait.webp", size: [1449, 2576],
    plate: { citadel: [830, 700], academy: [1015, 1100], lumber: [425, 1385], quarry: [1095, 1545], goldpit: [300, 1840], vault: [790, 2210] },
    hit: { citadel: [475, 200, 1215, 950], academy: [780, 750, 1280, 1210], lumber: [30, 1150, 800, 1540], quarry: [620, 1320, 1420, 1800], goldpit: [0, 1630, 700, 2050], vault: [470, 1930, 1280, 2340] }
  },
  landscape: {
    src: "assets/ui/empire/map1_landscape.webp", size: [2576, 1449],
    plate: { academy: [860, 580], citadel: [1540, 665], lumber: [750, 855], quarry: [1835, 990], goldpit: [420, 1145], vault: [1095, 1285] },
    hit: { academy: [690, 220, 1075, 620], citadel: [1175, 110, 1930, 700], lumber: [380, 630, 1100, 930], quarry: [1460, 700, 2300, 1150], goldpit: [200, 900, 760, 1200], vault: [820, 1010, 1360, 1360] }
  }
};

// height / width of the island pictures
const SHAPE = { petarena: 578 / 600, sanctuary: 618 / 600, apple: 537 / 600, blueberry: 541 / 600, crimson: 520 / 600, plum: 554 / 600, hub: 721 / 600, crystalvein: 574 / 600, goldvein: 520 / 600, metalvein: 586 / 600, deepvault: 626 / 600 };
// islands: [centre x, centre y, width]; bridges: [picture, centre x, centre y, width, mirrored]
function composed(size, islands, bridges) {
  const map = { size, islands, bridges, plate: {}, hit: {} };
  for (const [id, [x, y, w]] of Object.entries(islands)) {
    const h = w * SHAPE[id];
    map.hit[id] = [x - w / 2, y - h / 2, x + w / 2, y + h / 2].map(Math.round);
    map.plate[id] = [x, Math.round(y + h * 0.2)];
  }
  return map;
}
const MAPS2 = {
  portrait: composed([1100, 1956],
    { petarena: [270, 420, 430], sanctuary: [765, 590, 620], apple: [285, 945, 470], blueberry: [805, 1150, 500], crimson: [300, 1455, 480], plum: [780, 1670, 490] },
    [["stone", 500, 530, 270, false], ["rope", 470, 800, 300, false], ["snow", 880, 880, 250, true], ["rope", 545, 1080, 280, true], ["lava", 545, 1300, 300, false], ["crystal", 540, 1590, 270, true]]),
  landscape: composed([1920, 1080],
    { petarena: [500, 310, 330], sanctuary: [975, 400, 500], apple: [365, 690, 390], blueberry: [1545, 545, 420], crimson: [800, 815, 400], plum: [1285, 825, 400] },
    [["stone", 710, 340, 230, false], ["rope", 625, 570, 300, false], ["snow", 1260, 500, 260, true], ["rope", 560, 790, 230, true], ["lava", 900, 630, 250, false], ["crystal", 1040, 850, 230, true]])
};
const MAPS3 = {
  portrait: composed([1100, 1956],
    { hub: [550, 500, 540], crystalvein: [285, 1000, 490], deepvault: [820, 1040, 470], goldvein: [295, 1510, 500], metalvein: [805, 1600, 500] },
    [["icerail", 380, 760, 300, false], ["rail", 745, 780, 280, true], ["icerail", 555, 1060, 280, true], ["wood", 555, 1570, 300, true], ["wood", 420, 1250, 250, false]]),
  landscape: composed([1920, 1080],
    { hub: [960, 390, 500], crystalvein: [400, 400, 430], deepvault: [1520, 420, 410], goldvein: [610, 800, 440], metalvein: [1315, 810, 440] },
    [["icerail", 665, 480, 300, true], ["rail", 1250, 480, 300, false], ["wood", 765, 620, 260, false], ["wood", 1160, 625, 260, true], ["rail", 965, 850, 330, false]])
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
  let pet = ""; // pet previewed in the Zoo Sanctuary, "colour_name"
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
    $("#em-layer-name").textContent = `Layer ${layer}`;
    const box = $("#em-map");
    const picture = $("#em-map-img");
    picture.hidden = !map.src;
    if (map.src) picture.src = map.src;
    box.querySelectorAll(".em-hit, .em-plate, .em-bubble, .em-isle, .em-bridge").forEach((el) => el.remove());
    // bridges first, so the islands cover their ends
    for (const [name, x, y, w, mirrored] of map.bridges || []) {
      const img = image(`assets/ui/empire/br_${name}.webp`, `em-bridge${mirrored ? " mirrored" : ""}`);
      img.style.left = `${(x / map.size[0]) * 100}%`;
      img.style.top = `${(y / map.size[1]) * 100}%`;
      img.style.width = `${(w / map.size[0]) * 100}%`;
      box.append(img);
    }
    for (const id of Object.keys(map.islands || {})) {
      const img = image(`assets/ui/empire/${id}.webp`, "em-isle");
      const [x0, y0, x1, y1] = map.hit[id];
      place(img, x0, y0, x1 - x0, y1 - y0);
      box.append(img);
    }
    for (const id of Object.keys(map.hit)) {
      const [x0, y0, x1, y1] = map.hit[id];
      const hit = node("button", "em-hit");
      hit.type = "button";
      hit.dataset.id = id;
      hit.setAttribute("aria-label", t(`empire.${id}`));
      place(hit, x0, y0, x1 - x0, y1 - y0);
      box.append(hit);
    }
    for (const id of Object.keys(map.plate)) {
      const [px, py] = map.plate[id];
      const plate = node("button", "em-plate");
      plate.type = "button";
      plate.dataset.id = id;
      plate.style.left = `${(px / map.size[0]) * 100}%`;
      plate.style.top = `${(py / map.size[1]) * 100}%`;
      box.append(plate);
      if (PRODUCERS[id]) {
        const bubble = node("button", "em-bubble");
        bubble.type = "button";
        bubble.dataset.collect = id;
        bubble.style.left = `${(px / map.size[0]) * 100}%`;
        bubble.style.top = `${(py / map.size[1]) * 100}%`;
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
      if (!BUILDINGS.includes(id)) { plate.replaceChildren(node("span", "", t(`empire.${id}`))); continue; }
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

  // A preview of the collection: tapping a pet shows it large, with its name.
  function paintPets(show) {
    const box = $("#em-pets");
    box.hidden = !show;
    if (!show || box.childElementCount) return;
    for (const [colour, names] of Object.entries(PETS)) {
      for (const name of names) {
        const button = node("button", "em-pet");
        button.type = "button";
        button.setAttribute("aria-label", t(`pet.${colour}_${name}`));
        const src = `assets/pets/${colour}_${name}.webp`;
        const picture = image(src);
        picture.loading = "lazy";
        button.append(picture);
        button.addEventListener("click", () => {
          pet = `${colour}_${name}`;
          paintPanel();
        });
        box.append(button);
      }
    }
  }

  function paintPanel() {
    const panel = $("#em-panel");
    panel.hidden = !picked;
    if (!picked) return;
    const id = picked;
    const soon = !BUILDINGS.includes(id);
    panel.toggleAttribute("data-soon", soon);
    const shown = id === "sanctuary" && pet;
    const art = shown ? `assets/pets/${pet}.webp` : `assets/ui/empire/${id}.webp`;
    if ($("#em-art").getAttribute("src") !== art) $("#em-art").src = art;
    $("#em-name").textContent = t(`empire.${id}`);
    paintPets(id === "sanctuary");
    if (soon) { $("#em-level").textContent = shown ? `${t(`pet.${pet}`)} · ${t("city.soon")}` : t("city.soon"); return; }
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

  const openPanel = (id) => { picked = id; pet = ""; paint(); };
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
