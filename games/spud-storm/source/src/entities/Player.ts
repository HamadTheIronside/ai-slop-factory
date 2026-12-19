import Phaser from 'phaser';
import { BALANCE } from '../config';
import type { Stats, WeaponInstance } from '../types';

export class Player extends Phaser.Physics.Arcade.Sprite {
  stats: Stats;
  weapons: WeaponInstance[] = [];
  invuln = 0;
  swayT = 0;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, 'player');
    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.stats = {
      maxHp: BALANCE.playerHp,
      hp: BALANCE.playerHp,
      damagePct: 0,
      atkSpeedPct: 0,
      critChance: 0.05,
      armor: 0,
      dodge: 0,
      regen: 0,
      speedPct: 0,
      pickup: BALANCE.pickupRange,
      lifesteal: 0
    };

    const r = 13;
    (this.body as Phaser.Physics.Arcade.Body).setCircle(r, (this.width - 2 * r) / 2, (this.height - 2 * r) / 2);
    this.setDepth(10);
  }

  get moveSpeed(): number {
    return BALANCE.playerSpeed * (1 + this.stats.speedPct);
  }

  heal(amount: number): number {
    const before = this.stats.hp;
    this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + amount);
    return this.stats.hp - before;
  }
}