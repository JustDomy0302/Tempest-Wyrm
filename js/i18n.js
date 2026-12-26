import en from "./lang/en.js?v=202612261521";

// Registered languages. Add new ones here (e.g. import hu from "./lang/hu.js?v=202612261521").
const LANGS = { en };
let current = "en";

export function setLanguage(code) {
  if (LANGS[code]) current = code;
  document.documentElement.lang = current;
}

// Text lookup with {placeholder} support. Falls back to English, then to the key itself.
export function t(key, vars = {}) {
  const text = LANGS[current][key] ?? LANGS.en[key] ?? key;
  return text.replace(/\{(\w+)\}/g, (_, name) => (name in vars ? String(vars[name]) : `{${name}}`));
}

// Fills in static HTML: data-i18n (text), data-i18n-placeholder, data-i18n-label (aria-label).
export function applyStatic(root = document) {
  for (const el of root.querySelectorAll("[data-i18n]")) {
    const vars = el.dataset.i18nVars ? JSON.parse(el.dataset.i18nVars) : {};
    el.textContent = t(el.dataset.i18n, vars);
  }
  for (const el of root.querySelectorAll("[data-i18n-label]")) {
    el.setAttribute("aria-label", t(el.dataset.i18nLabel));
  }
}

export function has(key) {
  return key in LANGS[current] || key in LANGS.en;
}
