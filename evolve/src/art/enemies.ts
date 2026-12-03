import * as THREE from 'three';
import { Builder } from './geo';
import { P } from './palette';

// Yaratıklar: 6 davranış türü x 5 bölge. Hepsi koyu gövde + tek açık renk
// (göz / benek) kuralıyla çizilir: kalabalıkta bile oyuncudan ayrılır.

export type EnemyKind = 'kosucu' | 'suru' | 'tukurucu' | 'hucumcu' | 'kalkan' | 'patlayan';

type Style = { body: number; dark: number; acc: number; eye: number };
const STYLES: Style[] = [
  { body: P.plum, dark: P.plumDark, acc: P.ochre, eye: P.wheat },         // çayır
  { body: 0x4f5e44, dark: 0x36412f, acc: 0xc9b96a, eye: 0xe9e0a0 },       // bataklık
  { body: 0x5d7486, dark: 0x3f5262, acc: P.ice, eye: P.white },            // ayaz
  { body: 0x3b3233, dark: 0x262021, acc: P.ember, eye: P.ember },          // kül
  { body: 0x5a4a6a, dark: 0x3d3049, acc: P.ochre, eye: P.wheat },          // kalp
];

function eyes2(b: Builder, st: Style, y: number, z: number, sep: number, r: number) {
  for (const s of [-1, 1]) {
    b.ball(st.eye, r, s * sep, y, z, 1, 1, 0.6, 0);
    b.ball(P.ink, r * 0.45, s * sep, y, z + r * 0.4, 1, 1, 0.5, 0);
  }
}

export function buildEnemy(kind: EnemyKind, region: number): THREE.BufferGeometry {
  const st = STYLES[region] ?? STYLES[0];
  const b = new Builder();
  switch (kind) {
    case 'kosucu': {
      if (region === 0) { // böcek
        b.ball(st.body, 0.38, 0, 0.32, -0.02, 1, 0.75, 1.15);
        b.box(st.dark, 0.03, 0.2, 0.7, 0, 0.55, -0.02);
        for (const [x, z] of [[0.17, 0.05], [-0.17, -0.12], [0.15, -0.25]]) b.ball(st.acc, 0.07, x, 0.5, z, 1, 0.4, 1, 0);
        b.ball(st.dark, 0.2, 0, 0.3, 0.38, 1.1, 0.8, 0.8);
        eyes2(b, st, 0.36, 0.52, 0.09, 0.055);
        for (const s of [-1, 1]) for (const z of [-0.2, 0, 0.2]) b.cyl(st.dark, 0.025, 0.02, 0.25, 3, s * 0.36, 0.1, z, 0, 0, s * 0.8);
      } else if (region === 1) { // sülük-salyangoz
        b.ball(st.body, 0.36, 0, 0.25, 0, 0.9, 0.6, 1.4);
        b.torus(st.acc, 0.22, 0.08, 0, 0.45, -0.15, 0, Math.PI / 2, 0);
        b.ball(st.dark, 0.15, 0, 0.32, 0.4);
        eyes2(b, st, 0.45, 0.46, 0.07, 0.05);
      } else if (region === 2) { // kar kurdu
        b.ball(st.body, 0.34, 0, 0.42, -0.05, 0.85, 0.85, 1.3);
        b.ball(P.snow, 0.2, 0, 0.5, 0.35, 1, 0.9, 1.1);
        b.cone(st.dark, 0.08, 0.18, 4, 0.1, 0.72, 0.3); b.cone(st.dark, 0.08, 0.18, 4, -0.1, 0.72, 0.3);
        eyes2(b, st, 0.55, 0.52, 0.08, 0.045);
        for (const s of [-1, 1]) for (const z of [-0.25, 0.2]) b.cyl(st.dark, 0.05, 0.05, 0.3, 4, s * 0.17, 0.15, z);
      } else if (region === 3) { // kül cini
        b.ball(st.body, 0.33, 0, 0.42, 0, 1, 1.1, 1);
        b.cone(st.acc, 0.07, 0.22, 4, 0.14, 0.82, 0, 0, 0, -0.3); b.cone(st.acc, 0.07, 0.22, 4, -0.14, 0.82, 0, 0, 0, 0.3);
        eyes2(b, st, 0.5, 0.28, 0.1, 0.06);
        for (const s of [-1, 1]) b.cyl(st.dark, 0.05, 0.04, 0.25, 4, s * 0.15, 0.1, 0);
      } else { // taş maske sürüngen
        b.box(st.body, 0.6, 0.3, 0.7, 0, 0.25, 0);
        b.box(P.stone, 0.5, 0.45, 0.1, 0, 0.45, 0.38);
        eyes2(b, st, 0.5, 0.44, 0.12, 0.06);
        for (const s of [-1, 1]) for (const z of [-0.25, 0.2]) b.box(st.dark, 0.12, 0.15, 0.12, s * 0.33, 0.08, z);
      }
      break;
    }
    case 'suru': {
      const r = 0.2;
      if (region === 3) { b.oct(st.acc, r, 0, 0.35, 0, 1, 1.4, 1); b.oct(P.lava, r * 0.6, 0, 0.35, 0.06, 1, 1.2, 1); }
      else if (region === 4) {
        b.ball(st.body, r, 0, 0.45, 0, 1, 0.9, 1);
        for (const s of [-1, 1]) b.add(new THREE.CircleGeometry(0.22, 3), st.dark, s * 0.2, 0.5, 0, -Math.PI / 2, 0, s * 0.4);
      } else if (region === 1) {
        b.ball(st.body, r, 0, 0.2, 0.05, 1, 0.8, 1.1);
        b.cone(st.dark, 0.1, 0.3, 4, 0, 0.2, -0.22, -Math.PI / 2, 0, 0);
      } else {
        b.ball(region === 2 ? P.ice : st.body, r, 0, 0.22, 0, 1, 0.9, 1.05);
        for (const s of [-1, 1]) b.cone(st.dark, 0.05, 0.12, 3, s * 0.1, 0.4, 0.02, 0, 0, s * -0.4);
      }
      eyes2(b, st, region === 4 ? 0.48 : 0.26, r * 0.85, 0.07, 0.045);
      break;
    }
    case 'tukurucu': {
      if (region === 0) { // mantar
        b.cyl(P.bone, 0.18, 0.22, 0.5, 6, 0, 0.25, 0);
        b.add(new THREE.SphereGeometry(0.45, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2), st.body, 0, 0.45, 0, 0, 0, 0, 1, 0.75, 1);
        for (let i = 0; i < 5; i++) { const a = i * 1.26; b.ball(st.acc, 0.07, Math.cos(a) * 0.28, 0.68, Math.sin(a) * 0.28, 1, 0.4, 1, 0); }
        eyes2(b, st, 0.3, 0.2, 0.08, 0.05);
      } else if (region === 1) { // kurbağa
        b.ball(st.body, 0.4, 0, 0.33, 0, 1.1, 0.75, 1);
        b.ball(st.acc, 0.25, 0, 0.25, 0.18, 1.1, 0.6, 0.8);
        for (const s of [-1, 1]) { b.ball(st.body, 0.13, s * 0.2, 0.6, 0.18); b.ball(st.eye, 0.08, s * 0.2, 0.65, 0.27, 1, 1, 0.6, 0); b.ball(P.ink, 0.04, s * 0.2, 0.65, 0.32, 1, 1, 0.6, 0); }
      } else if (region === 2) { // kristal ruh
        b.oct(st.acc, 0.35, 0, 0.75, 0, 0.8, 1.5, 0.8);
        b.oct(st.body, 0.2, 0, 0.75, 0, 1, 1, 1);
        for (let i = 0; i < 3; i++) { const a = i * 2.1; b.oct(P.iceDeep, 0.1, Math.cos(a) * 0.4, 0.4, Math.sin(a) * 0.4, 0.7, 1.4, 0.7); }
        eyes2(b, st, 0.8, 0.16, 0.06, 0.04);
      } else if (region === 3) { // magma kurbağası
        b.ball(st.body, 0.42, 0, 0.35, 0, 1.1, 0.8, 1);
        for (let i = 0; i < 4; i++) b.ball(st.acc, 0.08, Math.cos(i * 1.6) * 0.25, 0.6, Math.sin(i * 1.6) * 0.2, 1, 0.5, 1, 0);
        eyes2(b, st, 0.55, 0.3, 0.15, 0.06);
      } else { // göz totemi
        b.box(P.stoneDark, 0.5, 0.8, 0.5, 0, 0.4, 0);
        b.ball(P.bone, 0.2, 0, 0.6, 0.25, 1, 1, 0.5);
        b.ball(P.seal, 0.1, 0, 0.6, 0.33, 1, 1, 0.5, 0);
        b.box(st.dark, 0.6, 0.1, 0.6, 0, 0.85, 0);
      }
      break;
    }
    case 'hucumcu': {
      const big = 1.1;
      if (region === 2) { // koç
        b.ball(P.snow, 0.42, 0, 0.5, -0.05, 1, 0.85, 1.25);
        b.ball(st.body, 0.24, 0, 0.55, 0.45, 1, 1, 1.1);
        for (const s of [-1, 1]) b.torus(P.bone, 0.14, 0.06, s * 0.22, 0.65, 0.4, 0, Math.PI / 2, 0);
        eyes2(b, st, 0.62, 0.66, 0.09, 0.045);
        for (const s of [-1, 1]) for (const z of [-0.3, 0.25]) b.cyl(st.dark, 0.06, 0.06, 0.3, 4, s * 0.22, 0.15, z);
      } else if (region === 4) { // heykel şövalye
        b.box(P.stone, 0.55, 0.7, 0.45, 0, 0.55, 0);
        b.box(P.stoneDark, 0.35, 0.35, 0.35, 0, 1.05, 0.02);
        b.box(st.acc, 0.38, 0.06, 0.06, 0, 1.05, 0.2);
        b.cone(P.bone, 0.08, 0.7, 4, 0.2, 0.6, 0.5, Math.PI / 2, 0, 0);
        for (const s of [-1, 1]) b.box(st.dark, 0.18, 0.25, 0.2, s * 0.15, 0.12, 0);
      } else { // yaban böceği / domuz
        b.ball(st.body, 0.45 * big, 0, 0.45, -0.05, 1, 0.8, 1.3);
        b.ball(st.dark, 0.25, 0, 0.42, 0.5, 1.1, 0.9, 0.9);
        b.cone(region === 3 ? st.acc : P.bone, 0.1, 0.45, 5, 0, 0.62, 0.72, Math.PI / 2 - 0.5, 0, 0);
        for (const s of [-1, 1]) b.cone(P.bone, 0.05, 0.2, 4, s * 0.16, 0.35, 0.7, Math.PI / 2, 0, 0);
        eyes2(b, st, 0.55, 0.65, 0.12, 0.05);
        b.box(st.acc, 0.05, 0.15, 0.8, 0, 0.82, -0.05);
        for (const s of [-1, 1]) for (const z of [-0.3, 0.25]) b.cyl(st.dark, 0.08, 0.07, 0.3, 4, s * 0.3, 0.12, z);
      }
      break;
    }
    case 'kalkan': {
      if (region === 1) { // yosunlu kütük
        b.cyl(P.woodDark, 0.5, 0.55, 0.9, 7, 0, 0.5, 0);
        b.cyl(P.moss, 0.52, 0.5, 0.25, 7, 0, 0.95, 0);
        b.cyl(P.wood, 0.42, 0.42, 0.02, 7, 0, 1.08, 0);
        eyes2(b, st, 0.65, 0.48, 0.16, 0.07);
        for (const s of [-1, 1]) b.cyl(P.woodDark, 0.12, 0.15, 0.5, 5, s * 0.55, 0.45, 0.1, 0, 0, s * 0.5);
      } else if (region === 2) { // buz golemi
        b.dodeca(P.iceDeep, 0.55, 0, 0.7, 0, 1, 1.1, 0.9);
        b.oct(P.ice, 0.3, 0.2, 1.25, -0.1, 0.8, 1.4, 0.8); b.oct(P.ice, 0.22, -0.25, 1.15, 0.05, 0.8, 1.4, 0.8);
        for (const s of [-1, 1]) b.dodeca(st.body, 0.25, s * 0.6, 0.55, 0.1);
        eyes2(b, st, 0.8, 0.48, 0.15, 0.06);
      } else { // taş kaplumbağa-golem
        const stone = region === 3 ? P.ashDark : region === 4 ? 0x8a7c8f : P.stoneDark;
        b.dodeca(stone, 0.55, 0, 0.6, 0, 1.1, 0.95, 1.05);
        b.dodeca(region === 3 ? P.ash : P.stone, 0.32, 0, 1.05, 0.05, 1.1, 0.7, 1);
        if (region === 3) for (let i = 0; i < 4; i++) b.box(P.lava, 0.04, 0.3, 0.04, Math.cos(i) * 0.45, 0.6, Math.sin(i * 1.7) * 0.4 + 0.1, 0, 0, i);
        else b.ball(region === 0 ? P.moss : st.acc, 0.2, 0.25, 1.2, -0.1, 1.2, 0.5, 1, 0);
        eyes2(b, st, 0.75, 0.5, 0.15, 0.065);
        for (const s of [-1, 1]) b.dodeca(stone, 0.2, s * 0.58, 0.2, 0.15);
      }
      break;
    }
    case 'patlayan': {
      const col = region === 1 ? 0x8a9a5a : region === 2 ? P.ice : region === 3 ? P.lava : region === 4 ? P.violet : 0xd9c58a;
      b.ball(col, 0.4, 0, 0.45, 0, 1, 0.95, 1);
      for (let i = 0; i < 6; i++) { const a = i * 1.05; b.ball(st.dark, 0.07, Math.cos(a) * 0.36, 0.5 + Math.sin(i * 2) * 0.1, Math.sin(a) * 0.36, 1, 1, 1, 0); }
      b.cyl(P.inkSoft, 0.03, 0.03, 0.2, 4, 0, 0.92, 0);
      b.ball(P.ember, 0.06, 0, 1.04, 0, 1, 1, 1, 0);
      eyes2(b, st, 0.52, 0.36, 0.11, 0.05);
      break;
    }
  }
  return b.build();
}

/** Seçkin (elit) yaratıkların başındaki küçük mühür tacı. */
export function buildEliteCrown(): THREE.BufferGeometry {
  const b = new Builder();
  b.cyl(P.gold, 0.22, 0.2, 0.1, 6, 0, 0, 0);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; b.cone(P.gold, 0.05, 0.14, 4, Math.cos(a) * 0.19, 0.1, Math.sin(a) * 0.19); }
  b.ball(P.seal, 0.05, 0, 0.08, 0.2, 1, 1, 0.5, 0);
  return b.build();
}

// --------------------------------------------------------------------------
// PATRONLAR

export function buildBoss(region: number): THREE.BufferGeometry {
  const b = new Builder();
  switch (region) {
    case 0: { // KÖK DEV: yosunlu kök ve taştan dev
      b.dodeca(P.stoneDark, 1.1, 0, 1.4, 0, 1.1, 1.1, 0.9);
      b.dodeca(P.stone, 0.7, 0, 2.5, 0.1, 1.1, 0.8, 0.9);
      b.ball(P.moss, 0.7, -0.3, 2.9, -0.2, 1.4, 0.4, 1.2);
      b.ball(P.leaf, 0.4, 0.4, 3.0, 0.1, 1.2, 0.35, 1);
      for (const s of [-1, 1]) {
        b.push(s * 1.25, 1.6, 0.2, 0, 0, s * 0.4);
        b.cyl(P.woodDark, 0.25, 0.32, 1.4, 6, 0, -0.5, 0);
        b.dodeca(P.stoneDark, 0.42, 0, -1.25, 0);
        b.pop();
      }
      for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; b.cyl(P.wood, 0.1, 0.18, 0.9, 5, Math.cos(a) * 0.9, 0.3, Math.sin(a) * 0.7, Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6); }
      for (const s of [-1, 1]) { b.ball(P.wheat, 0.16, s * 0.28, 2.55, 0.6, 1, 0.7, 0.5); b.ball(P.ink, 0.07, s * 0.28, 2.55, 0.68, 1, 1, 0.5, 0); }
      b.box(P.ink, 0.5, 0.06, 0.06, 0, 2.3, 0.62);
      break;
    }
    case 1: { // KURBAĞA ANA
      b.ball(P.swamp, 1.4, 0, 1.1, 0, 1.15, 0.75, 1);
      b.ball(0xc9b96a, 1.0, 0, 0.9, 0.45, 1.1, 0.55, 0.8);
      for (let i = 0; i < 9; i++) { const a = i * 0.7; b.ball(P.swampDark, 0.2, Math.cos(a) * 1.0, 1.7 + Math.sin(i) * 0.15, Math.sin(a) * 0.8 - 0.2, 1, 0.6, 1, 0); }
      for (const s of [-1, 1]) {
        b.ball(P.swamp, 0.45, s * 0.7, 2.0, 0.55);
        b.ball(0xe9e0a0, 0.3, s * 0.7, 2.1, 0.8, 1, 1, 0.6);
        b.box(P.ink, 0.35, 0.08, 0.05, s * 0.7, 2.1, 1.0);
        b.ball(P.swampDark, 0.45, s * 1.3, 0.35, 0.6, 1.2, 0.5, 1.4);
      }
      b.cyl(P.gold, 0.45, 0.5, 0.3, 6, 0, 2.15, 0.1);
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; b.cone(P.gold, 0.1, 0.3, 4, Math.cos(a) * 0.42, 2.4, 0.1 + Math.sin(a) * 0.42); }
      break;
    }
    case 2: { // AYAZ BEKÇİSİ
      b.box(P.iceDeep, 1.4, 1.8, 1.0, 0, 1.4, 0);
      b.box(0x9fb0b4, 1.6, 0.5, 1.15, 0, 2.3, 0);
      b.box(P.ice, 0.8, 0.8, 0.8, 0, 2.9, 0.05);
      b.box(P.ink, 0.6, 0.12, 0.05, 0, 2.95, 0.46);
      b.box(P.water, 0.5, 0.05, 0.05, 0, 2.95, 0.48);
      for (let i = 0; i < 5; i++) b.oct(P.ice, 0.25, (i - 2) * 0.35, 3.45 + (i % 2) * 0.25, 0, 0.6, 2, 0.6);
      for (const s of [-1, 1]) {
        b.box(P.iceDeep, 0.5, 1.4, 0.5, s * 1.05, 1.4, 0.1, 0, 0, s * 0.15);
        b.oct(P.ice, 0.4, s * 1.2, 0.6, 0.15, 1, 1.4, 1);
        b.box(0x7d8f96, 0.5, 0.7, 0.6, s * 0.45, 0.35, 0);
      }
      break;
    }
    case 3: { // KÖRÜK
      b.ball(P.ashDark, 1.3, 0, 1.3, 0, 1.1, 1, 1);
      for (let i = 0; i < 7; i++) b.box(P.lava, 0.08, 0.9, 0.08, Math.cos(i * 0.9) * 1.25, 1.3 + Math.sin(i * 2) * 0.3, Math.sin(i * 0.9) * 1.2, 0, i, 0.4);
      b.cyl(P.ash, 0.5, 0.8, 1.2, 7, 0, 2.7, -0.2);
      b.cyl(P.lava, 0.48, 0.48, 0.1, 7, 0, 3.3, -0.2);
      b.oct(P.ember, 0.35, 0, 3.6, -0.2, 1, 1.6, 1);
      for (const s of [-1, 1]) { b.ball(P.ember, 0.2, s * 0.45, 1.8, 1.05, 1, 0.7, 0.5); b.ball(P.ink, 0.08, s * 0.45, 1.8, 1.14, 1, 1, 0.5, 0); b.dodeca(P.ashDark, 0.5, s * 1.4, 0.6, 0.4); }
      b.box(P.lava, 0.8, 0.15, 0.1, 0, 1.3, 1.25);
      break;
    }
    default: { // ÇATLAK TAŞ: kırık Öz Taşı
      b.oct(0x8a7c8f, 1.3, 0, 2.2, 0, 1, 1.6, 1);
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; b.oct(0xa39a9f, 0.45, Math.cos(a) * 1.6, 1.8 + Math.sin(i * 3) * 0.5, Math.sin(a) * 1.6, 0.7, 1.4, 0.7, a); }
      b.box(P.ochre, 0.1, 2.2, 0.1, 0.25, 2.2, 0.92, 0, 0, 0.25);
      b.box(P.ochre, 0.08, 1.2, 0.08, -0.35, 2.6, 0.82, 0, 0, -0.5);
      b.ball(P.wheat, 0.35, 0, 2.4, 0.95, 1, 1.2, 0.4);
      b.ball(P.ink, 0.15, 0, 2.4, 1.07, 1, 1.4, 0.4, 0);
      b.cyl(P.stoneDeep, 1.2, 1.5, 0.4, 8, 0, 0.2, 0);
      break;
    }
  }
  return b.build();
}
