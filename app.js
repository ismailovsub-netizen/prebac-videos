'use strict';
// VIDEOS comes from videos.js, which build.py writes: [{s, file, title, section, sec, bytes, v, vtt}]
const NAMES = { physics: 'Physics', chemistry: 'Chemistry', maths: 'Maths', biology: 'Biology', english: 'English' };
const KEY = 'prebac-videos', MEDIA = 'prebac-videos-media';
const app = document.getElementById('app');
// Opened from a downloaded copy of the repo, every video is already on the device.
const local = location.protocol === 'file:';
const canSave = !local && 'serviceWorker' in navigator && 'caches' in window;
const id = v => v.s + '/' + v.file;
const url = v => new URL(`videos/${v.s}/${encodeURIComponent(v.file)}?v=${v.v}`, location.href).href;
const esc = t => t.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const mb = vs => Math.ceil(vs.reduce((n, v) => n + v.bytes, 0) / 1e6) + ' MB';
const mins = vs => Math.round(vs.reduce((n, v) => n + v.sec, 0) / 60) + ' min';
const clock = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');

let watched = [];
try { watched = JSON.parse(localStorage.getItem(KEY)) || []; } catch {}
let saved = new Set(), saving = false, stop = false, message = '', shown = VIDEOS, track, abort;

function setWatched(v, on) {
  watched = watched.filter(x => x !== id(v));
  if (on) watched.push(id(v));
  try { localStorage.setItem(KEY, JSON.stringify(watched)); } catch {}
}

async function readSaved() {
  if (!canSave) return;
  const cache = await caches.open(MEDIA), current = new Set(VIDEOS.map(url));
  for (const { url: u } of await cache.keys()) current.has(u) ? saved.add(u) : await cache.delete(u);
}

// Reads the video itself instead of handing the response to the cache, because a dropped connection can go silent without an error.
async function download(v) {
  for (let attempt = 1; ; attempt++) {
    abort = new AbortController();
    let timer;
    const alive = () => { clearTimeout(timer); timer = setTimeout(() => abort.abort(), 10000); };
    try {
      alive();
      const r = await fetch(url(v), { cache: 'no-store', signal: abort.signal });
      if (r.status !== 200) throw new Error('HTTP ' + r.status);
      const parts = [], reader = r.body.getReader();
      for (let x; !(x = await reader.read()).done;) { parts.push(x.value); alive(); }
      const blob = new Blob(parts, { type: 'video/mp4' });
      if (blob.size !== v.bytes) throw new Error('incomplete');
      return blob;
    } catch (e) {
      if (stop || attempt === 4) throw e;
    } finally { clearTimeout(timer); }
  }
}

async function save(vs) {
  saving = true; stop = false; message = '';
  navigator.storage?.persist?.().catch(() => {});
  try {
    const cache = await caches.open(MEDIA);
    for (const v of vs) {
      if (stop) break;
      if (saved.has(url(v))) continue;
      status();
      const blob = await download(v);
      await cache.put(url(v), new Response(blob, { headers: { 'Content-Type': 'video/mp4', 'Content-Length': blob.size } }));
      saved.add(url(v));
    }
  } catch (e) {
    if (!stop) message = e.name === 'QuotaExceededError' ? 'There is no room left for more videos. Free some space, or remove a subject here.'
      : 'Saving stopped. Check your internet connection, then tap Save again to carry on.';
  }
  saving = false; status();
}

async function remove(vs) {
  const cache = await caches.open(MEDIA);
  for (const v of vs) { await cache.delete(url(v)); saved.delete(url(v)); }
  status();
}

// Updates text in place, so a playing video is never interrupted.
function status() {
  for (const el of app.querySelectorAll('[data-meta]')) {
    const v = VIDEOS[el.dataset.meta];
    el.textContent = clock(v.sec) + (saved.has(url(v)) ? ' · Saved' : '');
  }
  const box = document.getElementById('save');
  if (!canSave) { box.hidden = true; return; }
  const left = shown.filter(v => !saved.has(url(v))), done = shown.length - left.length;
  const [main, del] = box.querySelectorAll('button');
  main.hidden = !left.length;
  main.textContent = saving ? 'Stop saving' : `Save ${done ? 'the rest' : 'all'} for offline (${mb(left)})`;
  del.hidden = !done || saving;
  box.querySelector('[role=status]').textContent = (saving ? 'Saving, keep this page open. ' : '') + `${done} of ${shown.length} saved on this device.`;
  box.querySelector('[role=alert]').textContent = message;
}

const saveBox = `<div id="save"><button></button><button class="plain">Remove saved videos</button><p class="note" role="status"></p><p class="note bad" role="alert"></p></div>`;

function home() {
  shown = VIDEOS;
  const rows = Object.keys(NAMES).map(s => [s, VIDEOS.filter(v => v.s === s)]).filter(([, vs]) => vs.length).map(([s, vs]) =>
    `<div class="row go" data-s="${s}"><i></i><a href="#${s}"><b>${NAMES[s]}</b><small>${vs.length} videos · ${mins(vs)} · ${vs.filter(v => watched.includes(id(v))).length} watched</small></a></div>`);
  return `<h1>Pre-Bac videos</h1><div class="list">${rows.join('')}</div>${saveBox}` + (canSave ? `
<details><summary>Put it on your phone</summary><p>Do this first, then open the app from its icon and save the videos there. On iPhone, videos saved in Safari don't carry over to the app.</p>
<p><b>iPhone:</b> in Safari, tap Share, then Add to Home Screen.</p><p><b>Android:</b> in Chrome, open the menu, then tap Add to Home screen or Install app.</p></details>` : '');
}

function subject(s, playing) {
  shown = VIDEOS.filter(v => v.s === s);
  let section, html = '';
  for (const v of shown) {
    if (v.section !== section) { html += (section === undefined ? '' : '</div>') + `<h2>${esc(v.section)}</h2><div class="list">`; section = v.section; }
    const i = VIDEOS.indexOf(v);
    html += `<div class="row${v === playing ? ' on' : ''}"><a href="#${esc(id(v))}"${v === playing ? ' aria-current="true"' : ''}><b>${esc(v.title)}</b><small data-meta="${i}"></small></a>
<label><input type="checkbox" data-watched="${i}" aria-label="Watched: ${esc(v.title)}"${watched.includes(id(v)) ? ' checked' : ''}></label></div>`;
  }
  return `<a class="back" href="#">‹ All subjects</a><h1>${NAMES[s]}</h1>` +
    (playing ? `<video controls playsinline></video><p><b>${esc(playing.title)}</b></p><p class="note bad" id="error" role="alert"></p>` : '') + html + '</div>' + saveBox;
}

function start(v) {
  const video = app.querySelector('video');
  if (v.vtt) {
    // A blob, because browsers refuse subtitle files when the page is opened from disk.
    track = URL.createObjectURL(new Blob([v.vtt], { type: 'text/vtt' }));
    video.innerHTML = `<track kind="captions" srclang="en" label="English" src="${track}">`;
  }
  video.onerror = () => { document.getElementById('error').textContent = local || saved.has(url(v)) ? 'This video could not be played.' : 'This video is not saved on this device, and it could not be loaded. Connect to the internet and try again.'; };
  video.onended = () => { setWatched(v, true); app.querySelector(`[data-watched="${VIDEOS.indexOf(v)}"]`).checked = true; };
  video.src = local ? url(v).split('?')[0] : url(v);
  video.play().catch(() => {});
}

function show() {
  if (track) { URL.revokeObjectURL(track); track = null; }
  let hash = '';
  try { hash = decodeURIComponent(location.hash.slice(1)); } catch {}
  const playing = VIDEOS.find(v => id(v) === hash), s = playing ? playing.s : hash;
  const known = VIDEOS.some(v => v.s === s);
  document.body.dataset.s = known ? s : '';
  document.title = playing ? playing.title : known ? NAMES[s] + ' videos' : 'Pre-Bac videos';
  app.innerHTML = known ? subject(s, playing) : home();
  if (!saving) message = '';
  status();
  scrollTo(0, 0);
  app.focus({ preventScroll: true });
  if (playing) start(playing);
}

app.addEventListener('change', e => { if (e.target.dataset.watched) setWatched(VIDEOS[e.target.dataset.watched], e.target.checked); });
app.addEventListener('click', e => {
  if (!e.target.matches('#save button')) return;
  if (e.target.matches('.plain')) remove(shown);
  else if (saving) { stop = true; abort?.abort(); }
  else save(shown);
});
addEventListener('hashchange', show);
if (canSave) navigator.serviceWorker.register('sw.js');
show();
readSaved().then(status);
