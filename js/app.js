import { createAuth, errorText } from "./auth.js";
import { createStorage } from "./storage.js";
import { CLASSES, getClass } from "./classes.js";
import { computeStats } from "./stats.js";
import { createCharacter, validateName } from "./character.js";

const $ = (sel, root = document) => root.querySelector(sel);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 8;

const forms = {
  login: $("#form-login"),
  register: $("#form-register"),
  reset: $("#form-reset")
};
const tabs = { login: $("#tab-login"), register: $("#tab-register") };
const views = ["auth", "create", "home", "error"];

function showView(name) {
  for (const v of views) $(`#view-${v}`).hidden = v !== name;
}

function showForm(name) {
  for (const [key, form] of Object.entries(forms)) form.hidden = key !== name;
  for (const [key, tab] of Object.entries(tabs)) {
    tab.setAttribute("aria-selected", String(key === name));
  }
  setMessage(forms[name], "");
}

function setMessage(form, text, ok = false) {
  const el = $(".msg", form);
  el.textContent = text;
  el.classList.toggle("ok", ok);
}

function setBusy(form, busy) {
  for (const btn of form.querySelectorAll("button")) btn.disabled = busy;
}

function normalizeEmail(value) {
  return value.trim().toLowerCase();
}

function setSubtitle(text) {
  $(".brand p").textContent = text;
}

// ---------- Statlista megjelenítése (textContent, így a névből sem lehet HTML) ----------
const nf = new Intl.NumberFormat("hu-HU", { maximumFractionDigits: 2 });

function statRows(stats) {
  const rows = [
    ["Támadás", nf.format(stats.attack)],
    ["Kitartás", nf.format(stats.endurance)],
    ["Életerő", nf.format(stats.hp)],
    ["Sebzés", nf.format(stats.damage)],
    ["Krit esély", `${nf.format(stats.critPct)}%`],
    ["Krit sebzés", `+${nf.format(stats.critDmgPct)}% (×${nf.format(stats.critMultiplier)})`],
    ["Védelem", `${nf.format(stats.defensePct)}%`]
  ];
  if (stats.ignoreDefensePct) {
    rows.push(["Átütés", `${nf.format(stats.ignoreDefensePct)}% védelmet figyelmen kívül hagy`]);
  }
  return rows;
}

function renderStats(dl, stats) {
  dl.replaceChildren();
  for (const [label, value] of statRows(stats)) {
    const dt = document.createElement("dt");
    dt.textContent = label;
    const dd = document.createElement("dd");
    dd.textContent = value;
    dl.append(dt, dd);
  }
}

// ---------- Karakterkészítés ----------
function buildClassList() {
  const list = $("#class-list");
  list.replaceChildren();
  for (const cls of CLASSES) {
    const label = document.createElement("label");
    label.className = "class-card";

    const input = document.createElement("input");
    input.type = "radio";
    input.name = "classId";
    input.value = cls.id;

    const box = document.createElement("div");
    box.className = "box";
    const title = document.createElement("strong");
    title.textContent = cls.name;
    const desc = document.createElement("span");
    desc.textContent = cls.description;
    box.append(title, desc);

    label.append(input, box);
    list.append(label);
  }
}

function previewClass(classId) {
  const preview = $("#class-preview");
  const cls = getClass(classId);
  if (!cls) {
    preview.replaceChildren();
    return;
  }
  const sample = {
    level: 1,
    attack: cls.start.attack,
    endurance: cls.start.endurance,
    bonuses: {}
  };
  const heading = document.createElement("h3");
  heading.textContent = `${cls.name} kezdőértékei`;
  const dl = document.createElement("dl");
  dl.className = "stats";
  renderStats(dl, computeStats(sample, cls));
  preview.replaceChildren(heading, dl);
}

function showCreate() {
  setSubtitle("Hozd létre a karaktered.");
  const form = $("#form-create");
  form.reset();
  setMessage(form, "");
  buildClassList();
  previewClass("");
  showView("create");
}

function showSheet(character, user) {
  const cls = getClass(character.classId);
  setSubtitle("");
  $("#char-title").textContent = character.name;
  $("#char-sub").textContent = `${cls ? cls.name : "Ismeretlen osztály"}, ${character.level}. szint`;
  if (cls) renderStats($("#stat-list"), computeStats(character, cls));
  $("#user-email").textContent = user.email;
  showView("home");
}

function showAuth() {
  setSubtitle("Lépj be, vagy hozd létre a fiókodat.");
  showView("auth");
}

function showError(text) {
  setSubtitle("");
  $("#error-text").textContent = text;
  showView("error");
}

async function init() {
  const auth = await createAuth();
  const storage = await createStorage(auth);
  $("#demo-banner").hidden = auth.mode !== "demo";

  let currentUser = null;
  let loadToken = 0;

  async function enterGame(user) {
    const token = ++loadToken;
    currentUser = user;
    setSubtitle("Betöltés...");
    for (const v of views) $(`#view-${v}`).hidden = true;
    try {
      const character = await storage.loadCharacter(user.uid);
      if (token !== loadToken) return; // közben másik belépés/kilépés történt
      if (character) showSheet(character, user);
      else showCreate();
    } catch (err) {
      if (token !== loadToken) return;
      console.error(err);
      showError("A karaktert most nem sikerült betölteni. Ellenőrizd a kapcsolatot, és próbáld újra.");
    }
  }

  // Fülek és "link" gombok váltása
  document.addEventListener("click", (event) => {
    const viewBtn = event.target.closest("[data-view]");
    if (viewBtn) showForm(viewBtn.dataset.view);
    const actionBtn = event.target.closest("[data-action]");
    if (actionBtn && actionBtn.dataset.action === "logout") auth.logout();
  });

  forms.login.addEventListener("submit", async (event) => {
    event.preventDefault();
    const email = normalizeEmail(forms.login.email.value);
    const password = forms.login.password.value;
    if (!EMAIL_RE.test(email)) return setMessage(forms.login, "Adj meg egy érvényes e-mail címet.");
    if (!password) return setMessage(forms.login, "Add meg a jelszavadat.");

    setBusy(forms.login, true);
    setMessage(forms.login, "");
    try {
      await auth.login(email, password);
    } catch (err) {
      setMessage(forms.login, errorText(err));
    } finally {
      setBusy(forms.login, false);
    }
  });

  forms.register.addEventListener("submit", async (event) => {
    event.preventDefault();
    const email = normalizeEmail(forms.register.email.value);
    const password = forms.register.password.value;
    const password2 = forms.register.password2.value;
    if (!EMAIL_RE.test(email)) return setMessage(forms.register, "Adj meg egy érvényes e-mail címet.");
    if (password.length < MIN_PASSWORD) {
      return setMessage(forms.register, `A jelszó legalább ${MIN_PASSWORD} karakter legyen.`);
    }
    if (password !== password2) return setMessage(forms.register, "A két jelszó nem egyezik.");

    setBusy(forms.register, true);
    setMessage(forms.register, "");
    try {
      await auth.register(email, password);
    } catch (err) {
      setMessage(forms.register, errorText(err));
    } finally {
      setBusy(forms.register, false);
    }
  });

  forms.reset.addEventListener("submit", async (event) => {
    event.preventDefault();
    const email = normalizeEmail(forms.reset.email.value);
    if (!EMAIL_RE.test(email)) return setMessage(forms.reset, "Adj meg egy érvényes e-mail címet.");

    setBusy(forms.reset, true);
    setMessage(forms.reset, "");
    try {
      await auth.resetPassword(email);
    } catch (err) {
      // Nem áruljuk el, hogy létezik-e a fiók: hálózati hibán kívül ugyanazt mutatjuk.
      if (err && err.code === "auth/network-request-failed") {
        setMessage(forms.reset, errorText(err));
        setBusy(forms.reset, false);
        return;
      }
    }
    setMessage(forms.reset, "Ha létezik ilyen fiók, elküldtük a linket.", true);
    setBusy(forms.reset, false);
  });

  // Karakterkészítés
  const createForm = $("#form-create");
  createForm.addEventListener("change", (event) => {
    if (event.target.name === "classId") {
      previewClass(event.target.value);
      setMessage(createForm, "");
    }
  });

  createForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!currentUser) return;
    const name = createForm.name.value;
    const selected = createForm.querySelector("input[name=classId]:checked");

    const nameError = validateName(name);
    if (nameError) return setMessage(createForm, nameError);
    if (!selected) return setMessage(createForm, "Válassz egy osztályt.");

    setBusy(createForm, true);
    setMessage(createForm, "");
    try {
      const character = createCharacter(name, selected.value);
      await storage.saveCharacter(currentUser.uid, character);
      showSheet(character, currentUser);
    } catch (err) {
      console.error(err);
      setMessage(createForm, "A karaktert nem sikerült elmenteni. Próbáld újra.");
    } finally {
      setBusy(createForm, false);
    }
  });

  $("#btn-retry").addEventListener("click", () => {
    if (currentUser) enterGame(currentUser);
  });

  auth.onChange((user) => {
    if (user) {
      enterGame(user);
    } else {
      loadToken++;
      currentUser = null;
      showAuth();
    }
  });
}

init().catch((err) => {
  console.error(err);
  $("#view-auth").hidden = false;
  setMessage(forms.login, "A belépés most nem érhető el. Frissítsd az oldalt.");
});
