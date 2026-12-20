// The page's only way out: its window, and its link to Spotify (both through the app, app/main.js).
'use strict';
const { contextBridge, ipcRenderer } = require('electron');
const subs = [];
ipcRenderer.on('rp', (e, m) => { for (const f of subs) try { f(m); } catch (err) {} });
contextBridge.exposeInMainWorld('rpApp', {
  bounds: () => ipcRenderer.sendSync('rp-sync', { t: 'bounds' }),
  move: (x, y) => ipcRenderer.sendSync('rp-sync', { t: 'move', x: +x, y: +y }),
  size: (w, h) => ipcRenderer.sendSync('rp-sync', { t: 'size', w: +w, h: +h }),
  send: (m) => ipcRenderer.send('rp', JSON.parse(JSON.stringify(m))),
  on: (f) => { if (typeof f === 'function') subs.push(f); },
});
