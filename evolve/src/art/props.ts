import * as THREE from 'three';
import { Builder, jitter } from './geo';
import { P } from './palette';

// Dekor: ağaçlar, taşlar, yıkık sütunlar, sur parçaları, kamp binaları.

export function tree(rnd: () => number, leaf: number = P.sage, trunk: number = P.wood, h = 1): THREE.BufferGeometry {
  const b = new Builder();
  b.cyl(trunk, 0.14 * h, 0.22 * h, 1.2 * h, 5, 0, 0.6 * h, 0);
  const n = 2 + Math.floor(rnd() * 2);
  for (let i = 0; i < n; i++) {
    b.dodeca(jitter(leaf, 0.1, rnd), (0.75 - i * 0.12) * h, (rnd() - 0.5) * 0.4 * h, (1.5 + i * 0.55) * h, (rnd() - 0.5) * 0.4 * h, 1, 0.85, 1);
  }
  return b.build();
}

export function pine(rnd: () => number, col: number = P.pine, snow = false): THREE.BufferGeometry {
  const b = new Builder();
  const h = 0.8 + rnd() * 0.5;
  b.cyl(P.woodDark, 0.1, 0.14, 0.6 * h, 5, 0, 0.3 * h, 0);
  for (let i = 0; i < 3; i++) {
    b.cone(jitter(col, 0.08, rnd), (0.75 - i * 0.18) * h, 0.9 * h, 6, 0, (0.9 + i * 0.5) * h, 0, 0, rnd() * 3, 0);
    if (snow) b.cone(P.snow, (0.45 - i * 0.11) * h, 0.4 * h, 6, 0, (1.17 + i * 0.5) * h, 0, 0, rnd() * 3, 0);
  }
  return b.build();
}

export function deadTree(rnd: () => number, col: number = P.woodDark): THREE.BufferGeometry {
  const b = new Builder();
  b.cyl(col, 0.1, 0.2, 1.6, 5, 0, 0.8, 0, 0, 0, (rnd() - 0.5) * 0.2);
  for (let i = 0; i < 3; i++) {
    const a = rnd() * Math.PI * 2;
    b.cyl(col, 0.04, 0.08, 0.8, 4, Math.cos(a) * 0.25, 1.2 + i * 0.2, Math.sin(a) * 0.25, Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9);
  }
  return b.build();
}

export function rock(rnd: () => number, col: number = P.stone, s = 1): THREE.BufferGeometry {
  const b = new Builder();
  b.dodeca(jitter(col, 0.08, rnd), 0.5 * s, 0, 0.25 * s, 0, 1 + rnd() * 0.4, 0.6 + rnd() * 0.3, 1 + rnd() * 0.3);
  if (rnd() < 0.6) b.dodeca(jitter(col, 0.1, rnd), 0.28 * s, 0.4 * s, 0.12 * s, 0.2 * s, 1, 0.7, 1);
  return b.build();
}

export function column(rnd: () => number, col: number = P.stone, dark: number = P.stoneDark): THREE.BufferGeometry {
  const b = new Builder();
  const broken = rnd() < 0.65;
  const h = broken ? 1.2 + rnd() * 1.4 : 3.2;
  b.box(dark, 1.0, 0.3, 1.0, 0, 0.15, 0);
  b.cyl(col, 0.36, 0.4, h, 8, 0, 0.3 + h / 2, 0);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2 + Math.PI / 8;
    b.box(dark, 0.04, h * 0.95, 0.04, Math.cos(a) * 0.37, 0.3 + h / 2, Math.sin(a) * 0.37);
  }
  if (!broken) b.box(dark, 1.0, 0.3, 1.0, 0, 0.45 + h, 0);
  else b.dodeca(col, 0.3, 0.6, 0.15, 0.5, 1, 0.5, 1);
  return b.build();
}

/** Arena suru parçası: kemerli yıkık duvar. */
export function wallSegment(rnd: () => number, len: number, col: number, dark: number): THREE.BufferGeometry {
  const b = new Builder();
  const h = 1.6 + rnd() * 1.6;
  const n = Math.max(2, Math.round(len / 0.9));
  for (let i = 0; i < n; i++) {
    const x = -len / 2 + (i + 0.5) * (len / n);
    const hh = h * (0.55 + rnd() * 0.45);
    b.box(jitter(rnd() < 0.5 ? col : dark, 0.05, rnd), len / n - 0.04, hh, 0.9, x, hh / 2, 0);
  }
  b.box(dark, len, 0.25, 1.1, 0, 0.12, 0);
  if (rnd() < 0.5) b.dodeca(col, 0.35, (rnd() - 0.5) * len, 0.2, 0.8, 1, 0.6, 1);
  return b.build();
}

export function grassTuft(col: number): THREE.BufferGeometry {
  const b = new Builder();
  for (let i = 0; i < 4; i++) {
    const a = i / 4 * Math.PI * 2;
    b.cone(col, 0.05, 0.32, 3, Math.cos(a) * 0.07, 0.15, Math.sin(a) * 0.07, Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35);
  }
  return b.build();
}

export function flower(col: number): THREE.BufferGeometry {
  const b = new Builder();
  b.cyl(P.sageDark, 0.015, 0.015, 0.3, 3, 0, 0.15, 0);
  b.oct(col, 0.07, 0, 0.32, 0, 1, 0.5, 1);
  b.oct(P.cream, 0.03, 0, 0.35, 0, 1, 1, 1);
  return b.build();
}

export function reed(): THREE.BufferGeometry {
  const b = new Builder();
  for (let i = 0; i < 3; i++) {
    b.cyl(0x7a8a52, 0.02, 0.025, 0.9 + i * 0.15, 3, (i - 1) * 0.08, 0.45, 0, 0, 0, (i - 1) * 0.15);
    b.cyl(P.woodDark, 0.045, 0.045, 0.2, 5, (i - 1) * 0.15, 0.95 + i * 0.07, 0, 0, 0, (i - 1) * 0.15);
  }
  return b.build();
}

export function crystal(rnd: () => number, col: number): THREE.BufferGeometry {
  const b = new Builder();
  const n = 2 + Math.floor(rnd() * 3);
  for (let i = 0; i < n; i++) {
    const a = rnd() * Math.PI * 2;
    b.oct(jitter(col, 0.08, rnd), 0.25 + rnd() * 0.2, Math.cos(a) * 0.25, 0.4, Math.sin(a) * 0.25, 0.6, 1.8 + rnd(), 0.6, a);
  }
  return b.build();
}

export function banner(col: number): THREE.BufferGeometry {
  const b = new Builder();
  b.cyl(P.woodDark, 0.05, 0.06, 3, 5, 0, 1.5, 0);
  b.box(P.woodDark, 0.9, 0.06, 0.06, 0, 2.85, 0);
  b.box(col, 0.75, 1.3, 0.03, 0, 2.15, 0.02);
  b.cone(col, 0.38, 0.4, 3, 0, 1.33, 0.02, Math.PI, Math.PI / 6, 0);
  b.oct(P.cream, 0.16, 0, 2.3, 0.05, 1, 1, 0.3);
  return b.build();
}

export function brazier(): THREE.BufferGeometry {
  const b = new Builder();
  b.cyl(P.stoneDark, 0.12, 0.2, 0.9, 6, 0, 0.45, 0);
  b.cyl(P.rust, 0.4, 0.25, 0.3, 7, 0, 1.0, 0);
  b.oct(P.ember, 0.25, 0, 1.25, 0, 1, 1.5, 1);
  b.oct(P.wheat, 0.12, 0, 1.3, 0, 1, 1.5, 1);
  return b.build();
}

// ----------------------------- KAMP --------------------------------------

export function campfire(): THREE.BufferGeometry {
  const b = new Builder();
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; b.dodeca(P.stoneDark, 0.22, Math.cos(a) * 0.7, 0.12, Math.sin(a) * 0.7, 1, 0.7, 1); }
  for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI + 0.3; b.cyl(P.wood, 0.08, 0.1, 1.0, 5, 0, 0.2, 0, 0, a, Math.PI / 2 - 0.25); }
  return b.build();
}

export function flame(): THREE.BufferGeometry {
  const b = new Builder();
  b.oct(P.ember, 0.35, 0, 0.55, 0, 1, 1.8, 1);
  b.oct(P.wheat, 0.18, 0, 0.5, 0.05, 1, 1.6, 1);
  return b.build();
}

export function log(): THREE.BufferGeometry {
  const b = new Builder();
  b.cyl(P.wood, 0.22, 0.22, 1.8, 7, 0, 0.22, 0, 0, 0, Math.PI / 2);
  b.cyl(P.wheat, 0.2, 0.2, 0.02, 7, 0.91, 0.22, 0, 0, 0, Math.PI / 2);
  return b.build();
}

export function tent(col: number): THREE.BufferGeometry {
  const b = new Builder();
  b.cone(col, 1.4, 2.0, 4, 0, 1.0, 0, 0, Math.PI / 4, 0);
  b.box(P.ink, 0.5, 0.9, 0.05, 0, 0.45, 0.99, -0.45, 0, 0);
  b.cyl(P.woodDark, 0.04, 0.04, 0.6, 4, 0, 2.2, 0);
  return b.build();
}

/** Harita masası: üstünde kâğıt harita ve mürekkep işaretleri. */
export function mapTable(): THREE.BufferGeometry {
  const b = new Builder();
  b.box(P.wood, 2.2, 0.15, 1.4, 0, 1.0, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(P.woodDark, 0.14, 1.0, 0.14, sx * 0.95, 0.5, sz * 0.55);
  b.box(P.paper, 1.8, 0.02, 1.1, 0, 1.085, 0, 0, 0.05, 0);
  for (let i = 0; i < 5; i++) b.cyl(i === 0 ? P.seal : P.inkSoft, 0.06, 0.06, 0.03, 6, -0.6 + i * 0.3, 1.11, Math.sin(i * 1.7) * 0.3);
  b.cyl(P.ochre, 0.05, 0.08, 0.25, 6, 0.7, 1.2, -0.35);
  return b.build();
}

/** Demirhane: yıkık (built=false) ya da kurulmuş. */
export function forge(built: boolean): THREE.BufferGeometry {
  const b = new Builder();
  if (!built) {
    b.box(P.stoneDark, 2.6, 0.6, 2.0, 0, 0.3, 0);
    b.box(P.stone, 0.8, 1.4, 0.8, -0.8, 0.7, -0.5);
    for (let i = 0; i < 5; i++) b.dodeca(P.stone, 0.3, -1 + i * 0.5, 0.2, 1.1 + (i % 2) * 0.3);
    b.cyl(P.woodDark, 0.08, 0.08, 1.8, 4, 0.8, 0.5, 0.2, 0, 0, 1.2);
    return b.build();
  }
  b.box(P.stoneDark, 2.8, 0.3, 2.2, 0, 0.15, 0);
  b.box(P.stone, 1.4, 1.6, 1.4, -0.6, 1.1, -0.3);
  b.cyl(P.stoneDark, 0.3, 0.4, 1.6, 6, -0.6, 2.6, -0.3);
  b.box(P.ember, 0.6, 0.4, 0.05, -0.6, 0.8, 0.41);
  for (const x of [0.6, 1.25]) b.cyl(P.woodDark, 0.08, 0.08, 2.4, 5, x, 1.3, 0.9);
  b.box(P.terracotta, 1.6, 0.1, 1.5, 0.85, 2.5, 0.3, 0.25, 0, 0);
  b.box(P.inkSoft, 0.7, 0.35, 0.35, 0.8, 0.7, 0.4);
  b.box(P.inkSoft, 0.9, 0.12, 0.4, 0.8, 0.95, 0.4);
  b.cyl(P.wood, 0.3, 0.3, 0.5, 8, 1.5, 0.4, -0.5);
  return b.build();
}

/** Evrim ağacı: seviye 0 (fide) - 3 (ulu ağaç). */
export function evoTree(tier: number): THREE.BufferGeometry {
  const b = new Builder();
  b.cyl(P.stoneDark, 1.2, 1.3, 0.35, 8, 0, 0.17, 0);
  b.cyl(P.mud, 1.05, 1.05, 0.05, 8, 0, 0.36, 0);
  if (tier <= 0) {
    b.cyl(P.sageDark, 0.03, 0.04, 0.5, 4, 0, 0.6, 0);
    b.ball(P.leaf, 0.14, 0.1, 0.85, 0, 1.4, 0.4, 0.8);
    return b.build();
  }
  const h = 1.2 + tier * 0.9;
  b.cyl(P.wood, 0.1 + tier * 0.08, 0.18 + tier * 0.12, h, 6, 0, 0.35 + h / 2, 0);
  for (let i = 0; i < tier + 1; i++) {
    const a = i * 2.4;
    b.cyl(P.wood, 0.05, 0.08, 0.9, 5, Math.cos(a) * 0.35, 0.35 + h * 0.75, Math.sin(a) * 0.35, Math.sin(a) * 0.8, 0, -Math.cos(a) * 0.8);
  }
  const rr = 0.6 + tier * 0.35;
  b.dodeca(P.leaf, rr, 0, 0.35 + h + rr * 0.3, 0, 1.2, 0.8, 1.2);
  b.dodeca(P.sage, rr * 0.8, rr * 0.6, 0.35 + h, 0.2, 1, 0.8, 1);
  b.dodeca(P.sageDark, rr * 0.7, -rr * 0.6, 0.35 + h - 0.1, -0.2, 1, 0.8, 1);
  for (let i = 0; i < tier * 3; i++) {
    const a = i * 1.7;
    b.ball(i % 2 ? P.seal : P.ochre, 0.09, Math.cos(a) * rr, 0.35 + h + Math.sin(i) * 0.3, Math.sin(a) * rr, 1, 1, 1, 0);
  }
  return b.build();
}

/** Yuva: karakterlerin dinlendiği sazdan sepet yuvalar. */
export function nest(built: boolean): THREE.BufferGeometry {
  const b = new Builder();
  if (!built) {
    for (let i = 0; i < 6; i++) b.cyl(P.wood, 0.05, 0.05, 1.2, 4, -1 + i * 0.4, 0.06, (i % 3) * 0.3, 0, i, Math.PI / 2);
    b.torus(P.wheat, 0.5, 0.12, 0.3, 0.12, 0.2, Math.PI / 2, 0, 0, Math.PI);
    return b.build();
  }
  b.box(P.wood, 3.2, 0.15, 2.0, 0, 0.08, 0);
  for (let i = 0; i < 3; i++) {
    b.torus(P.wheat, 0.45, 0.14, -1.0 + i * 1.0, 0.25, 0, Math.PI / 2, 0, 0);
    b.cyl(P.ochreDark, 0.4, 0.3, 0.15, 8, -1.0 + i * 1.0, 0.2, 0);
  }
  for (const x of [-1.5, 1.5]) b.cyl(P.woodDark, 0.07, 0.07, 2.2, 5, x, 1.1, -0.8);
  b.box(P.terracotta, 3.4, 0.08, 1.2, 0, 2.2, -0.4, -0.35, 0, 0);
  return b.build();
}

/** Arena kapısı: kampın kuzeyinde, maceraya çıkılan yıkık kemer. */
export function gate(): THREE.BufferGeometry {
  const b = new Builder();
  for (const s of [-1, 1]) {
    b.box(P.stone, 1.0, 3.6, 1.0, s * 1.6, 1.8, 0);
    b.box(P.stoneDark, 1.2, 0.3, 1.2, s * 1.6, 0.15, 0);
  }
  b.add(new THREE.TorusGeometry(1.6, 0.45, 4, 9, Math.PI), P.stone, 0, 3.5, 0, 0, 0, 0, 1, 0.8, 1.6);
  b.box(P.stoneDark, 0.6, 0.6, 0.6, 1.0, 4.6, 0.3, 0, 0, 0.3);
  b.box(P.seal, 0.04, 1.6, 0.6, 0.5, 2.6, 0.45);
  return b.build();
}
