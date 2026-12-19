import type { EnemyDef } from '../types';

export const ENEMIES: Record<string, EnemyDef> = {
  swarmer: { id: 'swarmer', texture: 'e_swarmer', hp: 14, speed: 92, damage: 2, radius: 11, behavior: 'chase' },
  runner: { id: 'runner', texture: 'e_runner', hp: 9, speed: 158, damage: 2, radius: 9, behavior: 'chase' },
  brute: { id: 'brute', texture: 'e_brute', hp: 64, speed: 46, damage: 5, radius: 17, behavior: 'chase' },
  spitter: { id: 'spitter', texture: 'e_spitter', hp: 22, speed: 56, damage: 3, radius: 12, behavior: 'ranged' },
  boss: { id: 'boss', texture: 'e_boss', hp: 520, speed: 40, damage: 8, radius: 34, behavior: 'boss' }
};

// Which enemies may appear on a given wave, and how often.
export function spawnWeights(wave: number): { id: string; weight: number }[] {
  const list: { id: string; weight: number }[] = [{ id: 'swarmer', weight: 10 }];
  if (wave >= 2) list.push({ id: 'runner', weight: 6 });
  if (wave >= 3) list.push({ id: 'brute', weight: 3 + wave * 0.35 });
  if (wave >= 4) list.push({ id: 'spitter', weight: 4 + wave * 0.2 });
  return list;
}