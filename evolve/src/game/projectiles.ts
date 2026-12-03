import * as THREE from 'three';
import { Builder, outlineGeometry } from '../art/geo';
import { outlineMat, toonMat } from '../art/materials';
import { P } from '../art/palette';
import { sfx } from '../audio/audio';
import type { RunCtx } from './types';

export type ProjKind = 'seed' | 'feather' | 'spike' | 'ember' | 'shot' | 'wave' | 'blade';

export interface Proj {
  kind: ProjKind; x: number; y: number; z: number; vx: number; vz: number; life: number;
  dmg: number; pierce: number; r: number; hostile: boolean; hits: Set<number>; kb: number;
  lob?: { sx: number; sz: number; tx: number; tz: number; t: number; dur: number; h: number; radius: number; burn: number };
  src: string;
}

const CAP = 500;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();

function geoFor(kind: ProjKind, region: number): THREE.BufferGeometry {
  const b = new Builder();
  switch (kind) {
    case 'seed': b.ball(P.leaf, 0.16, 0, 0, 0, 0.8, 0.8, 1.3); b.ball(P.sageDark, 0.08, 0, 0.06, 0.1, 1, 0.6, 1, 0); break;
    case 'feather': b.add(new THREE.CircleGeometry(0.24, 5), P.ochre, 0, 0, 0, -Math.PI / 2, 0, 0, 0.45, 1.4, 1); b.box(P.ink, 0.03, 0.03, 0.6, 0, 0.02, 0); break;
    case 'spike': b.cone(P.bone, 0.08, 0.42, 4, 0, 0, 0, Math.PI / 2, 0, 0); break;
    case 'blade': b.add(new THREE.CircleGeometry(0.3, 3), P.plum, 0, 0, 0, -Math.PI / 2, 0, 0, 0.5, 1.6, 1); break;
    case 'ember': b.oct(P.ember, 0.3, 0, 0, 0, 1, 1, 1); b.oct(P.wheat, 0.16, 0, 0.08, 0, 1, 1, 1); break;
    case 'shot': {
      const c = [P.plum, 0xc9b96a, P.ice, P.lava, P.violet][region] ?? P.plum;
      b.ball(c, 0.24, 0, 0, 0, 1, 1, 1, 1); b.ball(P.cream, 0.1, 0, 0.1, 0.1, 1, 1, 1, 0); break;
    }
    case 'wave': b.ball(P.cream, 0.01); break;
  }
  return b.build();
}

export class Projectiles {
  list: Proj[] = [];
  group = new THREE.Group();
  private meshes = new Map<ProjKind, { body: THREE.InstancedMesh; ol: THREE.InstancedMesh }>();

  constructor(region: number) {
    for (const k of ['seed', 'feather', 'spike', 'ember', 'shot', 'blade'] as ProjKind[]) {
      const g = geoFor(k, region);
      const body = new THREE.InstancedMesh(g, toonMat(), CAP);
      const ol = new THREE.InstancedMesh(outlineGeometry(g), outlineMat(0.03), CAP);
      body.count = ol.count = 0; body.frustumCulled = ol.frustumCulled = false;
      this.group.add(body, ol);
      this.meshes.set(k, { body, ol });
    }
  }

  fire(kind: ProjKind, x: number, z: number, dx: number, dz: number, speed: number, dmg: number, opts: { pierce?: number; range?: number; r?: number; kb?: number; src?: string } = {}) {
    if (this.list.length >= CAP) return;
    const l = Math.hypot(dx, dz) || 1;
    this.list.push({
      kind, x, y: 0.6, z, vx: dx / l * speed, vz: dz / l * speed, life: (opts.range ?? 12) / speed,
      dmg, pierce: opts.pierce ?? 0, r: opts.r ?? 0.35, hostile: false, hits: new Set(), kb: opts.kb ?? 1.5, src: opts.src ?? kind,
    });
  }

  lob(x: number, z: number, tx: number, tz: number, dur: number, dmg: number, radius: number, burn: number) {
    this.list.push({
      kind: 'ember', x, y: 0.6, z, vx: 0, vz: 0, life: dur + 0.1, dmg, pierce: 0, r: 0, hostile: false, hits: new Set(), kb: 3, src: 'kor',
      lob: { sx: x, sz: z, tx, tz, t: 0, dur, h: 3, radius, burn },
    });
  }

  enemyShot(x: number, z: number, dx: number, dz: number, speed: number, dmg: number, _region: number) {
    const l = Math.hypot(dx, dz) || 1;
    this.list.push({ kind: 'shot', x, y: 0.6, z, vx: dx / l * speed, vz: dz / l * speed, life: 4, dmg, pierce: 0, r: 0.3, hostile: true, hits: new Set(), kb: 0, src: 'shot' });
  }

  update(dt: number, ctx: RunCtx) {
    const pl = ctx.player;
    const R = ctx.arena.radius + 1;
    for (const p of this.list) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.lob) {
        const L = p.lob;
        L.t += dt;
        const k = Math.min(1, L.t / L.dur);
        p.x = L.sx + (L.tx - L.sx) * k; p.z = L.sz + (L.tz - L.sz) * k;
        p.y = 0.4 + Math.sin(k * Math.PI) * L.h;
        if (k >= 1) {
          p.life = 0;
          ctx.fx.ring(p.x, p.z, 0.3, L.radius, P.ember, 0.3, { fill: true, a0: 0.6 });
          ctx.fx.burst(p.x, 0.4, p.z, P.ember, 10, 5, 0.14);
          sfx.boom();
          ctx.enemies.near(p.x, p.z, L.radius, (e) => ctx.hit(e, p.dmg, { kb: p.kb, kx: e.x - p.x, kz: e.z - p.z, src: 'kor' }));
          if (L.burn > 0) ctx.addZone({ x: p.x, z: p.z, r: L.radius * 0.8, t: 0, dur: 2.4, hostile: false, dps: L.burn, kind: 'burn' });
        }
        continue;
      }
      p.x += p.vx * dt; p.z += p.vz * dt;
      if (Math.hypot(p.x, p.z) > R) { p.life = 0; continue; }
      if (p.hostile) {
        if (Math.hypot(pl.x - p.x, pl.z - p.z) < p.r + pl.r) {
          ctx.hurtPlayer(p.dmg, p.x - p.vx, p.z - p.vz);
          p.life = 0;
          ctx.fx.burst(p.x, 0.6, p.z, P.plum, 5, 3, 0.1);
        }
        continue;
      }
      if (p.kind === 'wave') ctx.fx.arc(p.x, p.z, Math.atan2(p.vz, p.vx), 1.6, p.r, P.cream, 0.12);
      let done = false;
      ctx.enemies.near(p.x, p.z, p.r, (e) => {
        if (done || p.hits.has(e.id)) return;
        p.hits.add(e.id);
        const sp = Math.hypot(p.vx, p.vz) || 1;
        ctx.hit(e, p.dmg, { kb: p.kb, kx: p.vx / sp, kz: p.vz / sp, src: p.src });
        if (p.pierce-- <= 0) { done = true; p.life = 0; }
      });
      // engeller mermiyi durdurur
      for (const c of ctx.arena.colliders) if (Math.hypot(c.x - p.x, c.z - p.z) < c.r) { p.life = 0; ctx.fx.burst(p.x, 0.6, p.z, P.bone, 3, 2, 0.08); break; }
    }
    this.list = this.list.filter((p) => p.life > 0);
  }

  render(time: number) {
    const counts = new Map<ProjKind, number>();
    for (const p of this.list) {
      const m = this.meshes.get(p.kind);
      if (!m) continue;
      const i = counts.get(p.kind) ?? 0;
      counts.set(p.kind, i + 1);
      const ang = Math.atan2(p.vx, p.vz);
      if (p.kind === 'ember' || p.kind === 'shot') _e.set(time * 5, time * 7, 0);
      else if (p.kind === 'blade') _e.set(0, time * 18, 0);
      else _e.set(0, ang, 0);
      _q.setFromEuler(_e);
      _s.setScalar(1);
      _p.set(p.x, p.y, p.z);
      _m.compose(_p, _q, _s);
      m.body.setMatrixAt(i, _m); m.ol.setMatrixAt(i, _m);
    }
    for (const [k, m] of this.meshes) {
      const n = counts.get(k) ?? 0;
      m.body.count = m.ol.count = n;
      m.body.instanceMatrix.needsUpdate = m.ol.instanceMatrix.needsUpdate = true;
    }
  }

  clearHostile() { for (const p of this.list) if (p.hostile) p.life = 0; }
}
