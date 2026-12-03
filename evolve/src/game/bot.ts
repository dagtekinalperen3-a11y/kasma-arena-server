import { input } from '../engine/input';
import type { RunScene } from './run';

// Otomatik pilot: denge testleri ve tanıtım videosu kayıtları için.
// Basit ama makul: yakındaki yaratıklardan uzaklaşır, öz toplar,
// arenanın ortasına yakın kalır, sıkışınca atılır.

let circleDir = 1, switchT = 0, wander = 0;

export function botThink(run: RunScene, dt: number) {
  const pl = run.player;
  let fx = 0, fz = 0;
  let nearest = 99;
  for (const e of run.enemies.list) {
    if (!e.alive) continue;
    const dx = pl.x - e.x, dz = pl.z - e.z, d = Math.hypot(dx, dz) || 0.01;
    if (d < nearest) nearest = d;
    const reach = (window as any).__botBrave ? 4.5 : 8;
    if (d > reach) continue;
    const w = (e.boss ? (pl.def.id === 'tosun' || pl.def.id === 'sis' ? 0.6 : 3.5) : 1) * (e.kind === 'patlayan' && e.state === 1 ? 4 : 1) / (d * d);
    fx += dx / d * w; fz += dz / d * w;
  }
  for (const p of run.proj.list) {
    if (!p.hostile) continue;
    const dx = pl.x - p.x, dz = pl.z - p.z, d = Math.hypot(dx, dz) || 0.01;
    if (d < 3) { fx += dx / d * 0.6 / d; fz += dz / d * 0.6 / d; }
  }
  for (const z of run.zones) {
    if (!z.hostile) continue;
    const dx = pl.x - z.x, dz = pl.z - z.z, d = Math.hypot(dx, dz) || 0.01;
    if (d < z.r + 1.2) { fx += dx / d * 1.2; fz += dz / d * 1.2; }
  }
  // kaçış yönüne dik bileşen: daire çizerek kalabalığı topla (oyuncuların yaptığı gibi)
  const fl = Math.hypot(fx, fz);
  let mx = 0, mz = 0;
  if (fl > 0.001) {
    mx = fx / fl + (-fz / fl) * 0.9 * circleDir;
    mz = fz / fl + (fx / fl) * 0.9 * circleDir;
  }
  // öz ve nar
  let best: { x: number; z: number } | null = null, bd = 7;
  for (const p of run.pickups.list) {
    if (p.kind === 'nar' && pl.hp > pl.maxHp * 0.6) continue;
    const d = Math.hypot(p.x - pl.x, p.z - pl.z);
    const want = p.kind === 'sandik' || p.kind === 'nar' ? d * 0.4 : d;
    if (want < bd) { bd = want; best = p; }
  }
  if (best && nearest > 2.2) { const d = Math.hypot(best.x - pl.x, best.z - pl.z) || 1; mx += (best.x - pl.x) / d * 0.8; mz += (best.z - pl.z) / d * 0.8; }
  // yakın dövüşçüler patrona sokulur
  const melee = pl.def.id === 'tosun' || pl.def.id === 'sis';
  if (melee && run.boss && run.boss.e.alive) {
    const b = run.boss.e, d = Math.hypot(b.x - pl.x, b.z - pl.z) || 1;
    if (d > b.r + 1.8) { mx += (b.x - pl.x) / d * 1.6; mz += (b.z - pl.z) / d * 1.6; }
  }
  // merkeze çekim
  const r = Math.hypot(pl.x, pl.z), R = run.arena.radius;
  if (r > R - 7) { mx -= pl.x / r * (r - (R - 7)) * 0.5; mz -= pl.z / r * (r - (R - 7)) * 0.5; }
  if (fl < 0.001 && !best) { wander += dt * 0.6; mx = Math.cos(wander); mz = Math.sin(wander); }
  switchT -= dt;
  if (switchT <= 0) { switchT = 6 + Math.random() * 6; if (Math.random() < 0.35) circleDir *= -1; }
  const l = Math.hypot(mx, mz) || 1;
  input.bot = { x: mx / l, y: mz / l, dash: nearest < 1.3 || (pl.hp < pl.maxHp * 0.35 && nearest < 2.5) };
}

/** Kart seçimi: yeni mutasyon > evrim > imza > beden. */
export function botPick(cards: { id: string; isNew?: boolean; evo?: boolean; tag: string }[]): number {
  let bi = 0, bs = -1;
  cards.forEach((c, i) => {
    let s = Math.random();
    if (c.evo) s += 5;
    else if (c.isNew && !c.tag.includes('yerine')) s += 4;
    else if (c.id === 'sig') s += 3.5;
    else if (c.tag.startsWith('MUTASYON')) s += 3;
    else if (c.tag.includes('yerine')) s -= 2;
    else s += 1.5;
    if (s > bs) { bs = s; bi = i; }
  });
  return bi;
}
