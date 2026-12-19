import Phaser from 'phaser';
import type { EnemyDef } from '../types';

let nextUid = 1;

export class Enemy extends Phaser.Physics.Arcade.Sprite {
  readonly uid = nextUid++;
  def: EnemyDef;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;

  knockX = 0;
  knockY = 0;
  hitFlash = 0;
  shootCd: number;
  windup = false;
  strafeDir = Math.random() < 0.5 ? -1 : 1;
  spawnCd = 5;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    def: EnemyDef,
    hpMul: number,
    dmgMul: number,
    spdMul: number
  ) {
    super(scene, x, y, def.texture);
    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.def = def;
    this.maxHp = Math.max(1, Math.round(def.hp * hpMul));
    this.hp = this.maxHp;
    this.speed = def.speed * spdMul;
    this.damage = def.damage * dmgMul;
    this.shootCd = 1.4 + Math.random() * 1.6;

    const r = def.radius;
    (this.body as Phaser.Physics.Arcade.Body).setCircle(r, (this.width - 2 * r) / 2, (this.height - 2 * r) / 2);
    this.setDepth(8);
  }

  /** Apply damage + hit flash. Returns true if still alive. */
  hurt(dmg: number): boolean {
    this.hp -= dmg;
    this.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    this.hitFlash = 0.07;
    return this.hp > 0;
  }
}