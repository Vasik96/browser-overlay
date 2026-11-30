const api = typeof browser !== "undefined" ? browser : chrome;
const DEFAULTS = {
  url: "https://example.com", width: 320, height: 260, position: "left",
  hotkey: BWHotkey.DEFAULT, darkMode: false
};
const $ = (id) => document.getElementById(id);
// Firefox umí zkratku prohlížeče změnit z rozšíření, Chrome/Brave ne.
const canUpdateCommand = !!(api.commands && typeof api.commands.update === "function");

let hotkey = BWHotkey.DEFAULT;
let recording = false;

function showHotkey(msg, warn) {
  $("hotkey").textContent = recording ? "Stiskni novou zkratku… (Esc = zrušit)" : BWHotkey.label(hotkey);
  $("hotkey").classList.toggle("recording", recording);
  if (msg) {
    setHint(msg, warn);
  } else {
    describeHotkey();
  }
}

function setHint(text, warn, link) {
  const h = $("hotkeyHint");
  h.textContent = text;
  h.classList.toggle("warn", !!warn);
  if (link) {
    h.append(" ");
    const a = document.createElement("a");
    a.textContent = link.text;
    a.addEventListener("click", link.onClick);
    h.append(a);
  }
}

async function describeHotkey() {
  if (canUpdateCommand) {
    if (BWHotkey.commandShortcut(hotkey)) {
      setHint("Funguje kdekoli v prohlížeči.");
    } else {
      setHint("Tuto kombinaci nejde použít jako zkratku prohlížeče – bude fungovat, jen když je fokus na stránce.", true);
    }
    return;
  }

  // Chrome / Brave: zkratka funguje na stránce; globální zkratka se nastavuje v prohlížeči.
  let browserKey = "";
  try {
    const cmds = await api.commands.getAll();
    const c = cmds.find((x) => x.name === "toggle-window");
    browserKey = (c && c.shortcut) || "";
  } catch {}
  const openShortcuts = {
    text: "Otevřít nastavení zkratek",
    onClick: () => api.tabs.create({ url: "chrome://extensions/shortcuts" })
  };
  if (browserKey) {
    setHint(`Prohlížeč má navíc nastavenou svou zkratku ${browserKey} (funguje i mimo stránku). Změnit nebo odebrat ji jde jen v prohlížeči.`,
      browserKey.replace(/\s/g, "") !== BWHotkey.label(hotkey), openShortcuts);
  } else {
    setHint("Funguje, když je fokus na stránce nebo v okénku. Pro zkratku fungující všude (i v adresním řádku) ji nastav i v prohlížeči.",
      false, openShortcuts);
  }
}

$("hotkey").addEventListener("click", () => {
  recording = !recording;
  showHotkey();
});

$("hotkeyReset").addEventListener("click", () => {
  recording = false;
  hotkey = BWHotkey.DEFAULT;
  showHotkey();
});

document.addEventListener("keydown", (e) => {
  if (!recording) return;
  e.preventDefault();
  e.stopPropagation();
  if (e.key === "Escape" && !e.ctrlKey && !e.altKey && !e.shiftKey && !e.metaKey) {
    recording = false;
    showHotkey();
    return;
  }
  const hk = BWHotkey.fromEvent(e);
  if (!hk) return; // samotný modifikátor – čekáme na klávesu
  if (!BWHotkey.isSafe(hk)) {
    showHotkey(`${BWHotkey.label(hk)} nejde – zkratka musí obsahovat Ctrl, Alt nebo Meta (nebo to musí být F-klávesa).`, true);
    return;
  }
  recording = false;
  hotkey = hk;
  showHotkey();
}, true);

api.storage.local.get(DEFAULTS).then((s) => {
  $("url").value = s.url;
  $("width").value = s.width;
  $("height").value = s.height;
  $("position").value = s.position;
  $("darkMode").checked = !!s.darkMode;
  hotkey = BWHotkey.normalize(s.hotkey);
  showHotkey();
});

$("save").addEventListener("click", async () => {
  recording = false;
  let url = $("url").value.trim();
  if (url && !/^https?:\/\//i.test(url)) url = "https://" + url;

  const old = await api.storage.local.get({ url: DEFAULTS.url });
  const changed = url !== old.url;

  await api.storage.local.set({
    url,
    ...(changed ? { lastUrl: "" } : {}), // nová URL = začít znovu od ní
    width: Math.max(100, +$("width").value || 320),
    height: Math.max(60, +$("height").value || 260),
    position: $("position").value,
    hotkey,
    darkMode: $("darkMode").checked
  });

  $("url").value = url;
  showHotkey();
  $("status").textContent = "Uloženo ✓";
  setTimeout(() => ($("status").textContent = ""), 1500);
});
