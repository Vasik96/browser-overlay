// Běží uvnitř iframe okénka a hlásí, na jaké stránce zrovna je,
// aby ji okénko po načtení jiné stránky mohlo obnovit.
(() => {
  if (window === window.top || window.name !== "bottom-window-frame") return;

  const api = typeof browser !== "undefined" ? browser : chrome;
  let last = "";

  function report() {
    const u = location.href;
    if (u === last || !/^https?:/i.test(u)) return;
    last = u;
    try { api.storage.local.set({ lastUrl: u }).catch(() => {}); } catch {}
  }

  report();
  setInterval(report, 1000);
  window.addEventListener("hashchange", report);
  window.addEventListener("popstate", report);
})();
