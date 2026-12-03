import * as THREE from 'three';
import { buildCharacter, buildMutation, type CharModel } from '../art/characters';
import { outlineGeometry } from '../art/geo';
import { blobTexture, outlineMat, toonGradient } from '../art/materials';
import { P } from '../art/palette';
import { sfx } from '../audio/audio';
import { input } from '../engine/input';
import { CHARACTERS, MUT_BY_ID, type CharDef, type Slot } from './data';
import type { Enemy } from './enemies';
import { upg } from './save';
import type { RunCtx } from './types';

export interface MutState { id: string; lv: number; t: number; extra: number }

const SLOTS: Slot[] = ['bas', 'sirt', 'kol', 'kuyruk'];

export class Player {
  def: CharDef;
  model: CharModel;
  group = new THREE.Group();
  body = new THREE.Group();
  private mat: THREE.MeshToonMaterial;
  private mutMeshes: Partial<Record<Slot, THREE.Object3D[]>> = {};
  private shieldMesh: THREE.Mesh;
  private shadow: THREE.Mesh;

  x = 0; z = 0; vx = 0; vz = 0; r = 0.45; face = 0; phase = 0;
  hp = 100; maxHp = 100; level = 1; xp = 0; xpNext = 6;
  sigLv = 1; sigT = 0.5;
  muts: Partial<Record<Slot, MutState>> = {};
  stats: Record<string, number> = {};
  dmgMul = 1; atkSpd = 1; area = 1; speedMul = 1; armor = 0; pickup = 3.0; regen = 0; crit = 0.05;
  dashCdBase = 1.5; dashCd = 0; dashT = 0; dashDx = 0; dashDz = 1; dashCharges = 1; dashMax = 1; dashHits = new Set<number>();
  iframe = 0; flashT = 0; critNext = false; shield = false; shieldT = 0;
  rerolls = 0; revives = 0; dead = false;
  aimT = 0; aimAng = 0; korTrail = 0; korBomb = 0;
  private pendingBombs: { x: number; z: number; t: number }[] = [];
  /** Oyun saatiyle gecikmeli işler (duraklatınca durur). */
  private later: { t: number; fn: () => void }[] = [];
  schedule(t: number, fn: () => void) { this.later.push({ t, fn }); }

  constructor(charId: string) {
    this.def = CHARACTERS.find((c) => c.id === charId) ?? CHARACTERS[0];
    this.model = buildCharacter(this.def.id);
    this.r = this.model.radius;
    this.mat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonGradient(), emissive: 0x000000 });
    const m = new THREE.Mesh(this.model.geo, this.mat);
    const o = new THREE.Mesh(outlineGeometry(this.model.geo), outlineMat(0.045));
    this.body.add(m, o);
    this.group.add(this.body);
    const sg = new THREE.PlaneGeometry(1, 1); sg.rotateX(-Math.PI / 2);
    this.shadow = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false }));
    this.shadow.scale.setScalar(this.r * 2.8);
    this.shadow.position.y = 0.02;
    this.shadow.renderOrder = 1;
    this.group.add(this.shadow);
    this.shieldMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ color: P.water, transparent: true, opacity: 0.22, depthWrite: false }));
    this.shieldMesh.scale.setScalar(this.r + 0.55);
    this.shieldMesh.position.y = 0.55;
    this.shieldMesh.visible = false;
    this.group.add(this.shieldMesh);

    this.rerolls = upg('yenile');
    this.revives = upg('dirilis');
    this.recalc();
    this.hp = this.maxHp;
  }

  stat(id: string) { return this.stats[id] ?? 0; }
  mut(id: string): MutState | null {
    for (const s of SLOTS) { const m = this.muts[s]; if (m && m.id === id) return m; }
    return null;
  }

  recalc() {
    const d = this.def;
    const oldMax = this.maxHp;
    this.maxHp = d.hp + upg('can') * 12 + this.stat('yurek') * 20;
    this.dmgMul = (1 + upg('hasar') * 0.06) * (1 + this.stat('guc') * 0.12);
    this.atkSpd = 1 + this.stat('ceviklik') * 0.1;
    this.area = 1 + this.stat('odak') * 0.1;
    const kanat = this.mut('kanat');
    this.speedMul = (1 + upg('hiz') * 0.04) * (1 + this.stat('ayak') * 0.06) * (1 + (kanat ? [0, 0.1, 0.18, 0.18][kanat.lv] : 0));
    const kab = this.mut('kabuk');
    this.armor = Math.min(0.6, d.armor + upg('zirh') * 0.04 + (kab && kab.lv >= 2 ? 0.08 : 0));
    this.pickup = 3.0 * (1 + upg('miknatis') * 0.15) * (1 + this.stat('miknatis') * 0.35);
    let dcd = 1.5;
    if (kanat) dcd *= 1 - [0, 0.15, 0.3, 0.3][kanat.lv];
    const boy = this.mut('boynuz');
    if (boy && boy.lv >= 2) dcd *= 0.8;
    this.dashCdBase = dcd;
    this.dashMax = kanat && kanat.lv >= 3 ? 2 : 1;
    if (this.maxHp > oldMax) this.hp += this.maxHp - oldMax;
    this.hp = Math.min(this.hp, this.maxHp);
    if (kab && !this.shield && this.shieldT <= 0) { this.shield = true; }
  }

  /** Mutasyon ekle / yükselt; gövdedeki görünüm de değişir. */
  setMutation(id: string) {
    const def = MUT_BY_ID[id];
    const cur = this.muts[def.slot];
    if (cur && cur.id === id) cur.lv = Math.min(3, cur.lv + 1);
    else this.muts[def.slot] = { id, lv: 1, t: 0.5, extra: 0 };
    this.rebuildMutMesh(def.slot);
    this.recalc();
  }

  private rebuildMutMesh(slot: Slot) {
    for (const o of this.mutMeshes[slot] ?? []) this.body.remove(o);
    const m = this.muts[slot];
    if (!m) return;
    const geo = buildMutation(m.id, m.lv);
    const og = outlineGeometry(geo);
    const A = this.model.anchors;
    const anchors = slot === 'kol' ? [A.armR, A.armL] : [slot === 'bas' ? A.head : slot === 'sirt' ? A.back : A.tail];
    const list: THREE.Object3D[] = [];
    anchors.forEach((a, i) => {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(geo, this.mat), new THREE.Mesh(og, outlineMat(0.035)));
      g.position.set(a.x, a.y, a.z);
      if (i === 1) g.scale.x = -1;
      this.body.add(g);
      list.push(g);
    });
    this.mutMeshes[slot] = list;
  }

  gainXp(v: number): number {
    this.xp += v;
    let lv = 0;
    while (this.xp >= this.xpNext) {
      this.xp -= this.xpNext;
      this.level++;
      this.xpNext = Math.floor(5 + this.level * 4 + Math.pow(this.level, 1.5) * 0.5);
      lv++;
    }
    return lv;
  }

  // -------------------------------------------------------------- HAREKET
  update(dt: number, ctx: RunCtx) {
    const mv = input.move();
    let slow = 1, slippery = false;
    for (const z of ctx.arena.mud) if (Math.hypot(this.x - z.x, this.z - z.z) < z.r) slow = 0.6;
    for (const z of ctx.arena.ice) if (Math.hypot(this.x - z.x, this.z - z.z) < z.r) slippery = true;
    const speed = this.def.speed * this.speedMul * slow * ((this as any).frost > 0 ? 0.55 : 1);
    if ((this as any).frost > 0) (this as any).frost -= dt;

    // atılma
    this.dashCd -= dt;
    if (this.dashCd <= 0 && this.dashCharges < this.dashMax) { this.dashCharges++; this.dashCd = this.dashCdBase; }
    if (input.dashPressed() && this.dashCharges > 0 && this.dashT <= 0) {
      this.dashCharges--;
      if (this.dashCd <= 0) this.dashCd = this.dashCdBase;
      const l = Math.hypot(mv.x, mv.y);
      if (l > 0.1) { this.dashDx = mv.x / l; this.dashDz = mv.y / l; }
      else { this.dashDx = Math.sin(this.face); this.dashDz = Math.cos(this.face); }
      this.dashT = 0.17; this.dashHits.clear();
      this.critNext = this.def.id === 'sis';
      sfx.dash();
      ctx.fx.burst(this.x, 0.3, this.z, P.cream, 6, 2.5, 0.1, 4, 0.35);
      const kan = this.mut('kanat');
      if (kan && kan.lv >= 3) for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; ctx.proj.fire('blade', this.x, this.z, Math.cos(a), Math.sin(a), 12, 18, { pierce: 3, range: 6, src: 'kanat' }); }
    }
    if (this.dashT > 0) {
      this.dashT -= dt;
      this.vx = this.dashDx * 24; this.vz = this.dashDz * 24;
      const boy = this.mut('boynuz');
      if (boy) ctx.enemies.near(this.x, this.z, this.r + 0.5, (e) => {
        if (this.dashHits.has(e.id)) return;
        this.dashHits.add(e.id);
        ctx.hit(e, boy.lv >= 2 ? 55 : 30, { kb: 9, kx: this.dashDx, kz: this.dashDz, src: 'boynuz' });
      });
      if (this.dashT <= 0 && boy && boy.lv >= 3) {
        ctx.fx.ring(this.x, this.z, 0.5, 2.8 * this.area, P.bone, 0.3, { fill: true, a0: 0.6 });
        ctx.enemies.near(this.x, this.z, 2.8 * this.area, (e) => ctx.hit(e, 80, { kb: 7, kx: e.x - this.x, kz: e.z - this.z, src: 'boynuz' }));
        sfx.boom(); ctx.shake(0.2);
      }
      if (Math.random() < 0.6) ctx.fx.burst(this.x, 0.4, this.z, P.cream, 1, 1, 0.08, 0, 0.25);
    } else {
      const tx = mv.x * speed, tz = mv.y * speed;
      const k = 1 - Math.exp(-(slippery ? 2.2 : 22) * dt);
      this.vx += (tx - this.vx) * k; this.vz += (tz - this.vz) * k;
    }
    this.x += this.vx * dt; this.z += this.vz * dt;
    // engeller ve sınır
    for (const c of ctx.arena.colliders) {
      const d = Math.hypot(this.x - c.x, this.z - c.z), min = c.r + this.r;
      if (d < min && d > 0.001) { this.x = c.x + (this.x - c.x) / d * min; this.z = c.z + (this.z - c.z) / d * min; }
    }
    const R = ctx.arena.radius - 0.6, d0 = Math.hypot(this.x, this.z);
    if (d0 > R) { this.x *= R / d0; this.z *= R / d0; }

    const moving = Math.hypot(this.vx, this.vz) > 0.4;
    if (moving && this.dashT <= 0 && this.aimT <= 0) this.face = lerpAng(this.face, Math.atan2(this.vx, this.vz), 1 - Math.exp(-14 * dt));
    if (this.aimT > 0) { this.aimT -= dt; this.face = lerpAng(this.face, this.aimAng, 1 - Math.exp(-20 * dt)); }
    if (moving) { this.phase += dt * 13; if (Math.abs(Math.sin(this.phase)) < 0.15) sfx.step(); }

    this.iframe -= dt;
    this.flashT -= dt;
    if (this.regen > 0) this.hp = Math.min(this.maxHp, this.hp + this.regen * dt);

    // kalkan
    const kab = this.mut('kabuk');
    if (kab && !this.shield) {
      this.shieldT -= dt;
      if (this.shieldT <= 0) { this.shield = true; sfx.shield(); }
    }
    this.shieldMesh.visible = this.shield;

    for (const l of this.later) { l.t -= dt; if (l.t <= 0) l.fn(); }
    this.later = this.later.filter((l) => l.t > 0);
    this.attack(dt, ctx);
    this.mutations(dt, ctx);
    this.animate(dt, ctx.time, moving);
  }

  private animate(_dt: number, time: number, moving: boolean) {
    const hop = moving ? Math.abs(Math.sin(this.phase)) * 0.22 : Math.sin(time * 2.5) * 0.02;
    const sq = moving ? 1 + Math.cos(this.phase * 2) * 0.07 : 1 + Math.sin(time * 2.5) * 0.025;
    this.group.position.set(this.x, 0, this.z);
    this.body.position.y = hop;
    this.body.rotation.y = this.face;
    this.body.rotation.z = moving ? Math.sin(this.phase) * 0.08 : 0;
    const dashS = this.dashT > 0 ? 1.25 : 1;
    this.body.scale.set(1 / Math.sqrt(sq) / dashS, sq, 1 / Math.sqrt(sq) * dashS);
    this.shadow.scale.setScalar(this.r * 2.8 * (1 - hop * 0.6));
    const f = this.flashT > 0 ? 0.9 : (this.iframe > 0 && Math.sin(time * 40) > 0 ? 0.25 : 0);
    this.mat.emissive.setRGB(f, f * 0.9, f * 0.8);
  }

  // ------------------------------------------------------------ İMZA SALDIRI
  private faceTo(x: number, z: number) { this.aimAng = Math.atan2(x - this.x, z - this.z); this.aimT = 0.25; }

  private attack(dt: number, ctx: RunCtx) {
    this.sigT -= dt * this.atkSpd;
    if (this.sigT > 0) return;
    const L = this.sigLv - 1;
    const A = this.area;
    const E = ctx.enemies;
    switch (this.def.id) {
      case 'filiz': {
        const t = E.nearest(this.x, this.z, 12 * A);
        if (!t) { this.sigT = 0.1; return; }
        const n = [1, 2, 2, 3, 3][L], pierce = [0, 0, 1, 1, 2][L], dmg = [14, 14, 17, 17, 20][L];
        const base = Math.atan2(t.z - this.z, t.x - this.x);
        for (let i = 0; i < n; i++) {
          const a = base + (i - (n - 1) / 2) * 0.14;
          ctx.proj.fire('seed', this.x, this.z, Math.cos(a), Math.sin(a), 16, dmg, { pierce, range: 13 * A, src: 'imza' });
        }
        this.faceTo(t.x, t.z);
        sfx.shoot('tohum');
        this.sigT = [0.6, 0.6, 0.55, 0.55, 0.45][L];
        break;
      }
      case 'tosun': {
        const rad = 2.6 * (L >= 2 ? 1.25 : 1) * A;
        const t = E.nearest(this.x, this.z, rad + 2.5);
        if (!t) { this.sigT = 0.1; return; }
        const ang = Math.atan2(t.z - this.z, t.x - this.x);
        const dmg = [24, 32, 32, 36, 40][L];
        this.cone(ctx, ang, 1.9, rad, dmg, 6, 'imza');
        ctx.fx.arc(this.x, this.z, ang, 1.9, rad, P.cream, 0.2);
        ctx.fx.burst(this.x + Math.cos(ang) * rad * 0.7, 0.2, this.z + Math.sin(ang) * rad * 0.7, P.stone, 6, 3, 0.12);
        if (L >= 4) { ctx.proj.list.push({ kind: 'wave', x: this.x, y: 0.4, z: this.z, vx: Math.cos(ang) * 10, vz: Math.sin(ang) * 10, life: 0.7, dmg: 20, pierce: 99, r: 1.3, hostile: false, hits: new Set(), kb: 4, src: 'imza' }); }
        this.faceTo(t.x, t.z);
        sfx.shoot('darbe'); ctx.shake(0.08);
        this.sigT = [0.95, 0.95, 0.95, 0.8, 0.8][L];
        break;
      }
      case 'kor': {
        const n = [1, 1, 2, 2, 3][L];
        const dmg = [24, 30, 30, 33, 38][L], rad = [1.9, 1.9, 2.0, 2.4, 2.5][L] * A, burn = [8, 8, 10, 12, 16][L];
        const first = E.densest(this.x, this.z, 10 * A) ?? E.nearest(this.x, this.z, 10 * A);
        if (!first) { this.sigT = 0.1; return; }
        const used = new Set<number>([first.id]);
        const targets: Enemy[] = [first];
        for (let i = 1; i < n; i++) { const o = E.nearest(first.x + (Math.random() - 0.5) * 6, first.z + (Math.random() - 0.5) * 6, 10, used); if (o) { used.add(o.id); targets.push(o); } }
        for (const t of targets) ctx.proj.lob(this.x, this.z, t.x, t.z, 0.55, dmg, rad, burn);
        this.faceTo(first.x, first.z);
        sfx.shoot('kor');
        this.sigT = [1.0, 1.0, 0.95, 0.9, 0.85][L];
        break;
      }
      case 'sis': {
        const rad = [2.0, 2.0, 2.5, 2.5, 2.7][L] * A;
        const t = E.nearest(this.x, this.z, rad + 1.5);
        if (!t) { this.sigT = 0.05; return; }
        const ang = Math.atan2(t.z - this.z, t.x - this.x);
        const hits = [2, 2, 2, 3, 3][L], dmg = [11, 14, 14, 15, 19][L];
        for (let i = 0; i < hits; i++) {
          this.schedule(i * 0.11, () => {
            if (this.dead) return;
            const a = ang + (i % 2 ? 0.25 : -0.25);
            const crit = this.critNext; this.critNext = false;
            this.cone(ctx, a, 2.4, rad, dmg, 2.5, 'imza', crit, L >= 4 ? 6 : 0);
            ctx.fx.arc(this.x, this.z, a, 2.4, rad, i % 2 ? P.violet : P.cream, 0.14);
            sfx.shoot('pence');
          });
        }
        this.faceTo(t.x, t.z);
        this.sigT = [0.5, 0.5, 0.48, 0.46, 0.42][L];
        break;
      }
      case 'saka': {
        const t = E.nearest(this.x, this.z, 11 * A);
        if (!t) { this.sigT = 0.1; return; }
        const n = [3, 4, 4, 5, 7][L], spread = [0.45, 0.55, 0.55, 0.7, 0.95][L], pierce = [2, 2, 3, 3, 3][L], dmg = [9, 9, 11, 11, 12][L];
        const base = Math.atan2(t.z - this.z, t.x - this.x);
        for (let i = 0; i < n; i++) {
          const a = base + (n === 1 ? 0 : (i / (n - 1) - 0.5) * spread);
          ctx.proj.fire('feather', this.x, this.z, Math.cos(a), Math.sin(a), 17, dmg, { pierce, range: 11 * A, src: 'imza' });
        }
        this.faceTo(t.x, t.z);
        sfx.shoot('tuy');
        this.sigT = [0.85, 0.85, 0.8, 0.8, 0.7][L];
        break;
      }
    }
  }

  /** Yay biçimli alan vuruşu. */
  private cone(ctx: RunCtx, ang: number, arc: number, rad: number, dmg: number, kb: number, src: string, crit = false, bleed = 0) {
    ctx.enemies.near(this.x, this.z, rad, (e) => {
      const a = Math.atan2(e.z - this.z, e.x - this.x);
      let da = Math.abs(a - ang) % (Math.PI * 2);
      if (da > Math.PI) da = Math.PI * 2 - da;
      if (da > arc / 2 && Math.hypot(e.x - this.x, e.z - this.z) > e.r + this.r) return;
      ctx.hit(e, dmg, { kb, kx: Math.cos(a), kz: Math.sin(a), src, crit });
      if (bleed > 0) { e.bleedT = 3; e.bleedDps = Math.max(e.bleedDps, bleed); }
    });
  }

  // ------------------------------------------------------------ MUTASYONLAR
  private mutations(dt: number, ctx: RunCtx) {
    const E = ctx.enemies, A = this.area;
    for (const slot of SLOTS) {
      const m = this.muts[slot];
      if (!m) continue;
      m.t -= dt * (slot === 'kuyruk' && m.id === 'korkuyruk' ? 1 : this.atkSpd);
      if (m.t > 0) continue;
      const L = m.lv;
      switch (m.id) {
        case 'anten': {
          let cur = E.nearest(this.x, this.z, 7 * A);
          if (!cur) { m.t = 0.3; break; }
          const n = [0, 3, 5, 8][L], dmg = [0, 14, 20, 20][L];
          const seen = new Set<number>();
          let px = this.x, pz = this.z;
          for (let i = 0; i < n && cur; i++) {
            seen.add(cur.id);
            ctx.fx.bolt(px, pz, cur.x, cur.z, P.water);
            ctx.hit(cur, dmg, { kb: 0.5, kx: cur.x - px, kz: cur.z - pz, src: 'anten', stun: L >= 3 ? 0.4 : 0 });
            px = cur.x; pz = cur.z;
            cur = E.nearest(px, pz, 4.5, seen);
          }
          sfx.zap();
          m.t = L >= 3 ? 1.4 : 2.2;
          break;
        }
        case 'goz': {
          const t = E.densest(this.x, this.z, 12 * A) ?? E.nearest(this.x, this.z, 12 * A);
          if (!t) { m.t = 0.3; break; }
          const ang = Math.atan2(t.z - this.z, t.x - this.x);
          const w = L >= 2 ? 0.8 : 0.5, dmg = L >= 2 ? 65 : 40;
          if (L >= 3) {
            for (let i = 0; i < 6; i++) this.schedule(i * 0.2, () => { if (!this.dead) this.beam(ctx, ang - 0.45 + i * 0.18, 12 * A, w, dmg * 0.4); });
          } else this.beam(ctx, ang, 12 * A, w, dmg);
          m.t = L >= 3 ? 2.6 : 3;
          break;
        }
        case 'diken': {
          const n = [0, 6, 10, 14][L], dmg = L >= 2 ? 16 : 12;
          const off = Math.random();
          for (let i = 0; i < n; i++) { const a = (i + off) / n * Math.PI * 2; ctx.proj.fire('spike', this.x, this.z, Math.cos(a), Math.sin(a), 12, dmg, { pierce: L >= 3 ? 2 : 0, range: 8 * A, src: 'diken' }); }
          sfx.shoot('tuy');
          m.t = L >= 3 ? 1.6 : 2.5;
          break;
        }
        case 'kabuk': m.t = 99; break;
        case 'pence': {
          const dmg = L >= 2 ? 24 : 18, rad = (L >= 3 ? 2.6 : 2.2) * A;
          if (!E.nearest(this.x, this.z, rad + 0.5)) { m.t = 0.15; break; }
          if (L >= 3) {
            this.cone(ctx, 0, Math.PI * 2.01, rad, dmg, 3, 'pence', false, 5);
            ctx.fx.ring(this.x, this.z, rad * 0.6, rad, P.plum, 0.2, { a0: 0.8 });
          } else {
            const ang = Math.atan2(Math.cos(this.face), Math.sin(this.face));
            const dirs = L >= 2 ? [ang, ang + Math.PI] : [ang];
            for (const a of dirs) { this.cone(ctx, a, 1.6, rad, dmg, 3, 'pence'); ctx.fx.arc(this.x, this.z, a, 1.6, rad, P.plum, 0.16); }
          }
          sfx.shoot('pence');
          m.t = 1.2;
          break;
        }
        case 'kiskac': {
          let best: Enemy | null = null;
          E.near(this.x, this.z, 4.5 * A, (e) => { if (!best || e.maxHp > best.maxHp) best = e; });
          if (!best) { m.t = 0.3; break; }
          const b = best as Enemy;
          const dmg = L >= 2 ? 100 : 60;
          ctx.fx.beam(this.x, this.z, b.x, b.z, 0.16, P.rust, 0.2);
          ctx.fx.burst(b.x, 0.6, b.z, P.rust, 8, 4, 0.14);
          const willDie = b.hp <= dmg * this.dmgMul;
          ctx.hit(b, dmg, { kb: 2, kx: b.x - this.x, kz: b.z - this.z, src: 'kiskac', stun: 0.5 });
          if (L >= 3 && willDie) {
            ctx.fx.ring(b.x, b.z, 0.3, 2.5, P.rust, 0.3, { fill: true, a0: 0.6 });
            E.near(b.x, b.z, 2.5, (o) => { if (o !== b) ctx.hit(o, 40, { kb: 5, kx: o.x - b.x, kz: o.z - b.z, src: 'kiskac' }); });
          }
          sfx.hit();
          m.t = L >= 2 ? 2.3 : 3;
          break;
        }
        case 'sarmasik': {
          const t = E.nearest(this.x, this.z, 7);
          if (!t) { m.t = 0.4; break; }
          const r = (L >= 2 ? 3.2 : 2.5) * A;
          ctx.addZone({ x: t.x, z: t.z, r, t: 0, dur: 3, hostile: false, dps: L >= 2 ? 12 : 8, slow: 0.5, root: L >= 3, kind: 'vine' });
          m.t = 4;
          break;
        }
        case 'topuz': {
          const r = (L >= 2 ? 3 : 2.4) * A, dmg = L >= 2 ? 40 : 26;
          if (!E.nearest(this.x, this.z, r + 0.3)) { m.t = 0.2; break; }
          this.cone(ctx, 0, Math.PI * 2.01, r, dmg, 7, 'topuz');
          if (L >= 3) ctx.enemies.near(this.x, this.z, r, (e) => { e.stunT = 0.8; });
          ctx.fx.ring(this.x, this.z, r * 0.5, r, L >= 3 ? P.stoneDark : P.stone, 0.25, { a0: 0.9 });
          ctx.fx.burst(this.x, 0.2, this.z, P.stone, 8, 4, 0.12);
          sfx.shoot('darbe'); ctx.shake(0.1);
          m.t = L >= 3 ? 3 : 3.5;
          break;
        }
        case 'korkuyruk': {
          if (Math.hypot(this.vx, this.vz) > 1) {
            ctx.addZone({ x: this.x, z: this.z, r: 0.9, t: 0, dur: L >= 2 ? 2.4 : 1.6, hostile: false, dps: L >= 2 ? 16 : 10, kind: 'burn' });
            if (L >= 3) { m.extra += 0.25; if (m.extra >= 1) { m.extra = 0; this.pendingBombs.push({ x: this.x, z: this.z, t: 1 }); } }
          }
          m.t = 0.25;
          break;
        }
        default: m.t = 99;
      }
    }
    for (const b of this.pendingBombs) {
      b.t -= dt;
      if (b.t <= 0) {
        ctx.fx.ring(b.x, b.z, 0.3, 1.6, P.ember, 0.3, { fill: true, a0: 0.6 });
        ctx.fx.burst(b.x, 0.3, b.z, P.ember, 6, 4, 0.12);
        E.near(b.x, b.z, 1.6, (e) => ctx.hit(e, 30, { kb: 3, kx: e.x - b.x, kz: e.z - b.z, src: 'korkuyruk' }));
      }
    }
    this.pendingBombs = this.pendingBombs.filter((b) => b.t > 0);
  }

  private beam(ctx: RunCtx, ang: number, len: number, w: number, dmg: number) {
    const x2 = this.x + Math.cos(ang) * len, z2 = this.z + Math.sin(ang) * len;
    ctx.fx.beam(this.x, this.z, x2, z2, w, P.wheat, 0.28);
    ctx.fx.beam(this.x, this.z, x2, z2, w * 0.4, P.white, 0.2);
    const ux = Math.cos(ang), uz = Math.sin(ang);
    for (const e of ctx.enemies.list) {
      if (!e.alive) continue;
      const rx = e.x - this.x, rz = e.z - this.z;
      const along = rx * ux + rz * uz;
      if (along < 0 || along > len) continue;
      const perp = Math.abs(rx * uz - rz * ux);
      if (perp < w / 2 + e.r) ctx.hit(e, dmg, { kb: 2, kx: ux, kz: uz, src: 'goz' });
    }
    sfx.zap();
  }

  /** Bir darbe kalkanla emildiyse true. */
  absorbWithShield(ctx: RunCtx): boolean {
    if (!this.shield) return false;
    const kab = this.mut('kabuk');
    this.shield = false;
    this.shieldT = kab && kab.lv >= 2 ? 5 : 8;
    sfx.shield();
    ctx.fx.ring(this.x, this.z, 0.5, 2, P.water, 0.3, { a0: 0.9 });
    if (kab && kab.lv >= 3) {
      ctx.fx.ring(this.x, this.z, 0.5, 3, P.teal, 0.35, { fill: true, a0: 0.5 });
      ctx.enemies.near(this.x, this.z, 3, (e) => ctx.hit(e, 60, { kb: 8, kx: e.x - this.x, kz: e.z - this.z, src: 'kabuk' }));
    }
    return true;
  }

  onHitEnemy(e: Enemy, ctx: RunCtx) {
    const ig = this.mut('igne');
    if (ig && Math.random() < (ig.lv >= 2 ? 0.35 : 0.2)) { e.poisonT = 3; e.poisonDps = Math.max(e.poisonDps, ig.lv >= 2 ? 9 : 6); }
    void ctx;
  }

  onEnemyDeath(e: Enemy, ctx: RunCtx) {
    const ig = this.mut('igne');
    if (ig && ig.lv >= 3 && e.poisonT > 0) ctx.addZone({ x: e.x, z: e.z, r: 2, t: 0, dur: 2.5, hostile: false, dps: 8, kind: 'poison' });
  }

  dispose() {
    this.group.traverse((o) => { if ((o as THREE.Mesh).geometry) (o as THREE.Mesh).geometry.dispose(); });
  }
}

function lerpAng(a: number, b: number, t: number) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}
