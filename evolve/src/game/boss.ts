import * as THREE from 'three';
import { buildBoss } from '../art/enemies';
import { outlineGeometry } from '../art/geo';
import { blobTexture, outlineMat, toonGradient } from '../art/materials';
import { P } from '../art/palette';
import { sfx } from '../audio/audio';
import type { EnemyKind } from '../art/enemies';
import type { Enemy } from './enemies';
import type { RunCtx } from './types';

// Patronlar: her biri uyarı (kesik çizgili alan) -> vuruş düzeniyle saldırır.
// Oyuncu her zaman kaçabilir: hiçbir saldırı uyarısız gelmez.

interface Warn { kind: 'circle' | 'line'; x: number; z: number; x2: number; z2: number; r: number; t: number; dmg: number; onFire?: () => void }
interface Beam { ox: number; oz: number; ang: number; spd: number; len: number; w: number; t: number; dmg: number; hitCd: number }

const BOSS_HP = [4200, 7000, 10000, 13500, 18000];
const BOSS_R = [1.6, 1.8, 1.6, 1.7, 1.9];

export class Boss {
  e: Enemy;
  group = new THREE.Group();
  private body = new THREE.Group();
  private mat: THREE.MeshToonMaterial;
  private warns: Warn[] = [];
  private beams: Beam[] = [];
  private cd = 2.5;
  private step = 0;
  private enraged = false;
  private move = { tx: 0, tz: 0, leaping: 0, lsx: 0, lsz: 0, charging: 0, cdx: 0, cdz: 0 };
  private contactCd = 0;
  private later: { t: number; fn: () => void }[] = [];
  intro = 2.2;

  constructor(private region: number, ctx: RunCtx, x: number, z: number) {
    const geo = buildBoss(region);
    this.mat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonGradient() });
    this.body.add(new THREE.Mesh(geo, this.mat), new THREE.Mesh(outlineGeometry(geo), outlineMat(0.06)));
    const sg = new THREE.PlaneGeometry(1, 1); sg.rotateX(-Math.PI / 2);
    const sh = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false }));
    sh.scale.setScalar(BOSS_R[region] * 3.2); sh.position.y = 0.02; sh.renderOrder = 1;
    this.group.add(this.body, sh);
    const e = ctx.enemies.spawn('kalkan', x, z)!;
    e.boss = true;
    e.r = BOSS_R[region];
    e.maxHp = e.hp = BOSS_HP[region];
    e.mass = 60; e.xp = 0; e.dmg = 18 * ctx.enemies.dmgMul;
    this.e = e;
    this.group.position.set(x, 0, z);
    sfx.roar();
    ctx.shake(0.6);
  }

  get dead() { return !this.e.alive; }

  update(dt: number, ctx: RunCtx) {
    const e = this.e, pl = ctx.player;
    if (!e.alive) return;
    this.mat.emissive.setRGB(e.flash * 0.8, e.flash * 0.75, e.flash * 0.7);
    e.flash = Math.max(0, e.flash - dt * 5);
    if (!this.enraged && e.hp < e.maxHp * 0.5) {
      this.enraged = true; sfx.roar(); ctx.shake(0.5);
      ctx.fx.ring(e.x, e.z, 1, 6, P.seal, 0.6, { a0: 0.9 });
    }
    const spd = this.enraged ? 1.35 : 1;
    if (this.intro > 0) { this.intro -= dt; this.animate(ctx.time, 0); return; }

    // hareket
    const dx = pl.x - e.x, dz = pl.z - e.z, d = Math.hypot(dx, dz) || 1;
    const M = this.move;
    if (M.leaping > 0) {
      M.leaping -= dt;
      const k = 1 - M.leaping / 0.9;
      e.x = M.lsx + (M.tx - M.lsx) * k; e.z = M.lsz + (M.tz - M.lsz) * k;
      this.body.position.y = Math.sin(k * Math.PI) * 4;
    } else if (M.charging > 0) {
      M.charging -= dt;
      e.x += M.cdx * 15 * dt; e.z += M.cdz * 15 * dt;
      if (Math.random() < 0.5) ctx.fx.burst(e.x, 0.2, e.z, P.ice, 2, 2, 0.12);
    } else if (this.region !== 4 && e.stunT <= 0) {
      const sp = [1.5, 1.2, 1.7, 1.3, 0][this.region] * spd * (e.slowT > 0 ? e.slowMul : 1);
      if (d > 2.5) { e.x += dx / d * sp * dt; e.z += dz / d * sp * dt; }
      this.body.position.y = 0;
    }
    const R = ctx.arena.radius - e.r;
    const d0 = Math.hypot(e.x, e.z);
    if (d0 > R) { e.x *= R / d0; e.z *= R / d0; }
    // temas
    this.contactCd -= dt;
    if (d < e.r + pl.r && this.contactCd <= 0 && M.leaping <= 0) { ctx.hurtPlayer(e.dmg, e.x, e.z); this.contactCd = 0.8; }

    for (const l of this.later) { l.t -= dt; if (l.t <= 0) l.fn(); }
    this.later = this.later.filter((l) => l.t > 0);
    // saldırı seçimi
    this.cd -= dt * spd;
    if (this.cd <= 0 && M.leaping <= 0 && M.charging <= 0) this.attack(ctx);

    // uyarılar
    for (const w of this.warns) {
      w.t -= dt;
      if (w.t > 0) continue;
      let hitP = false;
      if (w.kind === 'circle') {
        hitP = Math.hypot(pl.x - w.x, pl.z - w.z) < w.r + pl.r * 0.5;
        ctx.fx.ring(w.x, w.z, w.r * 0.4, w.r, this.region === 2 ? P.ice : this.region === 3 ? P.lava : P.stoneDark, 0.3, { fill: true, a0: 0.75 });
        ctx.fx.burst(w.x, 0.2, w.z, this.region === 2 ? P.ice : this.region === 3 ? P.ember : P.stone, 6, 4, 0.15);
      } else {
        const ux = w.x2 - w.x, uz = w.z2 - w.z, L = Math.hypot(ux, uz);
        const rx = pl.x - w.x, rz = pl.z - w.z;
        const along = (rx * ux + rz * uz) / L, perp = Math.abs(rx * uz - rz * ux) / L;
        hitP = along > 0 && along < L && perp < w.r / 2 + pl.r * 0.5;
        for (let s = 0; s <= L; s += 1.2) {
          const px = w.x + ux / L * s, pz = w.z + uz / L * s;
          ctx.fx.burst(px, 0.2, pz, this.region === 2 ? P.ice : this.region === 0 ? P.wood : P.bone, 2, 3, 0.14, 12, 0.4);
        }
        ctx.fx.beam(w.x, w.z, w.x2, w.z2, w.r * 0.6, this.region === 2 ? P.ice : P.bone, 0.3, 0.3);
      }
      if (hitP) ctx.hurtPlayer(w.dmg, w.x, w.z);
      w.onFire?.();
    }
    if (this.warns.some((w) => w.t <= 0)) { sfx.boom(); ctx.shake(0.15); }
    this.warns = this.warns.filter((w) => w.t > 0);

    // dönen ışınlar
    for (const b of this.beams) {
      b.t -= dt; b.ang += b.spd * dt; b.hitCd -= dt;
      b.ox = e.x; b.oz = e.z;
      const x2 = b.ox + Math.cos(b.ang) * b.len, z2 = b.oz + Math.sin(b.ang) * b.len;
      ctx.fx.beam(b.ox, b.oz, x2, z2, b.w, this.region === 3 ? P.ember : P.wheat, 0.08, 0.7);
      const ux = Math.cos(b.ang), uz = Math.sin(b.ang);
      const rx = pl.x - b.ox, rz = pl.z - b.oz;
      const along = rx * ux + rz * uz, perp = Math.abs(rx * uz - rz * ux);
      if (along > 0 && along < b.len && perp < b.w / 2 + pl.r * 0.5 && b.hitCd <= 0) { ctx.hurtPlayer(b.dmg, b.ox, b.oz); b.hitCd = 0.5; }
    }
    this.beams = this.beams.filter((b) => b.t > 0);

    this.animate(ctx.time, d);
  }

  private animate(time: number, _d: number) {
    const e = this.e;
    this.group.position.set(e.x, 0, e.z);
    const breathe = 1 + Math.sin(time * 2.2) * 0.025;
    this.body.scale.set(1 / Math.sqrt(breathe), breathe, 1 / Math.sqrt(breathe));
    if (this.region === 4) this.body.rotation.y += 0.003;
    if (this.intro > 0) this.body.position.y = Math.max(0, this.intro - 1.4) * 6;
  }

  faceTo(px: number, pz: number) {
    if (this.region !== 4) this.body.rotation.y = Math.atan2(px - this.e.x, pz - this.e.z);
  }

  private circle(ctx: RunCtx, x: number, z: number, r: number, t: number, dmg: number, onFire?: () => void) {
    this.warns.push({ kind: 'circle', x, z, x2: 0, z2: 0, r, t, dmg, onFire });
    ctx.fx.warn(x, z, r, t, this.region === 2 ? P.iceDeep : P.seal);
  }
  private line(ctx: RunCtx, x: number, z: number, ang: number, len: number, w: number, t: number, dmg: number) {
    const x2 = x + Math.cos(ang) * len, z2 = z + Math.sin(ang) * len;
    this.warns.push({ kind: 'line', x, z, x2, z2, r: w, t, dmg });
    ctx.fx.warnLine(x, z, x2, z2, w, t, P.seal);
  }
  private summon(ctx: RunCtx, kind: EnemyKind, n: number) {
    const e = this.e;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      ctx.enemies.spawn(kind, e.x + Math.cos(a) * (e.r + 1.5), e.z + Math.sin(a) * (e.r + 1.5));
    }
  }

  private attack(ctx: RunCtx) {
    const e = this.e, pl = ctx.player;
    const D = e.dmg;
    const toP = Math.atan2(pl.z - e.z, pl.x - e.x);
    this.faceTo(pl.x, pl.z);
    const s = this.step++;
    const fast = this.enraged ? 0.8 : 1;
    switch (this.region) {
      case 0: { // KÖK DEV
        const k = s % 3;
        if (k === 0) { this.circle(ctx, e.x, e.z, 4.5, 1.1 * fast, D * 1.2); this.cd = 2.6; }
        else if (k === 1) {
          const n = this.enraged ? 5 : 3;
          for (let i = 0; i < n; i++) this.line(ctx, e.x, e.z, toP + (i - (n - 1) / 2) * 0.35, 14, 1.3, 1.0 * fast, D);
          this.cd = 2.8;
        } else { this.summon(ctx, 'kosucu', this.enraged ? 8 : 5); this.circle(ctx, pl.x, pl.z, 2.2, 1.2, D); this.cd = 2.4; }
        break;
      }
      case 1: { // KURBAĞA ANA
        const k = s % 3;
        if (k === 0) {
          const M = this.move; M.lsx = e.x; M.lsz = e.z; M.tx = pl.x; M.tz = pl.z; M.leaping = 0.9;
          this.circle(ctx, pl.x, pl.z, 3.4, 0.9, D * 1.3, () => ctx.addZone({ x: this.move.tx, z: this.move.tz, r: 2.6, t: 0, dur: 4, hostile: true, dps: 8 * ctx.enemies.dmgMul, kind: 'poison' }));
          this.cd = 2.4;
        } else if (k === 1) {
          const n = this.enraged ? 7 : 5;
          for (let i = 0; i < n; i++) {
            const a = toP + (i - (n - 1) / 2) * 0.28;
            const tx = e.x + Math.cos(a) * 8, tz = e.z + Math.sin(a) * 8;
            this.circle(ctx, tx, tz, 1.6, 1.0, D * 0.8, () => ctx.addZone({ x: tx, z: tz, r: 1.6, t: 0, dur: 3.5, hostile: true, dps: 7 * ctx.enemies.dmgMul, kind: 'poison' }));
          }
          this.cd = 2.6;
        } else { this.summon(ctx, 'suru', this.enraged ? 14 : 10); this.cd = 2.2; }
        break;
      }
      case 2: { // AYAZ BEKÇİSİ
        const k = s % 3;
        if (k === 0) {
          const n = this.enraged ? 12 : 8;
          for (let i = 0; i < n; i++) this.line(ctx, e.x, e.z, i / n * Math.PI * 2 + s * 0.2, 16, 1.2, 1.1 * fast, D);
          this.cd = 2.6;
        } else if (k === 1) {
          this.circle(ctx, e.x, e.z, 6.5, 1.3 * fast, D * 0.8, () => { if (Math.hypot(pl.x - e.x, pl.z - e.z) < 6.5) (pl as any).frost = 2; });
          this.cd = 2.4;
        } else {
          const M = this.move; M.cdx = Math.cos(toP); M.cdz = Math.sin(toP);
          ctx.fx.warnLine(e.x, e.z, e.x + M.cdx * 12, e.z + M.cdz * 12, 2.6, 0.8, P.seal);
          this.later.push({ t: 0.8 * fast, fn: () => { if (e.alive) M.charging = 0.8; } });
          this.cd = 3.0;
        }
        break;
      }
      case 3: { // KÖRÜK
        const k = s % 3;
        if (k === 0) {
          this.beams.push({ ox: e.x, oz: e.z, ang: toP - 0.9, spd: 1.2 * (this.enraged ? 1.4 : 1), len: 11, w: 1.4, t: 1.6, dmg: D, hitCd: 0 });
          ctx.fx.warnLine(e.x, e.z, e.x + Math.cos(toP - 0.9) * 11, e.z + Math.sin(toP - 0.9) * 11, 1.4, 0.5);
          this.cd = 3.0;
        } else if (k === 1) {
          const n = this.enraged ? 12 : 8;
          for (let i = 0; i < n; i++) {
            const a = Math.random() * Math.PI * 2, r = Math.random() * 6;
            this.circle(ctx, pl.x + Math.cos(a) * r, pl.z + Math.sin(a) * r, 1.8, 1.0 + i * 0.12, D);
          }
          this.cd = 2.8;
        } else { this.summon(ctx, 'suru', 8); this.summon(ctx, 'patlayan', this.enraged ? 4 : 2); this.cd = 2.4; }
        break;
      }
      default: { // ÇATLAK TAŞ
        const k = s % 4;
        if (k === 0) {
          const n = this.enraged ? 4 : 2;
          for (let i = 0; i < n; i++) this.beams.push({ ox: e.x, oz: e.z, ang: toP + i / n * Math.PI * 2 + 0.6, spd: 0.7, len: 15, w: 1.1, t: 3.2, dmg: D, hitCd: 0 });
          this.cd = 3.6;
        } else if (k === 1) {
          const n = this.enraged ? 22 : 14;
          for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; ctx.proj.enemyShot(e.x, e.z, Math.cos(a), Math.sin(a), 5.5, D * 0.7, 4); }
          this.later.push({ t: 0.6, fn: () => { if (!e.alive) return; for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * Math.PI * 2; ctx.proj.enemyShot(e.x, e.z, Math.cos(a), Math.sin(a), 5.5, D * 0.7, 4); } } });
          this.cd = 2.6;
        } else if (k === 2) {
          for (let i = 0; i < 6; i++) { const a = Math.random() * Math.PI * 2, r = 2 + Math.random() * 5; this.circle(ctx, pl.x + Math.cos(a) * r, pl.z + Math.sin(a) * r, 2.2, 1.1 + i * 0.1, D); }
          this.circle(ctx, pl.x, pl.z, 2.2, 1.0, D);
          this.cd = 2.4;
        } else { this.summon(ctx, 'hucumcu', 3); this.summon(ctx, 'kosucu', 6); this.cd = 2.6; }
        break;
      }
    }
  }

  dispose() {
    this.group.traverse((o) => { if ((o as THREE.Mesh).geometry) (o as THREE.Mesh).geometry.dispose(); });
  }
}
