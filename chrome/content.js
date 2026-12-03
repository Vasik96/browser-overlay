(() => {
  if (window.top !== window) return;

  const api = typeof browser !== "undefined" ? browser : chrome;
  const FRAME_NAME = "bottom-window-frame";
  const HOST_ATTR = "data-bottom-window";
  const RESET_EVENT = "bottom-window-reset";
  const DEFAULTS = {
    url: "https://example.com",
    width: 320,
    height: 260,
    position: "left",
    lastUrl: "",    // poslední stránka, na které jsi v okénku byl
    darkMode: false
  };

  let settings = { ...DEFAULTS };
  let host = null, frame = null, visible = false;
  let hotkey = BWHotkey.DEFAULT;
  let lastToggle = 0, lastSource = "";
  let dead = false;
  // Stav zobrazení je jen pro tuto kartu a neukládá se – po načtení / reloadu
  // stránky je okénko vždy skryté.

  function build() {
    host = document.createElement("div");
    host.setAttribute(HOST_ATTR, "");
    const shadow = host.attachShadow({ mode: "closed" });
    shadow.innerHTML = `
      <style>
        :host { all: initial; }
        iframe {
          position: fixed; bottom: 0; z-index: 2147483647;
          border: 0; background: #fff;
          box-shadow: 0 0 10px rgba(0,0,0,.4);
        }
      </style>
      <iframe name="${FRAME_NAME}" allow="clipboard-write; fullscreen"></iframe>`;
    frame = shadow.querySelector("iframe");
    document.documentElement.appendChild(host);
  }

  function layout() {
    const s = frame.style;
    s.left = s.right = s.transform = "";
    s.height = settings.height + "px";
    s.background = settings.darkMode ? "#181a1b" : "#fff";
    if (settings.position === "full") {
      s.left = "0"; s.right = "0"; s.width = "100%";
    } else {
      s.width = settings.width + "px";
      if (settings.position === "left") s.left = "16px";
      else if (settings.position === "center") { s.left = "50%"; s.transform = "translateX(-50%)"; }
      else s.right = "16px";
    }
  }

  // Okénko se při skrytí jen zneviditelní (iframe zůstává naživu, nic se nenačítá znovu).
  function render() {
    if (dead) return;
    if (visible) {
      if (!host) build();
      layout();
      frame.style.visibility = "visible";
      frame.style.pointerEvents = "auto";
      if (!frame.getAttribute("src")) frame.src = settings.lastUrl || settings.url;
    } else if (frame) {
      // Fokus nesmí zůstat ve skrytém okénku (jinak jde zkratka do neviditelné stránky).
      if (document.activeElement === host) { try { frame.blur(); window.focus(); } catch {} }
      frame.style.visibility = "hidden";
      frame.style.pointerEvents = "none";
    }
  }

  // source: "key" (stránka), "frame" (fokus v okénku), "command" (zkratka prohlížeče).
  function toggle(source) {
    if (dead) return;
    // Jeden stisk může dorazit dvěma cestami (stránka/okénko + zkratka prohlížeče).
    // Ignorujeme jen přepnutí z JINÉ cesty těsně po předchozím – rychlé opakované
    // mačkání zkratky se tím nebrzdí.
    const now = Date.now();
    if (source !== lastSource && now - lastToggle < 250) return;
    lastToggle = now;
    lastSource = source;
    visible = !visible;
    render();
  }

  // Po znovunačtení / aktualizaci rozšíření zůstává ve stránce okénko staré
  // instance (s původní URL) a starý skript už nereaguje na změny nastavení.
  // Nová instance ho proto odstraní a starý skript (pokud ještě běží) vypne.
  document.dispatchEvent(new CustomEvent(RESET_EVENT));
  document.querySelectorAll(`[${HOST_ATTR}]`).forEach((el) => el.remove());

  function teardown() {
    if (dead) return;
    dead = true;
    window.removeEventListener("keydown", onKeydown, true);
    document.removeEventListener(RESET_EVENT, teardown);
    if (host) host.remove();
    host = frame = null;
  }
  document.addEventListener(RESET_EVENT, teardown);

  function onKeydown(e) {
    if (!api.runtime || !api.runtime.id) { teardown(); return; } // rozšíření bylo odebráno / přenačteno
    if (BWHotkey.matches(e, hotkey)) {
      if (e.repeat) { e.preventDefault(); e.stopPropagation(); return; } // držení klávesy nepřepíná dokola
      e.preventDefault();
      e.stopPropagation();
      toggle("key");
    }
  }
  window.addEventListener("keydown", onKeydown, true);

  api.runtime.onMessage.addListener((msg) => {
    if (msg && msg.type === "toggle") toggle(msg.source || "command");
  });

  api.storage.local.get({ ...DEFAULTS, hotkey: BWHotkey.DEFAULT }).then((s) => {
    hotkey = BWHotkey.normalize(s.hotkey);
    delete s.hotkey;
    settings = { ...s };
    render();
  });

  api.storage.onChanged.addListener((changes, area) => {
    if (dead || area !== "local") return;
    if (changes.hotkey) hotkey = BWHotkey.normalize(changes.hotkey.newValue);
    let relevant = false;
    for (const k in changes) {
      if (!(k in DEFAULTS)) continue;
      settings[k] = changes[k].newValue === undefined ? DEFAULTS[k] : changes[k].newValue;
      if (k !== "lastUrl") relevant = true; // změna lastUrl iframe nepřenačítá
    }
    if (!relevant) return;
    if (frame && "url" in changes) frame.removeAttribute("src");
    render();
  });
})();
