import { t, setLanguage, applyStatic } from "./i18n.js";
import { LINKS } from "./config.js";

// Settings screen: music/SFX volume, language, notifications. Saved per device (localStorage).
// The audio engine does not exist yet; getSettings() is what it will read later.

const KEY = "tw_settings";
const DEFAULTS = { music: 80, sfx: 90, lang: "en", notifications: true };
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
      notifications: typeof raw.notifications === "boolean" ? raw.notifications : DEFAULTS.notifications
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
  const notif = $("#set-notif");
  notif.setAttribute("aria-checked", String(state.notifications));
  notif.classList.toggle("off", !state.notifications);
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

  $("#set-notif").addEventListener("click", () => {
    state.notifications = !state.notifications;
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
