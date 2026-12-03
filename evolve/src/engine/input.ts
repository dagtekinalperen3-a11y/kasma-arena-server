// Klavye + fare + dokunmatik (sanal çubuk) girişi.

export type Action = 'dash' | 'use' | 'pause' | 'left' | 'right' | 'up' | 'down' | 'confirm' | 'reroll' | 'one' | 'two' | 'three';

const KEYMAP: Record<string, Action[]> = {
  KeyW: ['up'], ArrowUp: ['up'], KeyS: ['down'], ArrowDown: ['down'],
  KeyA: ['left'], ArrowLeft: ['left'], KeyD: ['right'], ArrowRight: ['right'],
  Space: ['dash'], ShiftLeft: ['dash'], ShiftRight: ['dash'],
  KeyE: ['use'], KeyF: ['use'], Enter: ['confirm', 'use'],
  Escape: ['pause'], KeyP: ['pause'], KeyR: ['reroll'],
  Digit1: ['one'], Digit2: ['two'], Digit3: ['three'],
  Numpad1: ['one'], Numpad2: ['two'], Numpad3: ['three'],
};

class Input {
  held = new Set<Action>();
  pressed = new Set<Action>();
  /** dokunmatik çubuk yönü (-1..1) */
  stick = { x: 0, y: 0, active: false };
  touchMode = false;
  /** Otomatik pilot (tanıtım videoları) bu değerleri doldurur. */
  bot: { x: number; y: number; dash: boolean } | null = null;
  private listeners: ((a: Action) => void)[] = [];

  init() {
    window.addEventListener('keydown', (e) => {
      const acts = KEYMAP[e.code];
      if (!acts) return;
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
      for (const a of acts) {
        if (!this.held.has(a)) { this.pressed.add(a); this.listeners.forEach((l) => l(a)); }
        this.held.add(a);
      }
    });
    window.addEventListener('keyup', (e) => {
      const acts = KEYMAP[e.code];
      if (acts) for (const a of acts) this.held.delete(a);
    });
    window.addEventListener('blur', () => this.held.clear());
    window.addEventListener('touchstart', () => this.enableTouch(), { passive: true, once: true });
  }

  onAction(fn: (a: Action) => void) { this.listeners.push(fn); }

  /** Kare sonunda çağrılır. */
  endFrame() { this.pressed.clear(); }

  was(a: Action) { return this.pressed.has(a); }

  trigger(a: Action) { this.pressed.add(a); this.listeners.forEach((l) => l(a)); }

  move(): { x: number; y: number } {
    if (this.bot) return { x: this.bot.x, y: this.bot.y };
    let x = 0, y = 0;
    if (this.held.has('left')) x -= 1;
    if (this.held.has('right')) x += 1;
    if (this.held.has('up')) y -= 1;
    if (this.held.has('down')) y += 1;
    if (this.stick.active) { x = this.stick.x; y = this.stick.y; }
    const l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    return { x, y };
  }

  dashPressed() {
    if (this.bot) { const d = this.bot.dash; this.bot.dash = false; return d; }
    return this.pressed.has('dash');
  }

  private enableTouch() {
    if (this.touchMode) return;
    this.touchMode = true;
    document.body.classList.add('touch');
    const zone = document.getElementById('touch-stick')!;
    const knob = document.getElementById('touch-knob')!;
    let id: number | null = null, cx = 0, cy = 0;
    const R = 60;
    zone.addEventListener('touchstart', (e) => {
      const t = e.changedTouches[0];
      id = t.identifier; cx = t.clientX; cy = t.clientY;
      knob.style.left = cx + 'px'; knob.style.top = cy + 'px';
      knob.classList.add('on');
      this.stick.active = true; this.stick.x = 0; this.stick.y = 0;
      e.preventDefault();
    }, { passive: false });
    zone.addEventListener('touchmove', (e) => {
      for (const t of Array.from(e.changedTouches)) {
        if (t.identifier !== id) continue;
        let dx = t.clientX - cx, dy = t.clientY - cy;
        const l = Math.hypot(dx, dy);
        if (l > R) { dx = dx / l * R; dy = dy / l * R; }
        this.stick.x = dx / R; this.stick.y = dy / R;
        knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
      }
      e.preventDefault();
    }, { passive: false });
    const end = (e: TouchEvent) => {
      for (const t of Array.from(e.changedTouches)) {
        if (t.identifier !== id) continue;
        id = null; this.stick.active = false; this.stick.x = 0; this.stick.y = 0;
        knob.classList.remove('on'); knob.style.transform = 'translate(-50%,-50%)';
      }
    };
    zone.addEventListener('touchend', end);
    zone.addEventListener('touchcancel', end);
    const dashBtn = document.getElementById('touch-dash')!;
    dashBtn.addEventListener('touchstart', (e) => { this.trigger('dash'); e.preventDefault(); }, { passive: false });
    const useBtn = document.getElementById('touch-use')!;
    useBtn.addEventListener('touchstart', (e) => { this.trigger('use'); e.preventDefault(); }, { passive: false });
    const pauseBtn = document.getElementById('touch-pause')!;
    pauseBtn.addEventListener('touchstart', (e) => { this.trigger('pause'); e.preventDefault(); }, { passive: false });
  }
}

export const input = new Input();
