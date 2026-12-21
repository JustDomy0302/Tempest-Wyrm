// Fight screen: plays a fight from js/combat.js as an animation (rings, HP bars, floating numbers,
// projectiles), with SKIP, then the WIN / DEFEAT result and the REWARDS panel. The background is the
// area the player travelled to.
import { t } from "./i18n.js";
import { fight, fighterFromCharacter, makeEnemy } from "./combat.js";
import { getClass, CLASS_IDS } from "./classes.js";
import { computeStats } from "./stats.js";
import { portraitUrl, RACES } from "./races.js";

const $ = (sel, root = document) => root.querySelector(sel);
const nf = new Intl.NumberFormat("en-US");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const STEP = 750;
const AREA_BGS = new Set(["desert", "snow", "bamboo", "crystalcave", "autumn", "seacave", "geyser", "jungle", "fireice", "quarry", "icestorm", "lava", "castle", "firearena", "greenlava", "swamp", "greenstorm", "vortex", "canyon", "crystals"]); // area ids that have their own assets/ui/fight/bg_<id>.webp

let showFn = () => {};

const statsHtml = (f) => [t("fight.att", { v: nf.format(f.damage) }), t("fight.crit", { v: f.critPct }), t("fight.critdmg", { v: Math.round((f.critMult - 1) * 100) })].map((x) => `<div>${x}</div>`).join("");

const ARC_L = 20.56, ARC_R = 79.09; // where the blue arc starts / ends inside the ring picture (percent of its width)
function setHp(side, hp, max) {
  const ring = $(side === "a" ? "#ring-a" : "#ring-b");
  const p = Math.max(0, Math.min(1, hp / max));
  ring.style.setProperty("--r", `${(100 - (ARC_L + p * (ARC_R - ARC_L))).toFixed(2)}%`);
  $(".ring-text", ring).textContent = `${Math.max(0, hp)}/${max}`;
}

function floater(side, text, cls = "") {
  const box = $(".floaters", $(side === "a" ? "#ring-a" : "#ring-b"));
  const el = document.createElement("span");
  el.className = `floater ${cls}`;
  el.textContent = text;
  box.append(el);
  setTimeout(() => el.remove(), 1000);
}

function anim(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); setTimeout(() => el.classList.remove(cls), 400); }

async function shoot(fromSide, classId, fast) {
  const ringA = $("#ring-a"), ringB = $("#ring-b"), proj = $("#fight-proj"), box = $("#fight").getBoundingClientRect();
  const from = (fromSide === "a" ? ringA : ringB).getBoundingClientRect(), to = (fromSide === "a" ? ringB : ringA).getBoundingClientRect();
  const c = (r) => [r.left - box.left + r.width / 2 - 32, r.top - box.top + r.height / 2 - 32];
  const [x0, y0] = c(from), [x1, y1] = c(to);
  const img = $("img", proj);
  img.src = `assets/projectiles/${classId}.webp`;
  img.onerror = () => { proj.hidden = true; };
  img.style.transform = `rotate(${x1 > x0 ? 0 : 180}deg)`;
  proj.style.transition = "none"; proj.style.left = `${x0}px`; proj.style.top = `${y0}px`; proj.hidden = false;
  void proj.offsetWidth;
  proj.style.transition = ""; proj.style.left = `${x1}px`; proj.style.top = `${y1}px`;
  await wait(fast ? 0 : 330);
  proj.hidden = true;
}

// opts: { character, title, bg, enemy: { name, img, classId }, rewards: { xp, gold, loot } }  ->  Promise<{ won }>
async function play(opts) {
  const ch = opts.character, cls = getClass(ch.classId);
  const me = fighterFromCharacter(ch, cls, computeStats(ch, cls));
  const foe = makeEnemy(opts.enemy.classId, ch.level, opts.enemy.power ?? 0.75);
  const log = [];
  const res = fight(me, foe, Math.random, log);
  const won = res.winner === "a";

  // Background: the area's own picture (assets/ui/fight/bg_<areaId>.webp) if it exists, else the default one.
  const bgs = [AREA_BGS.has(opts.areaId) ? `url("assets/ui/fight/bg_${opts.areaId}.webp")` : null, 'url("assets/ui/fight/bg_default.webp")'].filter(Boolean);
  $("#fight-bg").style.backgroundImage = bgs.join(", ");
  $("#fight-title").textContent = opts.title;
  $("#fight-titlebar").hidden = false;
  $("#fight-center").classList.remove("won");
  $("#fight-img-a").src = portraitUrl(ch.classId, ch.raceId, ch.colorIdx);
  $("#fight-img-b").src = opts.enemy.img;
  $("#fstats-a").innerHTML = statsHtml(me);
  $("#fstats-b").innerHTML = statsHtml(foe);
  for (const r of ["#ring-a", "#ring-b"]) $(r).classList.remove("dead");
  $("#fight-result").hidden = true;
  $("#fight-rewards").hidden = true;
  $("#fight-proj").hidden = true;
  const btn = $("#fight-btn"), btnText = $("span", btn), claim = $("#fight-claim");
  btn.hidden = false; btn.disabled = false; btnText.textContent = t("fight.skip");
  claim.setAttribute("aria-label", t("fight.claim"));
  setHp("a", me.maxHp, me.maxHp); setHp("b", foe.maxHp, foe.maxHp);
  showFn("fight");

  let skipped = false, ended = false;
  const finish = async () => {
    if (ended) return;
    ended = true;
    const lastA = log.length ? [...log].reverse().find((e) => e.hpA !== undefined) : null;
    setHp("a", Math.max(0, lastA ? lastA.hpA : me.maxHp), me.maxHp);
    setHp("b", Math.max(0, lastA ? lastA.hpB : foe.maxHp), foe.maxHp);
    if (res.hpA <= 0) setHp("a", 0, me.maxHp);
    if (res.hpB <= 0) setHp("b", 0, foe.maxHp);
    $(won ? "#ring-b" : "#ring-a").classList.add("dead");
    const r = $("#fight-result"); r.hidden = false; r.classList.toggle("lose", !won);
    $("#fight-titlebar").hidden = true;
    $("#fight-result-text").textContent = t(won ? "fight.win" : "fight.lose");
    const rw = opts.rewards;
    const panel = $("#fight-rewards");
    const slot = (el, icon, label) => { el.innerHTML = icon ? `<img src="${icon}" alt=""><span>${label}</span>` : ""; };
    if (won) {
      slot($("#rw-gold"), "assets/ui/fight/icon_gold.webp", `+${nf.format(rw.gold)}`);
      slot($("#rw-xp"), "assets/ui/fight/icon_xp.webp", `+${nf.format(rw.xp)} XP`);
      panel.classList.toggle("nb", !rw.loot);
      $(".rw-bg", panel).src = rw.loot ? "assets/ui/fight/rewards_baked.webp" : "assets/ui/fight/rewards_nobonus.webp";
      slot($("#rw-b1"), null);
      slot($("#rw-b2"), rw.loot ? lootIcon(ch.classId) : null, "+1");
      panel.hidden = false;
      $("#fight-center").classList.add("won");
      btn.hidden = true;
    } else { btnText.textContent = t("fight.close"); }
  };
  btn.onclick = () => { if (!ended) { skipped = true; finish(); } };

  const projOk = ch.classId !== "warrior";
  (async () => {
    await wait(600);
    for (const e of log) {
      if (skipped || ended) return;
      const side = e.side, ring = $(side === "a" ? "#ring-a" : "#ring-b"), other = side === "a" ? "b" : "a", otherRing = $(other === "a" ? "#ring-a" : "#ring-b");
      if (e.type === "dot") {
        floater(e.side, `-${e.dmg}`, "");
        setHp(e.side, e.hp, e.side === "a" ? me.maxHp : foe.maxHp);
      } else {
        anim(ring, side === "a" ? "lunge-r" : "lunge-l");
        const f = side === "a" ? me : foe;
        if (e.type === "hit" && f.classId !== "warrior") await shoot(side, f.classId, false); else await wait(200);
        if (skipped) return;
        if (e.type === "dodge") floater(other, t("fight.dodge"), "dodge");
        else {
          anim(otherRing, "hit");
          floater(other, `-${nf.format(e.dmg)}`, e.crit ? "crit" : "");
          if (e.heal) floater(side, `+${nf.format(e.heal)}`, "heal");
        }
        setHp("a", e.hpA, me.maxHp); setHp("b", e.hpB, foe.maxHp);
      }
      await wait(STEP);
    }
    if (!skipped) await finish();
  })();

  await new Promise((resolve) => {
    btn.onclick = () => { if (!ended) { skipped = true; finish(); } else resolve(); };
    claim.onclick = () => { if (ended) resolve(); };
  });
  btn.onclick = claim.onclick = null;
  return { won };
}

export function initFight({ show }) {
  showFn = show;
  return { play };
}

// Loot preview icon: a random weapon picture of the player's class (the real drop is rolled when claiming).
function lootIcon(classId) {
  const n = 1 + Math.floor(Math.random() * 12), nn = String(n).padStart(2, "0");
  return `assets/items/${classId}_weapon_${classId === "warrior" ? nn : n === 1 ? "start" : nn}.webp`;
}

// Placeholder enemy faces until the real monster art arrives: assets/enemies/<id>.webp if it exists.
export function enemyFor(id, fallbackSeed = 0) {
  const classId = CLASS_IDS[(fallbackSeed + 1) % CLASS_IDS.length];
  const race = RACES[(fallbackSeed * 3 + 2) % RACES.length];
  return { classId, img: portraitUrl(classId, race.id, 1) };
}
