import { actx, buses, drone, drum, ney, pluck, type Out } from './audio';

// =========================================================================
// MÜZİK — elle yazılmış ezgiler. Notalar makam derecesiyle yazılır:
//   "5" = dizinin 5. derecesi, "5'" bir oktav üstü, "5," bir oktav altı,
//   "-" önceki notayı uzatır, "." sus. Her simge bir adımdır.
// Makamlar cent olarak (Türk müziğinin perdelerine yakın, 12 eşit
// aralığa yuvarlanmamış): Hicaz'ın artık ikilisi, Uşşak'ın segah'ı...
// =========================================================================

const MAKAM: Record<string, number[]> = {
  hicaz: [0, 113, 384, 498, 702, 792, 996, 1200],
  ussak: [0, 165, 294, 498, 702, 792, 996, 1200],
  kurdi: [0, 90, 294, 498, 702, 792, 996, 1200],
  rast: [0, 204, 384, 498, 702, 906, 1080, 1200],
};

type Layer =
  | { kind: 'saz' | 'kanun' | 'bas'; notes: string; vol: number; oct?: number; rev?: number }
  | { kind: 'ney'; notes: string; vol: number; oct?: number }
  | { kind: 'darbuka'; pattern: string; vol: number; everyBars?: number };

export interface Track {
  name: string; bpm: number; steps: number; makam: string; root: number; // root: Hz (D3 = 146.83)
  drone?: number; layers: Layer[];
}

function bars(...b: string[]) { return b.join(' | '); }

export const TRACKS: Record<string, Track> = {
  // Kamp: Uşşak, yavaş. Ocak başında ney ve kanun.
  camp: {
    name: 'Ocak Başı', bpm: 132, steps: 8, makam: 'ussak', root: 146.83, drone: 0.05,
    layers: [
      { kind: 'kanun', vol: 0.16, oct: 1, rev: 0.5, notes: bars(
        '1 . 5 . 8 . 5 .', '1 . 4 . 6 . 4 .', '1 . 5 . 8 . 5 .', '7, . 4 . 7 . 4 .',
        '1 . 5 . 8 . 5 .', '1 . 4 . 6 . 4 .', '4, . 4 . 6 . 5 .', '1 . 5 . 1\' . . .') },
      { kind: 'ney', vol: 0.11, oct: 1, notes: bars(
        '5 - - - - - - -', '4 - - - 3 - 2 -', '3 - - - - - 4 3', '2 - - - 1 - - -',
        '4 - - - 5 - - -', '6 - 5 - 4 - - -', '5 - - - 4 - 3 -', '2 - - - - - - -',
        '. . . . . . . .', '. . . . . . . .', '. . . . 5 - 6 -', '5 - - - - - - -') },
      { kind: 'darbuka', vol: 0.18, everyBars: 1, pattern: 'B . . . . . K .' },
    ],
  },
  // Harita: neredeyse yalnız ney ve dem.
  map: {
    name: 'Yol', bpm: 110, steps: 8, makam: 'rast', root: 146.83, drone: 0.045,
    layers: [
      { kind: 'ney', vol: 0.1, oct: 1, notes: bars(
        '1 - - - 2 - 3 -', '4 - - - 5 - - -', '6 - 5 - 4 - 3 -', '2 - - - - - - -',
        '5 - - - 4 - 3 -', '4 - 3 - 2 - - -', '3 - 2 - 1 - - -', '1 - - - - - - -') },
      { kind: 'kanun', vol: 0.09, oct: 1, rev: 0.6, notes: bars(
        '1 . . . 5 . . .', '4 . . . 8 . . .', '6 . . . 4 . . .', '5 . . . 2 . . .',
        '5 . . . 8 . . .', '4 . . . 6 . . .', '3 . . . 5 . . .', '1 . . . . . . .') },
    ],
  },
  // Savaş A: Hicaz, maksum usulü. Çayır ve Bataklık.
  battleA: {
    name: 'Avlu', bpm: 224, steps: 8, makam: 'hicaz', root: 146.83, drone: 0.035,
    layers: [
      { kind: 'darbuka', vol: 0.42, pattern: 'D . T K . K T .' },
      { kind: 'darbuka', vol: 0.3, everyBars: 4, pattern: 'D . T K D K T K' },
      { kind: 'bas', vol: 0.32, oct: -1, notes: bars(
        '1 . . . 1 . 5, .', '1 . . . 1 . 5, .', '7, . . . 7, . 4, .', '1 . . . 1 . . .',
        '4, . . . 4, . 5, .', '1 . . . 1 . 5, .', '6, . . . 5, . . .', '1 . . . 1 . 5, .',
        '4 . . . 4 . 1 .', '4 . . . 4 . 1 .', '5 . . . 5 . 2 .', '5 . . . 5 . . .',
        '4 . . . 4 . 1 .', '2 . . . 2 . 5, .', '5, . . . 5, . . .', '1 . . . 1 . . .') },
      { kind: 'saz', vol: 0.3, oct: 1, rev: 0.25, notes: bars(
        '5 - 6 5 4 - 3 4', '5 - - - 3 4 5 6', '7 - 6 5 6 - 5 4', '3 - - - . . 2 3',
        '4 - 3 2 3 - 2 1', '2 - 3 4 5 - - -', '6 5 4 3 4 3 2 3', '1 - - - . . . .',
        '8 - 7 6 7 - 6 5', '6 - 5 4 5 - - -', '3 4 5 6 7 6 5 4', '5 - - - 4 - 3 -',
        '4 3 2 3 4 5 6 5', '4 - 3 - 2 - 3 -', '2 3 4 3 2 - 1 2', '1 - - - . . . .') },
    ],
  },
  // Savaş B: Kürdi, 7/8 (2+2+3). Ayaz ve Kül.
  battleB: {
    name: 'Geçit', bpm: 250, steps: 7, makam: 'kurdi', root: 146.83, drone: 0.04,
    layers: [
      { kind: 'darbuka', vol: 0.42, pattern: 'D . T K D . T' },
      { kind: 'darbuka', vol: 0.25, everyBars: 2, pattern: '. K . K . K K' },
      { kind: 'bas', vol: 0.32, oct: -1, notes: bars(
        '1 . . . 1 . .', '1 . . . 5, . .', '1 . . . 1 . .', '6, . . . 5, . .',
        '5, . . . 5, . .', '7, . . . 5, . .', '4, . . . 5, . .', '1 . . . 1 . .') },
      { kind: 'saz', vol: 0.3, oct: 1, rev: 0.25, notes: bars(
        '1 - 2 - 3 4 5', '4 - 3 - 2 - -', '1 - 2 - 3 4 5', '6 - 5 - 4 - -',
        '5 - 6 - 7 - 8', '7 - 6 - 5 - -', '4 - 3 - 2 - 3', '1 - - - - - -',
        '8 - 7 - 6 - 5', '6 - 5 - 4 - -', '5 - 4 - 3 - 4', '5 - - - - - -',
        '3 - 4 - 5 - 6', '5 - 4 - 3 - -', '2 - 3 - 2 - 1', '1 - - - - - -') },
    ],
  },
  // Patron: Hicaz, 9/8 (2+2+2+3) karşılama.
  boss: {
    name: 'Karşılama', bpm: 330, steps: 9, makam: 'hicaz', root: 146.83, drone: 0.06,
    layers: [
      { kind: 'darbuka', vol: 0.5, pattern: 'D . T . D . T K T' },
      { kind: 'darbuka', vol: 0.3, everyBars: 2, pattern: 'B . . . B . . . .' },
      { kind: 'bas', vol: 0.36, oct: -1, notes: bars(
        '1 . . . 1 . 5, . .', '1 . . . 1 . 5, . .', '4, . . . 4, . 5, . .', '1 . . . 1 . 1 . .',
        '6, . . . 6, . 5, . .', '7, . . . 7, . 5, . .', '4, . . . 4, . 5, . .', '1 . . . 1 . . . .') },
      { kind: 'saz', vol: 0.32, oct: 1, rev: 0.2, notes: bars(
        '5 - 5 - 4 - 3 2 -', '1 - 2 - 3 - 4 5 -', '6 - 5 - 4 - 3 4 -', '5 - - - - - - - .',
        '8 - 7 - 6 - 5 6 -', '7 - 6 - 5 - 4 5 -', '4 - 3 - 2 - 3 2 -', '1 - - - - - - - .') },
      { kind: 'ney', vol: 0.07, oct: 2, notes: bars(
        '. . . . . . . . .', '. . . . . . . . .', '. . . . . . . . .', '5 - - - - - - - -',
        '. . . . . . . . .', '. . . . . . . . .', '. . . . . . . . .', '1 - - - - - - - -') },
    ],
  },
  // Kalp: Rast'a dönen, ağır ve umutlu son savaş.
  heart: {
    name: 'Kalp', bpm: 200, steps: 8, makam: 'rast', root: 146.83, drone: 0.05,
    layers: [
      { kind: 'darbuka', vol: 0.45, pattern: 'D . . T D . T .' },
      { kind: 'darbuka', vol: 0.25, everyBars: 2, pattern: '. K . K . K . K' },
      { kind: 'bas', vol: 0.32, oct: -1, notes: bars(
        '1 . . . 1 . 5, .', '4, . . . 4, . 5, .', '6, . . . 6, . 5, .', '5, . . . 5, . . .',
        '1 . . . 1 . 5, .', '4, . . . 4, . 1 .', '5, . . . 5, . 5, .', '1 . . . 1 . . .') },
      { kind: 'saz', vol: 0.28, oct: 1, rev: 0.3, notes: bars(
        '5 - - 6 5 - 4 -', '3 - 4 - 5 - - -', '6 - 7 - 8 - 7 6', '5 - - - - - - -',
        '8 - - 7 6 - 5 -', '4 - 5 - 6 - - -', '5 - 4 - 3 - 2 -', '1 - - - - - - -') },
      { kind: 'ney', vol: 0.09, oct: 1, notes: bars(
        '. . . . . . . .', '. . . . . . . .', '. . . . . . . .', '. . . . . . . .',
        '5 - - - - - - -', '6 - - - - - - -', '5 - - - 4 - - -', '3 - - - 2 - 1 -') },
    ],
  },
};

type Tok = { deg: number; oct: number; len: number } | null;
function parseNotes(s: string): Tok[] {
  const toks = s.replace(/\|/g, ' ').split(/\s+/).filter(Boolean);
  const out: Tok[] = [];
  for (const t of toks) {
    if (t === '-') {
      for (let i = out.length - 1; i >= 0; i--) { const o = out[i]; if (o) { o.len++; break; } if (o === null) break; }
      out.push(undefined as unknown as Tok); // tutucu; çalınmaz
      continue;
    }
    if (t === '.') { out.push(null); continue; }
    const m = /^([1-8])([',]*)$/.exec(t);
    if (!m) { out.push(null); continue; }
    let oct = 0;
    for (const ch of m[2]) oct += ch === "'" ? 1 : -1;
    out.push({ deg: +m[1], oct, len: 1 });
  }
  return out;
}

function freqOf(track: Track, deg: number, oct: number) {
  const cents = MAKAM[track.makam][deg - 1];
  return track.root * Math.pow(2, oct + cents / 1200);
}

interface Compiled { track: Track; len: number; layers: { l: Layer; toks?: Tok[]; pat?: string[] }[] }
function compile(track: Track): Compiled {
  let len = track.steps;
  const layers = track.layers.map((l) => {
    if (l.kind === 'darbuka') {
      const pat = l.pattern.split(/\s+/).filter(Boolean);
      return { l, pat };
    }
    const toks = parseNotes(l.notes);
    len = Math.max(len, toks.length);
    return { l, toks };
  });
  return { track, len, layers };
}

/** Bir adımı (step) çal. Hem canlı oynatıcı hem çevrimdışı kayıt kullanır. */
function playStep(o: Out, c: Compiled, step: number, t: number, stepDur: number) {
  const tr = c.track;
  const bar = Math.floor(step / tr.steps);
  for (const { l, toks, pat } of c.layers) {
    if (l.kind === 'darbuka') {
      const every = l.everyBars ?? 1;
      if (every > 1 && bar % every !== every - 1) continue;
      const ch = pat![step % pat!.length];
      if (ch && ch !== '.') {
        const hum = (Math.random() - 0.5) * 0.008;
        drum(o, t + hum, ch as 'D' | 'T' | 'K' | 'B', l.vol * (ch === 'K' ? 0.7 : 1) * (0.9 + Math.random() * 0.15));
      }
      continue;
    }
    const tk = toks![step % toks!.length];
    if (!tk) continue;
    const f = freqOf(tr, tk.deg, tk.oct + (l.oct ?? 0));
    if (l.kind === 'ney') ney(o, t, f, tk.len * stepDur, l.vol);
    else if (l.kind === 'bas') pluck(o, t, f, l.vol, { bright: 0.45, dur: 1.4, rev: 0.1 });
    else if (l.kind === 'kanun') pluck(o, t, f, l.vol, { bright: 0.6, dur: 2.2, rev: l.rev ?? 0.4, pan: (Math.random() - 0.5) * 0.4 });
    else pluck(o, t + (Math.random() - 0.5) * 0.006, f, l.vol, { bright: 0.85, dur: Math.min(1.8, tk.len * stepDur + 0.6), rev: l.rev ?? 0.25, pan: 0.1 });
  }
}

class MusicPlayer {
  private cur: Compiled | null = null;
  private curName = '';
  private step = 0;
  private nextT = 0;
  private timer: number | null = null;
  private stopDrone: ((t: number) => void) | null = null;
  private outGain: GainNode | null = null;

  play(name: string) {
    const c = actx();
    if (!c || name === this.curName) return;
    this.stop();
    const tr = TRACKS[name];
    if (!tr) return;
    this.curName = name;
    this.cur = compile(tr);
    this.step = 0;
    this.nextT = c.currentTime + 0.15;
    this.outGain = c.createGain();
    this.outGain.gain.value = 1;
    this.outGain.connect(this.musicDest());
    const o = this.out();
    if (tr.drone && o) this.stopDrone = drone(o, this.nextT, tr.root / 2, tr.drone);
    this.timer = window.setInterval(() => this.tick(), 25);
  }

  private musicDest(): AudioNode {
    return buses()!.music;
  }

  private out(): Out | null {
    const c = actx();
    if (!c || !this.outGain) return null;
    return { c, dest: this.outGain, rev: buses()!.rev };
  }

  get playing() { return this.curName; }

  stop() {
    const c = actx();
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
    if (c && this.outGain) {
      const g = this.outGain;
      g.gain.setValueAtTime(g.gain.value, c.currentTime);
      g.gain.linearRampToValueAtTime(0, c.currentTime + 0.8);
      setTimeout(() => g.disconnect(), 1500);
    }
    if (c && this.stopDrone) this.stopDrone(c.currentTime);
    this.stopDrone = null;
    this.cur = null;
    this.curName = '';
  }

  private tick() {
    const c = actx();
    if (!c || !this.cur) return;
    const o = this.out();
    if (!o) return;
    const stepDur = 60 / this.cur.track.bpm;
    while (this.nextT < c.currentTime + 0.12) {
      playStep(o, this.cur, this.step % this.cur.len, this.nextT, stepDur);
      this.step++;
      this.nextT += stepDur;
    }
  }
}

export const music = new MusicPlayer();

/** Bir parçayı çevrimdışı olarak WAV'a çevirir (tanıtım videolarının sesi için). */
export async function renderTrackToWav(name: string, seconds: number, makeOut: (c: OfflineAudioContext) => Out): Promise<Blob> {
  const sr = 44100;
  const oc = new OfflineAudioContext(2, Math.ceil(sr * seconds), sr);
  const o = makeOut(oc);
  const cmp = compile(TRACKS[name]);
  const stepDur = 60 / cmp.track.bpm;
  if (cmp.track.drone) drone(o, 0, cmp.track.root / 2, cmp.track.drone);
  let t = 0.05, s = 0;
  while (t < seconds) { playStep(o, cmp, s % cmp.len, t, stepDur); s++; t += stepDur; }
  const buf = await oc.startRendering();
  return wav(buf);
}

function wav(buf: AudioBuffer): Blob {
  const ch = buf.numberOfChannels, len = buf.length, sr = buf.sampleRate;
  const data = new DataView(new ArrayBuffer(44 + len * ch * 2));
  const ws = (o: number, s: string) => { for (let i = 0; i < s.length; i++) data.setUint8(o + i, s.charCodeAt(i)); };
  ws(0, 'RIFF'); data.setUint32(4, 36 + len * ch * 2, true); ws(8, 'WAVE'); ws(12, 'fmt ');
  data.setUint32(16, 16, true); data.setUint16(20, 1, true); data.setUint16(22, ch, true);
  data.setUint32(24, sr, true); data.setUint32(28, sr * ch * 2, true); data.setUint16(32, ch * 2, true); data.setUint16(34, 16, true);
  ws(36, 'data'); data.setUint32(40, len * ch * 2, true);
  const chans = Array.from({ length: ch }, (_, i) => buf.getChannelData(i));
  let off = 44;
  for (let i = 0; i < len; i++) for (let c = 0; c < ch; c++) { const v = Math.max(-1, Math.min(1, chans[c][i])); data.setInt16(off, v * 0x7fff, true); off += 2; }
  return new Blob([data], { type: 'audio/wav' });
}
