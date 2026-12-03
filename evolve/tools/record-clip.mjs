// Dikey (9:16) tanıtım videosu kaydedici — TikTok / Reels / Shorts.
// Oyunu otomatik pilotla oynatır, her kareyi tek tek çizer (takılma olmaz),
// müziği oyunun kendi notalarından WAV'a çevirir ve ffmpeg ile MP4 yapar.
//
// Kullanım (önce `npm run dev` açık olmalı):
//   node tools/record-clip.mjs --region 0 --char kor --seconds 20 --skip 90 \
//        --caption "Her savaşta bedeni değişen bir yaratık" --out clips/kor.mp4
//
// Gerekenler: Node 18+, `npx playwright install chromium` (bir kez), ffmpeg.

import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, v, i, a) => {
  if (v.startsWith('--')) acc.push([v.slice(2), a[i + 1] && !a[i + 1].startsWith('--') ? a[i + 1] : 'true']);
  return acc;
}, []));

const region = +(args.region ?? 0);
const char = args.char ?? 'filiz';
const seconds = +(args.seconds ?? 20);
const skip = +(args.skip ?? 60);          // kayıttan önce kaç saniye oynansın (ekran dolsun)
const fps = +(args.fps ?? 30);
const url = args.url ?? 'http://localhost:5173/';
const out = args.out ?? `clips/${char}-r${region}.mp4`;
const caption = args.caption ?? '';
const captionSec = +(args.captionSec ?? 3);
const muts = (args.muts ?? '').split(',').filter(Boolean);
const track = args.track ?? (region === 4 ? 'heart' : region >= 2 ? 'battleB' : 'battleA');
const boss = args.boss === 'true';
const zoom = +(args.zoom ?? 0.78);
const gl = args.gpu === 'true' ? [] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];

const tmp = join(dirname(out), '.frames-' + Date.now());
mkdirSync(tmp, { recursive: true });

const browser = await chromium.launch({ args: [...gl, '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
page.setDefaultTimeout(180000);
page.on('pageerror', (e) => console.error('sayfa hatası:', e.message));
await page.goto(url);
await page.evaluate(() => localStorage.setItem('evolvearena_v1', JSON.stringify({
  cleared: [true, true, true, true, false], built: { demirhane: true, yuva: true }, tree: 2,
  unlocked: ['filiz', 'tosun', 'kor', 'sis', 'saka'], seenIntro: true, upg: { can: 3, hasar: 2, zirh: 2 },
})));
const q = new URLSearchParams({ demo: String(region), char, ...(caption ? { caption } : {}) });
await page.goto(url + '?' + q.toString());
await page.waitForTimeout(1500);
await page.evaluate(({ muts, zoom }) => {
  const w = window;
  w.__bot = true;
  w.__god = true;
  w.__botBrave = true;
  w.__camZoom = zoom;
  w.__evolve.core.manual = true;
  const run = w.__evolve.core.current;
  for (const m of muts) run.player.setMutation(m);
  run.buildHud();
  if (w.__setCaption) w.__setCaption('');
}, { muts, zoom });

// ısınma: ekran dolsun (kayıt yok, hızlı)
console.log(`ısınma ${skip} sn...`);
await page.evaluate(({ skip, boss }) => {
  const w = window, core = w.__evolve.core, run = core.current;
  for (let i = 0; i < skip * 20; i++) {
    if (document.querySelector('#overlay:not(.hidden)')) document.querySelector('#overlay').classList.add('hidden');
    core.tick(1 / 20, false);
  }
  if (boss) run.runT = run.def.duration - 0.5;
  run.player.hp = run.player.maxHp;
}, { skip, boss });
await page.evaluate((d) => { window.__botCardDelay = d; }, 1100);

console.log(`kayıt ${seconds} sn, ${fps} fps...`);
const total = Math.round(seconds * fps);
for (let f = 0; f < total; f++) {
  await page.evaluate(({ f, fps, caption, captionSec }) => {
    const w = window;
    if (w.__setCaption) w.__setCaption(f < captionSec * fps ? caption : '');
    w.__evolve.core.tick(1 / fps);
  }, { f, fps, caption, captionSec });
  await page.screenshot({ path: join(tmp, `f${String(f).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 90, timeout: 180000 });
  if (f % fps === 0) process.stdout.write(`\r${Math.round(f / total * 100)}%`);
}
console.log('\rmüzik çiziliyor...');
const b64 = await page.evaluate(({ track, seconds }) => window.__renderTrack(track, seconds + 0.5), { track, seconds });
writeFileSync(join(tmp, 'music.wav'), Buffer.from(b64, 'base64'));
await browser.close();

mkdirSync(dirname(out), { recursive: true });
if (existsSync(out)) rmSync(out);
execFileSync('ffmpeg', ['-loglevel', 'error', '-framerate', String(fps), '-i', join(tmp, 'f%05d.jpg'), '-i', join(tmp, 'music.wav'),
  '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-preset', 'medium', '-c:a', 'aac', '-b:a', '160k',
  '-af', `afade=t=out:st=${Math.max(0, seconds - 1.2)}:d=1.2`, '-shortest', '-movflags', '+faststart', out]);
rmSync(tmp, { recursive: true, force: true });
console.log('hazır:', out);
