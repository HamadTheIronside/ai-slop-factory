// Shared type definitions.
export interface Stats {
  maxHp: number;
  hp: number;
  damagePct: number; // additive bonus, 0.12 = +12%
  atkSpeedPct: number;
  critChance: number; // 0..1
  armor: number; // flat damage reduction
  dodge: number; // 0..1
  regen: number; // hp per second
  speedPct: number;
  pickup: number; // magnet radius in px
  lifesteal: number; // 0..1 of damage dealt
}

export interface WeaponDef {
  id: string;
  name: string;
  icon: string;
  desc: string;
  damage: number;
  cooldown: number; // seconds between shots
  speed: number; // projectile px/s
  count: number; // projectiles per shot
  spread: number; // total cone in degrees
  pierce: number; // extra enemies a projectile passes through
  range: number; // px
  color: number;
}

export interface WeaponInstance {
  def: WeaponDef;
  level: number;
  cd: number; // seconds until next shot
  interval: number; // current seconds per shot (attack speed applied)
}

export interface EnemyDef {
  id: string;
  texture: string;
  hp: number;
  speed: number;
  damage: number;
  radius: number;
  behavior: 'chase' | 'ranged' | 'boss';
}

export type Phase = 'intro' | 'wave' | 'intermission' | 'dead' | 'victory';