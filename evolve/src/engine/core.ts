import * as THREE from 'three';
import { input } from './input';

export interface GameScene {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  update(dt: number, time: number): void;
  onResize?(w: number, h: number): void;
  dispose(): void;
}

class Core {
  renderer!: THREE.WebGLRenderer;
  current: GameScene | null = null;
  width = 1;
  height = 1;
  time = 0;
  /** 0 düşük, 1 orta, 2 yüksek */
  quality = 2;
  timeScale = 1;
  private last = 0;
  private fpsAcc = 0; private fpsFrames = 0; fps = 60;
  /** Sabit adımlı çalıştırma (video kaydı için): her karede tam bu kadar ilerler. */
  fixedStep = 0;
  updMs = 0;

  init(canvas: HTMLCanvasElement) {
    const isMobile = matchMedia('(pointer: coarse)').matches;
    this.quality = isMobile ? 1 : 2;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: this.quality >= 2, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.quality >= 2 ? 2 : 1.5));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    // Gölgeler yalnız sabit dekordan gelir; sahne değişince bir kez çizilir.
    this.renderer.shadowMap.autoUpdate = false;
    window.addEventListener('resize', () => this.resize());
    this.resize();
    input.init();
    requestAnimationFrame((t) => this.frame(t));
  }

  resize() {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.renderer.setSize(this.width, this.height, false);
    if (this.current) {
      this.current.camera.aspect = this.width / this.height;
      this.current.camera.updateProjectionMatrix();
      this.current.onResize?.(this.width, this.height);
    }
  }

  setScene(s: GameScene) {
    const old = this.current;
    this.current = s;
    s.camera.aspect = this.width / this.height;
    s.camera.updateProjectionMatrix();
    s.onResize?.(this.width, this.height);
    if (old) old.dispose();
    this.renderer.shadowMap.needsUpdate = true;
  }

  /** Elle adım (video kaydı): RAF döngüsü durur, tick() bir kare ilerletir. */
  manual = false;
  tick(dt = 1 / 30, render = true) {
    const sdt = dt * this.timeScale;
    this.time += sdt;
    if (this.current) {
      this.current.update(sdt, this.time);
      if (render) this.renderer.render(this.current.scene, this.current.camera);
    }
    input.endFrame();
  }

  private frame(t: number) {
    requestAnimationFrame((tt) => this.frame(tt));
    if (this.manual) { this.last = t; return; }
    let dt = this.last ? (t - this.last) / 1000 : 0.016;
    this.last = t;
    if (dt > 0.1) dt = 0.1;
    if (this.fixedStep) dt = this.fixedStep;
    this.fpsAcc += dt; this.fpsFrames++;
    if (this.fpsAcc > 1) { this.fps = this.fpsFrames / this.fpsAcc; this.fpsAcc = 0; this.fpsFrames = 0; }
    const sdt = dt * this.timeScale;
    this.time += sdt;
    if (this.current) {
      try {
        const t0 = performance.now();
        this.current.update(sdt, this.time);
        this.updMs = this.updMs * 0.95 + (performance.now() - t0) * 0.05;
      } catch (e) {
        console.error(e);
      }
      this.renderer.render(this.current.scene, this.current.camera);
    }
    input.endFrame();
  }
}

export const core = new Core();

/** Ortak ışık düzeni: sıcak güneş + gök/yer ışığı. Gölge yalnız sabit dekor için. */
export function addLights(scene: THREE.Scene, opts: { sun: number; intensity: number; sky: number; ground: number; shadowSize?: number }) {
  const hemi = new THREE.HemisphereLight(opts.sky, opts.ground, 0.95);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(opts.sun, opts.intensity * 0.82);
  sun.position.set(-18, 30, 14);
  sun.castShadow = core.quality > 0;
  const s = opts.shadowSize ?? 40;
  sun.shadow.camera.left = -s; sun.shadow.camera.right = s;
  sun.shadow.camera.top = s; sun.shadow.camera.bottom = -s;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 90;
  sun.shadow.mapSize.set(core.quality >= 2 ? 2048 : 1024, core.quality >= 2 ? 2048 : 1024);
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.03;
  scene.add(sun);
  scene.add(sun.target);
  return { hemi, sun };
}
