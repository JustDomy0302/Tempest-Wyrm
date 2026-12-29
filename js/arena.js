// Arena: three bot opponents near the player's level. Win = gold + XP (limited per day), losing costs nothing.
import { t } from "./i18n.js?v=202612292022";
import { getClass, CLASS_IDS } from "./classes.js?v=202612292022";
import { portraitUrl, RACE_IDS, COLOR_COUNT } from "./races.js?v=202612292022";
import { buildFighter, fighterFromCharacter, makeEnemy } from "./combat.js?v=202612292022";
import { computeStats } from "./stats.js?v=202612292022";
import { addXp } from "./activities.js?v=202612292022";
import { MAX_LEVEL, xpPerStamina, goldPerStamina } from "./economy.js?v=202612292022";

export const ARENA_BOTS = 3;
export const ARENA_DAILY_WINS = 10; // rewarded wins per day
export const ARENA_REFRESH_COST = 10; // Tempest Coin
const REWARD_STAMINA = 20; // a win pays about this much stamina worth of questing
const NAMES = ["Kaelen", "Vesper", "Nyx", "Brannor", "Sylva", "Draven", "Mira", "Thorne", "Ilyra", "Garrick", "Vex", "Orin", "Selka", "Rurik", "Isolde", "Fenric"];
const TITLES = ["the Bold", "Storm", "Shadow", "Ironhide", "Frostborn", "the Grim", "Ashwalker", "the Swift", "Wyrmbane", "the Silent"];

const pick = (rng, list) => list[Math.floor(rng() * list.length)];

// How much stronger than a bare character of the same class and level the player is (gear, stat points).
export function playerStrength(ch) {
  const cls = getClass(ch.classId);
  const mine = fighterFromCharacter(ch, cls, computeStats(ch, cls));
  const bare = buildFighter(ch.classId, ch.level || 1, 0.5);
  return Math.max(0.6, Math.sqrt((mine.maxHp / bare.maxHp) * (mine.damage / bare.damage)));
}

export function makeBot(ch, rng = Math.random) {
  const spread = Math.min(2, (ch.level || 1) - 1); // nobody below level 1, so a new character only meets equals
  const level = Math.min(MAX_LEVEL, (ch.level || 1) + Math.floor(rng() * (2 * spread + 1)) - spread);
  return {
    name: `${pick(rng, NAMES)} ${pick(rng, TITLES)}`,
    classId: pick(rng, CLASS_IDS),
    raceId: pick(rng, RACE_IDS),
    colorIdx: Math.floor(rng() * COLOR_COUNT),
    level,
    power: +(playerStrength(ch) * (0.86 + rng() * 0.2)).toFixed(3),
    weaponNo: 1 + Math.floor(rng() * 12)
  };
}

// A bot whose first name is not already on the board.
export function newBot(ch, others, rng = Math.random) {
  const first = (bot) => bot.name.split(" ")[0];
  let bot = makeBot(ch, rng);
  for (let n = 0; n < 20 && others.some((o) => first(o) === first(bot)); n++) bot = makeBot(ch, rng);
  return bot;
}

const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };

export function ensureArena(ch, rng = Math.random) {
  const a = (ch.arena = ch.arena || {});
  if (a.day !== today()) { a.day = today(); a.wins = 0; }
  if (!Array.isArray(a.bots) || a.bots.length !== ARENA_BOTS) {
    a.bots = [];
    for (let i = 0; i < ARENA_BOTS; i++) a.bots.push(newBot(ch, a.bots, rng));
  }
  return a;
}

export function arenaReward(level) {
  return { xp: Math.max(1, Math.round(REWARD_STAMINA * xpPerStamina(level))), gold: Math.max(1, Math.round(REWARD_STAMINA * goldPerStamina(level))) };
}

const $ = (sel, root = document) => root.querySelector(sel);
const nf = new Intl.NumberFormat("en-US");
const STATS = [["stat_attack", "arena.dmg"], ["stat_stamina", "arena.hp"], ["stat_crit", "arena.crit"], ["stat_critdmg", "arena.critDmg"]];

export function initArena({ show, play, onSave, onClose }) {
  let ch = null;
  let busy = false;
  let toastTimer = 0;

  const toast = (message) => {
    const el = $("#ar-toast");
    el.textContent = message;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 2600);
  };

  const node = (tag, cls, text) => {
    const el = document.createElement(tag);
    el.className = cls;
    if (text !== undefined) el.textContent = text;
    return el;
  };

  function card(bot, i) {
    const el = node("article", "ar-card");
    const inner = node("div", "ar-in");
    const ring = node("div", "ar-ring");
    const img = node("img", "");
    img.src = portraitUrl(bot.classId, bot.raceId, bot.colorIdx);
    img.alt = "";
    ring.append(img);
    const stats = node("dl", "ar-stats");
    const f = makeEnemy(bot.classId, bot.level, bot.power);
    const values = [nf.format(Math.round(f.damage)), nf.format(f.maxHp), `${f.critPct}%`, `${Math.round((f.critMult - 1) * 100)}%`];
    STATS.forEach(([icon, key], k) => {
      const row = node("div", "ar-stat");
      const ic = node("img", "");
      ic.src = `assets/ui/icons/${icon}.webp`;
      ic.alt = "";
      row.append(ic, node("dt", "", `${t(key)}:`), node("dd", "", values[k]));
      stats.append(row);
    });
    const btn = node("button", "ar-fight", t("arena.fight"));
    btn.type = "button";
    btn.addEventListener("click", () => fight(i));
    el.append(inner, ring, node("h3", "ar-name", bot.name), node("p", "ar-sub", t("arena.sub", { cls: t(`class.${bot.classId}`), lvl: bot.level })), stats, btn);
    return el;
  }

  function paint() {
    const a = ensureArena(ch);
    $("#ar-cards").replaceChildren(...a.bots.map(card));
    $("#ar-daily").textContent = t("arena.daily", { n: a.wins, max: ARENA_DAILY_WINS });
    $("#ar-tc").textContent = nf.format(ch.tempestCoins || 0);
  }

  async function save() {
    try { await onSave(ch); } catch { toast(t("error.save")); }
  }

  async function fight(i) {
    if (busy) return;
    busy = true;
    try {
      const a = ensureArena(ch), bot = a.bots[i];
      const paid = a.wins < ARENA_DAILY_WINS;
      const rw = paid ? arenaReward(ch.level || 1) : { xp: 0, gold: 0 };
      const portrait = window.matchMedia("(orientation: portrait)").matches; // same storm background as the menus
      const { won } = await play({
        character: ch,
        title: t("loc.arena").toUpperCase(),
        bgUrl: `assets/backgrounds/bg_storm_${portrait ? "portrait" : "landscape"}.webp`,
        enemy: { name: bot.name, img: portraitUrl(bot.classId, bot.raceId, bot.colorIdx), classId: bot.classId, level: bot.level, power: bot.power, weaponNo: bot.weaponNo },
        rewards: { xp: rw.xp, gold: rw.gold, loot: false }
      });
      show("arena");
      let message = "";
      if (won) {
        if (paid) {
          a.wins += 1;
          ch.gold = (ch.gold || 0) + rw.gold;
          const levels = addXp(ch, rw.xp);
          message = t("arena.won", { gold: nf.format(rw.gold), xp: nf.format(rw.xp) });
          if (levels) message += ` · ${t("dg.levelUp", { level: ch.level })}`;
        } else message = t("arena.limit");
      }
      a.bots[i] = newBot(ch, a.bots); // every fought opponent is replaced
      await save();
      paint();
      if (message) toast(message);
    } finally {
      busy = false;
    }
  }

  $("#ar-refresh").addEventListener("click", async () => {
    if (busy) return;
    if ((ch.tempestCoins || 0) < ARENA_REFRESH_COST) return toast(t("arena.noCoins"));
    busy = true;
    try {
      ch.tempestCoins -= ARENA_REFRESH_COST;
      ensureArena(ch).bots = null;
      paint();
      await save();
    } finally {
      busy = false;
    }
  });
  $("#ar-close").addEventListener("click", () => { if (!busy) onClose(); });

  return {
    open(character) {
      ch = character;
      $("#ar-toast").hidden = true;
      const fresh = !character.arena || !character.arena.bots;
      paint();
      show("arena");
      if (fresh) save();
    }
  };
}
