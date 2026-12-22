// Saves every video, goes offline, then plays the start and end of each: node test.js [url] (needs Playwright; without a url it serves this folder).
const { chromium } = require('playwright'), assert = require('assert'), http = require('http'), fs = require('fs'), path = require('path');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mp4': 'video/mp4', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((q, r) => {
  const f = path.join(__dirname, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'text/plain' }); fs.createReadStream(f).pipe(r);
});
(async () => {
  await new Promise(k => server.listen(0, '127.0.0.1', k));
  const url = process.argv[2] || `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const context = await browser.newContext({ viewport: { width: 360, height: 740 } }), page = await context.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(url);
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  const videos = await page.evaluate(() => VIDEOS.map(v => ({ id: v.s + '/' + v.file, sec: v.sec, vtt: !!v.vtt })));
  await page.click('#save button:first-child');
  await page.getByText(`${videos.length} of ${videos.length} saved`).waitFor({ timeout: 600000 });
  await context.setOffline(true); server.closeAllConnections(); server.close();
  for (const v of videos) {
    await page.goto(url + '#' + v.id);
    await page.reload();
    const got = await page.evaluate(async () => {
      const p = document.querySelector('video'), wait = n => new Promise((ok, no) => { p.addEventListener(n, ok, { once: true }); setTimeout(() => no(new Error(n + ' timed out')), 15000); });
      if (p.textTracks[0]) p.textTracks[0].mode = 'showing';
      if (!p.currentTime) await wait('timeupdate');
      p.currentTime = p.duration - 2; await wait('seeked');
      return { duration: p.duration, cues: p.textTracks[0]?.cues?.length, wide: document.documentElement.scrollWidth };
    });
    assert(Math.abs(got.duration - v.sec) < 1, v.id + ' duration'); assert(got.wide <= 360, v.id + ' scrolls sideways');
    if (v.vtt) assert(got.cues > 0, v.id + ' has no captions');
  }
  assert.deepEqual(errors, []);
  await browser.close();
  console.log(`${videos.length} videos play offline`);
})().catch(e => { console.error(e); process.exit(1); });
