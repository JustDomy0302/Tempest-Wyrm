import { t } from "./i18n.js?v=202612300954";
import { getClass } from "./classes.js?v=202612300954";
import { dungeonEnemyArt } from "./dungeon_enemies.js?v=202612300954";
import { enemyFor } from "./fight.js?v=202612300954";
import { addXp } from "./activities.js?v=202612300954";
import { xpPerStamina, goldPerStamina } from "./economy.js?v=202612300954";
import { epicLoot, sellPrice, bagHasRoom, bagKind } from "./items.js?v=202612300954";

// Dungeon map: 9 dungeons, climbed from the bottom (frozen gate) to the top (dragon keep).
// Dungeon k (1..9) unlocks at character level 10*k and has MAX_LEVEL levels, each one a fight against ONE enemy.
// A level can be won once: winning moves you up one level; the dungeon is cleared after level 10.
// Rewards: gold + XP every win; levels 5 and 10 always drop an epic item, the other levels 50%.
// Progress lives on the character: ch.dungeons[id] = { level, cleared }.
// p = position on the portrait map, l = on the landscape map (percent of the picture).

export const MAX_LEVEL = 10;
export const BOSS_LEVELS = [5, 10];

const P = (x, y) => [+((x / 1449) * 100).toFixed(2), +((y / 2576) * 100).toFixed(2)];
const L = (x, y) => [+((x / 1344) * 100).toFixed(2), +((y / 756) * 100).toFixed(2)];

// area = which Tavern area picture (and monster colour) the fights use
export const DUNGEONS = [
  { id: "frostgate", color: "blue", area: "snow", p: P(395, 2400), l: L(292, 558) },
  { id: "rimespire", color: "blue", area: "icestorm", p: P(351, 1888), l: L(378, 401) },
  { id: "mossgrave", color: "green", area: "swamp", p: P(988, 2218), l: L(553, 447) },
  { id: "venomfire", color: "green", area: "greenstorm", p: P(1168, 1760), l: L(737, 413) },
  { id: "emberforge", color: "red", area: "lava", p: P(577, 1548), l: L(925, 525) },
  { id: "magmahold", color: "red", area: "firearena", p: P(1050, 1330), l: L(1058, 398) },
  { id: "duskspire", color: "purple", area: "crystals", p: P(510, 1110), l: L(910, 282) },
  { id: "voidgate", color: "purple", area: "vortex", p: P(1075, 854), l: L(752, 250) },
  { id: "stormcrown", color: "blue", area: "castle", p: P(808, 543), l: L(588, 208) }
];
DUNGEONS.forEach((d, i) => { d.unlock = 10 * (i + 1); });

export const epicChance = (level) => (BOSS_LEVELS.includes(level) ? 100 : 50);
// Dungeon enemies crit more than normal ones; it grows with the dungeon and the level, bosses (5, 10) get a bonus.
export const enemyCrit = (index, level) => {
  const boss = BOSS_LEVELS.includes(level);
  return { critPct: Math.min(45, Math.round(5 + 2.5 * index + 1.2 * level + (boss ? 8 : 0))), critDmgPct: Math.min(200, Math.round(100 + 10 + 6 * index + 3 * level + (boss ? 15 : 0))) }; // Crit DMG % counts from the base 100%, cap 200%
};
export const enemyLevel = (index, level) => DUNGEONS[index].unlock + level - 1;
// x2 on top of the old curve: dungeon monsters have double health and double damage.
// Bosses (levels 5 and 10) have far more health and hit much harder than the normal levels (level 10 is the dungeon boss).
// Health and damage both scale with this, so the real difficulty grows roughly with its square.
const NORMAL_POWER = 1.2, BOSS_POWER = { 5: 1.8, 10: 2.1 };
export const enemyPower = (level) => 2 * (0.78 + 0.025 * (level - 1)) * (BOSS_POWER[level] || NORMAL_POWER);

// the monster of a dungeon level: handmade art when it exists (class / weapon still come from the stable seed)
function dungeonEnemy(i, level) {
  const d = DUNGEONS[i], base = enemyFor(d.area, i, `dg-${d.id}-${level}`);
  return { ...base, ...(dungeonEnemyArt(d.id, level) || {}) };
}

// Reward worth about 26..73 stamina of questing (bosses x1.5), paid at the level of the dungeon's enemy.
export function dungeonRewards(charLevel, level) {
  const stamina = (20 + 4 * (level - 1)) * (BOSS_LEVELS.includes(level) ? 1.5 : 1) * 1.3;
  return { xp: Math.max(1, Math.round(stamina * xpPerStamina(charLevel) * 1.5)), gold: Math.max(1, Math.round(stamina * goldPerStamina(charLevel))) };
}

export function dungeonState(ch, index) {
  const saved = (ch && ch.dungeons && ch.dungeons[DUNGEONS[index].id]) || {};
  const cleared = !!saved.cleared;
  const level = cleared ? MAX_LEVEL : Math.min(MAX_LEVEL, Math.max(1, Number(saved.level) || 1));
  const unlocked = !!ch && (ch.level || 1) >= DUNGEONS[index].unlock;
  return { unlocked, level, cleared };
}

const $ = (sel, root = document) => root.querySelector(sel);
const nf = new Intl.NumberFormat("en-US");
const name = (i) => t(`dg.${DUNGEONS[i].id}`);

export function initDungeons({ show, play, onSave, onClose }) {
  let ch = null;
  let current = -1;
  let busy = false;
  let toastTimer = 0;

  const toast = (message) => {
    const el = $("#dg-toast");
    el.textContent = message;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 3200);
  };

  const map = $("#dg-map");
  DUNGEONS.forEach((d, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = `dg-node ${d.color}`;
    b.dataset.i = String(i);
    b.style.setProperty("--px", `${d.p[0]}%`);
    b.style.setProperty("--py", `${d.p[1]}%`);
    b.style.setProperty("--lx", `${d.l[0]}%`);
    b.style.setProperty("--ly", `${d.l[1]}%`);
    b.innerHTML = `<img class="dg-lock" src="assets/dungeons/lock_${d.color}.webp" alt=""><img class="dg-tile" src="assets/dungeons/tile_${d.color}.webp" alt=""><span class="dg-prog"><b></b>/${MAX_LEVEL}</span><span class="dg-check" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4.5 12.8l5 5L19.5 7" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg></span>`;
    map.append(b);
  });

  function paint() {
    DUNGEONS.forEach((d, i) => {
      const b = $(`.dg-node[data-i="${i}"]`);
      const s = dungeonState(ch, i);
      b.classList.toggle("locked", !s.unlocked);
      b.classList.toggle("open", s.unlocked);
      b.classList.toggle("done", s.cleared);
      $("b", b).textContent = String(s.level);
      b.setAttribute("aria-label", `${name(i)}${s.unlocked ? ` ${s.level}/${MAX_LEVEL}` : ""}`);
    });
  }

  function openModal(i) {
    current = i;
    const d = DUNGEONS[i], s = dungeonState(ch, i);
    const modal = $("#dg-modal");
    modal.className = `dg-modal ${d.color}`;
    modal.style.backgroundImage = `url("assets/ui/fight/bg_dg_${d.id}.webp")`;
    $("#dgm-frame").src = `assets/dungeons/modal/frame_${d.color}.webp`;
    modal.style.setProperty("--frame", `url("../assets/dungeons/modal/frame_${d.color}.webp")`);
    modal.style.setProperty("--dgbg", `url("../assets/ui/fight/bg_in_${Math.floor(i / 2) + 1}.webp")`); // inner picture background: one simple scene per dungeon pair (1-2, 3-4, 5-6, 7-8, 9)
    $("#dgm-xi").src = `assets/dungeons/modal/x_${d.color}.webp`;
    modal.style.setProperty("--tile", `url("../assets/dungeons/tile_${d.color}.webp")`);
    $("#dgm-btn").src = `assets/dungeons/modal/btn_${d.color}.webp`;
    $("#dg-m-badge").textContent = `${s.level}/${MAX_LEVEL}`;
    $("#dg-fight").hidden = s.cleared;
    $(".dgm-pic").hidden = s.cleared;
    if (s.cleared) {
      $("#dg-m-title").textContent = name(i);
      $("#dg-m-level").textContent = t("dg.clearedAll");
    } else {
      const base = dungeonEnemy(i, s.level);
      const cls = getClass(base.classId);
      $("#dg-m-title").textContent = base.name;
      $("#dg-m-level").textContent = `${cls ? t(cls.nameKey) + " - " : ""}${t("dg.enemy", { lvl: enemyLevel(i, s.level) })}`;
      $("#dg-m-img").src = base.img;
    }
    modal.hidden = false;
    // long enemy names: shrink the title until it fits on one line
    const ti = $("#dg-m-title");
    ti.style.fontSize = "";
    for (let k = 0; k < 14 && ti.scrollWidth > ti.clientWidth + 1; k++) ti.style.fontSize = `${(parseFloat(getComputedStyle(ti).fontSize) * 0.92).toFixed(2)}px`;
  }

  async function fightLevel() {
    if (busy || current < 0) return;
    const i = current, d = DUNGEONS[i], s = dungeonState(ch, i);
    if (!s.unlocked || s.cleared) return;
    busy = true;
    $("#dg-modal").hidden = true;
    try {
      const rw = dungeonRewards(enemyLevel(i, s.level), s.level);
      const item = Math.random() * 100 < epicChance(s.level) ? epicLoot(ch, d.id) : null; // decided before the fight, so the preview is the real drop
      const base = dungeonEnemy(i, s.level);
      const { won } = await play({
        character: ch,
        title: `${name(i)} ${s.level}/${MAX_LEVEL}`.toUpperCase(),
        areaId: d.area,
        bgUrl: `assets/ui/fight/bg_dg_${d.id}.webp`,
        enemy: { ...base, level: enemyLevel(i, s.level), power: enemyPower(s.level), color: d.color, ...enemyCrit(i, s.level) },
        rewards: { xp: rw.xp, gold: rw.gold, loot: !!item, item }
      });
      show("dungeons");
      if (won) {
        ch.gold = (ch.gold || 0) + rw.gold;
        const levels = addXp(ch, rw.xp);
        const parts = [t("dg.won", { gold: nf.format(rw.gold), xp: nf.format(rw.xp) })];
        if (levels) parts.push(t("dg.levelUp", { level: ch.level }));
        if (item) {
          if (item.epicSet) { ch.epicDrops = ch.epicDrops || {}; (ch.epicDrops[item.epicSet] ||= []).push(item.slot); }
          ch.bag = ch.bag || [];
          if (bagHasRoom(ch, bagKind(item))) { ch.bag.push(item); parts.push(t("dg.loot", { name: item.name })); }
          else { const gold = sellPrice(item); ch.gold += gold; parts.push(t("dg.lootSold", { gold: nf.format(gold) })); }
        }
        ch.dungeons = ch.dungeons || {};
        ch.dungeons[d.id] = s.level >= MAX_LEVEL ? { level: MAX_LEVEL, cleared: true } : { level: s.level + 1, cleared: false };
        try { await onSave(ch); } catch { parts.push(t("error.save")); }
        if (s.level >= MAX_LEVEL) parts.push(t("dg.clearedAll"));
        toast(parts.join(" · "));
      }
      paint();
    } finally {
      busy = false;
    }
  }

  map.addEventListener("click", (event) => {
    const node = event.target.closest(".dg-node");
    if (!node || busy) return;
    const i = Number(node.dataset.i);
    const st = dungeonState(ch, i);
    if (!st.unlocked) toast(t("dg.locked", { name: name(i), lvl: DUNGEONS[i].unlock }));
    else if (st.cleared) toast(t("dg.completed"));
    else openModal(i);
  });
  $("#dg-fight").addEventListener("click", fightLevel);
  $("#dg-cancel").addEventListener("click", () => { $("#dg-modal").hidden = true; });
  $("#dg-close").addEventListener("click", () => onClose());

  return {
    open(character) {
      ch = character;
      $("#dg-modal").hidden = true;
      paint();
      show("dungeons");
    }
  };
}
