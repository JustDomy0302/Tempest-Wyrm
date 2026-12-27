// Installable app: registers the service worker and shows the "Install app" button when the browser allows it.
export function initPwa() {
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => { /* the game works without it */ });
  const button = document.getElementById("btn-install");
  let prompt = null;
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    prompt = event;
    button.hidden = false;
  });
  button.addEventListener("click", async () => {
    if (!prompt) return;
    button.hidden = true;
    prompt.prompt();
    prompt = null;
  });
  window.addEventListener("appinstalled", () => { button.hidden = true; });
}
