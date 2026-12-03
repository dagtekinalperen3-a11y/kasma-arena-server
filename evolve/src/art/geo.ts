import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Küçük model kurucu: parçaları (kutu, silindir, koni, küre) renkleriyle
 * yerleştirip tek bir düz yüzeyli, köşe renkli geometriye birleştirir.
 * Bütün karakterler, yaratıklar ve dekorlar böyle "elle" kurulur.
 */
export class Builder {
  parts: THREE.BufferGeometry[] = [];
  private stack: THREE.Matrix4[] = [new THREE.Matrix4()];

  private get top() { return this.stack[this.stack.length - 1]; }

  push(x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s = 1) {
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')),
      new THREE.Vector3(s, s, s));
    this.stack.push(this.top.clone().multiply(m));
    return this;
  }
  pop() { if (this.stack.length > 1) this.stack.pop(); return this; }

  add(g: THREE.BufferGeometry, color: number, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    let geo = g.index ? g.toNonIndexed() : g.clone();
    for (const k of Object.keys(geo.attributes)) if (k !== 'position') geo.deleteAttribute(k);
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')),
      new THREE.Vector3(sx, sy, sz));
    geo.applyMatrix4(this.top.clone().multiply(m));
    const col = new THREE.Color(color);
    const n = geo.attributes.position.count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { arr[i * 3] = col.r; arr[i * 3 + 1] = col.g; arr[i * 3 + 2] = col.b; }
    geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    this.parts.push(geo);
    return this;
  }

  box(c: number, w: number, h: number, d: number, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    return this.add(new THREE.BoxGeometry(w, h, d), c, x, y, z, rx, ry, rz);
  }
  cyl(c: number, rt: number, rb: number, h: number, seg: number, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    return this.add(new THREE.CylinderGeometry(rt, rb, h, seg, 1), c, x, y, z, rx, ry, rz);
  }
  cone(c: number, r: number, h: number, seg: number, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    return this.add(new THREE.ConeGeometry(r, h, seg, 1), c, x, y, z, rx, ry, rz);
  }
  /** Düşük çokgenli küre (ikosahedron). detail 0 ya da 1. */
  ball(c: number, r: number, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, detail = 1) {
    return this.add(new THREE.IcosahedronGeometry(r, detail), c, x, y, z, 0, 0, 0, sx, sy, sz);
  }
  oct(c: number, r: number, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, ry = 0) {
    return this.add(new THREE.OctahedronGeometry(r, 0), c, x, y, z, 0, ry, 0, sx, sy, sz);
  }
  dodeca(c: number, r: number, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) {
    return this.add(new THREE.DodecahedronGeometry(r, 0), c, x, y, z, 0, 0, 0, sx, sy, sz);
  }
  torus(c: number, r: number, tube: number, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, arc = Math.PI * 2) {
    return this.add(new THREE.TorusGeometry(r, tube, 4, 10, arc), c, x, y, z, rx, ry, rz);
  }

  build(): THREE.BufferGeometry {
    const g = mergeGeometries(this.parts, false)!;
    g.computeVertexNormals(); // düz (faceted) normaller: geometri indekssiz
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

/** Kontur için yumuşak normalli kopya (ters kabuk yarılmasın diye). */
export function outlineGeometry(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const pos = new THREE.BufferGeometry();
  pos.setAttribute('position', g.attributes.position.clone());
  const merged = mergeVertices(pos, 1e-3);
  merged.computeVertexNormals();
  return merged;
}

/** Renk rastgele hafif kaydırma: aynı tür taşların hepsi aynı görünmesin. */
export function jitter(c: number, amt = 0.06, rnd = Math.random): number {
  const col = new THREE.Color(c);
  const hsl = { h: 0, s: 0, l: 0 };
  col.getHSL(hsl);
  col.setHSL(hsl.h + (rnd() - 0.5) * amt * 0.3, hsl.s, Math.max(0, Math.min(1, hsl.l + (rnd() - 0.5) * amt)));
  return col.getHex();
}

export function mulberry32(a: number) {
  return () => {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
