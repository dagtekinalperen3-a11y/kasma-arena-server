import * as THREE from 'three';
import { Builder, mulberry32, jitter, outlineGeometry } from '../art/geo';
import { toonMat, outlineMat } from '../art/materials';
import { P, REGION_PALETTES } from '../art/palette';
import * as props from '../art/props';

export interface Collider { x: number; z: number; r: number }
export interface Zone { x: number; z: number; r: number }

export interface Arena {
  group: THREE.Group;
  radius: number;
  colliders: Collider[];
  mud: Zone[];
  ice: Zone[];
  vents: Zone[];
}

/** Zemin: ortası düz, kenarı yükselen; köşe renkleriyle yama yama boyanmış. */
function ground(radius: number, pal: typeof REGION_PALETTES[0], rnd: () => number, extra: (x: number, z: number) => number | null) {
  const seg = 96;
  const g = new THREE.CircleGeometry(radius + 26, seg, 0, Math.PI * 2);
  // daha çok iç köşe için halka halka böl
  const rings = new THREE.RingGeometry(0.01, radius + 26, seg, 34);
  rings.rotateX(-Math.PI / 2);
  g.dispose();
  const pos = rings.attributes.position;
  const blobs: { x: number; z: number; r: number; c: number }[] = [];
  for (let i = 0; i < 40; i++) {
    const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * radius;
    blobs.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, r: 2 + rnd() * 5, c: rnd() < 0.5 ? pal.groundAlt : pal.groundDark });
  }
  const geo = rings.toNonIndexed();
  const p2 = geo.attributes.position;
  const col = new Float32Array(p2.count * 3);
  const base = new THREE.Color(pal.ground), tmp = new THREE.Color();
  // her üçgen tek renk (düz boyalı yüzey)
  for (let i = 0; i < p2.count; i += 3) {
    let cx = 0, cz = 0;
    for (let k = 0; k < 3; k++) { cx += p2.getX(i + k); cz += p2.getZ(i + k); }
    cx /= 3; cz /= 3;
    const d = Math.hypot(cx, cz);
    tmp.copy(base);
    for (const b of blobs) {
      const dd = Math.hypot(cx - b.x, cz - b.z);
      if (dd < b.r) { tmp.lerp(new THREE.Color(b.c), 0.55 * (1 - dd / b.r) + 0.2); break; }
    }
    const ex = extra(cx, cz);
    if (ex !== null) tmp.set(ex);
    if (d > radius) tmp.lerp(new THREE.Color(pal.groundDark), Math.min(1, (d - radius) / 6) * 0.7);
    // çok hafif rastgele ton: elle boyanmış etkisi
    const j = 1 + (rnd() - 0.5) * 0.05;
    for (let k = 0; k < 3; k++) { col[(i + k) * 3] = tmp.r * j; col[(i + k) * 3 + 1] = tmp.g * j; col[(i + k) * 3 + 2] = tmp.b * j; }
  }
  // kenarda dışa doğru hafif yükselti
  for (let i = 0; i < p2.count; i++) {
    const x = p2.getX(i), z = p2.getZ(i);
    const d = Math.hypot(x, z);
    if (d > radius + 2) p2.setY(i, Math.min(4, (d - radius - 2) * 0.25) + (rnd() - 0.5) * 0.15);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, toonMat());
  m.receiveShadow = true;
  void pos;
  return m;
}

function addStatic(group: THREE.Group, geo: THREE.BufferGeometry, x: number, z: number, ry = 0, s = 1, outline = true, shadow = true) {
  const m = new THREE.Mesh(geo, toonMat());
  m.position.set(x, 0, z); m.rotation.y = ry; m.scale.setScalar(s);
  m.castShadow = shadow; m.receiveShadow = true;
  group.add(m);
  if (outline) {
    const o = new THREE.Mesh(outlineGeometry(geo), outlineMat(0.035));
    o.position.copy(m.position); o.rotation.copy(m.rotation); o.scale.copy(m.scale);
    group.add(o);
  }
  return m;
}

/** Çok sayıda küçük dekor (ot, çiçek) tek çizimde. */
function scatter(group: THREE.Group, geo: THREE.BufferGeometry, pts: { x: number; z: number; s: number; r: number }[]) {
  const im = new THREE.InstancedMesh(geo, toonMat(), pts.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  pts.forEach((p, i) => {
    e.set(0, p.r, 0); q.setFromEuler(e);
    m.compose(new THREE.Vector3(p.x, 0, p.z), q, new THREE.Vector3(p.s, p.s, p.s));
    im.setMatrixAt(i, m);
  });
  im.receiveShadow = true;
  group.add(im);
}

export function buildArena(region: number, seed = 7): Arena {
  const pal = REGION_PALETTES[region];
  const rnd = mulberry32(seed + region * 101);
  const group = new THREE.Group();
  const radius = 30;
  const colliders: Collider[] = [];
  const mud: Zone[] = [], ice: Zone[] = [], vents: Zone[] = [];

  // bölgeye özgü zemin alanları
  if (region === 1) for (let i = 0; i < 9; i++) { const a = rnd() * 6.28, d = 7 + rnd() * 18; mud.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, r: 2.2 + rnd() * 2.6 }); }
  if (region === 2) for (let i = 0; i < 8; i++) { const a = rnd() * 6.28, d = 5 + rnd() * 20; ice.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, r: 3 + rnd() * 3.5 }); }
  if (region === 3 || region === 4) for (let i = 0; i < (region === 3 ? 26 : 12); i++) { const a = rnd() * 6.28, d = 3 + rnd() * 25; vents.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, r: 1.7 }); }

  const inZone = (zs: Zone[], x: number, z: number, pad = 0) => zs.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + pad);
  group.add(ground(radius, pal, rnd, () => null));
  const zb = new Builder();
  const blob = (c: number, x: number, z: number, r: number, y: number, n = 11) => {
    const g = new THREE.CircleGeometry(r, n);
    const pos = g.attributes.position;
    for (let i = 1; i < pos.count; i++) { const k = 0.85 + rnd() * 0.25; pos.setX(i, pos.getX(i) * k); pos.setY(i, pos.getY(i) * k); }
    g.rotateX(-Math.PI / 2);
    zb.add(g, c, x, y, z, 0, rnd() * 6, 0);
  };
  for (const m of mud) { blob(P.mud, m.x, m.z, m.r, 0.02); blob(0x5c4a38, m.x, m.z, m.r * 0.65, 0.03); for (let i = 0; i < 3; i++) blob(0x7a8a6a, m.x + (rnd() - 0.5) * m.r, m.z + (rnd() - 0.5) * m.r, 0.18, 0.04, 6); }
  for (const q of ice) {
    blob(P.ice, q.x, q.z, q.r, 0.02, 9); blob(0xdff0f2, q.x, q.z, q.r * 0.7, 0.03, 9);
    for (let i = 0; i < 3; i++) zb.box(P.white, q.r * (0.5 + rnd() * 0.6), 0.01, 0.08, q.x + (rnd() - 0.5) * q.r, 0.04, q.z + (rnd() - 0.5) * q.r, 0, rnd() * 3, 0);
  }
  for (const v of vents) {
    blob(P.ashDark, v.x, v.z, 1.05, 0.02, 8);
    blob(P.lava, v.x, v.z, 0.5, 0.035, 7);
    blob(P.ember, v.x, v.z, 0.22, 0.045, 6);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + rnd(); zb.dodeca(jitter(P.ash, 0.1, rnd), 0.22, v.x + Math.cos(a) * 1.0, 0.08, v.z + Math.sin(a) * 1.0, 1, 0.6, 1); }
  }
  if (zb.parts.length) { const zm = new THREE.Mesh(zb.build(), toonMat()); zm.receiveShadow = true; group.add(zm); }

  // merkezde mozaik: eski arenanın zemini (taş halkalar)
  const mosaic = new Builder();
  for (let ring = 0; ring < 3; ring++) {
    const n = 10 + ring * 8, rr = 2.2 + ring * 1.6;
    for (let i = 0; i < n; i++) {
      if (rnd() < 0.18) continue; // kırık taşlar
      const a = i / n * Math.PI * 2;
      mosaic.box(jitter(ring % 2 ? pal.wall : pal.wallDark, 0.08, rnd), 1.1, 0.06, 0.9, Math.cos(a) * rr, 0.03, Math.sin(a) * rr, 0, -a, 0);
    }
  }
  mosaic.cyl(pal.wallDark, 1.2, 1.25, 0.07, 8, 0, 0.035, 0);
  mosaic.cyl(pal.accent, 0.45, 0.45, 0.09, 8, 0, 0.04, 0);
  const mm = new THREE.Mesh(mosaic.build(), toonMat()); mm.receiveShadow = true; group.add(mm);

  // sur: arenanın yıkık duvarı (kapılar için boşluklar)
  const segs = 22;
  for (let i = 0; i < segs; i++) {
    if (i % 6 === 0) continue; // geçitler (yalnız görsel; dışarı çıkılmaz)
    const a = (i + 0.5) / segs * Math.PI * 2;
    const r = radius + 1.2;
    const len = 2 * Math.PI * r / segs * 0.92;
    addStatic(group, props.wallSegment(rnd, len, pal.wall, pal.wallDark), Math.cos(a) * r, Math.sin(a) * r, -a + Math.PI / 2);
  }
  // geçitlerde sancak
  for (let i = 0; i < segs; i += 6) {
    const a = (i + 0.5) / segs * Math.PI * 2;
    for (const s of [-1, 1]) {
      const aa = a + s * 0.09, r = radius + 1.4;
      addStatic(group, props.banner(region === 4 ? P.ochre : P.seal), Math.cos(aa) * r, Math.sin(aa) * r, -aa - Math.PI / 2);
    }
  }

  // iç dekor: sütunlar, taşlar, bölge bitkileri (çarpışmalı)
  const blocked = (x: number, z: number, r: number) =>
    Math.hypot(x, z) < 6 || colliders.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + r + 2.2) || inZone(mud, x, z, 1) || inZone(ice, x, z, 0.5) || inZone(vents, x, z, 1.5);
  const place = (n: number, minD: number, maxD: number, r: number, make: () => THREE.BufferGeometry, scale = 1) => {
    let tries = 0;
    while (n > 0 && tries++ < 400) {
      const a = rnd() * Math.PI * 2, d = minD + rnd() * (maxD - minD);
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (blocked(x, z, r)) continue;
      addStatic(group, make(), x, z, rnd() * Math.PI * 2, scale);
      colliders.push({ x, z, r: r * scale });
      n--;
    }
  };
  place(7, 9, radius - 4, 0.6, () => props.column(rnd, pal.wall, pal.wallDark));
  const stoneCol = region === 2 ? 0xb8c6c8 : region === 3 ? P.ashDark : pal.wall;
  place(8, 7, radius - 3, 0.7, () => props.rock(rnd, stoneCol, 1.2));
  if (region === 0) place(6, 12, radius - 2, 0.5, () => props.tree(rnd, P.sage, P.wood, 1));
  if (region === 1) { place(6, 10, radius - 2, 0.4, () => props.deadTree(rnd, 0x4a3f33)); place(5, 8, radius - 2, 0.4, () => props.tree(rnd, P.moss, P.woodDark, 0.9)); }
  if (region === 2) { place(7, 10, radius - 2, 0.6, () => props.pine(rnd, P.pine, true)); place(5, 8, radius - 3, 0.5, () => props.crystal(rnd, P.ice)); }
  if (region === 3) { place(6, 9, radius - 2, 0.4, () => props.deadTree(rnd, P.ashDark)); place(4, 8, radius - 3, 0.5, () => props.crystal(rnd, P.ember)); }
  if (region === 4) { place(8, 8, radius - 3, 0.5, () => props.crystal(rnd, P.violet)); place(4, 10, radius - 3, 0.6, () => props.brazier()); }

  // dışarıda: surun ardında ağaçlar/tepeler (yalnız manzara)
  for (let i = 0; i < 46; i++) {
    const a = rnd() * Math.PI * 2, d = radius + 5 + rnd() * 14;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    const geo = region === 2 ? props.pine(rnd, P.pine, true) : region === 3 ? props.deadTree(rnd, P.ashDark)
      : region === 1 ? props.deadTree(rnd, 0x4a3f33) : region === 4 ? props.crystal(rnd, P.violet) : props.tree(rnd, jitter(P.sage, 0.1, rnd), P.wood, 1.2);
    addStatic(group, geo, x, z, rnd() * 6, 1 + rnd() * 0.8, false, false);
  }

  // ot ve çiçek (çarpışmasız)
  const grassPts: { x: number; z: number; s: number; r: number }[] = [];
  const flowerPts: typeof grassPts = [];
  for (let i = 0; i < (region === 3 ? 120 : 380); i++) {
    const a = rnd() * Math.PI * 2, d = 3 + Math.sqrt(rnd()) * (radius - 2);
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (inZone(ice, x, z) || inZone(vents, x, z, 0.5)) continue;
    (rnd() < 0.82 ? grassPts : flowerPts).push({ x, z, s: 0.8 + rnd() * 0.7, r: rnd() * 6 });
  }
  scatter(group, region === 1 && rnd() < 2 ? props.reed() : props.grassTuft(pal.grass), grassPts.slice(0, region === 1 ? 90 : grassPts.length));
  if (region === 1) scatter(group, props.grassTuft(pal.grass), grassPts.slice(90));
  scatter(group, props.flower(pal.flower), flowerPts);

  return { group, radius, colliders, mud, ice, vents };
}
