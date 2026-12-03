const api = typeof browser !== "undefined" ? browser : chrome;
const RULE_ID = 1;

async function updateRules() {
  const { url, lastUrl } = await api.storage.local.get({ url: "https://example.com", lastUrl: "" });
  const hosts = new Set();
  for (const u of [url, lastUrl]) {
    try { hosts.add(new URL(u).hostname); } catch {}
  }

  const addRules = hosts.size
    ? [{
        id: RULE_ID,
        priority: 1,
        action: {
          type: "modifyHeaders",
          responseHeaders: [
            { header: "x-frame-options", operation: "remove" },
            { header: "content-security-policy", operation: "remove" }
          ]
        },
        condition: { requestDomains: [...hosts], resourceTypes: ["sub_frame"] }
      }]
    : [];

  await api.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: [RULE_ID],
    addRules
  });
}

api.runtime.onInstalled.addListener(updateRules);
// Stav zobrazení se už neukládá – úklid po starších verzích.
api.runtime.onInstalled.addListener(() => { api.storage.local.remove("visible").catch(() => {}); });
api.runtime.onStartup.addListener(updateRules);
api.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && (changes.url || changes.lastUrl)) updateRules();
});
updateRules();

api.commands.onCommand.addListener(async (command) => {
  if (command !== "toggle-window") return;
  const [tab] = await api.tabs.query({ active: true, currentWindow: true });
  if (tab && tab.id != null) {
    try { await api.tabs.sendMessage(tab.id, { type: "toggle", source: "command" }); } catch {}
  }
});

// Zkratka stisknutá ve chvíli, kdy je fokus uvnitř okénka – předat hlavní stránce.
api.runtime.onMessage.addListener((msg, sender) => {
  if (!msg || msg.type !== "toggle-from-frame" || !sender.tab || sender.tab.id == null) return;
  api.tabs.sendMessage(sender.tab.id, { type: "toggle", source: "frame" }, { frameId: 0 }).catch(() => {});
});

// Firefox umí zkratku prohlížeče přenastavit podle zkratky z nastavení.
async function syncCommand() {
  const { hotkey } = await api.storage.local.get({ hotkey: BWHotkey.DEFAULT });
  const shortcut = BWHotkey.commandShortcut(hotkey) || "";
  try {
    await api.commands.update({ name: "toggle-window", shortcut });
  } catch {
    // Neplatná / nepodporovaná kombinace – zkratku prohlížeče raději odebrat,
    // ať nezůstane viset ta stará. Na stránce pak funguje přes content script.
    try { await api.commands.update({ name: "toggle-window", shortcut: "" }); } catch {}
  }
}

api.runtime.onInstalled.addListener(syncCommand);
api.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.hotkey) syncCommand();
});
