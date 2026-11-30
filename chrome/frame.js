// Běží uvnitř iframe okénka: hlásí, na jaké stránce zrovna je (aby ji okénko
// po načtení jiné stránky mohlo obnovit), chytá zkratku, když je fokus v okénku,
// a stará se o tmavý režim.
(() => {
  if (window === window.top || window.name !== "bottom-window-frame") return;

  const api = typeof browser !== "undefined" ? browser : chrome;

  // --- poslední URL ---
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

  // --- zkratka (fokus uvnitř okénka) ---
  let hotkey = BWHotkey.DEFAULT;
  window.addEventListener("keydown", (e) => {
    if (!BWHotkey.matches(e, hotkey)) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.repeat) return;
    try { api.runtime.sendMessage({ type: "toggle-from-frame" }).catch(() => {}); } catch {}
  }, true);

  // --- tmavý režim ---
  // Když na stránce běží Dark Reader, necháme to na něm. Jinak invertujeme
  // celou stránku a obrázky/videa invertujeme zpátky, aby zůstaly původní.
  const STYLE_ID = "bottom-window-dark";
  const INVERT = "invert(1) hue-rotate(180deg)";
  const CSS = `
    html { filter: ${INVERT} !important; }
    img, video, canvas, embed, object, iframe,
    [style*="background-image"], [style*="background: url"], [style*="background:url"] {
      filter: ${INVERT} !important;
    }`;
  let dark = false;

  function darkReaderActive() {
    const h = document.documentElement;
    return !!h && (h.hasAttribute("data-darkreader-mode") || h.hasAttribute("data-darkreader-scheme"));
  }

  function applyDark() {
    const root = document.documentElement;
    if (!root) return;
    let el = document.getElementById(STYLE_ID);
    const on = dark && !darkReaderActive();
    if (on && !el) {
      el = document.createElement("style");
      el.id = STYLE_ID;
      el.textContent = CSS;
      (document.head || root).appendChild(el);
    } else if (!on && el) {
      el.remove();
    }
  }

  if (document.documentElement) {
    new MutationObserver(applyDark).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-darkreader-mode", "data-darkreader-scheme"]
    });
  }

  api.storage.local.get({ hotkey: BWHotkey.DEFAULT, darkMode: false }).then((s) => {
    hotkey = BWHotkey.normalize(s.hotkey);
    dark = !!s.darkMode;
    applyDark();
  });

  api.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    if (changes.hotkey) hotkey = BWHotkey.normalize(changes.hotkey.newValue);
    if (changes.darkMode) { dark = !!changes.darkMode.newValue; applyDark(); }
  });
})();
