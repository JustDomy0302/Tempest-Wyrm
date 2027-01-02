import { createAuth, errorKey } from "./auth.js?v=202701021121";
import { migrateGold } from "./economy.js?v=202701021121";
import { createStorage } from "./storage.js?v=202701021121";
import { CLASSES, getClass } from "./classes.js?v=202701021121";
import { RACES, getRace, RACE_COLORS, COLOR_COUNT, portraitUrl } from "./races.js?v=202701021121";
import { initAudio } from "./audio.js?v=202701021121";
import { initPwa } from "./pwa.js?v=202701021121";
import { initGame } from "./game.js?v=202701021121";
import { createCharacter, validateName, MAX_CHARACTERS, NAME_MIN, NAME_MAX } from "./character.js?v=202701021121";
import { t, has, setLanguage, applyStatic } from "./i18n.js?v=202701021121";

const $ = (sel, root = document) => root.querySelector(sel);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 8;

const SCREENS = ["loading", "auth", "menu", "select", "create", "city", "character", "settings", "dungeons", "arena", "blacksmith", "witch", "empire", "shop", "guard", "tavern", "fight", "error"];

const forms = { login: $("#form-login"), register: $("#form-register"), reset: $("#form-reset") };
const FORM_TITLES = { login: "auth.login", register: "auth.register", reset: "auth.reset" };

// Game screens must fit one screen without scrolling: zoom the whole screen down when it is taller/wider.
const FIT_SCREENS = ["create", "character", "settings", "shop", "guard", "tavern"];
let lastFit = {};
function fitScreen() {
  // inner scroll positions survive the zoom reset (otherwise the shop bag jumps back to the top)
  const saved = [...document.querySelectorAll(".shop-grid")].map((g) => [g, g.scrollTop]);
  const cp = document.querySelector(".char-panel");
  if (cp) cp.style.minHeight = "";
  for (const s of FIT_SCREENS) $(`#screen-${s}`).style.zoom = "";
  const name = FIT_SCREENS.find((s) => !$(`#screen-${s}`).hidden);
  if (!name) return;
  const el = $(`#screen-${name}`);
  const root = document.documentElement;
  let k = 1; // screens only ever shrink to fit (the 1.5x scale-up of Town Guard / Tavern on web was taken back)
  for (let i = 0; i < 8; i++) {
    el.style.zoom = String(k);
    el.style.setProperty("--z", String(k));
    if (root.scrollHeight <= innerHeight && root.scrollWidth <= innerWidth) break;
    k = Math.max(0.45, k * Math.min(innerHeight / root.scrollHeight, innerWidth / root.scrollWidth) * 0.995);
  }
  // avoid visible 1% wobble between the periodic re-fits: keep the previous zoom if it still fits
  if (lastFit.name === name && lastFit.w === innerWidth && lastFit.h === innerHeight && Math.abs(lastFit.k - k) < 0.02 && lastFit.k !== k) {
    el.style.zoom = String(lastFit.k);
    el.style.setProperty("--z", String(lastFit.k));
    if (root.scrollHeight <= innerHeight && root.scrollWidth <= innerWidth) k = lastFit.k; else el.style.zoom = String(k);
  }
  lastFit = { name, w: innerWidth, h: innerHeight, k };
  // character window: stretch the frame so it fills the free height instead of leaving an empty strip below
  if (name === "character" && cp) {
    const free = innerHeight - cp.getBoundingClientRect().bottom - 30;
    if (free > 4) cp.style.minHeight = `${cp.offsetHeight + free / k}px`;
  }
  for (const [g, top] of saved) g.scrollTop = top;
}
window.addEventListener("resize", fitScreen);
setInterval(fitScreen, 700); // content changes (tabs, lists, timers) are picked up here

function showScreen(name) {
  for (const s of SCREENS) $(`#screen-${s}`).hidden = s !== name;
  requestAnimationFrame(fitScreen);
  window.scrollTo(0, 0);
}

function showForm(name) {
  for (const [key, form] of Object.entries(forms)) form.hidden = key !== name;
  $("#auth-title").textContent = t(FORM_TITLES[name]);
  setMessage(forms[name], "");
}

function setMessage(container, text, ok = false) {
  const el = $(".msg", container);
  el.textContent = text;
  el.classList.toggle("ok", ok);
}

function setBusy(container, busy) {
  for (const btn of container.querySelectorAll("button")) btn.disabled = busy;
}

function errorMessage(err) {
  const key = errorKey(err);
  return has(key) ? t(key) : t("error.generic");
}

const normalizeEmail = (value) => value.trim().toLowerCase();

// ---------- Stats (textContent only, so a name can never inject HTML) ----------

// ---------- Creation screen ----------
function buildPicker(container, items, name, imageKey) {
  container.replaceChildren();
  for (const item of items) {
    const label = document.createElement("label");
    label.className = "pick";
    const input = document.createElement("input");
    input.type = "radio";
    input.name = name;
    input.value = item.id;
    const tile = document.createElement("span");
    tile.className = "tile";
    const img = document.createElement("img");
    img.src = item[imageKey];
    img.alt = "";
    img.loading = "lazy";
    tile.append(img);
    const text = document.createElement("span");
    text.className = "name";
    text.textContent = t(item.nameKey);
    label.append(input, tile, text);
    container.append(label);
  }
}

function setPortrait(img, raceId, classId, colorIdx = 0) {
  const race = getRace(raceId);
  img.src = race && classId ? portraitUrl(classId, raceId, colorIdx) : race ? race.image : "";
  img.alt = race ? t(race.nameKey) : "";
}

// 4 color swatches for the chosen race (index 0 = base color).
function buildColors(form) {
  const list = $("#color-list");
  const raceId = form.raceId.value;
  const keep = Number(form.colorIdx ? form.colorIdx.value : 0) || 0;
  list.replaceChildren();
  const colors = RACE_COLORS[raceId] || [];
  for (let i = 0; i < COLOR_COUNT; i++) {
    const label = document.createElement("label");
    label.className = "swatch";
    const input = document.createElement("input");
    input.type = "radio";
    input.name = "colorIdx";
    input.value = String(i);
    input.checked = i === keep;
    const dot = document.createElement("span");
    dot.className = "dot";
    dot.style.background = colors[i] || "#888";
    label.append(input, dot);
    list.append(label);
  }
}

function updateCreatePreview(form) {
  const raceId = form.raceId.value;
  const classId = form.classId.value;
  const colorIdx = Number(form.colorIdx ? form.colorIdx.value : 0) || 0;
  setPortrait($("#portrait-img"), raceId, classId, colorIdx);
  const race = getRace(raceId);
  const cls = getClass(classId);
  $("#portrait-caption").textContent = race && cls ? `${t(race.nameKey)} ${t(cls.nameKey)}` : "";
  $("#class-desc").textContent = cls ? t(cls.descKey) : "";
}

function resetCreate() {
  const form = $("#form-create");
  form.reset();
  form.querySelector("input[name=raceId]").checked = true;
  form.querySelector("input[name=classId]").checked = true;
  buildColors(form);
  setMessage(form, "");
  updateCreatePreview(form);
}

// ---------- Main ----------
async function init() {
  setLanguage("en");
  applyStatic();
  document.title = t("app.title");
  showScreen("loading");
  showForm("login");

  buildPicker($("#race-list"), RACES, "raceId", "thumb");
  buildPicker($("#class-list"), CLASSES, "classId", "icon");

  const auth = await createAuth();
  const storage = await createStorage(auth);
  $("#demo-banner").hidden = auth.mode !== "demo";

  let currentUser = null;
  let characters = [];
  let active = null;
  const game = initGame({
    show: showScreen,
    onSave: (character) => storage.saveCharacter(currentUser.uid, character)
  });
  let loadToken = 0;

  function activeCharacter() {
    if (!characters.length) return null;
    const lastId = storage.getLastCharacterId(currentUser.uid);
    return characters.find((c) => c.id === lastId) || characters[0];
  }

  function showMenu() {
    showScreen("menu");
  }

  function showGame(character) {
    active = character;
    storage.setLastCharacterId(currentUser.uid, character.id);
    game.open(character);
  }

  function showSelect() {
    const list = $("#char-list");
    list.replaceChildren();
    for (const c of characters) {
      const cls = getClass(c.classId);
      const race = getRace(c.raceId);
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "char-card";
      const img = document.createElement("img");
      img.src = race ? portraitUrl(c.classId, c.raceId, c.colorIdx, true) : "";
      img.alt = "";
      const box = document.createElement("div");
      const name = document.createElement("strong");
      name.textContent = c.name;
      const info = document.createElement("span");
      info.textContent = t("select.card", {
        level: c.level,
        class: cls ? t(cls.nameKey) : "?",
        race: race ? t(race.nameKey) : "?"
      });
      box.append(name, info);
      btn.append(img, box);
      btn.addEventListener("click", () => showGame(c));
      const del = document.createElement("button");
      del.type = "button";
      del.className = "char-del";
      del.textContent = "🗑";
      del.title = t("select.delete");
      del.setAttribute("aria-label", `${t("select.delete")} ${c.name}`);
      const ask = document.createElement("div");
      ask.className = "char-ask";
      ask.hidden = true;
      const q = document.createElement("span");
      q.textContent = t("select.deleteAsk", { name: c.name });
      const yes = document.createElement("button");
      yes.type = "button";
      yes.className = "btn small danger";
      yes.textContent = t("select.deleteYes");
      const no = document.createElement("button");
      no.type = "button";
      no.className = "btn small";
      no.textContent = t("select.deleteNo");
      ask.append(q, yes, no);
      del.addEventListener("click", () => { ask.hidden = false; del.hidden = true; });
      no.addEventListener("click", () => { ask.hidden = true; del.hidden = false; });
      yes.addEventListener("click", async () => {
        yes.disabled = no.disabled = true;
        try {
          await storage.deleteCharacter(currentUser.uid, c.id);
        } catch {
          q.textContent = t("select.deleteFail");
          yes.disabled = no.disabled = false;
          return;
        }
        characters = characters.filter((x) => x.id !== c.id);
        if (active && active.id === c.id) active = null;
        showSelect();
      });
      const row = document.createElement("div");
      row.className = "char-row";
      row.append(btn, del);
      li.append(row, ask);
      list.append(li);
    }
    const full = characters.length >= MAX_CHARACTERS;
    $("#btn-new").disabled = full;
    $("#select-note").textContent = full
      ? t("select.full", { max: MAX_CHARACTERS })
      : characters.length ? "" : t("select.empty");
    showScreen("select");
  }

  function setCreatePage(n) {
    const f = $("#form-create");
    f.classList.toggle("create-p1", n === 1);
    f.classList.toggle("create-p2", n === 2);
    $("#create-page").textContent = `${n} / 2`;
    $("#create-next").disabled = n === 2;
    requestAnimationFrame(fitScreen);
  }
  $("#create-prev").addEventListener("click", () => ($("#form-create").classList.contains("create-p2") ? setCreatePage(1) : showMenu()));
  $("#create-next").addEventListener("click", () => setCreatePage(2));

  function showCreate() {
    resetCreate();
    setCreatePage(1);
    showScreen("create");
  }

  async function enterGame(user) {
    const token = ++loadToken;
    currentUser = user;
    showScreen("loading");
    try {
      const list = await storage.listCharacters(user.uid);
      if (token !== loadToken) return; // someone logged in or out meanwhile
      characters = list.map(migrateGold);
      showMenu();
    } catch (err) {
      if (token !== loadToken) return;
      console.error(err);
      $("#error-text").textContent = t("error.load");
      showScreen("error");
    }
  }

  // Navigation buttons everywhere
  document.addEventListener("click", (event) => {
    const go = event.target.closest("[data-go]");
    if (go && currentUser) {
      if (go.dataset.go === "menu") showMenu();
      if (go.dataset.go === "select") showSelect();
    }
    const formBtn = event.target.closest("[data-form]");
    if (formBtn) showForm(formBtn.dataset.form);
    if (event.target.closest("[data-action=logout]")) auth.logout();
  });

  $("#btn-start").addEventListener("click", () => {
    const c = activeCharacter();
    if (c) showGame(c);
    else showCreate();
  });
  $("#btn-new").addEventListener("click", () => {
    if (characters.length < MAX_CHARACTERS) showCreate();
  });
  $("#btn-create-back").addEventListener("click", showMenu);
  $("#btn-retry").addEventListener("click", () => { if (currentUser) enterGame(currentUser); });

  // ----- Login / register / reset -----
  forms.login.addEventListener("submit", async (event) => {
    event.preventDefault();
    const email = normalizeEmail(forms.login.email.value);
    const password = forms.login.password.value;
    if (!EMAIL_RE.test(email)) return setMessage(forms.login, t("validate.email"));
    if (!password) return setMessage(forms.login, t("validate.passwordEmpty"));

    setBusy(forms.login, true);
    setMessage(forms.login, "");
    try {
      await auth.login(email, password);
    } catch (err) {
      setMessage(forms.login, errorMessage(err));
    } finally {
      setBusy(forms.login, false);
    }
  });

  forms.register.addEventListener("submit", async (event) => {
    event.preventDefault();
    const email = normalizeEmail(forms.register.email.value);
    const password = forms.register.password.value;
    const password2 = forms.register.password2.value;
    if (!EMAIL_RE.test(email)) return setMessage(forms.register, t("validate.email"));
    if (password.length < MIN_PASSWORD) return setMessage(forms.register, t("validate.passwordShort", { min: MIN_PASSWORD }));
    if (password !== password2) return setMessage(forms.register, t("validate.passwordMismatch"));

    setBusy(forms.register, true);
    setMessage(forms.register, "");
    try {
      await auth.register(email, password);
    } catch (err) {
      setMessage(forms.register, errorMessage(err));
    } finally {
      setBusy(forms.register, false);
    }
  });

  forms.reset.addEventListener("submit", async (event) => {
    event.preventDefault();
    const email = normalizeEmail(forms.reset.email.value);
    if (!EMAIL_RE.test(email)) return setMessage(forms.reset, t("validate.email"));

    setBusy(forms.reset, true);
    setMessage(forms.reset, "");
    try {
      await auth.resetPassword(email);
    } catch (err) {
      // We do not reveal whether the account exists: except for network errors, show the same text.
      if (err && err.code === "auth/network-request-failed") {
        setMessage(forms.reset, errorMessage(err));
        setBusy(forms.reset, false);
        return;
      }
    }
    setMessage(forms.reset, t("auth.resetSent"), true);
    setBusy(forms.reset, false);
  });

  // ----- Character creation -----
  const createForm = $("#form-create");
  createForm.addEventListener("change", (event) => {
    const n = event.target.name;
    if (n === "raceId" || n === "classId" || n === "colorIdx") {
      if (n === "raceId") buildColors(createForm);
      updateCreatePreview(createForm);
      setMessage(createForm, "");
    }
  });

  createForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!currentUser) return;
    const name = createForm.name.value;
    const raceInput = createForm.querySelector("input[name=raceId]:checked");
    const classInput = createForm.querySelector("input[name=classId]:checked");
    const colorInput = createForm.querySelector("input[name=colorIdx]:checked");

    const nameError = validateName(name);
    if (nameError) return setMessage(createForm, t(nameError, { min: NAME_MIN, max: NAME_MAX }));
    if (!raceInput) return setMessage(createForm, t("validate.race"));
    if (!classInput) return setMessage(createForm, t("validate.class"));
    if (characters.length >= MAX_CHARACTERS) return setMessage(createForm, t("select.full", { max: MAX_CHARACTERS }));

    setBusy(createForm, true);
    setMessage(createForm, "");
    try {
      const character = createCharacter(name, raceInput.value, classInput.value, colorInput ? colorInput.value : 0);
      await storage.saveCharacter(currentUser.uid, character);
      characters.push(character);
      showGame(character);
    } catch (err) {
      console.error(err);
      setMessage(createForm, t("error.save"));
    } finally {
      setBusy(createForm, false);
    }
  });

  auth.onChange((user) => {
    if (user) {
      enterGame(user);
    } else {
      loadToken++;
      currentUser = null;
      characters = [];
      active = null;
      showForm("login");
      showScreen("auth");
    }
  });
}

init().catch((err) => {
  console.error(err);
  $("#screen-loading").hidden = true;
  $("#screen-auth").hidden = false;
  setMessage(forms.login, t("error.authUnavailable"));
});

initPwa();
initAudio();
