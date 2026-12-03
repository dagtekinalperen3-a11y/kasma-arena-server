// Ses motoru: bütün sesler kodla, elle yazılmış notalardan çalınır.
// Hazır müzik dosyası yok, yapay zekâ müziği yok.
//  - SAZ: Karplus-Strong telli çalgı (çift tel, hafif akortsuz -> saz tınısı)
//  - NEY: nefesli, vibratolu sinüs + nefes gürültüsü
//  - DARBUKA: düm / tek / ka
//  - DEM: kök + beşli sürekli ses (lowpass testere)

let ctx: AudioContext | null = null;
let master: GainNode, musicBus: GainNode, sfxBus: GainNode, reverbBus: GainNode;
const plucks = new Map<string, AudioBuffer>();
let _noise: AudioBuffer | null = null;
function noise(c: BaseAudioContext): AudioBuffer {
  if (_noise) return _noise;
  _noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
  const d = _noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return _noise;
}

export function audioReady() { return !!ctx; }
export function actx() { return ctx; }
export function buses() { return ctx ? { music: musicBus as AudioNode, sfx: sfxBus as AudioNode, rev: reverbBus as AudioNode } : null; }

export function initAudio(musicVol: number, sfxVol: number) {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new AudioContext({ latencyHint: 'interactive' });
  } catch { return; }
  master = ctx.createGain(); master.gain.value = 0.9;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14; comp.ratio.value = 3.5; comp.attack.value = 0.005; comp.release.value = 0.2;
  master.connect(comp).connect(ctx.destination);
  musicBus = ctx.createGain(); musicBus.gain.value = musicVol; musicBus.connect(master);
  sfxBus = ctx.createGain(); sfxBus.gain.value = sfxVol; sfxBus.connect(master);
  // oda yankısı
  const conv = ctx.createConvolver();
  conv.buffer = impulse(ctx, 2.4, 2.8);
  reverbBus = ctx.createGain(); reverbBus.gain.value = 0.32;
  reverbBus.connect(conv).connect(master);
}

export function setVolumes(music: number, sfx: number) {
  if (!ctx) return;
  musicBus.gain.setTargetAtTime(music, ctx.currentTime, 0.05);
  sfxBus.gain.setTargetAtTime(sfx, ctx.currentTime, 0.05);
}

function impulse(c: BaseAudioContext, sec: number, decay: number) {
  const len = Math.floor(c.sampleRate * sec);
  const b = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay) * (i < 300 ? i / 300 : 1);
  }
  return b;
}

// ------------------------------------------------------------------ ÇALGILAR

/** Karplus-Strong tel sesi. bright: 0..1 (saz için yüksek, kanun için orta). */
function pluckBuffer(c: BaseAudioContext, freq: number, bright: number, dur = 1.8): AudioBuffer {
  const key = freq.toFixed(1) + '_' + bright + '_' + c.sampleRate;
  const hit = plucks.get(key);
  if (hit) return hit;
  const sr = c.sampleRate;
  const len = Math.floor(sr * dur);
  const buf = c.createBuffer(1, len, sr);
  const out = buf.getChannelData(0);
  // iki tel (saz'ın çift teli), biri 3 cent yukarıda
  for (const [f, amp] of [[freq, 0.55], [freq * 1.0017, 0.45]] as const) {
    const N = Math.max(2, Math.round(sr / f));
    const ring = new Float32Array(N);
    for (let i = 0; i < N; i++) ring[i] = Math.random() * 2 - 1;
    // tezene: önce kısa bir alçak geçiren ile yumuşat
    for (let k = 0; k < (bright > 0.6 ? 0 : 2); k++) for (let i = 1; i < N; i++) ring[i] = (ring[i] + ring[i - 1]) * 0.5;
    let idx = 0;
    const damp = 0.4985 + bright * 0.0012;
    for (let i = 0; i < len; i++) {
      const a = ring[idx], b = ring[(idx + 1) % N];
      const v = (a + b) * damp;
      ring[idx] = v;
      out[i] += a * amp;
      idx = (idx + 1) % N;
    }
  }
  plucks.set(key, buf);
  return buf;
}

export type Out = { c: BaseAudioContext; dest: AudioNode; rev: AudioNode | null };
function defaultOut(kind: 'music' | 'sfx'): Out | null {
  if (!ctx) return null;
  return { c: ctx, dest: kind === 'music' ? musicBus : sfxBus, rev: reverbBus };
}

export function pluck(o: Out, t: number, freq: number, vol: number, opts: { bright?: number; dur?: number; rev?: number; pan?: number } = {}) {
  const src = o.c.createBufferSource();
  src.buffer = pluckBuffer(o.c, freq, opts.bright ?? 0.7, opts.dur ?? 1.8);
  const g = o.c.createGain(); g.gain.value = vol;
  const p = o.c.createStereoPanner(); p.pan.value = opts.pan ?? 0;
  src.connect(g).connect(p).connect(o.dest);
  if (o.rev && (opts.rev ?? 0.3) > 0) { const r = o.c.createGain(); r.gain.value = opts.rev ?? 0.3; g.connect(r).connect(o.rev); }
  src.start(t);
}

export function ney(o: Out, t: number, freq: number, dur: number, vol: number) {
  const c = o.c;
  const g = c.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.12);
  g.gain.setValueAtTime(vol, t + Math.max(0.12, dur - 0.2));
  g.gain.linearRampToValueAtTime(0, t + dur + 0.15);
  const o1 = c.createOscillator(); o1.type = 'sine'; o1.frequency.value = freq;
  const o2 = c.createOscillator(); o2.type = 'triangle'; o2.frequency.value = freq * 2;
  const g2 = c.createGain(); g2.gain.value = 0.12;
  const lfo = c.createOscillator(); lfo.frequency.value = 5.2;
  const lg = c.createGain(); lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(freq * 0.006, t + Math.min(0.5, dur));
  lfo.connect(lg); lg.connect(o1.frequency); lg.connect(o2.frequency);
  // nefes
  const n = c.createBufferSource(); n.buffer = noise(c); n.loop = true;
  const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = freq * 2.2; bp.Q.value = 2.5;
  const ng = c.createGain(); ng.gain.value = 0.18;
  o1.connect(g); o2.connect(g2).connect(g); n.connect(bp).connect(ng).connect(g);
  g.connect(o.dest);
  if (o.rev) { const r = c.createGain(); r.gain.value = 0.7; g.connect(r).connect(o.rev); }
  const end = t + dur + 0.2;
  for (const s of [o1, o2, lfo, n]) { s.start(t); s.stop(end); }
}

export function drum(o: Out, t: number, kind: 'D' | 'T' | 'K' | 'B', vol: number) {
  const c = o.c;
  if (kind === 'D' || kind === 'B') {
    const low = kind === 'B';
    const os = c.createOscillator(); os.type = 'sine';
    os.frequency.setValueAtTime(low ? 95 : 120, t);
    os.frequency.exponentialRampToValueAtTime(low ? 48 : 58, t + (low ? 0.3 : 0.16));
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + (low ? 0.7 : 0.4));
    os.connect(g).connect(o.dest);
    os.start(t); os.stop(t + 0.8);
    const n = c.createBufferSource(); n.buffer = noise(c);
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = low ? 900 : 1600;
    const ng = c.createGain(); ng.gain.setValueAtTime(vol * 0.35, t); ng.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    n.connect(lp).connect(ng).connect(o.dest);
    n.start(t, Math.random()); n.stop(t + 0.1);
    if (low && o.rev) { const r = c.createGain(); r.gain.value = 0.3; g.connect(r).connect(o.rev); }
  } else {
    const n = c.createBufferSource(); n.buffer = noise(c);
    const bp = c.createBiquadFilter(); bp.type = 'bandpass';
    bp.frequency.value = kind === 'T' ? 3400 : 5200; bp.Q.value = kind === 'T' ? 1.4 : 0.9;
    const g = c.createGain();
    g.gain.setValueAtTime(vol * (kind === 'T' ? 0.9 : 0.5), t);
    g.gain.exponentialRampToValueAtTime(0.001, t + (kind === 'T' ? 0.09 : 0.045));
    n.connect(bp).connect(g).connect(o.dest);
    n.start(t, Math.random()); n.stop(t + 0.12);
    if (kind === 'T') {
      const os = c.createOscillator(); os.type = 'triangle'; os.frequency.value = 820;
      const og = c.createGain(); og.gain.setValueAtTime(vol * 0.25, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
      os.connect(og).connect(o.dest); os.start(t); os.stop(t + 0.06);
    }
  }
}

/** Sürekli dem (drone). Döndürülen fonksiyon sesi kapatır. */
export function drone(o: Out, t: number, freq: number, vol: number): (when: number) => void {
  const c = o.c;
  const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 2.5);
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520; lp.Q.value = 0.6;
  const oscs: OscillatorNode[] = [];
  for (const [f, det] of [[freq, -4], [freq, 5], [freq * 1.5, 0], [freq / 2, 2]] as const) {
    const os = c.createOscillator(); os.type = 'sawtooth'; os.frequency.value = f; os.detune.value = det;
    os.connect(lp); os.start(t); oscs.push(os);
  }
  const lfo = c.createOscillator(); lfo.frequency.value = 0.13;
  const lg = c.createGain(); lg.gain.value = 140; lfo.connect(lg).connect(lp.frequency); lfo.start(t); oscs.push(lfo);
  lp.connect(g).connect(o.dest);
  if (o.rev) { const r = c.createGain(); r.gain.value = 0.4; g.connect(r).connect(o.rev); }
  return (when: number) => {
    g.gain.cancelScheduledValues(when);
    g.gain.setValueAtTime(g.gain.value, when);
    g.gain.linearRampToValueAtTime(0, when + 1.2);
    for (const os of oscs) os.stop(when + 1.3);
  };
}

// ------------------------------------------------------------------ EFEKTLER

const lastPlay = new Map<string, number>();
function gate(name: string, minGap: number): boolean {
  if (!ctx) return false;
  const now = ctx.currentTime;
  const l = lastPlay.get(name) ?? -1;
  if (now - l < minGap) return false;
  lastPlay.set(name, now);
  return true;
}

function noiseHit(o: Out, t: number, f0: number, f1: number, dur: number, vol: number, type: BiquadFilterType = 'bandpass', q = 1) {
  const c = o.c;
  const n = c.createBufferSource(); n.buffer = noise(c);
  const f = c.createBiquadFilter(); f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur);
  const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  n.connect(f).connect(g).connect(o.dest);
  n.start(t, Math.random()); n.stop(t + dur + 0.02);
}

function tone(o: Out, t: number, type: OscillatorType, f0: number, f1: number, dur: number, vol: number) {
  const c = o.c;
  const os = c.createOscillator(); os.type = type;
  os.frequency.setValueAtTime(f0, t); os.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  os.connect(g).connect(o.dest); os.start(t); os.stop(t + dur + 0.02);
}

// Hicaz dizisi (D kökü) — toplama sesleri bu diziyle tırmanır
const HICAZ_CENTS = [0, 112, 386, 498, 702, 814, 996, 1200];
let pickN = 0, pickT = 0;

export const sfx = {
  ui() { const o = defaultOut('sfx'); if (!o || !gate('ui', 0.04)) return; const t = o.c.currentTime; tone(o, t, 'sine', 980, 700, 0.06, 0.25); tone(o, t, 'triangle', 1480, 1200, 0.03, 0.1); },
  paper() { const o = defaultOut('sfx'); if (!o || !gate('paper', 0.1)) return; noiseHit(o, o.c.currentTime, 2500, 6000, 0.18, 0.12, 'bandpass', 0.7); },
  hit() { const o = defaultOut('sfx'); if (!o || !gate('hit', 0.035)) return; const t = o.c.currentTime; noiseHit(o, t, 1800, 400, 0.07, 0.22, 'bandpass', 1.2); tone(o, t, 'sine', 220, 90, 0.08, 0.18); },
  kill() { const o = defaultOut('sfx'); if (!o || !gate('kill', 0.045)) return; const t = o.c.currentTime; tone(o, t, 'sine', 520 + Math.random() * 80, 160, 0.11, 0.2); noiseHit(o, t, 3000, 900, 0.06, 0.1); },
  pickup() {
    const o = defaultOut('sfx'); if (!o || !gate('pick', 0.03)) return;
    const t = o.c.currentTime;
    if (t - pickT > 0.7) pickN = 0;
    pickT = t;
    const deg = pickN % 8, oct = Math.floor(pickN / 8) % 2;
    pickN++;
    pluck(o, t, 587.33 * Math.pow(2, (HICAZ_CENTS[deg] + oct * 1200) / 1200), 0.12, { bright: 0.9, dur: 0.6, rev: 0.15 });
  },
  levelup() {
    const o = defaultOut('sfx'); if (!o) return; const t = o.c.currentTime;
    [0, 386, 702, 1200, 1586].forEach((c, i) => pluck(o, t + i * 0.07, 293.66 * Math.pow(2, c / 1200), 0.28, { bright: 0.8, rev: 0.5 }));
    drum(o, t, 'D', 0.4);
  },
  dash() { const o = defaultOut('sfx'); if (!o || !gate('dash', 0.08)) return; noiseHit(o, o.c.currentTime, 600, 3200, 0.16, 0.22, 'bandpass', 1.5); },
  hurt() { const o = defaultOut('sfx'); if (!o || !gate('hurt', 0.12)) return; const t = o.c.currentTime; tone(o, t, 'square', 180, 70, 0.18, 0.12); noiseHit(o, t, 900, 200, 0.15, 0.25, 'lowpass', 0.8); },
  shoot(kind: string) {
    const o = defaultOut('sfx'); if (!o || !gate('shoot' + kind, 0.06)) return; const t = o.c.currentTime;
    switch (kind) {
      case 'tohum': tone(o, t, 'sine', 700, 300, 0.07, 0.12); noiseHit(o, t, 1200, 2400, 0.04, 0.05); break;
      case 'darbe': drum(o, t, 'D', 0.35); noiseHit(o, t, 500, 150, 0.15, 0.2, 'lowpass'); break;
      case 'kor': noiseHit(o, t, 400, 1600, 0.25, 0.15, 'bandpass', 0.8); break;
      case 'pence': noiseHit(o, t, 5000, 1500, 0.09, 0.16, 'highpass', 0.5); break;
      case 'tuy': noiseHit(o, t, 2200, 5200, 0.1, 0.12, 'bandpass', 2); break;
      default: tone(o, t, 'triangle', 600, 300, 0.06, 0.08);
    }
  },
  boom() { const o = defaultOut('sfx'); if (!o || !gate('boom', 0.06)) return; const t = o.c.currentTime; drum(o, t, 'B', 0.6); noiseHit(o, t, 1200, 80, 0.45, 0.35, 'lowpass', 0.7); },
  zap() { const o = defaultOut('sfx'); if (!o || !gate('zap', 0.05)) return; const t = o.c.currentTime; tone(o, t, 'square', 1400 + Math.random() * 400, 300, 0.09, 0.06); noiseHit(o, t, 6000, 3000, 0.06, 0.06, 'highpass'); },
  shield() { const o = defaultOut('sfx'); if (!o || !gate('shield', 0.1)) return; const t = o.c.currentTime; pluck(o, t, 1174.6, 0.2, { bright: 1, dur: 1.2, rev: 0.4 }); tone(o, t, 'sine', 1760, 1700, 0.4, 0.06); },
  chest() { const o = defaultOut('sfx'); if (!o) return; const t = o.c.currentTime; [0, 498, 702, 1200].forEach((c, i) => pluck(o, t + i * 0.09, 587.33 * Math.pow(2, c / 1200), 0.22, { bright: 0.95, rev: 0.6 })); },
  roar() { const o = defaultOut('sfx'); if (!o) return; const t = o.c.currentTime; tone(o, t, 'sawtooth', 110, 55, 1.2, 0.22); tone(o, t, 'sawtooth', 116, 50, 1.2, 0.18); noiseHit(o, t, 600, 120, 1.1, 0.3, 'lowpass', 1); drum(o, t, 'B', 0.7); },
  build() { const o = defaultOut('sfx'); if (!o) return; const t = o.c.currentTime; for (let i = 0; i < 4; i++) { drum(o, t + i * 0.14, i === 3 ? 'D' : 'T', 0.4); } pluck(o, t + 0.56, 293.66, 0.3, { rev: 0.6 }); pluck(o, t + 0.56, 440, 0.25, { rev: 0.6 }); },
  step() { const o = defaultOut('sfx'); if (!o || !gate('step', 0.18)) return; noiseHit(o, o.c.currentTime, 700, 300, 0.05, 0.05, 'lowpass'); },
};
