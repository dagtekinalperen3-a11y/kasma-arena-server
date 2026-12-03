import * as THREE from 'three';
import { Builder, jitter, mulberry32, outlineGeometry } from '../art/geo';
import { outlineMat, toonMat } from '../art/materials';
import { P, REGION_PALETTES } from '../art/palette';
import * as props from '../art/props';
import { sfx } from '../audio/audio';
import { music } from '../audio/music';
import { addLights, core, type GameScene } from '../engine/core';
import { input } from '../engine/input';
import { CHARACTERS, REGIONS } from '../game/data';
import { fmt } from '../game/run';
import { save } from '../game/save';
import { $, overlayOpen } from '../ui/ui';

// Dünya haritası: Öz Taşı'nın çevresinde havada duran beş arena parçası.

function island(region: number, locked: boolean, rnd: () => number): THREE.BufferGeometry {
  const pal = REGION_PALETTES[region];
  const b = new Builder();
  const top = locked ? 0x8a8494 : pal.ground;
  const side = locked ? 0x6a6474 : pal.wallDark;
  b.cyl(top, 3.2, 3.0, 0.5, 9, 0, 0, 0);
  b.cone(side, 3.0, 3.6, 9, 0, -2.05, 0, Math.PI, 0, 0);
  for (let i = 0; i < 6; i++) { const a = rnd() * 6.28; b.dodeca(jitter(side, 0.1, rnd), 0.6, Math.cos(a) * 2.2, -1.2 - rnd(), Math.sin(a) * 2.2, 1, 1.4, 1); }
  // minik arena halkası
  for (let i = 0; i < 12; i++) {
    if (i % 4 === 0) continue;
    const a = i / 12 * Math.PI * 2;
    b.box(locked ? 0x9c96a4 : pal.wall, 0.9, 0.5 + rnd() * 0.5, 0.4, Math.cos(a) * 2.4, 0.5, Math.sin(a) * 2.4, 0, -a + Math.PI / 2, 0);
  }
  return b.build();
}

export class MapScene implements GameScene {
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(36, 1, 0.5, 200);
  private sel = 0;
  private isles: THREE.Group[] = [];
  private pos: THREE.Vector3[] = [];
  private card: HTMLDivElement;
  private navBox: HTMLDivElement;
  private camTarget = new THREE.Vector3();
  private camLook = new THREE.Vector3();
  private stone!: THREE.Group;
  private marker!: THREE.Mesh;

  constructor(private nav: { start: (r: number) => void; back: () => void }) {
    this.scene.background = new THREE.Color(0x4a3d5c);
    this.scene.fog = new THREE.Fog(0x4a3d5c, 30, 70);
    addLights(this.scene, { sun: 0xffe2b0, intensity: 2.0, sky: 0xbfb0d6, ground: 0x2f2638, shadowSize: 20 });
    const rnd = mulberry32(5);
    // ortada çatlak Öz Taşı
    this.stone = new THREE.Group();
    const sb = new Builder();
    sb.oct(0xa39a9f, 1.4, 0, 0, 0, 1, 1.7, 1);
    sb.box(P.ochre, 0.12, 2.4, 0.12, 0.3, 0, 1.0, 0, 0, 0.3);
    const sg = sb.build();
    this.stone.add(new THREE.Mesh(sg, toonMat()), new THREE.Mesh(outlineGeometry(sg), outlineMat(0.05)));
    this.stone.position.set(0, 6, 0);
    this.scene.add(this.stone);
    // bulut kümeleri
    for (let i = 0; i < 22; i++) {
      const cb = new Builder();
      for (let k = 0; k < 4; k++) cb.dodeca(0xf0e6d6, 1 + rnd() * 1.2, k * 1.2, rnd() * 0.4, rnd() * 0.8, 1.4, 0.6, 1);
      const m = new THREE.Mesh(cb.build(), toonMat({ transparent: true, opacity: 0.9 }));
      const a = rnd() * 6.28, d = 10 + rnd() * 20;
      m.position.set(Math.cos(a) * d, -4 - rnd() * 6, Math.sin(a) * d);
      this.scene.add(m);
    }

    // uzak yıldızlar: küçük krem noktalar
    const sb2 = new Builder();
    for (let i = 0; i < 160; i++) {
      const a = rnd() * Math.PI * 2, el = rnd() * 0.9 - 0.2, d = 60;
      sb2.oct(rnd() < 0.2 ? P.ochre : 0xefe4cc, 0.12 + rnd() * 0.18, Math.cos(a) * Math.cos(el) * d, Math.sin(el) * d, Math.sin(a) * Math.cos(el) * d);
    }
    const stars = new THREE.Mesh(sb2.build(), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
    this.scene.add(stars);
    const avail = (i: number) => i === 0 || save.cleared[i - 1];
    for (let i = 0; i < 5; i++) {
      const locked = !avail(i);
      const g = new THREE.Group();
      const geo = island(i, locked, rnd);
      const m = new THREE.Mesh(geo, toonMat()); m.castShadow = true; m.receiveShadow = true;
      g.add(m, new THREE.Mesh(outlineGeometry(geo), outlineMat(0.05)));
      // her adanın simgesi
      const deco = (gg: THREE.BufferGeometry, x: number, z: number, s = 0.6) => {
        const d = new THREE.Mesh(gg, toonMat()); d.position.set(x, 0.25, z); d.scale.setScalar(s); d.castShadow = true; g.add(d);
      };
      if (!locked) {
        if (i === 0) { deco(props.tree(rnd), -1, 0.5); deco(props.column(rnd), 1, -0.6); }
        if (i === 1) { deco(props.deadTree(rnd, 0x4a3f33), -0.8, 0.4); deco(props.reed(), 1, 0.5, 1); }
        if (i === 2) { deco(props.pine(rnd, P.pine, true), -0.8, 0.3); deco(props.crystal(rnd, P.ice), 1, -0.4); }
        if (i === 3) { deco(props.deadTree(rnd, P.ashDark), -0.8, 0.4); deco(props.brazier(), 1, -0.3, 0.7); }
        if (i === 4) { deco(props.crystal(rnd, P.violet), 0, 0, 0.9); }
        if (save.cleared[i]) deco(props.banner(P.seal), 0, -1.3, 0.55);
      }
      const p = i < 4
        ? new THREE.Vector3(Math.cos(i / 4 * Math.PI * 2 + 2.4) * 11, Math.sin(i * 1.3) * 0.8, Math.sin(i / 4 * Math.PI * 2 + 2.4) * 11)
        : new THREE.Vector3(0, -0.5, 0);
      g.position.copy(p);
      this.scene.add(g);
      this.isles.push(g);
      this.pos.push(p);
    }
    // seçim işareti: ters mühür
    const mb = new Builder();
    mb.cone(P.seal, 0.45, 0.9, 4, 0, 0, 0, Math.PI, 0, 0);
    const mg = mb.build();
    this.marker = new THREE.Mesh(mg, toonMat());
    this.marker.add(new THREE.Mesh(outlineGeometry(mg), outlineMat(0.04)));
    this.scene.add(this.marker);

    // en ilerideki açık bölgeyi seç
    for (let i = 0; i < 5; i++) if (avail(i) && !save.cleared[i]) { this.sel = i; break; }
    if (save.cleared.every(Boolean)) this.sel = 4;

    this.card = document.createElement('div');
    this.card.className = 'paper map-card';
    this.navBox = document.createElement('div');
    this.navBox.className = 'map-nav';
    this.navBox.innerHTML = `<button class="btn" id="mp">◀</button><button class="btn" id="mb">Kamp <span class="k">Esc</span></button><button class="btn" id="mn">▶</button>`;
    document.body.append(this.card, this.navBox);
    this.navBox.querySelector('#mp')!.addEventListener('click', () => this.move(-1));
    this.navBox.querySelector('#mn')!.addEventListener('click', () => this.move(1));
    this.navBox.querySelector('#mb')!.addEventListener('click', () => { sfx.ui(); this.nav.back(); });
    this.renderCard();
    const p = this.pos[this.sel];
    this.camTarget.set(p.x, p.y, p.z);
    this.camLook.copy(this.camTarget);
    music.play('map');
    core.renderer.shadowMap.needsUpdate = true;
  }

  private move(d: number) {
    this.sel = (this.sel + d + 5) % 5;
    sfx.ui();
    this.renderCard();
  }

  private renderCard() {
    const R = REGIONS[this.sel];
    const avail = this.sel === 0 || save.cleared[this.sel - 1];
    const ch = CHARACTERS.find((c) => c.id === save.char)!;
    this.card.innerHTML = `
      <div class="row"><span style="color:var(--ink-soft);font-family:var(--title)">BÖLGE ${this.sel + 1}</span><span class="spacer"></span>${save.cleared[this.sel] ? '<span class="seal">TEMİZ</span>' : ''}</div>
      <h2>${R.name}</h2>
      <p class="desc" style="margin:4px 0 0">${R.sub}</p>
      <div class="boss"><b>${avail ? R.boss : '???'}</b><br><span style="font-size:15px">${avail ? R.mechanic : 'Önceki bölgenin patronunu yen.'}</span></div>
      <p style="margin:0 0 10px;font-size:15px">Ödül: ${R.parts} parça${save.cleared[this.sel] ? '' : ' + 1 Çekirdek (ilk zafer)'}${save.best[this.sel] ? ` · En iyi: ${fmt(save.best[this.sel])}` : ''}</p>
      <div class="row"><span style="font-size:15px">Karakter: <b>${ch.name}</b></span><span class="spacer"></span>
      <button class="btn primary" id="go" ${avail ? '' : 'disabled'}>Sefere çık <span class="k">E</span></button></div>`;
    this.card.querySelector('#go')!.addEventListener('click', () => this.go());
  }

  private go() {
    const avail = this.sel === 0 || save.cleared[this.sel - 1];
    if (!avail) return;
    sfx.paper();
    this.nav.start(this.sel);
  }

  update(dt: number, t: number) {
    if (!overlayOpen()) {
      if (input.was('left') || input.was('up')) this.move(-1);
      if (input.was('right') || input.was('down')) this.move(1);
      if (input.was('use') || input.was('confirm')) this.go();
      if (input.was('pause')) { sfx.ui(); this.nav.back(); return; }
    }
    this.isles.forEach((g, i) => { g.position.y = this.pos[i].y + Math.sin(t * 0.8 + i) * 0.25; g.rotation.y = t * 0.03 * (i % 2 ? 1 : -1); });
    this.stone.rotation.y = t * 0.2;
    this.stone.position.y = 6 + Math.sin(t) * 0.3;
    const p = this.isles[this.sel].position;
    this.marker.position.set(p.x, p.y + 3.2 + Math.sin(t * 3) * 0.2, p.z);
    this.marker.rotation.y = t * 2;
    this.camTarget.lerp(p, 1 - Math.exp(-4 * dt));
    const aspect = core.width / core.height;
    const k = aspect < 0.8 ? 1.6 : 1;
    // kart sağda: adayı ekranın biraz soluna al
    const side = aspect > 1.1 ? 3.5 : 0;
    this.camera.position.set(this.camTarget.x + 6 * k + side, this.camTarget.y + 9 * k, this.camTarget.z + 13 * k);
    this.camLook.lerp(new THREE.Vector3(p.x + side, p.y + (aspect < 0.8 ? -1.5 : 0.5), p.z), 1 - Math.exp(-5 * dt));
    this.camera.lookAt(this.camLook);
  }

  dispose() {
    this.card.remove();
    this.navBox.remove();
    void $;
  }
}
