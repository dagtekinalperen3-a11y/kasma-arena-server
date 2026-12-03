// Kalıcı kayıt (tarayıcının localStorage'ı). Erişilemezse oyun yine çalışır.

export interface SaveData {
  v: number;
  parts: number;          // Parça (kalıcı malzeme)
  cores: number;          // Çekirdek (patron ilk yenilgisi)
  cleared: boolean[];     // bölge ilk kez temizlendi mi
  best: number[];         // bölge başına en iyi süre (sn) — yenilen patronlar için
  built: { demirhane: boolean; yuva: boolean };
  tree: number;           // Evrim Ağacı kademesi 0-3
  upg: Record<string, number>;
  unlocked: string[];     // açılmış karakterler
  char: string;           // seçili karakter
  seenIntro: boolean;
  seenStory: boolean[];   // bölge sonrası hikâye gösterildi mi
  runs: number; kills: number; deaths: number;
  settings: { music: number; sfx: number; shake: boolean };
}

const KEY = 'evolvearena_v1';

function fresh(): SaveData {
  return {
    v: 1, parts: 0, cores: 0, cleared: [false, false, false, false, false], best: [0, 0, 0, 0, 0],
    built: { demirhane: false, yuva: false }, tree: 0, upg: {}, unlocked: ['filiz'], char: 'filiz',
    seenIntro: false, seenStory: [false, false, false, false, false], runs: 0, kills: 0, deaths: 0,
    settings: { music: 0.7, sfx: 0.8, shake: true },
  };
}

export let save: SaveData = load();

function load(): SaveData {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return fresh();
    const d = JSON.parse(raw);
    const f = fresh();
    return { ...f, ...d, built: { ...f.built, ...d.built }, settings: { ...f.settings, ...d.settings } };
  } catch {
    return fresh();
  }
}

export function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* kayıt yoksa da oynanır */ }
}

export function resetSave() {
  save = fresh();
  persist();
}

export function upg(id: string) { return save.upg[id] ?? 0; }
