import Phaser from 'phaser';

export class Pickup extends Phaser.Physics.Arcade.Sprite {
  kind: 'mat' | 'heart';
  value: number;

  constructor(scene: Phaser.Scene, x: number, y: number, kind: 'mat' | 'heart', value: number) {
    super(scene, x, y, kind === 'mat' ? 'material' : 'heart');
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.kind = kind;
    this.value = value;
    this.setDepth(6);
  }
}