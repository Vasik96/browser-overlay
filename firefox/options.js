const api = typeof browser !== "undefined" ? browser : chrome;
const DEFAULTS = { url: "https://example.com", width: 320, height: 260, position: "left" };
const $ = (id) => document.getElementById(id);

api.storage.local.get(DEFAULTS).then((s) => {
  $("url").value = s.url;
  $("width").value = s.width;
  $("height").value = s.height;
  $("position").value = s.position;
});

$("save").addEventListener("click", async () => {
  let url = $("url").value.trim();
  if (url && !/^https?:\/\//i.test(url)) url = "https://" + url;

  const old = await api.storage.local.get({ url: DEFAULTS.url });
  const changed = url !== old.url;

  await api.storage.local.set({
    url,
    ...(changed ? { lastUrl: "" } : {}), // nová URL = začít znovu od ní
    width: Math.max(100, +$("width").value || 320),
    height: Math.max(60, +$("height").value || 260),
    position: $("position").value
  });

  $("url").value = url;
  $("status").textContent = "Uloženo ✓";
  setTimeout(() => ($("status").textContent = ""), 1500);
});
