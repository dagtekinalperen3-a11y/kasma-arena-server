import * as THREE from 'three';
import { P } from './palette';

// 3 basamaklı ton (cel) gölgeleme: yumuşak geçiş yok, boyanmış görünüm.
let _grad: THREE.DataTexture | null = null;
export function toonGradient(): THREE.DataTexture {
  if (_grad) return _grad;
  const data = new Uint8Array([90, 90, 90, 255, 175, 175, 175, 255, 255, 255, 255, 255]);
  const t = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  t.minFilter = THREE.NearestFilter;
  t.magFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  _grad = t;
  return t;
}

const cache = new Map<string, THREE.Material>();

/** Köşe renkli, düz yüzeyli ton malzemesi. Bütün modeller bunu kullanır. */
export function toonMat(opts: { flash?: boolean; transparent?: boolean; opacity?: number } = {}): THREE.MeshToonMaterial {
  const key = 'toon' + (opts.flash ? 'F' : '') + (opts.transparent ? 'T' + opts.opacity : '');
  const c = cache.get(key);
  if (c) return c as THREE.MeshToonMaterial;
  const m = new THREE.MeshToonMaterial({
    vertexColors: true,
    gradientMap: toonGradient(),
    transparent: !!opts.transparent,
    opacity: opts.opacity ?? 1,
  });
  if (opts.flash) patchFlash(m);
  cache.set(key, m);
  return m;
}

/**
 * Örneklenmiş (instanced) modellerde vurulunca beyaza çakma.
 * Her örneğin 'aFlash' (0..1) değeri var.
 */
export function patchFlash(m: THREE.Material) {
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aFlash;\nvarying float vFlash;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFlash = aFlash;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vFlash;')
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1.0,0.96,0.88), vFlash * 0.75);');
  };
  m.customProgramCacheKey = () => 'flash';
}

/** Ters kabuk kontur: model hafif şişirilip arka yüzü koyu mürekkeple çizilir. */
export function outlineMat(thickness = 0.045, color: number = P.ink, flash = false): THREE.MeshBasicMaterial {
  const key = 'ol' + thickness + '_' + color + (flash ? 'F' : '');
  const c = cache.get(key);
  if (c) return c as THREE.MeshBasicMaterial;
  const m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed += normalize(normal) * ${thickness.toFixed(4)};`);
  };
  m.customProgramCacheKey = () => 'ol' + thickness;
  cache.set(key, m);
  return m;
}

export function basicMat(color: number, opts: { transparent?: boolean; opacity?: number; depthWrite?: boolean; side?: THREE.Side } = {}) {
  const key = 'b' + color + JSON.stringify(opts);
  const c = cache.get(key);
  if (c) return c as THREE.MeshBasicMaterial;
  const m = new THREE.MeshBasicMaterial({
    color, transparent: !!opts.transparent, opacity: opts.opacity ?? 1,
    depthWrite: opts.depthWrite ?? true, side: opts.side ?? THREE.FrontSide,
  });
  cache.set(key, m);
  return m;
}

/** Yuvarlak yumuşak gölge dokusu (karakterlerin altındaki "oyuncak" gölgesi). */
let _blob: THREE.Texture | null = null;
export function blobTexture(): THREE.Texture {
  if (_blob) return _blob;
  const s = 64;
  const cv = document.createElement('canvas');
  cv.width = cv.height = s;
  const g = cv.getContext('2d')!;
  const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  gr.addColorStop(0, 'rgba(43,34,53,0.55)');
  gr.addColorStop(0.6, 'rgba(43,34,53,0.38)');
  gr.addColorStop(1, 'rgba(43,34,53,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, s, s);
  _blob = new THREE.CanvasTexture(cv);
  return _blob;
}

/** Yere çizilen uyarı halkası / alan dokusu (kalın mürekkep halkası). */
let _ring: THREE.Texture | null = null;
export function ringTexture(): THREE.Texture {
  if (_ring) return _ring;
  const s = 128;
  const cv = document.createElement('canvas');
  cv.width = cv.height = s;
  const g = cv.getContext('2d')!;
  g.fillStyle = 'rgba(255,255,255,0.28)';
  g.beginPath(); g.arc(s / 2, s / 2, s / 2 - 4, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(255,255,255,1)';
  g.lineWidth = 6;
  g.setLineDash([14, 8]);
  g.beginPath(); g.arc(s / 2, s / 2, s / 2 - 5, 0, Math.PI * 2); g.stroke();
  _ring = new THREE.CanvasTexture(cv);
  return _ring;
}

let _disc: THREE.Texture | null = null;
export function discTexture(): THREE.Texture {
  if (_disc) return _disc;
  const s = 64;
  const cv = document.createElement('canvas');
  cv.width = cv.height = s;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#fff';
  g.beginPath(); g.arc(s / 2, s / 2, s / 2 - 2, 0, Math.PI * 2); g.fill();
  _disc = new THREE.CanvasTexture(cv);
  return _disc;
}
