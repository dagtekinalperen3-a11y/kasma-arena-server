import * as THREE from 'three';
import { Builder, outlineGeometry } from '../art/geo';
import { outlineMat, toonMat } from '../art/materials';
import { P } from '../art/palette';

export type PickKind = 'oz1' | 'oz3' | 'oz10' | 'parca' | 'nar' | 'sandik';

export interface Pick { kind: PickKind; x: number; z: number; vx: number; vz: number; t: number; pull: boolean; value: number; dead: boolean }

const CAP = 700;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();

function geo(kind: PickKind) {
  const b = new Builder();
  switch (kind) {
    case 'oz1': b.oct(P.cream, 0.15, 0, 0, 0, 0.8, 1.3, 0.8); break;
    case 'oz3': b.oct(P.ochre, 0.2, 0, 0, 0, 0.8, 1.3, 0.8); break;
    case 'oz10': b.oct(P.seal, 0.27, 0, 0, 0, 0.8, 1.3, 0.8); b.oct(P.wheat, 0.1, 0, 0.05, 0.12, 1, 1, 1); break;
    case 'parca': // kırık arena taşı parçası: Parça
      b.box(P.terracotta, 0.34, 0.14, 0.26, 0, 0, 0, 0.2, 0.4, 0.1);
      b.box(P.ochre, 0.16, 0.16, 0.16, 0.12, 0.08, 0.05, 0, 0.7, 0.3);
      break;
    case 'nar': // nar: can doldurur
      b.ball(P.seal, 0.26, 0, 0, 0, 1, 0.92, 1);
      for (let i = 0; i < 5; i++) b.cone(P.rust, 0.05, 0.12, 3, Math.cos(i * 1.26) * 0.06, 0.26, Math.sin(i * 1.26) * 0.06);
      b.ball(P.wheat, 0.05, 0.12, 0.12, 0.16, 1, 1, 1, 0);
      break;
    case 'sandik':
      b.box(P.wood, 0.8, 0.5, 0.55, 0, 0, 0);
      b.box(P.woodDark, 0.84, 0.12, 0.6, 0, 0.3, 0);
      b.box(P.gold, 0.12, 0.2, 0.06, 0, 0.12, 0.3);
      b.box(P.gold, 0.06, 0.56, 0.6, -0.36, 0.02, 0); b.box(P.gold, 0.06, 0.56, 0.6, 0.36, 0.02, 0);
      break;
  }
  return b.build();
}

export class Pickups {
  list: Pick[] = [];
  group = new THREE.Group();
  private meshes = new Map<PickKind, { body: THREE.InstancedMesh; ol: THREE.InstancedMesh }>();

  constructor() {
    for (const k of ['oz1', 'oz3', 'oz10', 'parca', 'nar', 'sandik'] as PickKind[]) {
      const g = geo(k);
      const n = k === 'sandik' || k === 'nar' ? 20 : CAP;
      const body = new THREE.InstancedMesh(g, toonMat(), n);
      const ol = new THREE.InstancedMesh(outlineGeometry(g), outlineMat(0.03), n);
      body.count = ol.count = 0; body.frustumCulled = ol.frustumCulled = false;
      this.group.add(body, ol);
      this.meshes.set(k, { body, ol });
    }
  }

  drop(kind: PickKind, x: number, z: number, value = 1) {
    if (kind.startsWith('oz') && this.list.length > CAP - 40) {
      // çok fazla öz varsa en yakın öz taşıyla birleştir
      let best: Pick | null = null, bd = 6;
      for (const p of this.list) if (p.kind.startsWith('oz') && !p.dead) { const d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; best = p; } }
      if (best) { best.value += value; if (best.value >= 10) best.kind = 'oz10'; else if (best.value >= 3) best.kind = 'oz3'; return; }
    }
    const a = Math.random() * Math.PI * 2, sp = kind === 'sandik' ? 0 : 1.5 + Math.random() * 1.5;
    this.list.push({ kind, x, z, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, t: 0, pull: false, value, dead: false });
  }

  dropOz(x: number, z: number, xp: number) {
    let left = xp;
    while (left > 0) {
      if (left >= 10) { this.drop('oz10', x, z, 10); left -= 10; }
      else if (left >= 3) { this.drop('oz3', x, z, 3); left -= 3; }
      else { this.drop('oz1', x, z, 1); left -= 1; }
    }
  }

  /** Toplama: alanın içindekiler oyuncuya uçar; değince onCollect çağrılır. */
  update(dt: number, px: number, pz: number, radius: number, onCollect: (p: Pick) => void, vacuum = false) {
    for (const p of this.list) {
      if (p.dead) continue;
      p.t += dt;
      const dx = px - p.x, dz = pz - p.z, d = Math.hypot(dx, dz);
      if (!p.pull && p.kind !== 'sandik' && (d < radius || (vacuum && p.kind !== 'nar'))) p.pull = true;
      if (p.pull) {
        const sp = 9 + p.t * 4 + (vacuum ? 12 : 0);
        p.vx = dx / d * sp; p.vz = dz / d * sp;
      } else {
        p.vx *= Math.pow(0.02, dt); p.vz *= Math.pow(0.02, dt);
      }
      p.x += p.vx * dt; p.z += p.vz * dt;
      if (d < (p.kind === 'sandik' ? 1.1 : 0.55)) { p.dead = true; onCollect(p); }
    }
    this.list = this.list.filter((p) => !p.dead);
  }

  render(time: number) {
    const counts = new Map<PickKind, number>();
    for (const p of this.list) {
      const m = this.meshes.get(p.kind)!;
      const i = counts.get(p.kind) ?? 0;
      if (i >= m.body.instanceMatrix.count) continue;
      counts.set(p.kind, i + 1);
      const bob = p.kind === 'sandik' ? 0.3 : 0.35 + Math.sin(time * 4 + p.x) * 0.08;
      _e.set(0, time * 2 + p.z, 0); _q.setFromEuler(_e);
      _s.setScalar(Math.min(1, p.t * 5) * (p.kind === 'sandik' ? 1 + Math.sin(time * 5) * 0.04 : 1));
      _p.set(p.x, bob, p.z);
      _m.compose(_p, _q, _s);
      m.body.setMatrixAt(i, _m); m.ol.setMatrixAt(i, _m);
    }
    for (const [k, m] of this.meshes) {
      const n = counts.get(k) ?? 0;
      m.body.count = m.ol.count = n;
      m.body.instanceMatrix.needsUpdate = m.ol.instanceMatrix.needsUpdate = true;
    }
  }
}
