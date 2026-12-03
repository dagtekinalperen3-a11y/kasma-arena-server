import * as THREE from 'three';
import { buildEliteCrown, buildEnemy, type EnemyKind } from '../art/enemies';
import { outlineGeometry } from '../art/geo';
import { blobTexture, outlineMat, patchFlash, toonGradient } from '../art/materials';
import { P } from '../art/palette';
import { sfx } from '../audio/audio';
import type { RunCtx } from './types';

export interface Enemy {
  kind: EnemyKind; alive: boolean;
  x: number; z: number; kx: number; kz: number; r: number;
  hp: number; maxHp: number; speed: number; dmg: number; xp: number; mass: number;
  flash: number; slowT: number; slowMul: number; rootT: number; stunT: number;
  poisonT: number; poisonDps: number; bleedT: number; bleedDps: number; burnT: number; burnDps: number;
  state: number; st: number; tx: number; tz: number; elite: boolean; phase: number; face: number;
  spawnT: number; hitCd: number; scale: number; id: number; boss: boolean;
}

export const KINDS: EnemyKind[] = ['kosucu', 'suru', 'tukurucu', 'hucumcu', 'kalkan', 'patlayan'];

const BASE: Record<EnemyKind, { hp: number; dmg: number; r: number; speed: number; xp: number; mass: number }> = {
  kosucu: { hp: 13, dmg: 8, r: 0.45, speed: 2.7, xp: 1, mass: 1 },
  suru: { hp: 6, dmg: 5, r: 0.3, speed: 3.8, xp: 1, mass: 0.6 },
  tukurucu: { hp: 24, dmg: 9, r: 0.5, speed: 2.2, xp: 2, mass: 1 },
  hucumcu: { hp: 42, dmg: 14, r: 0.62, speed: 2.4, xp: 3, mass: 1.6 },
  kalkan: { hp: 130, dmg: 16, r: 0.85, speed: 1.5, xp: 6, mass: 4 },
  patlayan: { hp: 20, dmg: 22, r: 0.45, speed: 3.0, xp: 2, mass: 1 },
};

const CAP = 360;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();

interface Batch { body: THREE.InstancedMesh; outline: THREE.InstancedMesh; flash: THREE.InstancedBufferAttribute; flashO: THREE.InstancedBufferAttribute }

export class EnemySystem {
  list: Enemy[] = [];
  group = new THREE.Group();
  private batches = new Map<EnemyKind, Batch>();
  private shadows: THREE.InstancedMesh;
  private crowns: THREE.InstancedMesh;
  private grid = new Map<number, Enemy[]>();
  private nextId = 1;
  hpMul = 1; dmgMul = 1;

  constructor(region: number) {
    for (const k of KINDS) {
      const geo = buildEnemy(k, region);
      const flash = new THREE.InstancedBufferAttribute(new Float32Array(CAP), 1);
      geo.setAttribute('aFlash', flash);
      const mat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonGradient() });
      patchFlash(mat);
      const body = new THREE.InstancedMesh(geo, mat, CAP);
      body.count = 0; body.frustumCulled = false;
      const og = outlineGeometry(geo);
      const flashO = new THREE.InstancedBufferAttribute(new Float32Array(CAP), 1);
      og.setAttribute('aFlash', flashO);
      const outline = new THREE.InstancedMesh(og, outlineMat(0.04), CAP);
      outline.count = 0; outline.frustumCulled = false;
      this.group.add(body, outline);
      this.batches.set(k, { body, outline, flash, flashO });
    }
    const sg = new THREE.PlaneGeometry(1, 1); sg.rotateX(-Math.PI / 2);
    this.shadows = new THREE.InstancedMesh(sg, new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false }), CAP);
    this.shadows.count = 0; this.shadows.frustumCulled = false; this.shadows.renderOrder = 1;
    this.crowns = new THREE.InstancedMesh(buildEliteCrown(), new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonGradient() }), 40);
    this.crowns.count = 0; this.crowns.frustumCulled = false;
    this.group.add(this.shadows, this.crowns);
  }

  get count() { return this.list.length; }

  spawn(kind: EnemyKind, x: number, z: number, opts: { elite?: boolean; hpMul?: number } = {}): Enemy | null {
    if (this.list.length >= CAP - 2) return null;
    const b = BASE[kind];
    const elite = !!opts.elite;
    const hp = b.hp * this.hpMul * (opts.hpMul ?? 1) * (elite ? 7 : 1);
    const e: Enemy = {
      kind, alive: true, x, z, kx: 0, kz: 0, r: b.r * (elite ? 1.35 : 1),
      hp, maxHp: hp, speed: b.speed * (0.92 + Math.random() * 0.16) * (elite ? 0.9 : 1), dmg: b.dmg * this.dmgMul * (elite ? 1.4 : 1),
      xp: b.xp * (elite ? 8 : 1), mass: b.mass * (elite ? 3 : 1),
      flash: 0, slowT: 0, slowMul: 1, rootT: 0, stunT: 0, poisonT: 0, poisonDps: 0, bleedT: 0, bleedDps: 0, burnT: 0, burnDps: 0,
      state: 0, st: Math.random() * 2, tx: 0, tz: 0, elite, phase: Math.random() * 10, face: 0, spawnT: 0, hitCd: 0,
      scale: elite ? 1.35 : 1, id: this.nextId++, boss: false,
    };
    this.list.push(e);
    return e;
  }

  private key(cx: number, cz: number) { return (cx + 512) * 1024 + (cz + 512); }

  rebuildGrid() {
    this.grid.clear();
    for (const e of this.list) {
      const k = this.key(Math.floor(e.x / 2), Math.floor(e.z / 2));
      let a = this.grid.get(k);
      if (!a) { a = []; this.grid.set(k, a); }
      a.push(e);
    }
  }

  /** r yarıçapındaki canlı yaratıklar için fn çağırır. */
  near(x: number, z: number, r: number, fn: (e: Enemy, d: number) => void) {
    const c0 = Math.floor((x - r) / 2), c1 = Math.floor((x + r) / 2);
    const r0 = Math.floor((z - r) / 2), r1 = Math.floor((z + r) / 2);
    for (let cx = c0; cx <= c1; cx++) for (let cz = r0; cz <= r1; cz++) {
      const a = this.grid.get(this.key(cx, cz));
      if (!a) continue;
      for (const e of a) {
        if (!e.alive) continue;
        const d = Math.hypot(e.x - x, e.z - z);
        if (d <= r + e.r) fn(e, d);
      }
    }
  }

  nearest(x: number, z: number, maxR: number, exclude?: Set<number>): Enemy | null {
    let best: Enemy | null = null, bd = maxR;
    // önce yakın hücreler, bulamazsa tam tarama
    // yüzeye uzaklık: iri hedefler (patron) daha "yakın" sayılır
    this.near(x, z, Math.min(maxR, 8), (e, d) => { const s = d - e.r * 0.8 - (e.boss ? 4 : 0); if (s < bd && !(exclude && exclude.has(e.id))) { bd = s; best = e; } });
    if (best || maxR <= 8) return best;
    for (const e of this.list) {
      if (!e.alive || (exclude && exclude.has(e.id))) continue;
      const d = Math.hypot(e.x - x, e.z - z) - e.r * 0.8 - (e.boss ? 4 : 0);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  /** En kalabalık yönü bulur (ışın, kor topu için). */
  densest(x: number, z: number, maxR: number): Enemy | null {
    let best: Enemy | null = null, bestN = -1;
    let checked = 0;
    for (const e of this.list) {
      if (!e.alive) continue;
      const d = Math.hypot(e.x - x, e.z - z);
      if (d > maxR) continue;
      if (e.boss) return e;
      if (++checked > 40) break;
      let n = 0;
      this.near(e.x, e.z, 2.2, () => n++);
      if (n > bestN) { bestN = n; best = e; }
    }
    return best;
  }

  update(dt: number, ctx: RunCtx) {
    const pl = ctx.player;
    const R = ctx.arena.radius - 0.4;
    for (const e of this.list) {
      if (!e.alive) continue;
      e.spawnT += dt;
      e.flash = Math.max(0, e.flash - dt * 9);
      e.hitCd -= dt;
      // durum etkileri
      if (e.poisonT > 0) { e.poisonT -= dt; this.dot(e, e.poisonDps * dt, ctx, P.leaf); }
      if (e.bleedT > 0) { e.bleedT -= dt; this.dot(e, e.bleedDps * dt, ctx, P.seal); }
      if (e.burnT > 0) { e.burnT -= dt; this.dot(e, e.burnDps * dt, ctx, P.ember); }
      if (!e.alive) continue;
      if (e.slowT > 0) e.slowT -= dt; else e.slowMul = 1;
      if (e.boss) { e.rootT -= dt; e.stunT -= dt; continue; }
      e.rootT -= dt; e.stunT -= dt;

      const dx = pl.x - e.x, dz = pl.z - e.z;
      const dist = Math.hypot(dx, dz) || 0.001;
      const ux = dx / dist, uz = dz / dist;
      let mx = 0, mz = 0;
      const sp = e.speed * e.slowMul * (e.spawnT < 0.4 ? 0 : 1);
      const can = e.stunT <= 0;
      const moveOk = can && e.rootT <= 0;
      e.st -= dt;

      switch (e.kind) {
        case 'kosucu': case 'suru': case 'kalkan':
          if (moveOk) { mx = ux * sp; mz = uz * sp; }
          break;
        case 'tukurucu':
          if (e.state === 0) {
            if (moveOk) {
              const want = dist > 7.5 ? 1 : dist < 5 ? -0.6 : 0;
              mx = ux * sp * want + -uz * sp * 0.3; mz = uz * sp * want + ux * sp * 0.3;
            }
            if (e.st <= 0 && dist < 11 && can) { e.state = 1; e.st = 0.55; }
          } else if (e.state === 1) {
            if (e.st <= 0) {
              ctx.proj.enemyShot(e.x, e.z, ux, uz, 6.5, e.dmg, ctx.region);
              e.state = 0; e.st = 2.4 + Math.random();
            }
          }
          break;
        case 'hucumcu':
          if (e.state === 0) {
            if (moveOk) { mx = ux * sp; mz = uz * sp; }
            if (dist < 8.5 && e.st <= 0 && can) {
              e.state = 1; e.st = 0.8; e.tx = ux; e.tz = uz;
              ctx.fx.warnLine(e.x, e.z, e.x + ux * 9, e.z + uz * 9, 1.2, 0.8, P.seal);
            }
          } else if (e.state === 1) {
            if (e.st <= 0) { e.state = 2; e.st = 0.6; }
          } else if (e.state === 2) {
            mx = e.tx * 14; mz = e.tz * 14;
            if (e.st <= 0) { e.state = 0; e.st = 1.5; }
          }
          break;
        case 'patlayan':
          if (e.state === 0) {
            if (moveOk) { mx = ux * sp; mz = uz * sp; }
            if (dist < 1.8 && can) { e.state = 1; e.st = 0.85; ctx.fx.warn(e.x, e.z, 2.6, 0.85, P.ember); }
          } else if (e.state === 1) {
            e.flash = (Math.sin(e.st * 30) > 0) ? 0.8 : 0;
            if (e.st <= 0) this.explode(e, ctx);
          }
          break;
      }
      if (!e.alive) continue;
      // geri itme
      e.kx *= Math.pow(0.0005, dt); e.kz *= Math.pow(0.0005, dt);
      e.x += (mx + e.kx) * dt; e.z += (mz + e.kz) * dt;
      if (Math.abs(mx) + Math.abs(mz) > 0.05) e.face = Math.atan2(mx, mz);
      e.phase += dt * (6 + sp);

      // oyuncuya dokunma
      if (dist < e.r + pl.r && e.hitCd <= 0 && e.spawnT > 0.4 && e.kind !== 'patlayan') {
        ctx.hurtPlayer(e.dmg, e.x, e.z);
        e.hitCd = 0.7;
      }
    }
    // ayrışma (üst üste binmesinler) + engeller
    this.rebuildGrid();
    for (const e of this.list) {
      if (!e.alive || e.boss) continue;
      this.near(e.x, e.z, e.r + 2.5, (o, d) => {
        if (o === e || d <= 0.0001) return;
        const min = e.r + o.r;
        if (d < min) {
          const push = (min - d) * 0.5;
          const w = o.mass / (e.mass + o.mass);
          e.x += (e.x - o.x) / d * push * w * 1.6;
          e.z += (e.z - o.z) / d * push * w * 1.6;
        }
      });
      for (const c of ctx.arena.colliders) {
        const d = Math.hypot(e.x - c.x, e.z - c.z), min = c.r + e.r;
        if (d < min && d > 0.001) { e.x = c.x + (e.x - c.x) / d * min; e.z = c.z + (e.z - c.z) / d * min; }
      }
      const d0 = Math.hypot(e.x, e.z);
      if (d0 > R) { e.x *= R / d0; e.z *= R / d0; }
    }
    this.list = this.list.filter((e) => e.alive);
  }

  private dot(e: Enemy, amount: number, ctx: RunCtx, color: number) {
    e.hp -= amount;
    if (Math.random() < 0.08) ctx.fx.burst(e.x, 0.6, e.z, color, 1, 1.5, 0.08, 2, 0.4);
    if (e.hp <= 0 && e.alive) ctx.hit(e, 0.0001, { noProc: true, noCrit: true, flat: true });
  }

  explode(e: Enemy, ctx: RunCtx) {
    e.state = 2;
    const r = 2.6;
    ctx.fx.ring(e.x, e.z, 0.5, r, P.ember, 0.35, { fill: true, a0: 0.7 });
    ctx.fx.burst(e.x, 0.5, e.z, P.ember, 14, 6, 0.16);
    ctx.fx.burst(e.x, 0.5, e.z, P.ink, 6, 4, 0.12);
    sfx.boom();
    ctx.shake(0.25);
    const pl = ctx.player;
    if (Math.hypot(pl.x - e.x, pl.z - e.z) < r + pl.r) ctx.hurtPlayer(e.dmg, e.x, e.z);
    this.near(e.x, e.z, r, (o) => { if (o !== e) ctx.hit(o, 30, { kb: 6, kx: o.x - e.x, kz: o.z - e.z, noProc: true, noCrit: true, flat: true }); });
    e.hp = 0;
    ctx.hit(e, 0.0001, { noProc: true, noCrit: true, flat: true });
  }

  render(time: number) {
    const counts = new Map<EnemyKind, number>();
    let sc = 0, cc = 0;
    for (const e of this.list) {
      if (e.boss) continue;
      const b = this.batches.get(e.kind)!;
      const i = counts.get(e.kind) ?? 0;
      counts.set(e.kind, i + 1);
      const hop = Math.abs(Math.sin(e.phase)) * (e.kind === 'kalkan' ? 0.06 : 0.16);
      const appear = Math.min(1, e.spawnT / 0.35);
      const tele = (e.kind === 'tukurucu' && e.state === 1) || (e.kind === 'hucumcu' && e.state === 1) ? 1.15 + Math.sin(time * 40) * 0.04 : 1;
      const sq = 1 + Math.cos(e.phase * 2) * 0.05;
      const s = e.scale * appear;
      _e.set(0, e.face, (e.kind === 'hucumcu' && e.state === 2) ? 0 : Math.sin(e.phase) * 0.06);
      _q.setFromEuler(_e);
      _s.set(s * tele / Math.sqrt(sq), s * sq * tele, s * tele / Math.sqrt(sq));
      _p.set(e.x, hop * appear + (1 - appear) * -0.6, e.z);
      _m.compose(_p, _q, _s);
      b.body.setMatrixAt(i, _m);
      b.outline.setMatrixAt(i, _m);
      b.flash.setX(i, Math.min(1, e.flash));
      b.flashO.setX(i, 0);
      // gölge
      _q.identity();
      _s.set(e.r * 2.6 * appear, 1, e.r * 2.6 * appear);
      _p.set(e.x, 0.02, e.z);
      _m.compose(_p, _q, _s);
      this.shadows.setMatrixAt(sc++, _m);
      if (e.elite && cc < 40) {
        _e.set(0, time * 1.5, 0); _q.setFromEuler(_e);
        _s.setScalar(1);
        _p.set(e.x, hop + 1.25 * e.scale + (e.kind === 'kalkan' ? 0.5 : 0), e.z);
        _m.compose(_p, _q, _s);
        this.crowns.setMatrixAt(cc++, _m);
      }
    }
    for (const [k, b] of this.batches) {
      const n = counts.get(k) ?? 0;
      b.body.count = n; b.outline.count = n;
      b.body.instanceMatrix.needsUpdate = true;
      b.outline.instanceMatrix.needsUpdate = true;
      b.flash.needsUpdate = true;
    }
    this.shadows.count = sc; this.shadows.instanceMatrix.needsUpdate = true;
    this.crowns.count = cc; this.crowns.instanceMatrix.needsUpdate = true;
  }
}
