import * as THREE from 'three';
import { Builder } from './geo';
import { P } from './palette';

// Oyuncu karakterleri: küçük, tıknaz, oyuncak gibi yaratıklar.
// Model +Z yönüne bakar. Yürürken bütün gövde zıplar (bacak animasyonu yok;
// bilerek: masa üstü oyuncak hissi).

export type Anchor = { x: number; y: number; z: number };
export interface CharModel {
  geo: THREE.BufferGeometry;
  anchors: { head: Anchor; back: Anchor; armL: Anchor; armR: Anchor; tail: Anchor };
  radius: number;
}

function eyes(b: Builder, y: number, z: number, sep: number, r = 0.075) {
  for (const s of [-1, 1]) {
    b.ball(P.ink, r, s * sep, y, z, 1, 1.15, 0.6, 1);
    b.ball(P.white, r * 0.38, s * sep + 0.025, y + 0.035, z + r * 0.45, 1, 1, 0.5, 0);
  }
}

export function buildCharacter(id: string): CharModel {
  const b = new Builder();
  switch (id) {
    case 'filiz': {
      // tohumdan çıkmış filiz: yuvarlak gövde, tepede iki yaprak
      b.ball(P.leaf, 0.42, 0, 0.47, 0, 1, 1.05, 1);
      b.ball(P.cream, 0.27, 0, 0.36, 0.2, 1, 0.9, 0.6);
      eyes(b, 0.6, 0.35, 0.15);
      b.box(P.ink, 0.12, 0.03, 0.03, 0, 0.47, 0.4); // ağız
      b.cyl(P.sageDark, 0.035, 0.05, 0.22, 5, 0, 0.95, 0);
      b.push(0, 1.04, 0);
      b.add(new THREE.SphereGeometry(0.15, 5, 3), P.sage, 0.13, 0.02, 0, 0, 0, -0.6, 1.4, 0.35, 0.8);
      b.add(new THREE.SphereGeometry(0.12, 5, 3), P.leaf, -0.11, 0.05, 0, 0, 0, 0.7, 1.4, 0.35, 0.8);
      b.pop();
      for (const s of [-1, 1]) b.ball(P.sageDark, 0.11, s * 0.2, 0.09, 0.05, 1, 0.7, 1.3, 0);
      for (const s of [-1, 1]) b.ball(P.leaf, 0.09, s * 0.42, 0.45, 0.05, 1, 1.2, 1, 0);
      return { geo: b.build(), radius: 0.45, anchors: {
        head: { x: 0, y: 0.88, z: 0.05 }, back: { x: 0, y: 0.55, z: -0.36 },
        armL: { x: -0.46, y: 0.42, z: 0.08 }, armR: { x: 0.46, y: 0.42, z: 0.08 }, tail: { x: 0, y: 0.28, z: -0.38 } } };
    }
    case 'tosun': {
      // kaplumbağa-kaya: alçak, geniş, sırtında pişmiş kil kabuk
      b.ball(0x9db27a, 0.5, 0, 0.38, 0.02, 1.08, 0.78, 1.05);
      b.ball(P.terracotta, 0.55, 0, 0.55, -0.12, 1.08, 0.72, 1.0);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        b.oct(P.ochre, 0.12, Math.cos(a) * 0.32, 0.82, -0.12 + Math.sin(a) * 0.3, 1, 0.35, 1);
      }
      b.oct(P.ochreDark, 0.14, 0, 0.93, -0.12, 1, 0.35, 1);
      b.ball(0xb5c98f, 0.27, 0, 0.5, 0.48, 1.05, 0.95, 1);
      eyes(b, 0.58, 0.68, 0.11, 0.06);
      b.box(P.ink, 0.12, 0.025, 0.03, 0, 0.46, 0.73);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.cyl(0x8aa16a, 0.11, 0.13, 0.22, 6, sx * 0.36, 0.1, sz * 0.26);
      return { geo: b.build(), radius: 0.6, anchors: {
        head: { x: 0, y: 0.76, z: 0.46 }, back: { x: 0, y: 0.95, z: -0.2 },
        armL: { x: -0.58, y: 0.42, z: 0.18 }, armR: { x: 0.58, y: 0.42, z: 0.18 }, tail: { x: 0, y: 0.3, z: -0.62 } } };
    }
    case 'kor': {
      // semender: uzun gövde, kor benekleri, kuyruk ucu ateş rengi
      b.ball(P.terracotta, 0.36, 0, 0.36, -0.05, 1, 0.85, 1.35);
      b.ball(P.ember, 0.22, 0, 0.27, 0.12, 1, 0.7, 1.4);
      b.ball(P.terracotta, 0.3, 0, 0.55, 0.42, 1.1, 0.9, 1);
      eyes(b, 0.66, 0.62, 0.15, 0.07);
      b.box(P.ink, 0.16, 0.025, 0.03, 0, 0.5, 0.69);
      b.cone(P.terracottaDark, 0.16, 0.6, 6, 0, 0.32, -0.62, -Math.PI / 2 - 0.25, 0, 0);
      b.cone(P.ember, 0.08, 0.22, 5, 0, 0.42, -0.95, -Math.PI / 2 - 0.25, 0, 0);
      for (const [x, z] of [[0.18, 0.05], [-0.15, -0.18], [0.1, -0.3], [-0.2, 0.15]]) b.ball(P.ochre, 0.06, x, 0.6, z, 1, 0.4, 1, 0);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.ball(P.terracottaDark, 0.09, sx * 0.3, 0.1, sz * 0.25 + 0.05, 1.3, 0.6, 1, 0);
      return { geo: b.build(), radius: 0.45, anchors: {
        head: { x: 0, y: 0.82, z: 0.42 }, back: { x: 0, y: 0.68, z: -0.15 },
        armL: { x: -0.4, y: 0.35, z: 0.25 }, armR: { x: 0.4, y: 0.35, z: 0.25 }, tail: { x: 0, y: 0.35, z: -0.7 } } };
    }
    case 'sis': {
      // gölge tilki: ince, sivri kulak, beyaz uçlu dev kuyruk
      const fur = 0x8a7f98, dark = 0x5b506a;
      b.ball(fur, 0.32, 0, 0.42, -0.02, 0.95, 1, 1.2);
      b.ball(P.cream, 0.18, 0, 0.38, 0.22, 1, 1, 0.6);
      b.ball(fur, 0.3, 0, 0.8, 0.12, 1.05, 0.9, 1);
      b.cone(P.cream, 0.11, 0.24, 4, 0, 0.75, 0.42, Math.PI / 2, 0, 0);
      b.ball(P.ink, 0.04, 0, 0.75, 0.55, 1, 1, 1, 0);
      for (const s of [-1, 1]) b.cone(dark, 0.1, 0.3, 4, s * 0.16, 1.12, 0.08, 0, 0, s * -0.25);
      b.box(dark, 0.42, 0.08, 0.05, 0, 0.88, 0.37); // maske
      eyes(b, 0.88, 0.39, 0.12, 0.055);
      b.push(0, 0.5, -0.4, 0, 0.7, 0);
      b.ball(fur, 0.22, 0, 0, -0.15, 0.9, 0.9, 1.8);
      b.ball(P.cream, 0.14, 0, 0.02, -0.5, 1, 1, 1.2);
      b.pop();
      for (const s of [-1, 1]) b.cyl(dark, 0.06, 0.07, 0.25, 5, s * 0.15, 0.12, 0.05);
      return { geo: b.build(), radius: 0.4, anchors: {
        head: { x: 0, y: 1.08, z: 0.12 }, back: { x: 0, y: 0.62, z: -0.3 },
        armL: { x: -0.36, y: 0.45, z: 0.1 }, armR: { x: 0.36, y: 0.45, z: 0.1 }, tail: { x: 0, y: 0.8, z: -0.75 } } };
    }
    case 'saka': {
      // saka kuşu: yuvarlak sarı gövde, kızıl yüz, siyah tepe, çizgili kanat
      b.ball(P.ochre, 0.42, 0, 0.5, 0, 1, 1, 1.05);
      b.ball(P.cream, 0.26, 0, 0.36, 0.2, 1, 0.9, 0.7);
      b.ball(P.seal, 0.22, 0, 0.68, 0.24, 1.2, 0.8, 0.7);
      b.ball(P.ink, 0.25, 0, 0.82, 0.02, 1.1, 0.6, 1.1);
      b.cone(P.bone, 0.07, 0.2, 4, 0, 0.6, 0.5, Math.PI / 2, 0, 0);
      for (const s of [-1, 1]) {
        b.ball(P.white, 0.07, s * 0.16, 0.7, 0.36, 1, 1, 0.6, 0);
        b.ball(P.ink, 0.045, s * 0.16, 0.7, 0.39, 1, 1, 0.6, 0);
        b.push(s * 0.38, 0.5, -0.05, 0, 0, s * 0.25);
        b.ball(P.ink, 0.2, 0, 0, 0, 0.35, 0.8, 1.2);
        b.box(P.ochre, 0.1, 0.06, 0.32, s * 0.03, -0.05, 0);
        b.pop();
        b.cyl(P.woodDark, 0.025, 0.03, 0.16, 4, s * 0.12, 0.07, 0.03);
      }
      b.box(P.ink, 0.22, 0.05, 0.3, 0, 0.42, -0.48, -0.4, 0, 0);
      return { geo: b.build(), radius: 0.45, anchors: {
        head: { x: 0, y: 1.0, z: 0.05 }, back: { x: 0, y: 0.6, z: -0.35 },
        armL: { x: -0.46, y: 0.48, z: 0.05 }, armR: { x: 0.46, y: 0.48, z: 0.05 }, tail: { x: 0, y: 0.38, z: -0.55 } } };
    }
  }
  throw new Error('bilinmeyen karakter ' + id);
}

// ---------------------------------------------------------------------------
// MUTASYONLAR: oyuncunun bedeninde görünen parçalar. Seviye 1-3 büyür,
// 3. seviyede "evrilmiş" biçime geçer (renk ve şekil değişir).

const BONE = P.bone, PLUM = P.plum;

export function buildMutation(id: string, level: number): THREE.BufferGeometry {
  const b = new Builder();
  const s = 0.8 + level * 0.2;
  const evo = level >= 3;
  switch (id) {
    case 'boynuz': // baş
      for (const side of [-1, 1]) {
        b.push(side * 0.16, 0, 0, 0, -0.3, side * -0.5);
        b.cone(BONE, 0.08 * s, 0.32 * s, 5, 0, 0.14 * s, 0);
        if (evo) b.cone(PLUM, 0.05, 0.18, 5, 0, 0.36 * s, 0.04, 0.4, 0, 0);
        b.pop();
      }
      break;
    case 'goz': // üçüncü göz
      b.ball(BONE, 0.11 * s, 0, 0.06, 0.08, 1, 1, 0.7);
      b.ball(evo ? P.seal : P.ochre, 0.07 * s, 0, 0.06, 0.14, 1, 1, 0.5);
      b.ball(P.ink, 0.035 * s, 0, 0.06, 0.17, 1, 1.4, 0.5, 0);
      if (evo) b.torus(PLUM, 0.15, 0.025, 0, 0.06, 0.08, 0, 0, 0);
      break;
    case 'anten':
      for (const side of [-1, 1]) {
        b.push(side * 0.1, 0, 0, 0, 0, side * -0.35);
        b.cyl(P.inkSoft, 0.015, 0.025, 0.4 * s, 4, 0, 0.2 * s, 0);
        b.ball(evo ? P.water : P.ochre, 0.06 * s, 0, 0.42 * s, 0, 1, 1, 1, 0);
        b.pop();
      }
      break;
    case 'diken': // sırt
      for (let i = 0; i < 3 + level; i++) {
        const a = (i / (2 + level) - 0.5) * 1.6;
        b.cone(evo ? PLUM : BONE, 0.06, 0.28 * s, 4, Math.sin(a) * 0.25, Math.cos(a) * 0.2, -0.05, -0.9 + Math.cos(a) * 0.3, 0, -a);
      }
      break;
    case 'kanat':
      for (const side of [-1, 1]) {
        b.push(side * 0.12, 0.05, 0, side * 0.5, 0.2, side * -0.5);
        b.add(new THREE.CircleGeometry(0.45 * s, 4, 0, Math.PI / 1.6), evo ? PLUM : 0xc9b8a8, side * 0.05, 0.05, 0, 0, Math.PI / 2 * side, 0);
        b.add(new THREE.CircleGeometry(0.45 * s, 4, 0, Math.PI / 1.6), evo ? P.plumDark : 0xa89584, side * 0.05, 0.05, -0.01, 0, Math.PI / 2 * side + Math.PI, 0);
        b.cyl(P.inkSoft, 0.025, 0.02, 0.5 * s, 4, side * 0.04, 0.2 * s, 0, 0, 0, side * 0.5);
        b.pop();
      }
      break;
    case 'kabuk':
      b.ball(evo ? P.teal : P.stoneDark, 0.36 * s, 0, 0, -0.05, 1.1, 0.8, 0.55);
      for (let i = 0; i < 4; i++) b.oct(evo ? P.water : P.stone, 0.1 * s, (i - 1.5) * 0.14, 0.12, -0.2 * s, 1, 1, 0.4);
      break;
    case 'pence': // kollar
      for (const side of [1]) {
        b.push(side * 0.06, 0, 0, side * 0.3, 0, 0);
        b.ball(PLUM, 0.1 * s, 0, 0, 0, 1, 0.8, 1);
        for (let k = -1; k <= 1; k++) b.cone(BONE, 0.03 * s, 0.2 * s, 4, side * 0.04 + k * 0.06, -0.02, 0.12 * s, Math.PI / 2 + 0.3, 0, 0);
        b.pop();
      }
      break;
    case 'kiskac':
      for (const side of [1]) {
        b.push(side * 0.1, 0, 0.05, side * 0.2, 0, 0);
        b.ball(P.rust, 0.13 * s, 0, 0, 0, 1, 0.8, 1.2);
        b.cone(evo ? P.ochre : P.rust, 0.07 * s, 0.25 * s, 4, side * 0.05, 0.03, 0.2 * s, Math.PI / 2, 0, side * 0.3);
        b.cone(evo ? P.ochre : P.rust, 0.06 * s, 0.2 * s, 4, -side * 0.03, -0.03, 0.18 * s, Math.PI / 2, 0, -side * 0.3);
        b.pop();
      }
      break;
    case 'sarmasik':
      for (const side of [1]) {
        for (let k = 0; k < 2 + level; k++) {
          b.cyl(P.moss, 0.035, 0.045, 0.16, 4, side * (0.05 + k * 0.06), -0.05 - k * 0.05, k * 0.04, 0, 0, side * (0.8 + k * 0.2));
          b.ball(evo ? P.seal : P.leaf, 0.05, side * (0.1 + k * 0.07), -0.08 - k * 0.06, k * 0.04, 1.4, 0.4, 0.8, 0);
        }
      }
      break;
    case 'igne': // kuyruk
      b.push(0, 0, 0, 0, -0.6, 0);
      b.cyl(PLUM, 0.05, 0.08, 0.3 * s, 5, 0, 0, -0.12 * s, Math.PI / 2, 0, 0);
      b.cone(evo ? P.seal : BONE, 0.07 * s, 0.22 * s, 4, 0, 0, -0.36 * s, -Math.PI / 2, 0, 0);
      b.pop();
      break;
    case 'topuz':
      b.cyl(P.stoneDark, 0.05, 0.07, 0.3 * s, 5, 0, 0.05, -0.15 * s, Math.PI / 2 + 0.3, 0, 0);
      b.dodeca(evo ? P.stoneDeep : P.stone, 0.15 * s, 0, 0.1, -0.35 * s);
      for (let i = 0; i < (evo ? 5 : 3); i++) {
        const a = i * 2.1;
        b.cone(BONE, 0.035, 0.12, 4, Math.cos(a) * 0.14 * s, 0.1 + Math.sin(a) * 0.14 * s, -0.35 * s, 0, 0, a - Math.PI / 2);
      }
      break;
    case 'korkuyruk':
      b.cone(P.terracottaDark, 0.08 * s, 0.4 * s, 5, 0, 0.05, -0.18 * s, -Math.PI / 2 - 0.3, 0, 0);
      b.oct(P.ember, 0.1 * s, 0, 0.14, -0.4 * s, 1, 1.4, 1);
      if (evo) b.oct(P.lava, 0.07 * s, 0, 0.24, -0.42 * s, 1, 1.6, 1);
      break;
  }
  if (b.parts.length === 0) b.ball(P.ink, 0.01);
  return b.build();
}
