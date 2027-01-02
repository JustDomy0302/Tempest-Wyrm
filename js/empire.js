// Empire screen: the three layer maps, the building panel and the layer chooser.
import { t } from "./i18n.js?v=202701021555";
import { playSound } from "./audio.js?v=202701021555";
import { isTestMode } from "./settings.js?v=202701021555";
import { addXp } from "./activities.js?v=202701021555";
import { timeLeft } from "./witch.js?v=202701021555";
import { LAYER_BUILDINGS, BUILDINGS, PRODUCERS, ORES, ORCHARDS, FRUITS, PETS, MAX_PET, layerOf, ensureEmpire, settle, rateOf, ratePerHour, petsUnlocked, petUnlockLevel, petLevel, petFood, petBonus, feedProblem, feedPet, capacity, oreCapacity, MAX_BUILDING, ARENA_WINS, ARENA_FRUIT, champion, arenaWins, petFight, upgradeCost, upgradeProblem, startUpgrade, buildMinutes, ready, collect } from "./empire_rules.js?v=202701021555";

const $ = (sel) => document.querySelector(sel);
const SVG = "http://www.w3.org/2000/svg";
const nf = new Intl.NumberFormat("en-US");
const ICON = { wood: "assets/ui/empire/res_wood.webp", stone: "assets/ui/empire/res_stone.webp", gold: "assets/ui/icons/coin_gold.webp", xp: "assets/ui/empire/icon_xp.svg" };
for (const c of ["green", "blue", "red", "purple"]) ICON[c] = `assets/ui/witch/fruit_${c}.webp`;
for (const c of ORES) ICON[c] = `assets/ui/empire/res_${c}.webp`;
const BAR = { 1: ["wood", "stone", "gold"], 2: ["green", "blue", "red", "purple", "gold"], 3: ["crystal", "iron", "goldbar", "gold"] };
const layerProducers = (layer) => LAYER_BUILDINGS[layer].filter((id) => PRODUCERS[id]);

// Positions are pixels on a stage of the given size. Layer 1 is one drawing (its mountain belongs to it);
// Layers 2 and 3 are put together from the separate island and bridge pictures on the common storm background.
// plate = where the name card sits on the building; hit = the area of the building.
const MAPS = {
  portrait: {
    src: "assets/ui/empire/map1_portrait_cut.webp", size: [1449, 2576],
    plate: { citadel: [830, 700], academy: [1015, 1100], lumber: [425, 1385], quarry: [1095, 1545], goldpit: [300, 1840], vault: [790, 2210] },
    hit: { citadel: [475, 200, 1215, 950], academy: [780, 750, 1280, 1210], lumber: [30, 1150, 800, 1540], quarry: [620, 1320, 1420, 1800], goldpit: [0, 1630, 700, 2050], vault: [470, 1930, 1280, 2340] }
  },
  landscape: {
    src: "assets/ui/empire/map1_landscape_cut.webp", size: [2576, 1449],
    plate: { academy: [860, 580], citadel: [1540, 665], lumber: [750, 855], quarry: [1835, 990], goldpit: [420, 1145], vault: [1095, 1285] },
    hit: { academy: [690, 220, 1075, 620], citadel: [1175, 110, 1930, 700], lumber: [380, 630, 1100, 930], quarry: [1460, 700, 2300, 1150], goldpit: [200, 900, 760, 1200], vault: [820, 1010, 1360, 1360] }
  }
};

// height / width of the island pictures
const SHAPE = { petarena: 578 / 600, sanctuary: 618 / 600, apple: 537 / 600, blueberry: 541 / 600, crimson: 520 / 600, plum: 554 / 600, hub: 721 / 600, crystalvein: 574 / 600, goldvein: 520 / 600, metalvein: 586 / 600, deepvault: 626 / 600 };
// islands: [centre x, centre y, width]. bridges: [picture, island, point, island, point]; a point is where the deck
// ends on that island, as parts of the island picture's width and height (the island is drawn over the end).
function composed(size, islands, bridges) {
  const map = { size, islands, bridges: [], plate: {}, hit: {} };
  for (const [id, [x, y, w]] of Object.entries(islands)) {
    const h = w * SHAPE[id];
    map.hit[id] = [x - w / 2, y - h / 2, x + w / 2, y + h / 2].map(Math.round);
    map.plate[id] = [x, Math.round(y + h * 0.2)];
  }
  const point = (id, [u, v]) => {
    const [x, y, w] = islands[id];
    return [x + (u - 0.5) * w, y + (v - 0.5) * w * SHAPE[id]];
  };
  map.bridges = bridges.map(([name, a, at, b, bt]) => [name, bridgeMatrix(name, point(a, at), point(b, bt))]);
  return map;
}
// Both deck ends of each bridge picture (600 px wide), and its height.
const BRIDGE = {
  rope: [[46, 336], [553, 114], 469], lava: [[51, 315], [552, 90], 452], stone: [[40, 114], [566, 346], 494],
  snow: [[38, 362], [565, 134], 503], crystal: [[36, 343], [568, 111], 449], icerail: [[35, 312], [567, 40], 428],
  rail: [[39, 327], [576, 69], 440], wood: [[49, 364], [565, 131], 506]
};
// Puts the two deck ends exactly on the two points. The picture is mirrored when needed and sheared up or down,
// never rotated, so posts and lamps stay upright.
function bridgeMatrix(name, one, two) {
  const [from, to] = BRIDGE[name];
  const rises = to[1] < from[1]; // the picture's first end is its lower one
  const [p, q] = (one[1] > two[1]) === rises ? [one, two] : [two, one];
  const sx = (q[0] - p[0]) / (to[0] - from[0]);
  const sy = Math.min(0.62, Math.max(0.4, Math.abs(sx)));
  const shear = (q[1] - p[1] - sy * (to[1] - from[1])) / (to[0] - from[0]);
  return [sx, shear, 0, sy, p[0] - sx * from[0], p[1] - shear * from[0] - sy * from[1]];
}
const MAPS2 = {
  portrait: composed([1100, 1956],
    { petarena: [270, 420, 430], sanctuary: [765, 590, 620], apple: [285, 945, 470], blueberry: [805, 1150, 500], crimson: [300, 1455, 480], plum: [780, 1670, 490] },
    [["stone", "petarena", [0.7, 0.68], "sanctuary", [0.2, 0.52]], ["rope", "sanctuary", [0.27, 0.72], "apple", [0.74, 0.38]],
      ["snow", "apple", [0.72, 0.62], "blueberry", [0.2, 0.42]], ["lava", "blueberry", [0.28, 0.66], "crimson", [0.76, 0.36]],
      ["crystal", "crimson", [0.7, 0.66], "plum", [0.2, 0.44]]]),
  landscape: composed([1920, 1080],
    { petarena: [500, 310, 330], sanctuary: [975, 400, 500], apple: [365, 690, 390], blueberry: [1545, 545, 420], crimson: [800, 815, 400], plum: [1285, 825, 400] },
    [["stone", "petarena", [0.78, 0.6], "sanctuary", [0.18, 0.5]], ["snow", "sanctuary", [0.82, 0.58], "blueberry", [0.16, 0.48]],
      ["rope", "sanctuary", [0.18, 0.66], "apple", [0.76, 0.4]], ["lava", "apple", [0.76, 0.66], "crimson", [0.2, 0.45]],
      ["crystal", "crimson", [0.8, 0.55], "plum", [0.2, 0.55]]])
};
// The bridge pictures are drawn along the isometric diagonal, so the Layer 3 islands are placed to keep every
// bridge at that slope. The first crystal bridge continues the ice track already painted on the Crystal Vein.
const MAPS3 = {
  portrait: composed([1100, 1956],
    { hub: [700, 450, 500], crystalvein: [290, 800, 460], deepvault: [830, 1050, 450], goldvein: [290, 1390, 460], metalvein: [810, 1610, 480] },
    [["icerail", "hub", [0.2, 0.68], "crystalvein", [0.52, 0.23]], ["icerail", "crystalvein", [0.93, 0.68], "deepvault", [0.26, 0.38]],
      ["wood", "deepvault", [0.25, 0.72], "goldvein", [0.74, 0.3]], ["rail", "goldvein", [0.85, 0.66], "metalvein", [0.19, 0.39]]]),
  landscape: composed([1920, 1080],
    { hub: [960, 540, 500], crystalvein: [360, 300, 430], deepvault: [1560, 300, 430], goldvein: [360, 810, 430], metalvein: [1560, 810, 430] },
    [["icerail", "crystalvein", [0.92, 0.68], "hub", [0.18, 0.44]], ["rail", "hub", [0.82, 0.44], "deepvault", [0.08, 0.665]],
      ["wood", "hub", [0.18, 0.75], "goldvein", [0.92, 0.53]], ["wood", "hub", [0.82, 0.75], "metalvein", [0.08, 0.52]]])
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

export function initEmpire({ show, play, onSave, onClose }) {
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
    box.querySelectorAll(".em-hit, .em-plate, .em-bubble, .em-isle, .em-bridges").forEach((el) => el.remove());
    // bridges first, so the islands cover their ends
    if (map.bridges) {
      const svg = document.createElementNS(SVG, "svg");
      svg.setAttribute("class", "em-bridges");
      svg.setAttribute("viewBox", `0 0 ${map.size[0]} ${map.size[1]}`);
      for (const [name, matrix] of map.bridges) {
        const picture = document.createElementNS(SVG, "image");
        picture.setAttribute("href", `assets/ui/empire/br_${name}.webp`);
        picture.setAttribute("width", "600");
        picture.setAttribute("height", String(BRIDGE[name][2]));
        picture.setAttribute("transform", `matrix(${matrix.map((n) => n.toFixed(4)).join(" ")})`);
        svg.append(picture);
      }
      box.append(svg);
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
      const building = buildOf(id)?.id === id;
      plate.classList.toggle("building", building);
      plate.classList.toggle("can", !upgradeProblem(ch, id));
      plate.replaceChildren(node("span", "", t(`empire.${id}`)), node("b", "", building ? timeLeft(buildOf(id).until) : `Lv ${e.levels[id]}`));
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

  const buildOf = (id) => ch.empire.builds[layerOf(id)];
  const percent = (x) => `+${Math.round(x * 1000) / 10}%`;

  // The pet collection: locked ones are grey with the hero level that opens them; tapping one opens its page.
  function paintPets(show) {
    const box = $("#em-pets");
    box.hidden = !show;
    if (!show) return;
    if (!box.childElementCount) {
      for (const [colour, names] of Object.entries(PETS)) {
        names.forEach((name, index) => {
          const button = node("button", "em-pet");
          button.type = "button";
          button.dataset.pet = `${colour}_${name}`;
          button.dataset.index = index;
          button.setAttribute("aria-label", t(`pet.${colour}_${name}`));
          const picture = image(`assets/pets/${colour}_${name}.webp`);
          picture.loading = "lazy";
          button.append(picture, node("b"));
          button.addEventListener("click", () => {
            pet = pet === button.dataset.pet ? "" : button.dataset.pet;
            paintPanel();
          });
          box.append(button);
        });
      }
    }
    const open = petsUnlocked(ch.level);
    for (const button of box.children) {
      const index = Number(button.dataset.index);
      const locked = index >= open;
      button.classList.toggle("locked", locked);
      button.classList.toggle("on", button.dataset.pet === pet);
      button.querySelector("b").textContent = locked ? `🔒${petUnlockLevel(index)}` : petLevel(ch, button.dataset.pet);
    }
  }

  function paintPet() {
    const [colour, name] = pet.split("_");
    const problem = feedProblem(ch, pet);
    const level = petLevel(ch, pet);
    const locked = problem === "locked";
    $("#em-name").textContent = t(`pet.${pet}`);
    $("#em-level").textContent = locked ? t("pet.unlock", { n: petUnlockLevel(PETS[colour].indexOf(name)) }) : `Lv ${level} / ${MAX_PET}`;
    $("#em-info").textContent = t("pet.bonus", { fruit: t(`empire.res.${colour}`), n: percent(petBonus(ch, colour)) });
    $("#em-desc").textContent = "";
    $("#em-collect").hidden = true;
    const costs = $("#em-costs");
    costs.hidden = locked || problem === "max";
    if (!costs.hidden) costs.replaceChildren(costChip(colour, petFood(level), ch.empire[colour]), node("span", "em-have", t("pet.have", { n: amount(ch.empire[colour]) })));
    for (const [sel, label] of [["#em-upgrade", "pet.feed"], ["#em-feed10", "pet.feed10"]]) {
      const button = $(sel);
      button.hidden = locked || problem === "max";
      button.disabled = !!problem;
      button.textContent = t(label);
    }
    $("#em-why").textContent = problem === "noFruit" ? t(`empire.problem.no${colour[0].toUpperCase()}${colour.slice(1)}`) : "";
  }

  // ---------- Pet Arena ----------
  function paintArena() {
    const wins = arenaWins(ch);
    $("#em-wins").textContent = petsUnlocked(ch.level) ? t("duel.wins", { n: wins, max: ARENA_WINS, fruit: ARENA_FRUIT }) : t("duel.noPet", { n: petUnlockLevel(0) });
    const champs = $("#em-champs");
    if (!champs.childElementCount) {
      for (const colour of FRUITS) {
        const button = node("button", "em-champ");
        button.type = "button";
        button.dataset.colour = colour;
        button.append(image("", "face"), node("b"), image(ICON[colour], "fruit"));
        button.addEventListener("click", () => startFight(colour));
        champs.append(button);
      }
    }
    for (const button of champs.children) {
      const mine = champion(ch, button.dataset.colour);
      button.hidden = !mine;
      if (!mine) continue;
      const src = `assets/pets/${mine.key}.webp`;
      const face = button.querySelector(".face");
      if (face.getAttribute("src") !== src) face.src = src;
      button.querySelector("b").textContent = `Lv ${mine.level}`;
      button.disabled = busy || wins >= ARENA_WINS;
      button.setAttribute("aria-label", `${t("duel.fight")}: ${t(`pet.${mine.key}`)}`);
    }
    $("#em-result").textContent = wins >= ARENA_WINS ? t("duel.done") : petsUnlocked(ch.level) ? t("duel.pick") : "";
  }

  // The fight itself is played on the same fight screen the hero uses.
  async function startFight(colour) {
    if (busy) return;
    busy = true;
    try {
      const before = snapshot();
      const result = petFight(ch, colour);
      if (!result || !(await save(before))) return;
      const wins = arenaWins(ch);
      await play({
        duel: result,
        title: t("empire.petarena"),
        areaId: "firearena",
        rewards: { icon: ICON[colour], label: `+${ARENA_FRUIT}`, wins: `${wins}/${ARENA_WINS}` }
      });
      show("empire");
      fit();
      clearInterval(clock);
      clock = setInterval(tick, 1000); // it stops itself while another screen is shown
    } finally {
      busy = false;
      paint();
    }
  }

  function paintPanel() {
    const panel = $("#em-panel");
    panel.hidden = !picked;
    if (!picked) return;
    const id = picked;
    const arena = id === "petarena";
    const soon = !arena && !BUILDINGS.includes(id);
    const shown = id === "sanctuary" && pet;
    panel.toggleAttribute("data-soon", soon);
    panel.toggleAttribute("data-zoo", id === "sanctuary");
    panel.toggleAttribute("data-arena", arena);
    $("#em-duel").hidden = !arena;
    const art = shown ? `assets/pets/${pet}.webp` : `assets/ui/empire/${id}.webp`;
    if ($("#em-art").getAttribute("src") !== art) $("#em-art").src = art;
    $("#em-name").textContent = t(`empire.${id}`);
    paintPets(id === "sanctuary");
    $("#em-feed10").hidden = true;
    if (soon) { $("#em-level").textContent = t("city.soon"); return; }
    if (arena) { $("#em-level").textContent = ""; return paintArena(); }
    if (shown) return paintPet();
    const e = ch.empire;
    const level = e.levels[id];
    const problem = upgradeProblem(ch, id);
    const build = buildOf(id);
    const building = build?.id === id;
    const orchard = ORCHARDS.includes(id);
    const maxed = level >= MAX_BUILDING;
    $("#em-level").textContent = maxed ? `Lv ${level} · ${t("smith.max")}` : orchard ? `Lv ${level}` : `Lv ${level} → ${level + 1}`;
    $("#em-desc").textContent = t(`empire.desc.${id}`);

    const kind = PRODUCERS[id];
    const info = $("#em-info");
    const line = (now, next) => `${now}${maxed || orchard ? "" : `  →  ${next}`}`;
    if (kind) {
      const per = kind === "wood" || kind === "stone" ? 1 : 24;
      const rate = (l) => `${amount(Math.round(rateOf(ch, id, l) * per))} ${t(`empire.res.${kind}`)} / ${t(per === 1 ? "empire.hour" : "empire.day")}`;
      info.textContent = line(rate(level), rate(level + 1));
      if (orchard) info.textContent += `\n${t("pet.bonusShort", { n: percent(petBonus(ch, kind)) })}`;
    } else if (id === "vault" || id === "deepvault") {
      const cap = id === "vault" ? capacity : oreCapacity;
      info.textContent = line(`${t("empire.capacity")} ${amount(cap(level))}`, amount(cap(level + 1)));
    } else if (id === "sanctuary") {
      const rate = (l) => amount(Math.round(ratePerHour("apple", l, ch.level) * 24));
      info.textContent = t("empire.zooInfo", { n: line(rate(level), rate(level + 1)) });
    } else info.textContent = t(id === "hub" ? "empire.hubInfo" : "empire.citadelInfo", { n: level });

    const take = $("#em-collect");
    take.hidden = !kind;
    if (kind) {
      const n = ready(ch, id);
      take.disabled = n < 1;
      take.replaceChildren(node("span", "", t("empire.collect")), image(ICON[kind]), node("b", "", amount(n)));
    }

    const costs = $("#em-costs");
    costs.hidden = orchard || maxed || building;
    if (!costs.hidden) {
      const cost = upgradeCost(ch, id);
      costs.replaceChildren(...Object.entries(cost).map(([k, n]) => costChip(k, n, k === "gold" ? ch.gold || 0 : e[k])), node("span", "em-time", `⏳ ${isTestMode() ? "0m" : timeLeft(Date.now() + buildMinutes(level) * 60000)}`));
    }
    const go = $("#em-upgrade");
    go.hidden = orchard;
    go.disabled = !!problem;
    go.textContent = building ? t("empire.building", { time: timeLeft(build.until) }) : t("empire.upgrade");
    $("#em-why").textContent = orchard ? t("empire.problem.zoo") : building || !problem ? "" : t(`empire.problem.${problem}`, { name: build ? t(`empire.${build.id}`) : "" });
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

  async function feed(times) {
    if (busy || !pet) return;
    busy = true;
    try {
      const before = snapshot();
      if (!feedPet(ch, pet, times)) return;
      if (!(await save(before))) return;
      playSound("hit");
      toast(t("pet.levelUp", { name: t(`pet.${pet}`), n: petLevel(ch, pet) }));
    } finally {
      busy = false;
      paint();
    }
  }

  async function upgrade() {
    if (picked === "sanctuary" && pet) return feed(1);
    if (busy || !picked) return;
    busy = true;
    try {
      const before = snapshot();
      const id = picked;
      const problem = startUpgrade(ch, id, Date.now(), isTestMode());
      if (problem) return;
      if (!(await save(before))) return;
      playSound("hit");
      toast(t(buildOf(id) ? "empire.started" : "empire.done", { name: t(`empire.${id}`) }));
    } finally {
      busy = false;
      paint();
    }
  }

  const doneText = (ids) => ids.map((id) => t("empire.done", { name: t(`empire.${id}`) })).join(" · ");

  function tick() {
    if (screen.hidden) { clearInterval(clock); clock = 0; return; }
    if (busy) return;
    const done = settle(ch);
    if (done.length) {
      toast(doneText(done));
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
  $("#em-feed10").addEventListener("click", () => feed(10));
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
      const fresh = !ch.empire?.at?.apple || !ch.empire.levels.sanctuary; // also an empire saved by an older version
      ensureEmpire(ch);
      const done = settle(ch);
      // a new empire starts producing now, so it has to be stored
      if (fresh || done.length) onSave(ch).catch(() => toast(t("error.save")));
      show("empire");
      mode = "";
      paint();
      fit();
      fit(); // the resource bar has its height only after the first painting
      if (done.length) toast(doneText(done));
      clearInterval(clock);
      clock = setInterval(tick, 1000);
    }
  };
}
