import type { FX } from './fx';
import type { EnemySystem, Enemy } from './enemies';
import type { Projectiles } from './projectiles';
import type { Pickups } from './pickups';
import type { Player } from './player';
import type { Arena } from '../world/arena';

export interface GroundZone {
  x: number; z: number; r: number; t: number; dur: number;
  hostile: boolean;        // true: oyuncuya zarar verir
  dps: number;             // saniye başına hasar
  slow?: number;           // 0..1 yavaşlatma
  root?: boolean;
  kind: 'burn' | 'poison' | 'vine' | 'frost' | 'lava';
  tick?: number;
  decal?: any;
}

export interface HitOpts {
  kb?: number; kx?: number; kz?: number; crit?: boolean; noCrit?: boolean; src?: string; noProc?: boolean; stun?: number; flat?: boolean;
}

export interface RunCtx {
  player: Player;
  fx: FX;
  enemies: EnemySystem;
  proj: Projectiles;
  pickups: Pickups;
  arena: Arena;
  region: number;
  time: number;
  hurtPlayer(dmg: number, fromX: number, fromZ: number): void;
  hit(e: Enemy, dmg: number, opts?: HitOpts): void;
  addZone(z: GroundZone): void;
  shake(a: number): void;
  slowmo(t: number): void;
}
