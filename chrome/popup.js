const api = typeof browser !== "undefined" ? browser : chrome;

document.addEventListener("dblclick", () => {
  api.runtime.openOptionsPage();
});
