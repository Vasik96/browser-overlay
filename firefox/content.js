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
    lastUrl: ""     // poslední stránka, na které jsi v okénku byl
  };

  let settings = { ...DEFAULTS };
  let host = null, frame = null, visible = false;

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
    visible = !visible;
    settings.visible = visible;
    render();
    api.storage.local.set({ visible }).catch(() => {});
  }

  window.addEventListener("keydown", (e) => {
    if (e.ctrlKey && !e.shiftKey && !e.altKey && !e.metaKey && e.key.toLowerCase() === "y") {
      e.preventDefault();
      e.stopPropagation();
      toggle();
    }
  }, true);

  api.runtime.onMessage.addListener((msg) => {
    if (msg && msg.type === "toggle") toggle();
  });

  api.storage.local.get(DEFAULTS).then((s) => {
    settings = { ...s };
    visible = !!s.visible;
    render();
  });

  api.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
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
