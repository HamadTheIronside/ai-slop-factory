import Phaser from 'phaser';

export class Bullet extends Phaser.Physics.Arcade.Sprite {
  team: 'player' | 'enemy';
  damage: number;
  pierce: number;
  life: number;
  crit: boolean;
  hitUids = new Set<number>();

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    texture: string,
    team: 'player' | 'enemy',
    damage: number,
    speed: number,
    angle: number,
    pierce: number,
    life: number,
    crit = false,
    tint = 0xffffff
  ) {
    super(scene, x, y, texture);
    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.team = team;
    this.damage = damage;
    this.pierce = pierce;
    this.life = life;
    this.crit = crit;

    this.setRotation(angle);
    this.setVelocity(Math.cos(angle) * speed, Math.sin(angle) * speed);
    this.setDepth(9);
    if (tint !== 0xffffff) this.setTint(tint);
  }
}