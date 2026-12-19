import type { WeaponDef } from '../types';

export const WEAPONS: WeaponDef[] = [
  {
    id: 'pea', name: 'Pea Shooter', icon: '🌱',
    desc: 'Reliable single shots at nearby foes.',
    damage: 8, cooldown: 0.65, speed: 460, count: 1, spread: 0, pierce: 0, range: 650,
    color: 0x9ee657
  },
  {
    id: 'smg', name: 'Parametric', icon: '🔫',
    desc: 'Sprays a fast hail of lead.',
    damage: 4, cooldown: 0.16, speed: 520, count: 1, spread: 16, pierce: 0, range: 520,
    color: 0xffd166
  },
  {
    id: 'shotgun', name: 'Breacher', icon: '💥',
    desc: 'Five-pellet close-range burst.',
    damage: 5, cooldown: 1.05, speed: 440, count: 5, spread: 36, pierce: 0, range: 380,
    color: 0xef476f
  },
  {
    id: 'sniper', name: 'Railgun', icon: '🎯',
    desc: 'Slow, huge damage, pierces everything.',
    damage: 22, cooldown: 1.35, speed: 760, count: 1, spread: 0, pierce: 3, range: 900,
    color: 0x4cc9f0
  },
  {
    id: 'laser', name: 'Zapper', icon: '⚡',
    desc: 'Rapid tiny bolts that pierce once.',
    damage: 3, cooldown: 0.11, speed: 640, count: 1, spread: 8, pierce: 1, range: 480,
    color: 0xc77dff
  }
];

export const weaponById = (id: string): WeaponDef => {
  const w = WEAPONS.find((x) => x.id === id);
  if (!w) throw new Error(`unknown weapon ${id}`);
  return w;
};