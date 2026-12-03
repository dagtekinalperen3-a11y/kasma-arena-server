// Yalnız Latin + Latin Genişletilmiş (Türkçe harfler) alt kümeleri
import '@fontsource/alegreya-sans/latin-400.css';
import '@fontsource/alegreya-sans/latin-ext-400.css';
import '@fontsource/alegreya-sans/latin-700.css';
import '@fontsource/alegreya-sans/latin-ext-700.css';
import '@fontsource/alegreya-sans-sc/latin-500.css';
import '@fontsource/alegreya-sans-sc/latin-ext-500.css';
import '@fontsource/alegreya-sans-sc/latin-700.css';
import '@fontsource/alegreya-sans-sc/latin-ext-700.css';
import '@fontsource/alegreya-sans-sc/latin-800.css';
import '@fontsource/alegreya-sans-sc/latin-ext-800.css';
import './ui/style.css';

import { initAudio } from './audio/audio';
import { music } from './audio/music';
import { core } from './engine/core';
import { CHARACTERS, REGIONS, STORY, TIPS } from './game/data';
import { fmt, RunScene, SRC_LABEL, type RunResult } from './game/run';
import { persist, save } from './game/save';
import { renderTrackToWav } from './audio/music';
import { buses } from './audio/audio';
import { icon } from './ui/icons';
import { bind, fadeTo, hideOverlay, showOverlay, showStory, toast } from './ui/ui';
import { CampScene } from './world/camp';
import { MapScene } from './world/worldmap';

const canvas = document.getElementById('game') as HTMLCanvasElement;
core.init(canvas);
(window as any).__evolve = { core, music };

const nav = {
  toMap: () => fadeTo(() => core.setScene(new MapScene({ start: (r) => goRun(r), back: () => goCamp() }))),
};

function goCamp(after?: () => void) {
  fadeTo(() => {
    core.setScene(new CampScene(nav));
    after?.();
  });
}

function goRun(region: number) {
  fadeTo(() => {
    save.runs++;
    persist();
    core.setScene(new RunScene(region, (r) => onRunEnd(r)));
  });
}

function onRunEnd(r: RunResult) {
  const firstClear = r.victory && !save.cleared[r.region];
  save.parts += r.parts;
  save.kills += r.kills;
  if (!r.victory && !r.abandoned) save.deaths++;
  if (r.victory) {
    if (firstClear) { save.cleared[r.region] = true; save.cores++; }
    if (!save.best[r.region] || r.time < save.best[r.region]) save.best[r.region] = r.time;
  }
  persist();
  const R = REGIONS[r.region];
  const dmg = Object.entries(r.dmgBy).reduce<Record<string, number>>((acc, [k, v]) => { const n = SRC_LABEL[k] ?? k; acc[n] = (acc[n] ?? 0) + v; return acc; }, {});
  const rows = Object.entries(dmg).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const total = rows.reduce((a, b) => a + b[1], 0) || 1;
  const nextChar = CHARACTERS.find((c) => c.unlockRegion === r.region);
  const o = showOverlay(`
    <div class="paper panel results" style="max-width:520px">
      <span class="seal">${r.victory ? 'ZAFER' : r.abandoned ? 'GERİ ÇEKİLDİN' : 'DÜŞTÜN'}</span>
      <p class="big">${R.name}</p>
      <table>
        <tr><td>Süre</td><td>${fmt(r.time)}</td></tr>
        <tr><td>Seviye</td><td>${r.level}</td></tr>
        <tr><td>Yaratık</td><td>${r.kills}</td></tr>
        <tr><td>Kampa giden parça</td><td>+${r.parts} ${icon('parca').replace('<svg', '<svg style="width:18px;height:18px;vertical-align:-3px"')}</td></tr>
        ${firstClear ? `<tr><td>İlk zafer</td><td>+1 ${icon('cekirdek').replace('<svg', '<svg style="width:18px;height:18px;vertical-align:-3px"')}</td></tr>` : ''}
      </table>
      ${rows.length ? `<p style="margin:6px 0 4px;font-family:var(--title)">Hasar dökümü</p>
      <table style="font-size:16px;margin-top:0">${rows.map(([k, v]) => `<tr><td>${k}</td><td>${Math.round(v)} · %${Math.round(v / total * 100)}</td></tr>`).join('')}</table>` : ''}
      ${!r.victory ? `<p style="font-size:15px;color:var(--ink-soft)">İpucu: ${TIPS[Math.floor(Math.random() * TIPS.length)]}</p>` : ''}
      <div class="row"><span class="spacer"></span><button class="btn primary" id="ok">Kampa dön <span class="k">E</span></button></div>
    </div>`, (a) => { if (a === 'use') done(); });
  let closed = false;
  const done = () => {
    if (closed) return;
    closed = true;
    hideOverlay();
    goCamp(() => {
      if (firstClear && !save.seenStory[r.region]) {
        save.seenStory[r.region] = true; persist();
        setTimeout(() => showStory(R.boss + ' YIKILDI', STORY.afterBoss[r.region], () => {
          if (nextChar) toast(nextChar.name, save.built.yuva ? 'Yuva\'da seni bekliyor.' : 'Kampta Yuva\'yı kur; seni orada bekleyecek.', 3500);
        }), 500);
      }
    });
  };
  bind(o, '#ok', done);
}

// ------------------------------------------------------------- BAŞLIK EKRANI
function title() {
  const camp = new CampScene(nav, true);
  core.setScene(camp);
  const wrap = document.createElement('div');
  wrap.className = 'title-wrap';
  const name = 'EVOLVE';
  wrap.innerHTML = `
    <div class="logo">${[...name].map((c, i) => `<span style="transform:rotate(${[-4, 3, -2, 4, -3, 2][i]}deg) translateY(${[0, -4, 2, -2, 3, 0][i]}px)">${c}</span>`).join('')}<span class="ar" style="transform:rotate(-2deg) translateY(6px);margin-left:10px">ARENA</span></div>
    <div class="tagline">Kırık arenada, her savaşta değişen küçük bir yaratık.</div>
    <div class="menu"><button class="btn primary" id="play">${save.seenIntro ? 'Devam et' : 'Başla'}</button></div>`;
  document.body.appendChild(wrap);
  const cr = document.createElement('div');
  cr.className = 'credits';
  cr.textContent = 'Klavye: WASD · Boşluk · E   ·   Dokunmatik: sol yarı yürü, ATIL tuşu';
  document.body.appendChild(cr);
  const start = () => {
    initAudio(save.settings.music, save.settings.sfx);
    wrap.remove(); cr.remove();
    fadeTo(() => { camp.enterCamp(); camp.titleMode = false; });
  };
  wrap.querySelector('#play')!.addEventListener('click', start);
  const key = (e: KeyboardEvent) => { if (e.code === 'Enter' || e.code === 'Space') { window.removeEventListener('keydown', key); start(); } };
  window.addEventListener('keydown', key);
}

// tanıtım videosu kaydı için: ?demo=bölge
const params = new URLSearchParams(location.search);
if (params.has('demo')) {
  const r = +(params.get('demo') || 0);
  if (params.get('char')) save.char = params.get('char')!;
  core.setScene(new RunScene(r, () => {}));
  const cap = params.get('caption');
  if (cap) {
    const el = document.createElement('div');
    el.className = 'clip-caption paper';
    el.textContent = cap;
    document.body.appendChild(el);
    (window as any).__setCaption = (t: string) => { el.textContent = t; el.style.display = t ? '' : 'none'; };
  }
} else {
  title();
}
void music;
(window as any).__renderTrack = async (name: string, sec: number) => {
  const blob = await renderTrackToWav(name, sec, (c) => { const g = c.createGain(); g.gain.value = 0.9; g.connect(c.destination); const conv = c.createConvolver(); const len = c.sampleRate * 2; const ib = c.createBuffer(2, len, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = ib.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.8); } conv.buffer = ib; const rv = c.createGain(); rv.gain.value = 0.3; rv.connect(conv).connect(c.destination); return { c, dest: g, rev: rv }; });
  const buf = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000)); return btoa(s);
};
void buses;
