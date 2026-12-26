// Town Guard and Tavern & Quests screens.
import { isTestMode } from "./settings.js?v=202612261514";
import { t } from "./i18n.js?v=202612261514";
import {
  GUARD_POSTS, QUEST_AREAS, ensureQuestBoard, makeQuestBoard, MIN_HOURS, MAX_HOURS, STAMINA_MAX, STAMINA_REFILL_COST,
  guardRates, questRewards, questMinutes, cancelGuard, ensureActivityState, staminaNow, refillStamina,
  startGuard, startQuest, claimActivity, isFinished, timeLeft, formatDuration
} from "./activities.js?v=202612261514";
import { initFight, enemyFor } from "./fight.js?v=202612261514";
import { lootItem } from "./items.js?v=202612261514";

const $ = (selector, root = document) => root.querySelector(selector);
const nf = new Intl.NumberFormat("en-US");

let ch = null;
let saveFn = async () => {};
let toTown = () => {};
let showFn = () => {};
let fightApi = null;
let screen = "guard"; // "guard" | "tavern"
let post = GUARD_POSTS[1].id;
let quest = null; // id of the selected quest on the board
let ticker = 0;
let toastTimer = 0;

function say(text) {
  for (const el of document.querySelectorAll(".act-toast")) { el.textContent = text; el.hidden = false; }
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { for (const el of document.querySelectorAll(".act-toast")) el.hidden = true; }, 2600);
}

const rateBadge = (text) => { const s = document.createElement("span"); s.className = "chip"; s.textContent = text; return s; };

function card(selected, art, onPick) {
  const el = document.createElement("button");
  el.type = "button";
  el.className = `act-card${selected ? " selected" : ""}`;
  const img = document.createElement("img");
  img.src = art;
  img.alt = "";
  const body = document.createElement("div");
  body.className = "body";
  el.append(img, body);
  el.addEventListener("click", onPick);
  return { el, body };
}

function paintMoney() {
  for (const el of document.querySelectorAll(".js-gold")) el.textContent = nf.format(ch.gold || 0);
  for (const el of document.querySelectorAll(".js-tempest")) el.textContent = nf.format(ch.tempestCoins || 0);
}

// Shared status line + action button logic for both screens.
function paintStatus() {
  const now = Date.now();
  const act = ch.activity;
  const isGuard = screen === "guard";
  const status = $(isGuard ? "#guard-status" : "#tavern-status");
  const action = $(isGuard ? "#guard-action" : "#tavern-action");
  let text = t(isGuard ? "act.guardReady" : "act.questReady");
  let label = t(isGuard ? "act.startGuard" : "act.startQuest");
  let disabled = false;
  if (act) {
    if (isFinished(ch, now)) {
      text = t("act.done");
      label = t("act.claim");
    } else {
      text = t(act.type === "guard" ? "act.guarding" : "act.questing", { time: formatDuration(timeLeft(ch, now)) }) + ` (${act.name})`;
      label = isGuard ? t("act.cancelGuard") : t("act.startQuest");
      disabled = !isGuard;
    }
  } else if (!isGuard) {
    const q = ensureQuestBoard(ch).find((x) => x.id === quest);
    disabled = !q || staminaNow(ch, now) < q.cost;
  }
  status.textContent = text;
  action.textContent = label;
  action.disabled = disabled;
}

function paintGuard() {
  const hours = Number($("#guard-hours").value);
  const list = $("#guard-list");
  list.replaceChildren();
  for (const p of GUARD_POSTS) {
    const r = guardRates(p, ch.level);
    const { el, body } = card(p.id === post, p.art, () => { post = p.id; paintGuard(); });
    const name = document.createElement("strong");
    name.textContent = p.name;
    body.append(name, rateBadge(t("act.perHourXp", { value: nf.format(r.xp) })), rateBadge(t("act.perHourGold", { value: nf.format(r.gold) })));
    list.append(el);
  }
  const rate = guardRates(GUARD_POSTS.find((p) => p.id === post), ch.level);
  $("#guard-hours-out").textContent = `${hours}H`;
  $("#guard-slider").style.setProperty("--p", String((hours - MIN_HOURS) / (MAX_HOURS - MIN_HOURS)));
  $("#guard-total").innerHTML = `${t("act.rewardTotalLabel")} <b class="xp">${nf.format(rate.xp * hours)} XP</b> <img src="assets/ui/icons/coin_gold.webp" alt=""> <b class="gold">${t("act.gold", { value: nf.format(rate.gold * hours) })}</b>`;
  paintMoney();
  paintStatus();
}

function paintTavern() {
  const now = Date.now();
  const cur = staminaNow(ch, now);
  const bar = $("#tavern-bar");
  bar.style.setProperty("--p", `${Math.round((cur / STAMINA_MAX) * 100)}%`);
  $(".bar-text", bar).textContent = `${cur} / ${STAMINA_MAX}`;
  $("#tavern-refill-cost").textContent = STAMINA_REFILL_COST;
  const list = $("#quest-list");
  list.replaceChildren();
  const board = ensureQuestBoard(ch);
  if (!board.some((x) => x.id === quest)) quest = board[0].id;
  for (const q of board) {
    const rw = questRewards(q, ch.level);
    const { el, body } = card(q.id === quest, q.art, () => { quest = q.id; paintTavern(); });
    const name = document.createElement("strong");
    name.textContent = q.name;
    const line = document.createElement("span");
    line.className = "reward";
    line.textContent = `${t("act.gold", { value: nf.format(rw.gold) })}  |  ${nf.format(rw.xp)} XP`;
    const odds = document.createElement("small");
    odds.textContent = t("act.lootOdds", { pct: q.lootPct });
    const dur = document.createElement("small");
    dur.textContent = `${t("act.duration", { time: `${questMinutes(q)}m` })}  ·  ${t("act.cost", { value: q.cost })}`;
    body.append(name, line, odds, dur);
    list.append(el);
  }
  paintMoney();
  paintStatus();
}

const paint = () => (screen === "guard" ? paintGuard() : paintTavern());

async function persist() {
  try { await saveFn(ch); } catch { say(t("error.save")); }
}

async function onAction() {
  const now = Date.now();
  if (ch.activity && !isFinished(ch, now)) {
    if (ch.activity.type !== "guard" || !confirm(t("act.cancelAsk"))) return;
    cancelGuard(ch);
    await persist();
    return paint();
  }
  if (ch.activity) {
    if (ch.activity.type === "quest") {
      const act = ch.activity;
      if (act.loot && !act.item) act.item = lootItem(ch); // decided before the fight, so the preview and the real drop are the same item
      const areaIdx = Math.max(0, QUEST_AREAS.findIndex((a) => a.area === act.area));
      const { won } = await fightApi.play({
        character: ch, title: act.name.toUpperCase(), areaId: act.area,
        enemy: enemyFor(act.area, areaIdx, act.id),
        rewards: { xp: act.xp, gold: act.gold, loot: act.loot, item: act.item || null }
      });
      showFn("tavern");
      if (!won) { ch.activity = null; ch.questBoard = makeQuestBoard(); await persist(); say(t("fight.noRewards")); return paint(); }
    }
    const result = claimActivity(ch, now);
    if (!result) return;
    await persist();
    const parts = [t("act.got", { xp: nf.format(result.xp), gold: nf.format(result.gold) })];
    if (result.levels) parts.push(t("act.levelUp", { level: ch.level }));
    if (result.item) parts.push(t("act.loot", { name: result.item.name }));
    if (result.soldFor) parts.push(t("act.lootSold", { gold: nf.format(result.soldFor) }));
    say(parts.join(" · "));
    return paint();
  }
  const problem = screen === "guard" ? startGuard(ch, post, Number($("#guard-hours").value), now) : startQuest(ch, quest, now);
  if (problem) return say(t(problem === "noStamina" ? "act.noStamina" : "act.busy"));
  // TEST switch (Tavern): the quest is finished right away, so no waiting while testing the fights.
  if (screen === "tavern" && ch.activity && ($("#tavern-instant").checked || isTestMode())) ch.activity.endsAt = Date.now();
  await persist();
  paint();
}

function open(character, which) {
  ch = character;
  ensureActivityState(ch);
  screen = which;
  showFn(which);
  const debug = /[?&]debug\b/.test(location.search);
  $("#guard-debug").hidden = $("#tavern-debug").hidden = !debug;
  paint();
  clearInterval(ticker);
  ticker = setInterval(() => { paintStatus(); if (screen === "tavern") { const cur = staminaNow(ch); $(".bar-text", $("#tavern-bar")).textContent = `${cur} / ${STAMINA_MAX}`; } }, 1000);
}

function close() {
  clearInterval(ticker);
  toTown();
}

export function initPlaces({ show, onSave, onClose }) {
  saveFn = onSave;
  toTown = onClose;
  showFn = show;
  fightApi = initFight({ show });
  const inst = $("#tavern-instant");
  try { inst.checked = localStorage.getItem("tw_instant_quests") === "1"; } catch { /* storage may be blocked */ }
  inst.addEventListener("change", () => { try { localStorage.setItem("tw_instant_quests", inst.checked ? "1" : "0"); } catch { /* ignore */ } });
  $("#guard-hours").addEventListener("input", paintGuard);
  $("#guard-action").addEventListener("click", onAction);
  $("#tavern-action").addEventListener("click", onAction);
  $("#guard-close").addEventListener("click", close);
  $("#tavern-close").addEventListener("click", close);
  $("#tavern-refill").addEventListener("click", async () => {
    const problem = refillStamina(ch);
    if (problem) return say(t(problem === "full" ? "act.full" : "shop.noCoins"));
    await persist();
    paintTavern();
  });
  for (const id of ["#guard-debug", "#tavern-debug"]) {
    $(id).addEventListener("click", async () => {
      if (ch.activity) ch.activity.endsAt = Date.now() - 1;
      await persist();
      paint();
    });
  }
  return { openGuard: (c) => open(c, "guard"), openTavern: (c) => open(c, "tavern"), play: (opts) => fightApi.play(opts) };
}
