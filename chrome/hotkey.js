// Sdílené funkce pro klávesovou zkratku (content scripty, background, nastavení).
// `var` schválně – soubor se může do stejného světa načíst dvakrát.
var BWHotkey = (() => {
  const DEFAULT = { ctrl: true, alt: false, shift: false, meta: false, key: "Y", code: "" };
  const MODIFIER_KEYS = ["Control", "Alt", "AltGraph", "Shift", "Meta", "OS", "CapsLock", "Fn"];
  const LABELS = {
    " ": "Mezerník", ArrowUp: "↑", ArrowDown: "↓", ArrowLeft: "←", ArrowRight: "→",
    Escape: "Esc", Delete: "Del", Insert: "Ins"
  };

  const keyName = (e) => (e.key && e.key.length === 1 ? e.key.toUpperCase() : e.key);
  const isFKey = (k) => /^F([1-9]|1[0-9]|2[0-4])$/.test(k);

  function normalize(hk) {
    return hk && typeof hk === "object" && hk.key ? hk : DEFAULT;
  }

  function matches(e, hk) {
    hk = normalize(hk);
    if (!!e.ctrlKey !== !!hk.ctrl || !!e.altKey !== !!hk.alt ||
        !!e.shiftKey !== !!hk.shift || !!e.metaKey !== !!hk.meta) return false;
    return keyName(e) === hk.key || (!!hk.code && e.code === hk.code);
  }

  function fromEvent(e) {
    if (!e.key || MODIFIER_KEYS.includes(e.key)) return null;
    return {
      ctrl: e.ctrlKey, alt: e.altKey, shift: e.shiftKey, meta: e.metaKey,
      key: keyName(e), code: e.code || ""
    };
  }

  // Bez modifikátoru by zkratka kolidovala s psaním (výjimkou jsou F-klávesy).
  function isSafe(hk) {
    hk = normalize(hk);
    return hk.ctrl || hk.alt || hk.meta || isFKey(hk.key);
  }

  function label(hk) {
    hk = normalize(hk);
    const parts = [];
    if (hk.ctrl) parts.push("Ctrl");
    if (hk.alt) parts.push("Alt");
    if (hk.shift) parts.push("Shift");
    if (hk.meta) parts.push("Meta");
    parts.push(LABELS[hk.key] || hk.key);
    return parts.join("+");
  }

  // Převod do formátu commands API (Firefox commands.update). null = nelze.
  function commandShortcut(hk) {
    hk = normalize(hk);
    if (hk.meta) return null;
    let k = null;
    if (/^[A-Z0-9]$/.test(hk.key) || /^F([1-9]|1[0-2])$/.test(hk.key)) {
      k = hk.key;
    } else {
      const m = /^(?:Key([A-Z])|Digit([0-9]))$/.exec(hk.code || "");
      k = m ? (m[1] || m[2]) : ({
        Comma: "Comma", Period: "Period", Space: "Space", Home: "Home", End: "End",
        PageUp: "PageUp", PageDown: "PageDown", Insert: "Insert", Delete: "Delete",
        ArrowUp: "Up", ArrowDown: "Down", ArrowLeft: "Left", ArrowRight: "Right"
      })[hk.code] || null;
    }
    if (!k) return null;
    const mods = [];
    if (hk.ctrl) mods.push("Ctrl");
    if (hk.alt) mods.push("Alt");
    if (hk.shift) mods.push("Shift");
    if (!hk.ctrl && !hk.alt && !isFKey(k)) return null;
    if (mods.length > 2) return null;
    return [...mods, k].join("+");
  }

  return { DEFAULT, normalize, matches, fromEvent, isSafe, label, commandShortcut };
})();
