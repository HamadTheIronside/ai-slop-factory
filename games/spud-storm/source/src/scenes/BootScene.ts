import Phaser from 'phaser';
import { createAllTextures } from '../textures';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    createAllTextures(this);
    this.scene.start('Menu');
  }
}