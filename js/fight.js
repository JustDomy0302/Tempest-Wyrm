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

let showFn = () => {};

const statsHtml = (f) => [t("fight.att", { v: nf.format(f.damage) }), t("fight.crit", { v: f.critPct }), t("fight.critdmg", { v: Math.round((f.critMult - 1) * 100) })].map((x) => `<div>${x}</div>`).join("");

function setHp(side, hp, max) {
  const ring = $(side === "a" ? "#ring-a" : "#ring-b");
  $(".ring-hp i", ring).style.width = `${Math.max(0, (hp / max) * 100)}%`;
  $(".ring-hp b", ring).textContent = `${Math.max(0, hp)}/${max}`;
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

  $("#fight-bg").style.backgroundImage = `url("${opts.bg}")`;
  $("#fight-title").textContent = opts.title;
  $("#fight-img-a").src = portraitUrl(ch.classId, ch.raceId, ch.colorIdx);
  $("#fight-img-b").src = opts.enemy.img;
  $("#fstats-a").innerHTML = statsHtml(me);
  $("#fstats-b").innerHTML = statsHtml(foe);
  for (const r of ["#ring-a", "#ring-b"]) $(r).classList.remove("dead");
  $("#fight-result").hidden = true;
  $("#fight-rewards").hidden = true;
  $("#fight-proj").hidden = true;
  const btn = $("#fight-btn");
  btn.hidden = false; btn.disabled = false; btn.textContent = t("fight.skip");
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
    $("#fight-result-text").textContent = t(won ? "fight.win" : "fight.lose");
    const rw = opts.rewards;
    const panel = $("#fight-rewards");
    if (won) {
      const cell = (inner, n) => `<div class="rw">${inner}${n ? `<span>${n}</span>` : ""}</div>`;
      $("#rw-base").innerHTML = cell('<img src="assets/ui/icons/coin_gold.webp" alt="">', `+${nf.format(rw.gold)}`) + cell("★", "").replace('class="rw"', 'class="rw xp"').replace("</div>", `<span>+${nf.format(rw.xp)} XP</span></div>`);
      $("#rw-bonus").innerHTML = rw.loot ? cell('<img src="assets/ui/icons/loc_weapon.webp" alt="">', "+1") : "";
      $("#rw-bonus").hidden = $("#rw-bonus-t").hidden = !rw.loot;
      panel.hidden = false;
    }
    btn.hidden = false; btn.textContent = t(won ? "fight.claim" : "fight.close");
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
    const orig = btn.onclick;
    btn.onclick = () => { if (!ended) return orig(); btn.onclick = null; resolve(); };
  });
  return { won };
}

export function initFight({ show }) {
  showFn = show;
  return { play };
}

// Placeholder enemy faces until the real monster art arrives: assets/enemies/<id>.webp if it exists.
export function enemyFor(id, fallbackSeed = 0) {
  const classId = CLASS_IDS[(fallbackSeed + 1) % CLASS_IDS.length];
  const race = RACES[(fallbackSeed * 3 + 2) % RACES.length];
  return { classId, img: portraitUrl(classId, race.id, 1) };
}
