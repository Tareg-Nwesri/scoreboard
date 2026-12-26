// Tells the app which language the page is in, so the menu and dialogs match it.
const { ipcRenderer } = require('electron');

window.addEventListener('DOMContentLoaded', () => {
  const send = () => ipcRenderer.send('lang', document.documentElement.lang);
  new MutationObserver(send).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  send();
});
