import * as THREE from 'three';
import { buildCharacter } from '../art/characters';
import { mulberry32, outlineGeometry, jitter, Builder } from '../art/geo';
import { blobTexture, outlineMat, toonMat } from '../art/materials';
import { P } from '../art/palette';
import * as props from '../art/props';
import { sfx } from '../audio/audio';
import { music } from '../audio/music';
import { addLights, core, type GameScene } from '../engine/core';
import { input } from '../engine/input';
import { BUILD_COSTS, CHARACTERS, FORGE_UPGRADES, MUTATIONS, REGIONS, STORY, TREE_TIERS } from '../game/data';
import { persist, resetSave, save, upg } from '../game/save';
import { bindSettings, settingsHtml } from '../game/settings';
import { icon } from '../ui/icons';
import { $, bind, hideOverlay, overlayOpen, prompt, showOverlay, showStory, toast } from '../ui/ui';

interface Spot { id: string; x: number; z: number; r: number; label: () => string }

/** Kamp: oyuncunun dönüp durduğu, savaştan getirdikleriyle büyüyen yer. */
export class CampScene implements GameScene {
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(34, 1, 0.5, 200);
  private walker = new THREE.Group();
  private wBody = new THREE.Group();
  private px = 0; private pz = 4; private vx = 0; private vz = 0; private face = Math.PI; private phase = 0;
  private flame!: THREE.Mesh;
  private flame2!: THREE.Mesh;
  private buildings = new THREE.Group();
  private friends = new THREE.Group();
  private spots: Spot[] = [];
  private colliders: { x: number; z: number; r: number }[] = [];
  private camPos = new THREE.Vector3(0, 20, 22);
  private near: Spot | null = null;
  private resBox: HTMLDivElement;
  private help: HTMLDivElement;
  private titleT = 0;
  time = 0;

  constructor(private nav: { toMap: () => void }, public titleMode = false) {
    this.scene.background = new THREE.Color(0x3e3550);
    this.scene.fog = new THREE.Fog(0x3e3550, 26, 60);
    const { sun } = addLights(this.scene, { sun: 0xffc98a, intensity: 1.9, sky: 0xa597c4, ground: 0x3a3448, shadowSize: 26 });
    sun.position.set(-14, 22, 10);
    // ocak ışığı
    const fire = new THREE.PointLight(0xffa155, 16, 11, 1.4);
    fire.position.set(0, 1.6, 0);
    this.scene.add(fire);
    (this as any).fire = fire;

    this.buildWorld();
    this.refreshBuildings();
    const ch = buildCharacter(save.char);
    this.wBody.add(new THREE.Mesh(ch.geo, toonMat()), new THREE.Mesh(outlineGeometry(ch.geo), outlineMat(0.045)));
    const sg = new THREE.PlaneGeometry(1, 1); sg.rotateX(-Math.PI / 2);
    const sh = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false }));
    sh.scale.setScalar(ch.radius * 2.8); sh.position.y = 0.02;
    this.walker.add(this.wBody, sh);
    this.scene.add(this.walker, this.buildings, this.friends);

    this.resBox = document.createElement('div');
    this.resBox.className = 'paper camp-res res';
    this.help = document.createElement('div');
    this.help.className = 'camp-help';
    this.help.innerHTML = '<span class="k">WASD</span> yürü · <span class="k">E</span> etkileş · <span class="k">Esc</span> menü';
    if (!titleMode) this.enterCamp();
  }

  enterCamp() {
    this.titleMode = false;
    document.body.append(this.resBox, this.help);
    this.updateRes();
    music.play('camp');
    if (!save.seenIntro) {
      setTimeout(() => showStory('BİR ZAMANLAR', STORY.intro, () => { save.seenIntro = true; persist(); toast('KAMP', 'Harita masasına git (kuzey).', 3000); }), 600);
    }
  }

  private buildWorld() {
    const rnd = mulberry32(42);
    // zemin
    const b = new Builder();
    const g = new THREE.CircleGeometry(40, 48);
    g.rotateX(-Math.PI / 2);
    b.add(g, 0x637548);
    for (let i = 0; i < 26; i++) {
      const a = rnd() * Math.PI * 2, d = 4 + rnd() * 14;
      const c = new THREE.CircleGeometry(1.5 + rnd() * 2.5, 7); c.rotateX(-Math.PI / 2);
      b.add(c, jitter(rnd() < 0.5 ? 0x687a4f : 0x506040, 0.06, rnd), Math.cos(a) * d, 0.01 + i * 0.0005, Math.sin(a) * d);
    }
    // patika: ocaktan harita masasına ve binalara
    for (const [tx, tz] of [[0, -8], [8, -2], [-8, -2], [6, 7]]) {
      const n = 7;
      for (let i = 1; i < n; i++) {
        const k = i / n;
        const c = new THREE.CircleGeometry(0.55 + rnd() * 0.25, 6); c.rotateX(-Math.PI / 2);
        b.add(c, jitter(0x8a7a5c, 0.08, rnd), tx * k + (rnd() - 0.5) * 0.4, 0.03, tz * k + (rnd() - 0.5) * 0.4);
      }
    }
    const ground = new THREE.Mesh(b.build(), toonMat());
    ground.receiveShadow = true;
    this.scene.add(ground);

    this.addStatic(props.campfire(), 0, 0);
    this.flame = new THREE.Mesh(props.flame(), toonMat());
    this.flame2 = new THREE.Mesh(props.flame(), toonMat());
    this.flame2.scale.setScalar(0.6); this.flame2.position.set(0.25, 0, 0.15);
    this.scene.add(this.flame, this.flame2);
    this.colliders.push({ x: 0, z: 0, r: 1.1 });
    // ocak başında kütükler
    for (const [x, z, r] of [[-2.6, 0.6, 0.3], [2.5, -0.8, -0.4], [0.5, 2.8, 1.5]]) { this.addStatic(props.log(), x, z, r); this.colliders.push({ x, z, r: 0.6 }); }
    // harita masası + arena kapısı
    this.addStatic(props.mapTable(), 0, -8);
    this.colliders.push({ x: 0, z: -8, r: 1.3 });
    this.addStatic(props.gate(), 0, -13);
    this.colliders.push({ x: -1.6, z: -13, r: 0.8 }, { x: 1.6, z: -13, r: 0.8 });
    // çadırlar
    this.addStatic(props.tent(P.terracotta), -6, 6, 0.6); this.colliders.push({ x: -6, z: 6, r: 1.3 });
    this.addStatic(props.tent(P.ochreDark), -10, 3, 1.2); this.colliders.push({ x: -10, z: 3, r: 1.3 });
    this.addStatic(props.banner(P.seal), 2.5, -9.5);
    this.addStatic(props.banner(P.seal), -2.5, -9.5);
    // çevre: ağaçlar ve yıkık sur
    for (let i = 0; i < 34; i++) {
      const a = i / 34 * Math.PI * 2 + rnd() * 0.1, d = 16 + rnd() * 6;
      if (Math.abs(a - Math.PI * 1.5) < 0.25) continue; // kapı yönü açık
      this.addStatic(rnd() < 0.5 ? props.tree(rnd, jitter(P.sage, 0.12, rnd), P.wood, 1.1 + rnd() * 0.4) : props.pine(rnd, P.pine), Math.cos(a) * d, Math.sin(a) * d, rnd() * 6, 1, false);
    }
    for (let i = 0; i < 10; i++) {
      const a = rnd() * Math.PI * 2, d = 11 + rnd() * 3;
      if (Math.abs(a - Math.PI * 1.5) < 0.5) continue;
      this.addStatic(props.rock(rnd, P.stone, 0.9), Math.cos(a) * d, Math.sin(a) * d, rnd() * 6);
      this.colliders.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, r: 0.7 });
    }
    const gp: THREE.Matrix4[] = [];
    for (let i = 0; i < 160; i++) {
      const a = rnd() * Math.PI * 2, d = 3 + rnd() * 15;
      gp.push(new THREE.Matrix4().makeTranslation(Math.cos(a) * d, 0, Math.sin(a) * d));
    }
    const grass = new THREE.InstancedMesh(props.grassTuft(0x6f8f4c), toonMat(), gp.length);
    gp.forEach((m, i) => grass.setMatrixAt(i, m));
    this.scene.add(grass);

    this.spots = [
      { id: 'map', x: 0, z: -8, r: 1.6, label: () => 'Harita Masası · Sefere çık' },
      { id: 'forge', x: 8, z: -2, r: 2, label: () => save.built.demirhane ? 'Demirhane · Kalıcı güç' : `Yıkık demirhane · Kur (${BUILD_COSTS.demirhane} parça)` },
      { id: 'tree', x: -8, z: -2, r: 1.6, label: () => 'Evrim Ağacı · Yeni mutasyonlar' },
      { id: 'nest', x: 6, z: 7, r: 2, label: () => save.built.yuva ? 'Yuva · Karakter seç' : `Dağınık yuva · Kur (${BUILD_COSTS.yuva} parça)` },
      { id: 'fire', x: 0, z: 0, r: 1.4, label: () => 'Ocak · Ayarlar ve kayıt' },
    ];
    this.colliders.push({ x: 8, z: -2, r: 1.6 }, { x: -8, z: -2, r: 1.3 }, { x: 6, z: 7, r: 1.6 });
  }

  private addStatic(geo: THREE.BufferGeometry, x: number, z: number, ry = 0, s = 1, outline = true, parent: THREE.Object3D = this.scene) {
    const m = new THREE.Mesh(geo, toonMat());
    m.position.set(x, 0, z); m.rotation.y = ry; m.scale.setScalar(s);
    m.castShadow = true; m.receiveShadow = true;
    parent.add(m);
    if (outline) {
      const o = new THREE.Mesh(outlineGeometry(geo), outlineMat(0.035));
      o.position.copy(m.position); o.rotation.copy(m.rotation); o.scale.copy(m.scale);
      parent.add(o);
    }
  }

  /** Binalar kayda göre: yıkık / kurulu, ağaç kademesi, yuvadaki dostlar. */
  refreshBuildings() {
    this.buildings.clear();
    this.addStatic(props.forge(save.built.demirhane), 8, -2, -Math.PI / 2, 1, true, this.buildings);
    this.addStatic(props.evoTree(save.tree), -8, -2, 0, 1, true, this.buildings);
    this.addStatic(props.nest(save.built.yuva), 6, 7, -0.5, 1, true, this.buildings);
    this.friends.clear();
    const others = save.unlocked.filter((c) => c !== save.char);
    others.forEach((id, i) => {
      const ch = buildCharacter(id);
      const g = new THREE.Group();
      g.add(new THREE.Mesh(ch.geo, toonMat()), new THREE.Mesh(outlineGeometry(ch.geo), outlineMat(0.045)));
      const spot = save.built.yuva ? [[5, 6.3], [6, 6.6], [7, 7.2], [4.4, 7.6]][i] : [[-2.6, 1.4], [2.6, 0.2], [1.4, 2.6], [-1.6, -2.4]][i];
      g.position.set(spot[0], 0, spot[1]);
      g.lookAt(0, 0, 0);
      (g as any).seed = i * 1.7;
      this.friends.add(g);
    });
    core.renderer.shadowMap.needsUpdate = true;
  }

  private updateRes() {
    this.resBox.innerHTML = `<span>${icon('parca')} ${save.parts}</span><span>${icon('cekirdek')} ${save.cores}</span>`;
  }

  update(dt: number, t: number) {
    this.time += dt;
    // ateş
    const fl = 1 + Math.sin(t * 13) * 0.08 + Math.sin(t * 7.3) * 0.06;
    this.flame.scale.set(1 / fl, fl, 1 / fl); this.flame.rotation.y = t * 1.5;
    this.flame2.scale.set(0.6 * fl, 0.65 / fl, 0.6 * fl); this.flame2.rotation.y = -t * 2;
    (this as any).fire.intensity = 15 + Math.sin(t * 11) * 2.2 + Math.sin(t * 5.3) * 1.5;
    this.friends.children.forEach((f) => { f.position.y = Math.abs(Math.sin(t * 1.3 + (f as any).seed)) * 0.05; });

    if (this.titleMode) {
      this.titleT += dt;
      const a = this.titleT * 0.05 + 0.4;
      this.camera.position.set(Math.sin(a) * 15, 7, Math.cos(a) * 15);
      this.camera.lookAt(0, 1.4, 0);
      this.walker.position.set(-1.8, 0, 1.6);
      this.wBody.rotation.y = 2.4;
      this.wBody.position.y = Math.abs(Math.sin(t * 1.2)) * 0.04;
      return;
    }

    if (!overlayOpen()) {
      const mv = input.move();
      const sp = 5;
      const k = 1 - Math.exp(-20 * dt);
      this.vx += (mv.x * sp - this.vx) * k; this.vz += (mv.y * sp - this.vz) * k;
      this.px += this.vx * dt; this.pz += this.vz * dt;
      for (const c of this.colliders) {
        const d = Math.hypot(this.px - c.x, this.pz - c.z), min = c.r + 0.45;
        if (d < min && d > 0.001) { this.px = c.x + (this.px - c.x) / d * min; this.pz = c.z + (this.pz - c.z) / d * min; }
      }
      const d0 = Math.hypot(this.px, this.pz);
      if (d0 > 13) { this.px *= 13 / d0; this.pz *= 13 / d0; }
      const moving = Math.hypot(this.vx, this.vz) > 0.4;
      if (moving) { this.face = Math.atan2(this.vx, this.vz); this.phase += dt * 13; if (Math.abs(Math.sin(this.phase)) < 0.15) sfx.step(); }
      this.walker.position.set(this.px, 0, this.pz);
      this.wBody.rotation.y = this.face;
      this.wBody.position.y = moving ? Math.abs(Math.sin(this.phase)) * 0.22 : Math.sin(t * 2.5) * 0.02;

      // yakındaki yer
      this.near = null;
      for (const s of this.spots) if (Math.hypot(this.px - s.x, this.pz - s.z) < s.r + 1.6) { this.near = s; break; }
      prompt(this.near ? `<span class="k">E</span> ${this.near.label()}` : null);
      if (this.near && input.was('use')) this.interact(this.near.id);
      if (input.was('pause')) this.interact('fire');
    } else prompt(null);

    const aspect = core.width / core.height;
    const dist = aspect < 0.8 ? 1.5 : 1;
    const want = new THREE.Vector3(this.px * 0.6, 15 * dist, this.pz * 0.6 + 15 * dist);
    this.camPos.lerp(want, 1 - Math.exp(-4 * dt));
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camPos.x, 0.5, this.camPos.z - 15 * dist + 0.5);
  }

  private interact(id: string) {
    prompt(null);
    sfx.paper();
    switch (id) {
      case 'map': this.nav.toMap(); break;
      case 'forge': this.openForge(); break;
      case 'tree': this.openTree(); break;
      case 'nest': this.openNest(); break;
      case 'fire': this.openFire(); break;
    }
  }

  private build(key: 'demirhane' | 'yuva') {
    const cost = BUILD_COSTS[key];
    if (save.parts < cost) { toast('YETERSİZ PARÇA', `${cost} parça gerekli. Seferden parça topla.`); return false; }
    save.parts -= cost;
    save.built[key] = true;
    persist();
    sfx.build();
    this.refreshBuildings();
    this.updateRes();
    toast(key === 'demirhane' ? 'DEMİRHANE KURULDU' : 'YUVA KURULDU', key === 'demirhane' ? 'Artık kalıcı güç alabilirsin.' : 'Dostların burada dinlenecek.');
    return true;
  }

  private openForge() {
    if (!save.built.demirhane) {
      const o = showOverlay(`
        <div class="paper panel" style="max-width:480px">
          <h2>Yıkık Demirhane</h2>
          <p class="sub">Örs yerinde, ocak soğuk. Biraz taş ve kil ile yeniden yanar.</p>
          <div class="row"><span class="cost">${icon('parca')} ${BUILD_COSTS.demirhane}</span><span class="spacer"></span>
          <button class="btn" id="x">Vazgeç</button><button class="btn primary" id="b" ${save.parts < BUILD_COSTS.demirhane ? 'disabled' : ''}>Kur</button></div>
        </div>`, (a) => { if (a === 'pause') hideOverlay(); });
      bind(o, '#x', hideOverlay);
      bind(o, '#b', () => { if (this.build('demirhane')) { hideOverlay(); this.openForge(); } });
      return;
    }
    const render = () => {
      const o = showOverlay(`
        <div class="paper panel">
          <button class="btn close" id="x">Kapat</button>
          <h2>Demirhane</h2>
          <p class="sub">Kalıcı güçlenme. Her seferde seninle gelir. <span class="cost">${icon('parca')} ${save.parts}</span></p>
          <div class="upg">${FORGE_UPGRADES.map((u) => {
            const lv = upg(u.id), max = u.costs.length, cost = u.costs[lv];
            return `<div class="u"><div style="flex:1"><h4>${u.name}</h4><p>${u.desc}</p></div>
              <div class="pips">${u.costs.map((_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('')}</div>
              ${lv >= max ? '<span class="seal">TAM</span>' : `<button class="btn" data-u="${u.id}" ${save.parts < cost ? 'disabled' : ''}>${cost} ${icon('parca').replace('<svg', '<svg style="width:16px;height:16px;vertical-align:-3px"')}</button>`}</div>`;
          }).join('')}</div>
        </div>`, (a) => { if (a === 'pause') hideOverlay(); });
      bind(o, '#x', hideOverlay);
      bind(o, '[data-u]', (el) => {
        const u = FORGE_UPGRADES.find((q) => q.id === el.dataset.u)!;
        const lv = upg(u.id), cost = u.costs[lv];
        if (cost === undefined || save.parts < cost) return;
        save.parts -= cost; save.upg[u.id] = lv + 1; persist();
        sfx.build(); this.updateRes(); render();
      });
    };
    render();
  }

  private openTree() {
    const render = () => {
      const next = TREE_TIERS[save.tree + 1];
      const o = showOverlay(`
        <div class="paper panel">
          <button class="btn close" id="x">Kapat</button>
          <h2>Evrim Ağacı</h2>
          <p class="sub">Öz'le sulanan ağaç büyüdükçe bedenin yeni biçimler öğrenir.</p>
          <div class="row" style="margin-bottom:12px">
            <span>Kademe <b>${save.tree}</b> / 3</span><span class="spacer"></span>
            ${next ? `<span>${next.text}</span><button class="btn primary" id="g" ${save.parts < next.cost ? 'disabled' : ''}>Büyüt · ${next.cost} ${icon('parca').replace('<svg', '<svg style="width:16px;height:16px;vertical-align:-3px"')}</button>` : '<span class="seal">ULU AĞAÇ</span>'}
          </div>
          <div class="chars">${MUTATIONS.map((m) => `
            <div class="c ${m.tier <= Math.min(2, save.tree) ? 'on' : 'locked'}">
              <div style="width:44px;height:44px;margin:0 auto">${icon(m.id)}</div>
              <h4>${m.name}</h4><small>${m.tier <= Math.min(2, save.tree) ? m.levels[0] : `Kademe ${m.tier}`}</small>
            </div>`).join('')}</div>
        </div>`, (a) => { if (a === 'pause') hideOverlay(); });
      bind(o, '#x', hideOverlay);
      bind(o, '#g', () => {
        if (!next || save.parts < next.cost) return;
        save.parts -= next.cost; save.tree++; persist();
        sfx.build(); this.updateRes(); this.refreshBuildings();
        toast('AĞAÇ BÜYÜDÜ', next.text);
        render();
      });
    };
    render();
  }

  private openNest() {
    if (!save.built.yuva) {
      const o = showOverlay(`
        <div class="paper panel" style="max-width:480px">
          <h2>Dağınık Yuva</h2>
          <p class="sub">Sazlar dağılmış. Toparlarsan yolda bulduğun dostlar burada kalır, istediğinle sefere çıkarsın.</p>
          <div class="row"><span class="cost">${icon('parca')} ${BUILD_COSTS.yuva}</span><span class="spacer"></span>
          <button class="btn" id="x">Vazgeç</button><button class="btn primary" id="b" ${save.parts < BUILD_COSTS.yuva ? 'disabled' : ''}>Kur</button></div>
        </div>`, (a) => { if (a === 'pause') hideOverlay(); });
      bind(o, '#x', hideOverlay);
      bind(o, '#b', () => { if (this.build('yuva')) { hideOverlay(); this.openNest(); } });
      return;
    }
    const render = () => {
      const o = showOverlay(`
        <div class="paper panel">
          <button class="btn close" id="x">Kapat</button>
          <h2>Yuva</h2>
          <p class="sub">Kiminle sefere çıkacaksın? Yeni dostlar patronların ardında bekliyor; katılmaları için bir Çekirdek gerekir. <span class="cost">${icon('cekirdek')} ${save.cores}</span></p>
          <div class="chars">${CHARACTERS.map((c) => {
            const has = save.unlocked.includes(c.id);
            const can = !has && c.unlockRegion >= 0 && save.cleared[c.unlockRegion];
            return `<div class="c ${save.char === c.id ? 'on' : ''} ${!has && !can ? 'locked' : ''}" data-c="${c.id}">
              <div class="dot" style="background:#${c.color.toString(16).padStart(6, '0')}"></div>
              <h4>${c.name}</h4><small>${c.title}</small>
              <p style="font-size:14px;margin:6px 0">${has || can ? c.desc : `${REGIONS[c.unlockRegion].boss} yenilince`}</p>
              <small><b>${c.sigName}</b></small>
              ${has ? (save.char === c.id ? '<span class="seal">SEÇİLİ</span>' : '') : can ? `<button class="btn" data-r="${c.id}" ${save.cores < 1 ? 'disabled' : ''}>Katıl · 1 ${icon('cekirdek').replace('<svg', '<svg style="width:16px;height:16px;vertical-align:-3px"')}</button>` : ''}
            </div>`;
          }).join('')}</div>
        </div>`, (a) => { if (a === 'pause') hideOverlay(); });
      bind(o, '#x', hideOverlay);
      bind(o, '[data-r]', (el) => {
        if (save.cores < 1) return;
        save.cores--; save.unlocked.push(el.dataset.r!); save.char = el.dataset.r!; persist();
        sfx.build(); this.updateRes(); this.swapWalker(); render();
      });
      o.querySelectorAll<HTMLElement>('[data-c]').forEach((el) => el.addEventListener('click', (ev) => {
        if ((ev.target as HTMLElement).closest('[data-r]')) return;
        const id = el.dataset.c!;
        if (!save.unlocked.includes(id) || save.char === id) return;
        sfx.ui(); save.char = id; persist(); this.swapWalker(); render();
      }));
    };
    render();
  }

  private swapWalker() {
    this.wBody.clear();
    const ch = buildCharacter(save.char);
    this.wBody.add(new THREE.Mesh(ch.geo, toonMat()), new THREE.Mesh(outlineGeometry(ch.geo), outlineMat(0.045)));
    this.refreshBuildings();
  }

  private openFire() {
    const o = showOverlay(`
      <div class="paper panel" style="max-width:480px">
        <button class="btn close" id="x">Kapat</button>
        <h2>Ocak</h2>
        <p class="sub">${save.runs} sefer · ${save.kills} yaratık · ${save.deaths} düşüş</p>
        ${settingsHtml()}
        <div class="row" style="margin-top:16px"><button class="btn" id="reset">Kaydı sil</button><span class="spacer"></span><button class="btn primary" id="ok">Tamam</button></div>
      </div>`, (a) => { if (a === 'pause') hideOverlay(); });
    bindSettings(o);
    bind(o, '#x', hideOverlay);
    bind(o, '#ok', hideOverlay);
    bind(o, '#reset', () => {
      if (!confirm('Bütün ilerleme silinsin mi?')) return;
      resetSave(); location.reload();
    });
  }

  dispose() {
    this.resBox.remove();
    this.help.remove();
    prompt(null);
    void $;
  }
}
