(() => {
  if (window.top !== window) return;

  const api = typeof browser !== "undefined" ? browser : chrome;
  const FRAME_NAME = "bottom-window-frame";
  const DEFAULTS = {
    url: "https://example.com",
    width: 320,
    height: 260,
    position: "left",
    visible: false, // zapamatovaný stav zobrazení
    lastUrl: "",    // poslední stránka, na které jsi v okénku byl
    darkMode: false
  };

  let settings = { ...DEFAULTS };
  let host = null, frame = null, visible = false;
  let hotkey = BWHotkey.DEFAULT;
  let lastToggle = 0;
  let ownVisibleWrites = 0; // kolik našich zápisů `visible` ještě nedorazilo zpět přes onChanged

  function build() {
    host = document.createElement("div");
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
    if (visible) {
      if (!host) build();
      layout();
      frame.style.visibility = "visible";
      frame.style.pointerEvents = "auto";
      if (!frame.getAttribute("src")) frame.src = settings.lastUrl || settings.url;
    } else if (frame) {
      frame.style.visibility = "hidden";
      frame.style.pointerEvents = "none";
    }
  }

  function toggle() {
    // Pojistka proti dvojitému přepnutí jedním stiskem (stránka + zkratka prohlížeče).
    // Je tak krátká, že rychlé zobrazení a skrytí nijak nebrzdí.
    const now = Date.now();
    if (now - lastToggle < 40) return;
    lastToggle = now;
    visible = !visible;
    settings.visible = visible;
    render();
    ownVisibleWrites++;
    api.storage.local.set({ visible }).catch(() => { ownVisibleWrites--; });
  }

  window.addEventListener("keydown", (e) => {
    if (BWHotkey.matches(e, hotkey)) {
      if (e.repeat) { e.preventDefault(); e.stopPropagation(); return; } // držení klávesy nepřepíná dokola
      e.preventDefault();
      e.stopPropagation();
      toggle();
    }
  }, true);

  api.runtime.onMessage.addListener((msg) => {
    if (msg && msg.type === "toggle") toggle();
  });

  api.storage.local.get({ ...DEFAULTS, hotkey: BWHotkey.DEFAULT }).then((s) => {
    hotkey = BWHotkey.normalize(s.hotkey);
    delete s.hotkey;
    settings = { ...s };
    visible = !!s.visible;
    render();
  });

  api.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    if (changes.hotkey) hotkey = BWHotkey.normalize(changes.hotkey.newValue);
    // Vlastní zápis `visible` se vrací se zpožděním – při rychlém přepínání by
    // jinak vrátil okénko do staršího stavu. Ignorujeme ho, jiné karty ne.
    if (changes.visible && ownVisibleWrites > 0) {
      ownVisibleWrites--;
      changes = { ...changes };
      delete changes.visible;
    }
    let relevant = false;
    for (const k in changes) {
      if (!(k in DEFAULTS)) continue;
      settings[k] = changes[k].newValue === undefined ? DEFAULTS[k] : changes[k].newValue;
      if (k !== "lastUrl") relevant = true; // změna lastUrl iframe nepřenačítá
    }
    if (!relevant) return;
    visible = !!settings.visible;
    if (frame && "url" in changes) frame.removeAttribute("src");
    render();
  });
})();
