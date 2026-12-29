import { t, setLanguage, applyStatic } from "./i18n.js?v=202612292026";
import { LINKS } from "./config.js?v=202612292026";

// Settings screen: music/SFX volume, language, test mode. Saved per device (localStorage).
// js/audio.js reads getSettings() and listens for the "tw-volume" event.

const KEY = "tw_settings";
const DEFAULTS = { music: 80, sfx: 90, lang: "en", testMode: false };
export const LANGUAGES = [{ code: "en", name: "English" }];

const $ = (sel, root = document) => root.querySelector(sel);
let state = load();

function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "{}");
    const clamp = (v, d) => (Number.isFinite(v) ? Math.min(100, Math.max(0, Math.round(v))) : d);
    return {
      music: clamp(raw.music, DEFAULTS.music),
      sfx: clamp(raw.sfx, DEFAULTS.sfx),
      lang: LANGUAGES.some((l) => l.code === raw.lang) ? raw.lang : DEFAULTS.lang,
      testMode: raw.testMode === true
    };
  } catch {
    return { ...DEFAULTS };
  }
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* private mode etc.: the settings just last for this session */
  }
}

export const getSettings = () => ({ ...state });
// Test mode: infinite stamina, free shop refresh / stamina refill, quests finish right away.
export const isTestMode = () => state.testMode === true;

let toastTimer = 0;
function toast(message) {
  const el = $("#set-toast");
  el.textContent = message;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 1800);
}

function paintSlider(id, valueId, value) {
  const box = $(`#${id}`);
  box.style.setProperty("--p", `${value}%`);
  box.style.setProperty("--p-n", String(value / 100));
  $("input", box).value = String(value);
  $(`#${valueId}`).textContent = `${value}%`;
}

function paint() {
  paintSlider("set-music", "set-music-val", state.music);
  paintSlider("set-sfx", "set-sfx-val", state.sfx);
  $("#set-lang-name").textContent = LANGUAGES.find((l) => l.code === state.lang).name;
  const test = $("#set-test");
  test.setAttribute("aria-checked", String(state.testMode));
  test.classList.toggle("off", !state.testMode);
}

let inited = false;
export function openSettings(show) {
  if (!inited) init(show);
  paint();
  show("settings");
}

function init(show) {
  inited = true;
  setLanguage(state.lang);
  applyStatic();

  for (const [id, key] of [["set-music", "music"], ["set-sfx", "sfx"]]) {
    $("input", $(`#${id}`)).addEventListener("input", (event) => {
      state[key] = Number(event.target.value);
      paint();
      save();
      window.dispatchEvent(new Event("tw-volume"));
    });
  }

  const stepLang = (dir) => {
    const i = LANGUAGES.findIndex((l) => l.code === state.lang);
    state.lang = LANGUAGES[(i + dir + LANGUAGES.length) % LANGUAGES.length].code;
    setLanguage(state.lang);
    applyStatic();
    paint();
    save();
  };
  $("#set-lang-prev").addEventListener("click", () => stepLang(-1));
  $("#set-lang-next").addEventListener("click", () => stepLang(1));

  $("#set-test").addEventListener("click", () => {
    state.testMode = !state.testMode;
    paint();
    save();
  });

  $("#set-close").addEventListener("click", () => show("city"));

  $("#screen-settings").addEventListener("click", (event) => {
    const link = event.target.closest("[data-link]");
    if (!link) return;
    const url = LINKS[link.dataset.link];
    if (url) window.open(url, "_blank", "noopener");
    else toast(t("set.soon"));
  });
}
