// Fight screen: plays a fight from js/combat.js as an animation (rings, HP bars, floating numbers,
// projectiles), with SKIP, then the WIN / DEFEAT result and the REWARDS panel. The background is the
// area the player travelled to.
import { pickEnemy, pickFightClass, enemyImg } from "./enemies.js?v=202701021544";
import { t } from "./i18n.js?v=202701021544";
import { fight, fighterFromCharacter, makeEnemy } from "./combat.js?v=202701021544";
import { getClass, CLASS_IDS } from "./classes.js?v=202701021544";
import { computeStats } from "./stats.js?v=202701021544";
import { portraitUrl, RACES } from "./races.js?v=202701021544";
import { projectileFor } from "./items.js?v=202701021544";

import { playSound } from "./audio.js?v=202701021544";

const $ = (sel, root = document) => root.querySelector(sel);
const nf = new Intl.NumberFormat("en-US");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const STEP = 450;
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

// ---- weapons: the fighter's own weapon picture sits in front of the ring; melee swings it, ranged raises it and fires from its tip ----
const wpnEl = (side) => $(side === "a" ? "#wpn-a" : "#wpn-b");
const weaponKey = (classId, n = 0) => (classId === "warrior" ? "warrior_weapon_" + String(n || 1).padStart(2, "0") : classId + "_weapon_" + (n > 1 ? String(n).padStart(2, "0") : "start"));
const wpnKeys = { a: "", b: "" }; // art key of each side's current weapon (decides the projectile)

function placeWeapon(side, key) {
  wpnKeys[side] = key;
  const art = `assets/items/${key}.webp`;
  const ring = $(side === "a" ? "#ring-a" : "#ring-b"), box = $("#fight").getBoundingClientRect(), r = ring.getBoundingClientRect();
  const w = r.width * 0.47, el = wpnEl(side); // weapon picture size (25% smaller than before)
  el.style.width = el.style.height = `${w}px`;
  el.style.left = `${(side === "a" ? r.right - box.left - w * 0.8 : r.left - box.left - w * 0.2)}px`;
  el.style.top = `${r.bottom - box.top - w * 1.2}px`;
  el.style.transformOrigin = side === "a" ? "18% 85%" : "82% 85%";
  $("img", el).src = art;
  el.classList.remove("dead");
  el.style.opacity = 0;
  el.hidden = false;
}

const center = (r, box) => [r.left - box.left + r.width / 2, r.top - box.top + r.height / 2];

function impact(side, crit) {
  const box = $(".floaters", $(side === "a" ? "#ring-a" : "#ring-b"));
  const el = document.createElement("i");
  el.className = `impact${crit ? " crit" : ""}`;
  box.append(el);
  setTimeout(() => el.remove(), 450);
}

// Melee: wind up, cut through to the opponent, return. Resolves at the moment of the hit; the rest plays out in the background.
async function swing(side, fast) {
  const el = wpnEl(side), dir = side === "a" ? 1 : -1, box = $("#fight").getBoundingClientRect();
  const me = el.getBoundingClientRect(), tr = $(side === "a" ? "#ring-b" : "#ring-a").getBoundingClientRect();
  const dx = (tr.left + tr.width / 2) - (me.left + me.width / 2), dy = (tr.top + tr.height * 0.45) - (me.top + me.height / 2);
  if (fast) return;
  const DUR = 700;
  el.style.opacity = 1;
  setTimeout(() => { el.style.opacity = 0; }, DUR);
  // overhead slash: lift the weapon high behind the head, swing it over in an arc and bring it down on the enemy
  const up = me.height * 0.9;
  el.animate([
    { transform: "translate(0,0) rotate(0deg) scale(1)", offset: 0 },
    { transform: `translate(${-10 * dir}px,${-up * 0.8}px) rotate(${-105 * dir}deg) scale(1.05)`, offset: 0.24, easing: "ease-in-out" },
    { transform: `translate(${dx * 0.4}px,${-up * 0.95 + dy * 0.25}px) rotate(${-35 * dir}deg) scale(1.1)`, offset: 0.4, easing: "ease-in" },
    { transform: `translate(${dx * 0.85}px,${dy * 0.85}px) rotate(${70 * dir}deg) scale(1.15)`, offset: 0.55 },
    { transform: `translate(${dx * 0.85}px,${dy * 0.85}px) rotate(${70 * dir}deg) scale(1.15)`, offset: 0.65 },
    { transform: "translate(0,0) rotate(0deg) scale(1)", offset: 1 }
  ], { duration: DUR, easing: "ease-out" });
  await wait(DUR * 0.55);
}

// Ranged: raise / draw the weapon, then fire the projectile from its tip.
async function shoot(side, classId, fast, art) {
  const el = wpnEl(side), dir = side === "a" ? 1 : -1;
  const box = $("#fight").getBoundingClientRect(), proj = $("#fight-proj");
  const wr = el.getBoundingClientRect(), tr = $(side === "a" ? "#ring-b" : "#ring-a").getBoundingClientRect();
  if (!fast) {
    el.style.opacity = 1;
    const bow = classId === "hunter";
    el.animate(bow ? [
      { transform: "translate(0,0) scale(1)" },
      { transform: `translate(${-12 * dir}px,4px) rotate(${-6 * dir}deg) scale(1.08)`, offset: 0.6 },
      { transform: `translate(${8 * dir}px,-2px) scale(1.04)`, offset: 0.78 },
      { transform: "translate(0,0) scale(1)" }
    ] : [
      { transform: "translate(0,0) rotate(0deg)" },
      { transform: `translate(${-6 * dir}px,-12px) rotate(${-24 * dir}deg) scale(1.1)`, offset: 0.55, filter: "drop-shadow(0 0 14px #9fffb0) brightness(1.4)" },
      { transform: `translate(${10 * dir}px,-4px) rotate(${14 * dir}deg) scale(1.08)`, offset: 0.78, filter: "drop-shadow(0 0 18px #9fffb0) brightness(1.7)" },
      { transform: "translate(0,0) rotate(0deg)" }
    ], { duration: 640, easing: "ease-in-out" });
    await wait(130);          // fade in
    await wait(380);          // draw / raise
    setTimeout(() => { el.style.opacity = 0; }, 380); // fired -> the weapon stays a moment, then vanishes
  }
  const x0 = wr.left - box.left + wr.width * (0.5 + 0.28 * dir) - 32, y0 = wr.top - box.top + wr.height * 0.25 - 32;
  const [tx, ty] = center(tr, box), x1 = tx - 32, y1 = ty - 32;
  const ang = Math.atan2(y1 - y0, x1 - x0) * 180 / Math.PI;
  const img = $("img", proj);
  img.src = `assets/projectiles/${projectileFor(wpnKeys[side], classId)}.webp`;
  img.onerror = () => { proj.hidden = true; };
  img.style.transform = `rotate(${ang + 45}deg)`; // the pictures point to the upper right
  proj.style.transition = "none"; proj.style.left = `${x0}px`; proj.style.top = `${y0}px`; proj.hidden = false;
  void proj.offsetWidth;
  proj.style.transition = ""; proj.style.left = `${x1}px`; proj.style.top = `${y1}px`;
  await wait(fast ? 0 : 330);
  proj.hidden = true;
}

// opts: { character, title, bg, enemy: { name, img, classId }, rewards: { xp, gold, loot } }  ->  Promise<{ won }>
// A fight that is already decided (the Pet Arena) passes duel: { me, foe, log, won, color } instead of character
// and enemy; me / foe are { img, classId, maxHp, damage, critPct, critMult } and rewards: { icon, label, wins }.
async function play(opts) {
  const duel = opts.duel;
  const ch = opts.character, cls = duel ? null : getClass(ch.classId);
  const me = duel ? duel.me : fighterFromCharacter(ch, cls, computeStats(ch, cls));
  const foe = duel ? duel.foe : makeEnemy(opts.enemy.classId, opts.enemy.level ?? ch.level, opts.enemy.power ?? 0.75);
  if (opts.enemy?.critPct != null) foe.critPct = opts.enemy.critPct;       // dungeon enemies hit critically more often / harder
  if (opts.enemy?.critDmgPct != null) foe.critMult = 1 + opts.enemy.critDmgPct / 100;
  const log = duel ? duel.log : [];
  const res = duel ? duel.log[duel.log.length - 1] : fight(me, foe, Math.random, log);
  const won = duel ? duel.won : res.winner === "a";

  // Background: the area's own picture (assets/ui/fight/bg_<areaId>.webp) if it exists, else the default one.
  const bgs = [opts.bgUrl ? `url("${opts.bgUrl}")` : null, AREA_BGS.has(opts.areaId) ? `url("assets/ui/fight/bg_${opts.areaId}.webp")` : null, 'url("assets/ui/fight/bg_default.webp")'].filter(Boolean);
  $("#fight-bg").style.backgroundImage = bgs.join(", ");
  $("#fight-title").textContent = opts.title;
  $("#fight-titlebar").hidden = false;
  $("#fight-center").classList.remove("won");
  $("#fight").classList.toggle("pets", !!duel);
  $("#fight-img-a").src = duel ? me.img : portraitUrl(ch.classId, ch.raceId, ch.colorIdx);
  $("#fight-img-b").src = duel ? foe.img : opts.enemy.img;
  { const m = /enemies\/([a-z]+)_/.exec(opts.enemy?.img || ""); $("#ring-b").dataset.color = duel?.color || opts.enemy?.color || (m ? m[1] : "blue"); } // portrait backdrop follows the enemy colour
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
  const myArt = duel ? weaponKey(me.classId, 0) : ch.equipped?.weapon?.art || weaponKey(ch.classId, 0);
  const foeArt = weaponKey(foe.classId, duel ? 0 : opts.enemy.weaponNo || 0);
  requestAnimationFrame(() => { placeWeapon("a", myArt); placeWeapon("b", foeArt); });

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
    wpnEl("a").style.opacity = 0; wpnEl("b").style.opacity = 0;
    const r = $("#fight-result"); r.hidden = false; r.classList.toggle("lose", !won);
    $("#fight-titlebar").hidden = true;
    playSound(won ? "win" : "lose");
    $("#fight-result-text").textContent = t(won ? "fight.win" : "fight.lose");
    const rw = opts.rewards;
    const panel = $("#fight-rewards");
    const slot = (el, icon, label) => { el.innerHTML = icon ? `<img src="${icon}" alt=""><span>${label}</span>` : ""; };
    if (won && duel) {
      slot($("#rw-gold"), rw.icon, rw.label);
      slot($("#rw-xp"), me.img, rw.wins);
      panel.classList.add("nb");
      $(".rw-bg", panel).src = "assets/ui/fight/rewards_nobonus.webp";
      panel.hidden = false;
      $("#fight-center").classList.add("won");
      btn.hidden = true;
    } else if (won) {
      slot($("#rw-gold"), "assets/ui/fight/icon_gold.webp", `+${nf.format(rw.gold)}`);
      slot($("#rw-xp"), "assets/ui/fight/icon_xp.webp", `+${nf.format(rw.xp)} XP`);
      panel.classList.toggle("nb", !rw.loot);
      $(".rw-bg", panel).src = rw.loot ? "assets/ui/fight/rewards_baked.webp" : "assets/ui/fight/rewards_nobonus.webp";
      slot($("#rw-b1"), null);
      slot($("#rw-b2"), null);
      if (rw.loot) lootPreview($("#rw-b2"), rw.item, ch.classId);
      panel.hidden = false;
      $("#fight-center").classList.add("won");
      btn.hidden = true;
    } else { btnText.textContent = t("fight.close"); }
  };
  btn.onclick = () => { if (!ended) { skipped = true; finish(); } };

  (async () => {
    await wait(600);
    for (const e of log) {
      if (skipped || ended) return;
      const side = e.side, ring = $(side === "a" ? "#ring-a" : "#ring-b"), other = side === "a" ? "b" : "a", otherRing = $(other === "a" ? "#ring-a" : "#ring-b");
      if (e.type === "dot") {
        floater(e.side, `-${e.dmg}`, "");
        playSound("dot");
        setHp(e.side, e.hp, e.side === "a" ? me.maxHp : foe.maxHp);
      } else {
        const f = side === "a" ? me : foe;
        playSound(f.classId === "warrior" ? "swing" : f.classId === "hunter" ? "bow" : "magic");
        if (f.classId === "warrior") await swing(side, false); else await shoot(side, f.classId, false);
        if (skipped) return;
        if (e.type === "dodge") { anim(otherRing, "dodge"); floater(other, t("fight.dodge"), "dodge"); playSound("dodge"); }
        else {
          anim(otherRing, "hit");
          impact(other, e.crit);
          playSound(e.crit ? "crit" : "hit");
          floater(other, `-${nf.format(e.dmg)}`, e.crit ? "crit" : "");
          if (e.heal) { floater(side, `+${nf.format(e.heal)}`, "heal"); playSound("heal"); }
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

// Loot preview: the picture of the item that will really land in the bag (same art lookup as the inventory).
let _artSet = null;
const artSet = () => (_artSet ||= fetch("assets/items/index.json").then((r) => (r.ok ? r.json() : [])).then((a) => new Set(a)).catch(() => new Set()));
const LOOT_GLYPH = { weapon: "⚔", helmet: "⛑", chestplate: "🛡", shoulders: "◭", gloves: "✋", belt: "➰", pants: "▥", boots: "👢" };
async function lootPreview(el, item, classId) {
  const slotName = item ? item.slot : "weapon";
  const key = item ? item.art || `${item.classId}_${item.slot}` : `${classId}_weapon`;
  const have = await artSet();
  el.innerHTML = have.has(key) ? `<img src="assets/items/${key}.webp" alt=""><span>+1</span>` : `<span style="font-size:1.6em">${LOOT_GLYPH[slotName] || "✦"}</span><span>+1</span>`;
}

// Quest enemy: a monster from the catalog (js/enemies.js), fight style (class) random but stable per seed.
export function enemyFor(id, fallbackSeed = 0, seed = null) {
  const key = seed ?? `${id}${fallbackSeed}`;
  const e = pickEnemy(key, id), classId = pickFightClass(key, CLASS_IDS);
  return { classId, img: enemyImg(e), name: e.name, weaponNo: 1 + (hashNo(key) % 12) };
}
const hashNo = (s) => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
