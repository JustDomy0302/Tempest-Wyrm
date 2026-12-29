// Installable app: registers the service worker and shows the "Install app" button when the browser allows it.
export function initPwa() {
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => { /* the game works without it */ });
  // Installed app on a touch device: hide the phone's status and navigation bars. Browsers only allow this
  // from a user gesture, so it happens on a tap (again if the user swiped out of fullscreen). Not needed or
  // wanted in a normal browser tab or on desktop.
  document.addEventListener("click", () => {
    const installed = matchMedia("(display-mode: standalone)").matches;
    if (!installed || !matchMedia("(pointer: coarse)").matches || document.fullscreenElement) return;
    document.documentElement.requestFullscreen?.({ navigationUI: "hide" })?.catch(() => { /* not supported (iPhone) */ });
  }, true);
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
