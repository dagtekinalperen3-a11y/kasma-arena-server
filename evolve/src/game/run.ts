import * as THREE from 'three';
import { REGION_PALETTES, P } from '../art/palette';
import { sfx } from '../audio/audio';
import { music } from '../audio/music';
import { addLights, core, type GameScene } from '../engine/core';
import { input } from '../engine/input';
import { icon } from '../ui/icons';
import { $, bind, hideOverlay, overlayOpen, showCards, showOverlay, toast, type CardOpt } from '../ui/ui';
import { buildArena, type Arena } from '../world/arena';
import { Boss } from './boss';
import { CHARACTERS, MUTATIONS, MUT_BY_ID, REGIONS, SLOT_NAMES, STATS, type Slot } from './data';
import { EnemySystem, type Enemy } from './enemies';
import type { EnemyKind } from '../art/enemies';
import { FX } from './fx';
import { Pickups, type Pick } from './pickups';
import { Player } from './player';
import { Projectiles } from './projectiles';
import { save } from './save';
import type { GroundZone, HitOpts, RunCtx } from './types';
import { settingsHtml, bindSettings } from './settings';
import { botPick, botThink } from './bot';

export interface RunResult { region: number; victory: boolean; parts: number; kills: number; time: number; level: number; dmgBy: Record<string, number>; abandoned: boolean }

const SRC_NAMES: Record<string, string> = { imza: 'İmza saldırı', kor: 'İmza saldırı', boynuz: 'Boynuz', anten: 'Anten', goz: 'Üçüncü Göz', diken: 'Diken', kanat: 'Kanat', kabuk: 'Kabuk', pence: 'Pençe', kiskac: 'Kıskaç', sarmasik: 'Sarmaşık', igne: 'İğne (zehir)', topuz: 'Topuz', korkuyruk: 'Kor Kuyruk', zone: 'Yanık / zehir alanı', patlama: 'Patlamalar' };

export class RunScene implements GameScene, RunCtx {
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(34, 1, 0.5, 200);
  player: Player;
  fx: FX;
  enemies: EnemySystem;
  proj: Projectiles;
  pickups: Pickups;
  arena: Arena;
  time = 0;
  zones: GroundZone[] = [];
  boss: Boss | null = null;

  private runT = 0;
  private spawnAcc = 0;
  private paused = false;
  private pendingLevels = 0;
  private pendingChests = 0;
  private shakeA = 0;
  private slowT = 0;
  private kills = 0;
  private parts = 0;
  private dmgBy: Record<string, number> = {};
  private nextElite = 55;
  private nextNar = 25;
  private siege = false;
  private vents: { x: number; z: number; t: number }[] = [];
  private ventT = 4;
  private ending = 0;
  private victory = false;
  private hudT = 0;
  private camPos = new THREE.Vector3();
  private dist = 1;
  private bossWarned = false;
  private hud = $('hud');
  private def = REGIONS[0];
  private zoneHit = new Map<GroundZone, Set<number>>();

  constructor(public region: number, private onEnd: (r: RunResult) => void) {
    this.def = REGIONS[region];
    const pal = REGION_PALETTES[region];
    this.scene.background = new THREE.Color(pal.bg);
    this.scene.fog = region === 1 ? new THREE.Fog(pal.fog, 16, 36) : new THREE.Fog(pal.fog, 34, 75);
    const { sun } = addLights(this.scene, { sun: pal.sun, intensity: pal.sunIntensity, sky: pal.hemiSky, ground: pal.hemiGround, shadowSize: 48 });
    sun.position.set(-22, 38, 18);
    this.arena = buildArena(region, 11 + save.runs);
    this.scene.add(this.arena.group);
    this.enemies = new EnemySystem(region);
    this.proj = new Projectiles(region);
    this.pickups = new Pickups();
    this.player = new Player(save.char);
    this.fx = new FX(this.camera);
    this.scene.add(this.enemies.group, this.proj.group, this.pickups.group, this.player.group, this.fx.group);
    this.player.x = 0; this.player.z = 3;
    this.camPos.set(0, 22, 18);
    this.buildHud();
    music.play(region === 4 ? 'heart' : region >= 2 ? 'battleB' : 'battleA');
    toast(this.def.name.toUpperCase(), this.def.mechanic, 3000);
    this.pickups.drop('sandik', 0, -3);
    if (save.tree >= 3) this.pendingChests++;
    // sekme gizlenince duraklat
    this.onHide = () => { if (document.hidden && !this.paused && !overlayOpen() && !this.ending && !(window as any).__bot) this.openPause(); };
    document.addEventListener('visibilitychange', this.onHide);
  }
  private onHide: () => void;

  // ------------------------------------------------------------------ RunCtx
  hit(e: Enemy, dmg: number, o: HitOpts = {}) {
    if (!e.alive) return;
    const pl = this.player;
    let d = o.flat ? dmg : dmg * pl.dmgMul;
    let crit = !!o.crit;
    if (!o.noCrit && !crit && Math.random() < pl.crit) crit = true;
    if (crit) d *= 2;
    e.hp -= d;
    if (d >= 1) {
      const dot = o.src === 'zone' || o.src === 'kor' && o.noProc || o.src === 'sarmasik';
      e.flash = Math.max(e.flash, dot ? 0.25 : 0.85);
      const src = o.src ?? 'imza';
      this.dmgBy[src] = (this.dmgBy[src] ?? 0) + d;
      if (crit || d >= 18 || Math.random() < 0.5) this.fx.number(e.x, e.boss ? 2.5 : 0.4, e.z, d, crit);
      sfx.hit();
    }
    if (o.kb && !e.boss) {
      const l = Math.hypot(o.kx ?? 0, o.kz ?? 0) || 1;
      e.kx += (o.kx ?? 0) / l * o.kb / Math.sqrt(e.mass);
      e.kz += (o.kz ?? 0) / l * o.kb / Math.sqrt(e.mass);
    }
    if (o.stun) e.stunT = Math.max(e.stunT, e.boss ? o.stun * 0.3 : o.stun);
    if (!o.noProc) pl.onHitEnemy(e, this);
    if (e.hp <= 0) this.kill(e);
  }

  private kill(e: Enemy) {
    e.alive = false;
    this.kills++;
    const col = [P.plum, 0x4f5e44, 0x5d7486, 0x3b3233, 0x5a4a6a][this.region];
    this.fx.burst(e.x, 0.5, e.z, col, e.elite ? 16 : 6, 4.5, 0.13 * e.scale);
    this.fx.burst(e.x, 0.5, e.z, P.cream, 3, 3, 0.08);
    sfx.kill();
    this.player.onEnemyDeath(e, this);
    if (e.boss) { this.onBossDead(); return; }
    if (this.ending) return;
    this.pickups.dropOz(e.x, e.z, e.xp);
    const pc: Record<EnemyKind, number> = { kosucu: 0.012, suru: 0.006, tukurucu: 0.025, hucumcu: 0.045, patlayan: 0.025, kalkan: 0.13 };
    if (e.elite) { for (let i = 0; i < 5; i++) this.pickups.drop('parca', e.x, e.z); this.pickups.drop('sandik', e.x, e.z); }
    else if (Math.random() < pc[e.kind]) this.pickups.drop('parca', e.x, e.z);
    if (Math.random() < 0.004) this.pickups.drop('nar', e.x, e.z);
  }

  hurtPlayer(dmg: number, fx: number, fz: number) {
    const pl = this.player;
    if (pl.dead || pl.dashT > 0 || pl.iframe > 0 || this.ending) return;
    if (pl.absorbWithShield(this)) { pl.iframe = 0.4; return; }
    const d = dmg * (1 - pl.armor) * ((window as any).__god ? 0.2 : 1);
    pl.hp -= d;
    pl.iframe = 0.55; pl.flashT = 0.12;
    const l = Math.hypot(pl.x - fx, pl.z - fz) || 1;
    pl.vx += (pl.x - fx) / l * 6; pl.vz += (pl.z - fz) / l * 6;
    this.fx.number(pl.x, 0.6, pl.z, d, false, '#e8a89c');
    this.fx.burst(pl.x, 0.6, pl.z, P.seal, 6, 3, 0.1);
    this.shake(0.3);
    sfx.hurt();
    if (pl.hp <= 0) {
      if (pl.revives > 0) {
        pl.revives--; pl.hp = pl.maxHp * 0.4; pl.iframe = 2;
        toast('SON NEFES', 'Bir kez daha kalktın.');
        this.fx.ring(pl.x, pl.z, 0.5, 5, P.cream, 0.6, { fill: true, a0: 0.6 });
        this.enemies.near(pl.x, pl.z, 5, (e) => this.hit(e, 50, { kb: 10, kx: e.x - pl.x, kz: e.z - pl.z, flat: true }));
      } else this.onDeath();
    }
  }

  addZone(z: GroundZone) {
    const col = z.kind === 'burn' ? P.ember : z.kind === 'poison' ? (z.hostile ? 0x9aa84a : P.leaf) : z.kind === 'vine' ? P.moss : z.kind === 'lava' ? P.lava : P.ice;
    z.decal = this.fx.ring(z.x, z.z, z.r * 0.85, z.r, col, z.dur, { fill: true, a0: z.kind === 'burn' ? 0.32 : 0.36, a1: 0.05, y: 0.03 });
    this.zones.push(z);
  }

  shake(a: number) { if (save.settings.shake) this.shakeA = Math.max(this.shakeA, a); }
  slowmo(t: number) { this.slowT = t; }

  // ------------------------------------------------------------------ DÖNGÜ
  private botHold: { t: number; total: number; i: number; apply: () => void } | null = null;

  update(rawDt: number, _t: number) {
    if (this.botHold) {
      const h = this.botHold;
      h.t -= rawDt;
      if (h.t < h.total * 0.45) (document.querySelectorAll('.card')[h.i] as HTMLElement | undefined)?.classList.add('sel');
      if (h.t <= 0) { this.botHold = null; h.apply(); }
    }
    if (input.was('pause') && !overlayOpen() && !this.ending) this.openPause();
    if (this.paused || overlayOpen()) { this.render(0); return; }
    let dt = rawDt;
    if (this.slowT > 0) { this.slowT -= rawDt; dt *= 0.25; }
    this.time += dt;
    if (!this.ending) this.runT += dt;

    if ((window as any).__bot) botThink(this, dt);
    this.player.update(dt, this);
    this.director(dt);
    this.enemies.update(dt, this);
    this.boss?.update(dt, this);
    this.proj.update(dt, this);
    this.updateZones(dt);
    this.updateVents(dt);
    this.pickups.update(dt, this.player.x, this.player.z, this.player.pickup, (p) => this.collect(p), this.ending > 0);

    if (this.ending) {
      this.ending -= rawDt;
      if (this.ending <= 0) { this.finish(); return; }
    }
    if (!this.ending && this.pendingChests > 0) { this.pendingChests--; this.openCards(true); }
    else if (!this.ending && this.pendingLevels > 0) { this.pendingLevels--; this.openCards(false); }
    this.render(dt);
  }

  private render(dt: number) {
    const pl = this.player;
    this.enemies.render(this.time);
    this.proj.render(this.time);
    this.pickups.render(this.time);
    this.fx.update(dt, core.width, core.height);
    // kamera
    const aspect = core.width / core.height;
    this.dist = (aspect < 0.8 ? 1.3 : aspect < 1.2 ? 1.15 : 1) * ((window as any).__camZoom ?? 1);
    const target = new THREE.Vector3(pl.x, 0, pl.z);
    const want = new THREE.Vector3(pl.x, 23 * this.dist, pl.z + 15.5 * this.dist);
    this.camPos.lerp(want, 1 - Math.exp(-6 * Math.max(dt, 0.001)));
    this.camera.position.copy(this.camPos);
    // sis kameraya göre: bataklıkta oyuncunun ~10 birim ötesi kaybolur
    const camD = Math.hypot(23, 15.5) * this.dist;
    const fog = this.scene.fog as THREE.Fog;
    if (this.region === 1) { fog.near = camD + 1; fog.far = camD + 15; }
    else { fog.near = camD + 14; fog.far = camD + 48; }
    if (this.shakeA > 0) {
      this.camera.position.x += (Math.random() - 0.5) * this.shakeA;
      this.camera.position.z += (Math.random() - 0.5) * this.shakeA;
      this.shakeA = Math.max(0, this.shakeA - dt * 2.5);
    }
    this.camera.lookAt(target.x + (this.camPos.x - want.x), 0.6, target.z + (this.camPos.z - want.z) * 0.3 + 0.5);
    this.hudT -= dt;
    if (this.hudT <= 0) { this.hudT = 0.08; this.updateHud(); }
  }

  // ------------------------------------------------------------------ YÖNETMEN
  private director(dt: number) {
    if (this.ending) return;
    const t = this.runT, D = this.def;
    this.enemies.hpMul = D.hp * (1 + t / 100 * 0.45);
    this.enemies.dmgMul = D.dmg * (1 + t / 240 * 0.3);
    const cap = core.quality >= 2 ? 220 : 150;
    const bossPhase = !!this.boss;
    let rate = 0.8 + t * 0.026;
    if (bossPhase) rate = this.enemies.count > 60 ? 0 : rate * 0.18;
    this.spawnAcc += rate * dt;
    while (this.spawnAcc >= 1) {
      this.spawnAcc -= 1;
      if (this.enemies.count >= cap) { this.spawnAcc = 0; break; }
      const w: [EnemyKind, number][] = [['kosucu', 1]];
      if (t > 20) w.push(['suru', 0.45]);
      if (t > 45) w.push(['tukurucu', 0.3]);
      if (t > 80) w.push(['hucumcu', 0.25]);
      if (t > 110) w.push(['patlayan', 0.22]);
      if (t > 140) w.push(['kalkan', 0.14]);
      const k = pickW(w);
      const p = this.spawnPoint();
      if (k === 'suru') { for (let i = 0; i < 6; i++) this.enemies.spawn('suru', p.x + (Math.random() - 0.5) * 2.5, p.z + (Math.random() - 0.5) * 2.5); this.spawnAcc -= 2; }
      else this.enemies.spawn(k, p.x, p.z);
    }
    if (t >= this.nextElite && !bossPhase) {
      this.nextElite += 55;
      const p = this.spawnPoint();
      this.enemies.spawn(pickW([['kosucu', 1], ['hucumcu', 1], ['kalkan', t > 150 ? 1 : 0.2]]), p.x, p.z, { elite: true });
      toast('SEÇKİN YARATIK', 'Taçlıyı devir, sandığını al.');
    }
    if (t >= 120 && !this.siege) {
      this.siege = true;
      toast('KUŞATMA', 'Çember daralıyor. Bir boşluk bul.');
      const n = 26;
      for (let i = 0; i < n; i++) {
        if (i % 9 === 0) continue;
        const a = i / n * Math.PI * 2;
        this.enemies.spawn('kosucu', this.player.x + Math.cos(a) * 12, this.player.z + Math.sin(a) * 12);
      }
    }
    if (t >= this.nextNar) {
      this.nextNar += 24 + Math.random() * 8;
      const a = Math.random() * Math.PI * 2, d = 8 + Math.random() * 6;
      const x = clampR(this.player.x + Math.cos(a) * d, this.player.z + Math.sin(a) * d, this.arena.radius - 2);
      this.pickups.drop('nar', x.x, x.z);
    }
    if (t >= D.duration - 8 && !this.bossWarned) { this.bossWarned = true; toast(D.boss, 'geliyor...', 2500); }
    if (t >= D.duration && !this.boss) {
      const a = Math.atan2(-this.player.z, -this.player.x);
      const bx = Math.cos(a) * 8, bz = Math.sin(a) * 8;
      this.boss = new Boss(this.region, this, bx, bz);
      this.scene.add(this.boss.group);
      music.play('boss');
      $('boss-bar').classList.remove('hidden');
      ($('boss-bar').querySelector('.name') as HTMLElement).textContent = `${D.boss} · ${D.bossTitle}`;
    }
  }

  private spawnPoint() {
    const pl = this.player;
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * Math.PI * 2, d = 15 + Math.random() * 5;
      let x = pl.x + Math.cos(a) * d, z = pl.z + Math.sin(a) * d;
      const r = Math.hypot(x, z), R = this.arena.radius - 1;
      if (r > R) { x *= R / r; z *= R / r; }
      if (Math.hypot(x - pl.x, z - pl.z) < 9) continue;
      if (this.arena.colliders.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 0.8)) continue;
      return { x, z };
    }
    const a = Math.random() * Math.PI * 2;
    return { x: Math.cos(a) * (this.arena.radius - 2), z: Math.sin(a) * (this.arena.radius - 2) };
  }

  private updateZones(dt: number) {
    const pl = this.player;
    for (const z of this.zones) {
      z.t += dt;
      z.tick = (z.tick ?? 0) - dt;
      if (z.tick! > 0) continue;
      z.tick = 0.25;
      if (z.hostile) {
        if (Math.hypot(pl.x - z.x, pl.z - z.z) < z.r) {
          if (pl.iframe <= 0 && pl.dashT <= 0) { pl.hp -= z.dps * 0.25 * (1 - pl.armor); pl.flashT = 0.05; if (pl.hp <= 0) this.hurtPlayer(1, z.x, z.z); }
        }
        continue;
      }
      let set = this.zoneHit.get(z);
      if (!set && z.root) { set = new Set(); this.zoneHit.set(z, set); }
      this.enemies.near(z.x, z.z, z.r, (e) => {
        this.hit(e, z.dps * 0.25, { noProc: true, noCrit: true, src: z.kind === 'burn' ? 'kor' : z.kind === 'vine' ? 'sarmasik' : 'zone' });
        if (z.slow) { e.slowT = 0.35; e.slowMul = Math.min(e.slowMul, 1 - z.slow); }
        if (z.root && set && !set.has(e.id) && !e.boss) { set.add(e.id); e.rootT = 1.1; }
      });
    }
    this.zones = this.zones.filter((z) => { const alive = z.t < z.dur; if (!alive) this.zoneHit.delete(z); return alive; });
  }

  private updateVents(dt: number) {
    if (!this.arena.vents.length || this.ending) return;
    this.ventT -= dt;
    if (this.ventT <= 0) {
      this.ventT = this.region === 3 ? 3.2 : 5.5;
      const pl = this.player;
      const near = this.arena.vents.filter((v) => Math.hypot(v.x - pl.x, v.z - pl.z) < 12).sort(() => Math.random() - 0.5).slice(0, 3);
      for (const v of near) { this.vents.push({ x: v.x, z: v.z, t: 1.3 }); this.fx.warn(v.x, v.z, 2.0, 1.3, P.lava); }
    }
    for (const v of this.vents) {
      v.t -= dt;
      if (v.t > 0) continue;
      this.fx.ring(v.x, v.z, 0.3, 2.0, P.lava, 0.4, { fill: true, a0: 0.8 });
      this.fx.burst(v.x, 0.3, v.z, P.ember, 14, 7, 0.16, 12, 0.8);
      sfx.boom();
      const pl = this.player;
      if (Math.hypot(pl.x - v.x, pl.z - v.z) < 2.0 + pl.r * 0.5) this.hurtPlayer(16 * this.def.dmg, v.x, v.z);
      this.enemies.near(v.x, v.z, 2.0, (e) => this.hit(e, 40, { flat: true, noProc: true, src: 'patlama', kb: 5, kx: e.x - v.x, kz: e.z - v.z }));
    }
    this.vents = this.vents.filter((v) => v.t > 0);
  }

  private collect(p: Pick) {
    const pl = this.player;
    switch (p.kind) {
      case 'oz1': case 'oz3': case 'oz10': {
        sfx.pickup();
        const lv = pl.gainXp(p.value);
        if (lv > 0) { this.pendingLevels += lv; sfx.levelup(); this.fx.ring(pl.x, pl.z, 0.5, 3, P.cream, 0.5, { a0: 0.9 }); }
        break;
      }
      case 'parca': this.parts++; sfx.pickup(); this.fx.number(pl.x, 1, pl.z, 1, false, '#d9a441'); break;
      case 'nar': { const h = Math.min(pl.maxHp - pl.hp, 30 + pl.maxHp * 0.15); pl.hp += h; sfx.chest(); this.fx.number(pl.x, 1, pl.z, h, false, '#9bc25b'); this.fx.burst(pl.x, 0.5, pl.z, P.seal, 8, 3, 0.1); break; }
      case 'sandik': this.pendingChests++; sfx.chest(); this.fx.burst(p.x, 0.5, p.z, P.ochre, 12, 5, 0.12); break;
    }
  }

  // ------------------------------------------------------------------ KARTLAR
  private makeCards(chest: boolean): CardOpt[] & { apply?: (() => void)[] } {
    const pl = this.player;
    const opts: { w: number; c: CardOpt; apply: () => void }[] = [];
    const tierOk = (t: number) => t <= Math.min(2, save.tree);
    const owned = (id: string) => pl.mut(id);
    // imza
    if (pl.sigLv < 5) {
      const ch = CHARACTERS.find((c) => c.id === pl.def.id)!;
      opts.push({ w: 2.2, c: { id: 'sig', tag: 'İMZA SALDIRI', name: ch.sigName, desc: sigText(pl.def.id, pl.sigLv + 1), icon: pl.def.id, lv: pl.sigLv + 1, max: 5 }, apply: () => { pl.sigLv++; } });
    }
    for (const m of MUTATIONS) {
      if (!tierOk(m.tier)) continue;
      const cur = pl.muts[m.slot];
      const mine = owned(m.id);
      if (mine) {
        if (mine.lv < 3) opts.push({ w: 3.2, c: { id: m.id, tag: `MUTASYON · ${SLOT_NAMES[m.slot]}`, name: m.name, desc: m.levels[mine.lv], icon: m.id, lv: mine.lv + 1, max: 3, evo: mine.lv + 1 === 3 }, apply: () => pl.setMutation(m.id) });
      } else if (!cur) {
        opts.push({ w: 3, c: { id: m.id, tag: `YENİ MUTASYON · ${SLOT_NAMES[m.slot]}`, name: m.name, desc: m.levels[0], icon: m.id, lv: 1, max: 3, isNew: true }, apply: () => pl.setMutation(m.id) });
      } else {
        opts.push({ w: 0.35, c: { id: m.id, tag: `${SLOT_NAMES[m.slot]} · ${MUT_BY_ID[cur.id].name} yerine`, name: m.name, desc: m.levels[0], icon: m.id, lv: 1, max: 3, isNew: true }, apply: () => pl.setMutation(m.id) });
      }
    }
    if (!chest) for (const s of STATS) {
      const n = pl.stat(s.id);
      if (n >= s.max) continue;
      opts.push({ w: 1.3, c: { id: s.id, tag: 'BEDEN', name: s.name, desc: s.desc, icon: s.id, lv: n + 1, max: s.max }, apply: () => { pl.stats[s.id] = n + 1; if (s.id === 'yurek') pl.hp += 20; pl.recalc(); } });
    }
    const out: CardOpt[] & { apply?: (() => void)[] } = [];
    out.apply = [];
    const pool = opts.slice();
    // aynı bölgeye iki yeni mutasyon gelmesin
    const usedSlots = new Set<Slot>();
    while (out.length < 3 && pool.length) {
      const total = pool.reduce((a, b) => a + b.w, 0);
      let r = Math.random() * total;
      let i = 0;
      for (; i < pool.length - 1; i++) { r -= pool[i].w; if (r <= 0) break; }
      const o = pool.splice(i, 1)[0];
      const md = MUT_BY_ID[o.c.id];
      if (md && o.c.isNew) { if (usedSlots.has(md.slot)) continue; usedSlots.add(md.slot); }
      out.push(o.c); out.apply.push(o.apply);
    }
    if (out.length === 0) { out.push({ id: 'nar', tag: 'NAR', name: 'Olgun Nar', desc: '40 can doldurur.', icon: 'nar', lv: 1, max: 1 }); out.apply.push(() => { pl.hp = Math.min(pl.maxHp, pl.hp + 40); }); }
    return out;
  }

  private openCards(chest: boolean) {
    const cards = this.makeCards(chest);
    const title = chest ? 'SANDIK' : `SEVİYE ${this.player.level - this.pendingLevels}`;
    const sub = chest ? 'Bir mutasyon ya da ustalık seç.' : 'Nasıl değişeceksin?';
    const W = window as any;
    if (W.__bot) {
      const i = botPick(cards);
      const apply = () => {
        hideOverlay(); cards.apply![i]();
        if (cards[i].evo) { toast('EVRİM', `${cards[i].name} son biçimine ulaştı`); sfx.levelup(); }
        this.buildHud();
      };
      if (W.__botCardDelay) {
        showCards(title, sub, cards, 0, () => {}, () => {});
        this.botHold = { t: W.__botCardDelay / 1000, total: W.__botCardDelay / 1000, i, apply };
      } else apply();
      return;
    }
    showCards(title, sub, cards, this.player.rerolls, (i) => {
      cards.apply![i]();
      const c = cards[i];
      if (c.evo) { toast('EVRİM', `${c.name} son biçimine ulaştı`); this.fx.ring(this.player.x, this.player.z, 0.5, 4, P.plum, 0.6, { fill: true, a0: 0.5 }); sfx.levelup(); }
      this.buildHud();
    }, () => {
      this.player.rerolls--;
      this.openCards(chest);
    });
  }

  // ------------------------------------------------------------------ SON
  private onBossDead() {
    this.victory = true;
    this.ending = 3.2;
    this.slowmo(1.4);
    sfx.roar();
    this.shake(0.8);
    const b = this.boss!;
    this.fx.burst(b.e.x, 1.5, b.e.z, P.ochre, 40, 9, 0.25, 6, 1.2);
    this.fx.burst(b.e.x, 1.5, b.e.z, P.cream, 30, 7, 0.18, 6, 1.0);
    this.fx.ring(b.e.x, b.e.z, 1, 12, P.cream, 1.2, { a0: 1 });
    this.scene.remove(b.group);
    for (let i = 0; i < 25; i++) this.pickups.drop('parca', b.e.x + (Math.random() - 0.5) * 3, b.e.z + (Math.random() - 0.5) * 3);
    this.proj.clearHostile();
    this.zones = this.zones.filter((z) => !z.hostile);
    for (const e of this.enemies.list) if (e.alive && !e.boss) { e.hp = 0; this.kill(e); }
    $('boss-bar').classList.add('hidden');
    toast('ZAFER', `${this.def.boss} yıkıldı`, 3000);
    music.stop();
    sfx.levelup();
  }

  private onDeath() {
    const pl = this.player;
    pl.dead = true;
    this.ending = 2.2;
    this.slowmo(1.5);
    pl.group.visible = false;
    this.fx.burst(pl.x, 0.6, pl.z, P.leaf, 24, 5, 0.16);
    this.fx.burst(pl.x, 0.6, pl.z, P.cream, 12, 4, 0.12);
    toast('DÜŞTÜN', 'Öz seni kampa geri çekiyor...', 2500);
    music.stop();
    sfx.roar();
  }

  private finish() {
    const won = this.victory;
    const parts = won ? this.parts + this.def.parts : Math.round(this.parts * 0.6);
    this.ending = 0;
    this.paused = true;
    $('boss-bar').classList.add('hidden');
    const res = { region: this.region, victory: won, parts, kills: this.kills, time: this.runT, level: this.player.level, dmgBy: this.dmgBy, abandoned: false };
    (window as any).__runResult = res;
    this.onEnd(res);
  }

  private openPause() {
    this.paused = true;
    const o = showOverlay(`
      <div class="paper panel" style="max-width:440px">
        <h2>DURAKLADI</h2>
        <p class="sub">${this.def.name} · ${fmt(this.runT)}</p>
        ${settingsHtml()}
        <div class="row" style="margin-top:14px">
          <button class="btn primary" id="resume">Devam <span class="k">Esc</span></button>
          <span class="spacer"></span>
          <button class="btn" id="quit">Kampa dön</button>
        </div>
        <p style="font-size:14px;color:var(--ink-soft);margin:10px 0 0">Kampa dönersen topladığın parçaların yarısı kalır.</p>
      </div>`, (a) => { if (a === 'pause') resume(); });
    const resume = () => { hideOverlay(); this.paused = false; };
    bindSettings(o);
    bind(o, '#resume', resume);
    bind(o, '#quit', () => {
      hideOverlay();
      this.onEnd({ region: this.region, victory: false, parts: Math.round(this.parts * 0.5), kills: this.kills, time: this.runT, level: this.player.level, dmgBy: this.dmgBy, abandoned: true });
    });
  }

  // ------------------------------------------------------------------ HUD
  private buildHud() {
    const pl = this.player;
    const slots: Slot[] = ['bas', 'sirt', 'kol', 'kuyruk'];
    this.hud.classList.remove('hidden');
    this.hud.innerHTML = `
      <div class="xp"><i></i></div>
      <div class="lv"><div class="lvbadge">1</div><div class="hpbox"><div class="hp"><i></i><b></b></div><div class="dash"></div></div></div>
      <div class="timer"><div class="t">0:00</div><div class="r">${this.def.name}</div></div>
      <div class="right"><div class="kills"></div><div class="parts"></div></div>
      <div class="slots">
        <div class="slot"><div>${icon(pl.def.id)}</div><div class="pips">${[1, 2, 3, 4, 5].map((i) => `<i class="${i <= pl.sigLv ? 'on' : ''}"></i>`).join('')}</div></div>
        ${slots.map((s) => { const m = pl.muts[s]; return m
          ? `<div class="slot"><div>${icon(m.id)}</div><div class="pips">${[1, 2, 3].map((i) => `<i class="${i <= m.lv ? 'on' : ''}"></i>`).join('')}</div></div>`
          : `<div class="slot empty"><div class="lbl">${SLOT_NAMES[s]}</div></div>`; }).join('')}
      </div>`;
    this.updateHud();
  }

  private updateHud() {
    const pl = this.player, h = this.hud;
    (h.querySelector('.xp i') as HTMLElement).style.width = (pl.xp / pl.xpNext * 100).toFixed(1) + '%';
    (h.querySelector('.lvbadge') as HTMLElement).textContent = String(pl.level);
    (h.querySelector('.hp i') as HTMLElement).style.width = Math.max(0, pl.hp / pl.maxHp * 100).toFixed(1) + '%';
    (h.querySelector('.hp b') as HTMLElement).textContent = `${Math.max(0, Math.ceil(pl.hp))} / ${pl.maxHp}`;
    const dash = h.querySelector('.dash') as HTMLElement;
    const dh = Array.from({ length: pl.dashMax }, (_, i) => `<span class="${i < pl.dashCharges ? '' : 'off'}"></span>`).join('');
    if (dash.innerHTML !== dh) dash.innerHTML = dh;
    const left = this.def.duration - this.runT;
    (h.querySelector('.timer .t') as HTMLElement).textContent = this.boss ? fmt(this.runT) : fmt(Math.max(0, left));
    (h.querySelector('.kills') as HTMLElement).textContent = `${this.kills} yaratık`;
    (h.querySelector('.parts') as HTMLElement).innerHTML = `${this.parts} parça`;
    if (this.boss) ($('boss-bar').querySelector('.bar i') as HTMLElement).style.width = Math.max(0, this.boss.e.hp / this.boss.e.maxHp * 100) + '%';
  }

  dispose() {
    document.removeEventListener('visibilitychange', this.onHide);
    this.hud.classList.add('hidden');
    $('boss-bar').classList.add('hidden');
    this.fx.dispose();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
    });
  }
}

function pickW<T>(w: [T, number][]): T {
  const tot = w.reduce((a, b) => a + b[1], 0);
  let r = Math.random() * tot;
  for (const [k, v] of w) { r -= v; if (r <= 0) return k; }
  return w[0][0];
}
function clampR(x: number, z: number, R: number) { const d = Math.hypot(x, z); return d > R ? { x: x * R / d, z: z * R / d } : { x, z }; }
export function fmt(s: number) { const m = Math.floor(s / 60), r = Math.floor(s % 60); return `${m}:${r.toString().padStart(2, '0')}`; }

export function sigText(id: string, lv: number): string {
  const T: Record<string, string[]> = {
    filiz: ['Tek tohum, 14 hasar.', 'İkinci tohum.', 'Tohumlar 1 yaratığı delip geçer, 17 hasar.', 'Üçüncü tohum.', 'Daha hızlı, 2 delme, 20 hasar.'],
    tosun: ['Önündeki yaya 24 hasar, savurur.', '32 hasar.', 'Darbe alanı %25 büyür.', 'Daha sık vurur.', 'Darbe ileri giden bir şok dalgası çıkarır.'],
    kor: ['Kor topu: 24 hasar, yanan zemin.', '30 hasar.', 'İki kor fırlatır.', 'Patlama alanı büyür, yanık güçlenir.', 'Üç kor, en güçlü yanık.'],
    sis: ['İki pençe, 11 hasar.', '14 hasar.', 'Pençe menzili uzar.', 'Üçüncü pençe.', '19 hasar, kanatır.'],
    saka: ['Üç tüy, 2 delme.', 'Dört tüy.', 'Üç delme, 11 hasar.', 'Beş tüy, geniş yelpaze.', 'Yedi tüy, daha hızlı.'],
  };
  return T[id]?.[lv - 1] ?? '';
}

export const SRC_LABEL = SRC_NAMES;
