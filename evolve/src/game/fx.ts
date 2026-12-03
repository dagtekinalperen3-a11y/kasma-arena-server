import * as THREE from 'three';
import { basicMat, discTexture, ringTexture, toonMat } from '../art/materials';
import { P } from '../art/palette';

// Görsel efektler: parçacık, yer halkaları, kesik yayları, ışınlar, hasar sayıları.
// Kural: kısa, net, az. Ekranı boğan parlama yok.

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _c = new THREE.Color();
const UP = new THREE.Vector3(0, 1, 0);

interface Particle { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; max: number; size: number; grav: number; spin: number }

interface Decal {
  mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; t: number; dur: number;
  r0: number; r1: number; a0: number; a1: number; follow?: () => { x: number; z: number } | null; active: boolean;
}

export class FX {
  group = new THREE.Group();
  private parts: Particle[] = [];
  private pmesh: THREE.InstancedMesh;
  private readonly PMAX = 900;
  private decals: Decal[] = [];
  private arcGeoCache = new Map<string, THREE.BufferGeometry>();
  private nums: { el: HTMLDivElement; x: number; y: number; z: number; t: number; active: boolean }[] = [];
  private numLayer: HTMLElement;
  private beams: { mesh: THREE.Mesh; t: number; dur: number; w: number; active: boolean }[] = [];

  constructor(private camera: THREE.Camera) {
    const g = new THREE.OctahedronGeometry(1, 0);
    this.pmesh = new THREE.InstancedMesh(g, toonMat(), this.PMAX);
    this.pmesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.PMAX * 3), 3);
    this.pmesh.count = 0;
    this.pmesh.frustumCulled = false;
    this.group.add(this.pmesh);
    this.numLayer = document.getElementById('dmg-layer')!;
    this.numLayer.innerHTML = '';
    for (let i = 0; i < 48; i++) {
      const el = document.createElement('div');
      el.className = 'dmg';
      this.numLayer.appendChild(el);
      this.nums.push({ el, x: 0, y: 0, z: 0, t: 0, active: false });
    }
  }

  burst(x: number, y: number, z: number, color: number, n: number, speed = 4, size = 0.12, grav = 9, life = 0.5) {
    for (let i = 0; i < n; i++) {
      if (this.parts.length >= this.PMAX) this.parts.shift();
      const a = Math.random() * Math.PI * 2, up = 0.4 + Math.random() * 0.9, sp = speed * (0.4 + Math.random() * 0.8);
      const p: Particle = { x, y, z, vx: Math.cos(a) * sp, vy: up * sp, vz: Math.sin(a) * sp, life: life * (0.6 + Math.random() * 0.6), max: 0, size: size * (0.6 + Math.random() * 0.8), grav, spin: Math.random() * 6 };
      p.max = p.life;
      (p as any).c = color;
      this.parts.push(p);
    }
  }

  /** Yerde genişleyen halka ya da dolu daire. */
  ring(x: number, z: number, r0: number, r1: number, color: number, dur = 0.35, opts: { fill?: boolean; a0?: number; a1?: number; y?: number } = {}) {
    const d = this.getDecal();
    d.mat.map = opts.fill ? discTexture() : ringTexture();
    d.mat.color.setHex(color);
    d.mat.needsUpdate = true;
    d.mesh.position.set(x, opts.y ?? 0.04 + Math.random() * 0.01, z);
    d.t = 0; d.dur = dur; d.r0 = r0; d.r1 = r1; d.a0 = opts.a0 ?? 0.9; d.a1 = opts.a1 ?? 0; d.active = true; d.follow = undefined;
    d.mesh.visible = true;
    return d;
  }

  /** Uyarı alanı: süre dolana kadar görünür, kalın kesik çizgili. */
  warn(x: number, z: number, r: number, dur: number, color: number = P.seal) {
    return this.ring(x, z, r, r, color, dur, { a0: 0.55, a1: 0.95 });
  }

  /** Uzun dikdörtgen uyarı (hücum çizgisi, ışın). */
  warnLine(x1: number, z1: number, x2: number, z2: number, w: number, dur: number, color: number = P.seal) {
    const d = this.getDecal();
    d.mat.map = null; d.mat.color.setHex(color); d.mat.needsUpdate = true;
    const len = Math.hypot(x2 - x1, z2 - z1);
    d.mesh.position.set((x1 + x2) / 2, 0.05, (z1 + z2) / 2);
    d.mesh.rotation.set(-Math.PI / 2, 0, -Math.atan2(z2 - z1, x2 - x1));
    d.mesh.scale.set(len / 2, w / 2, 1);
    d.t = 0; d.dur = dur; d.r0 = -1; d.r1 = -1; d.a0 = 0.25; d.a1 = 0.6; d.active = true;
    d.mesh.visible = true;
    return d;
  }

  /** Kesik yayı (pençe, darbe). ang: yön, arc: açı genişliği (radyan). */
  arc(x: number, z: number, ang: number, arc: number, r: number, color: number = P.cream, dur = 0.18) {
    const key = arc.toFixed(2);
    let g = this.arcGeoCache.get(key);
    if (!g) {
      g = new THREE.RingGeometry(0.55, 1, 16, 1, -arc / 2, arc);
      g.rotateX(-Math.PI / 2);
      this.arcGeoCache.set(key, g);
    }
    const d = this.getDecal();
    d.mesh.geometry = g;
    d.mat.map = null; d.mat.color.setHex(color); d.mat.needsUpdate = true;
    d.mesh.position.set(x, 0.35, z);
    d.mesh.rotation.set(0, -ang, 0);
    d.t = 0; d.dur = dur; d.r0 = r * 0.75; d.r1 = r; d.a0 = 0.95; d.a1 = 0; d.active = true;
    (d as any).arc = true;
    d.mesh.visible = true;
  }

  beam(x1: number, z1: number, x2: number, z2: number, w: number, color: number, dur = 0.25, y = 0.6) {
    let b = this.beams.find((q) => !q.active);
    if (!b) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color, transparent: true }));
      this.group.add(mesh);
      b = { mesh, t: 0, dur, w, active: true };
      this.beams.push(b);
    }
    const len = Math.hypot(x2 - x1, z2 - z1);
    b.mesh.position.set((x1 + x2) / 2, y, (z1 + z2) / 2);
    b.mesh.rotation.set(0, -Math.atan2(z2 - z1, x2 - x1), 0);
    b.mesh.scale.set(len, w, w);
    (b.mesh.material as THREE.MeshBasicMaterial).color.setHex(color);
    b.t = 0; b.dur = dur; b.w = w; b.active = true; b.mesh.visible = true;
  }

  /** Kırık çizgili şimşek. */
  bolt(x1: number, z1: number, x2: number, z2: number, color: number = P.water) {
    const n = 4;
    let px = x1, pz = z1;
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      const nx = x1 + (x2 - x1) * t + (i < n ? (Math.random() - 0.5) * 0.8 : 0);
      const nz = z1 + (z2 - z1) * t + (i < n ? (Math.random() - 0.5) * 0.8 : 0);
      this.beam(px, pz, nx, nz, 0.09, color, 0.16, 0.7);
      px = nx; pz = nz;
    }
  }

  number(x: number, y: number, z: number, v: number, crit = false, color?: string) {
    let n = this.nums.find((q) => !q.active);
    if (!n) { n = this.nums.reduce((a, b) => (a.t > b.t ? a : b)); }
    n.active = true; n.t = 0;
    n.x = x + (Math.random() - 0.5) * 0.5; n.y = y; n.z = z + (Math.random() - 0.5) * 0.3;
    n.el.textContent = String(Math.round(v));
    n.el.className = 'dmg' + (crit ? ' crit' : '');
    n.el.style.color = color ?? '';
    n.el.style.display = 'block';
  }

  clearNumbers() { for (const n of this.nums) { n.active = false; n.el.style.display = 'none'; } }

  private getDecal(): Decal {
    let d = this.decals.find((q) => !q.active);
    if (!d) {
      const mat = basicMat(0xffffff, { transparent: true, depthWrite: false }).clone();
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.renderOrder = 2;
      this.group.add(mesh);
      d = { mesh, mat, t: 0, dur: 1, r0: 1, r1: 1, a0: 1, a1: 0, active: false };
      (d as any).plane = mesh.geometry;
      this.decals.push(d);
    }
    if ((d as any).arc) { d.mesh.geometry = (d as any).plane; (d as any).arc = false; }
    d.mesh.rotation.set(-Math.PI / 2, 0, 0);
    d.mesh.scale.set(1, 1, 1);
    return d;
  }

  update(dt: number, w: number, h: number) {
    // parçacıklar
    let n = 0;
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.life -= dt;
      if (p.life <= 0) { this.parts.splice(i, 1); continue; }
      p.vy -= p.grav * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < 0.05) { p.y = 0.05; p.vy *= -0.3; p.vx *= 0.6; p.vz *= 0.6; }
      const k = p.life / p.max;
      _q.setFromAxisAngle(UP, p.spin * p.life);
      _s.setScalar(p.size * (0.3 + 0.7 * k));
      _p.set(p.x, p.y, p.z);
      _m.compose(_p, _q, _s);
      this.pmesh.setMatrixAt(n, _m);
      _c.setHex((p as any).c);
      this.pmesh.setColorAt(n, _c);
      n++;
    }
    this.pmesh.count = n;
    this.pmesh.instanceMatrix.needsUpdate = true;
    if (this.pmesh.instanceColor) this.pmesh.instanceColor.needsUpdate = true;

    for (const d of this.decals) {
      if (!d.active) continue;
      d.t += dt;
      const k = Math.min(1, d.t / d.dur);
      if (d.r0 >= 0) {
        const r = d.r0 + (d.r1 - d.r0) * (1 - Math.pow(1 - k, 2));
        if ((d as any).arc) d.mesh.scale.set(r, 1, r);
        else d.mesh.scale.set(r, r, 1);
      }
      d.mat.opacity = d.a0 + (d.a1 - d.a0) * k;
      if (d.t >= d.dur) { d.active = false; d.mesh.visible = false; }
    }
    for (const b of this.beams) {
      if (!b.active) continue;
      b.t += dt;
      const k = b.t / b.dur;
      (b.mesh.material as THREE.MeshBasicMaterial).opacity = 1 - k;
      b.mesh.scale.y = b.mesh.scale.z = b.w * (1 - k * 0.6);
      if (k >= 1) { b.active = false; b.mesh.visible = false; }
    }
    // hasar sayıları: dünya konumundan ekrana
    for (const q of this.nums) {
      if (!q.active) continue;
      q.t += dt;
      if (q.t > 0.7) { q.active = false; q.el.style.display = 'none'; continue; }
      _p.set(q.x, q.y + 1.1 + q.t * 1.4, q.z).project(this.camera);
      const sx = (_p.x * 0.5 + 0.5) * w, sy = (-_p.y * 0.5 + 0.5) * h;
      const sc = q.t < 0.08 ? 0.6 + q.t * 6 : 1;
      q.el.style.transform = `translate(${sx | 0}px,${sy | 0}px) translate(-50%,-50%) scale(${sc.toFixed(2)})`;
      q.el.style.opacity = String(q.t > 0.45 ? 1 - (q.t - 0.45) / 0.25 : 1);
    }
  }

  dispose() {
    this.clearNumbers();
  }
}
