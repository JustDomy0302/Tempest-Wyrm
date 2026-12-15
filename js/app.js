import { createAuth, errorText } from "./auth.js";

const $ = (sel, root = document) => root.querySelector(sel);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 8;

const forms = {
  login: $("#form-login"),
  register: $("#form-register"),
  reset: $("#form-reset")
};
const tabs = { login: $("#tab-login"), register: $("#tab-register") };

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

function showAuthView() {
  $("#view-home").hidden = true;
  $("#view-auth").hidden = false;
  $(".brand p").textContent = "Lépj be, vagy hozd létre a fiókodat.";
}

function showHomeView(user) {
  $("#view-auth").hidden = true;
  $("#view-home").hidden = false;
  $("#user-email").textContent = user.email;
  $(".brand p").textContent = "";
  for (const form of Object.values(forms)) form.reset();
  showForm("login");
}

async function init() {
  const auth = await createAuth();
  $("#demo-banner").hidden = auth.mode !== "demo";

  // Fülek és "link" gombok váltása
  document.addEventListener("click", (event) => {
    const target = event.target.closest("[data-view]");
    if (target) showForm(target.dataset.view);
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

  $("#btn-logout").addEventListener("click", () => auth.logout());

  auth.onChange((user) => (user ? showHomeView(user) : showAuthView()));
}

init().catch((err) => {
  console.error(err);
  $("#view-auth").hidden = false;
  setMessage(forms.login, "A belépés most nem érhető el. Frissítsd az oldalt.");
});
