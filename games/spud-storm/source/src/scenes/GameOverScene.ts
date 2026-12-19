import Phaser from 'phaser';
import { FONT, WAVES_TO_WIN, formatTime, WORLD } from '../config';
import type { GameScene } from './GameScene';

export class GameOverScene extends Phaser.Scene {
  private victory = false;

  constructor() {
    super('GameOver');
  }

  init(data: { victory?: boolean }): void {
    this.victory = data.victory ?? false;
  }

  create(): void {
    const gs = this.scene.get('Game') as GameScene;
    const { width: W, height: H } = WORLD;

    this.add.rectangle(0, 0, W, H, 0x05060c, 0.86).setOrigin(0);

    this.add.text(W / 2, 150, this.victory ? '🏆 VICTORY! 🏆' : '💀 YOU GOT MASHERED!', {
      fontFamily: FONT, fontSize: '52px',
      color: this.victory ? '#ffe066' : '#ff5964',
      fontStyle: 'bold', stroke: '#000000', strokeThickness: 8
    }).setOrigin(0.5);

    this.add.text(W / 2, 214, this.victory
      ? `You survived all ${WAVES_TO_WIN} waves of the spud apocalypse!`
      : `The horde got you on wave ${gs.wave}.`, {
      fontFamily: FONT, fontSize: '17px', color: '#cfd6ff'
    }).setOrigin(0.5);

    const lines = [
      `Waves survived:   ${this.victory ? WAVES_TO_WIN : gs.wave}`,
      `Enemies mashed:   ${gs.kills}`,
      `Level reached:    ${gs.level}`,
      `Materials earned: ${gs.totalMat}`,
      `Time:             ${formatTime(gs.runTime)}`
    ];
    lines.forEach((line, i) => {
      this.add.text(W / 2, 290 + i * 34, line, {
        fontFamily: FONT, fontSize: '18px', color: '#ffffff'
      }).setOrigin(0.5);
    });

    const prompt = this.add.text(W / 2, H - 110, 'Press  R  or click to play again', {
      fontFamily: FONT, fontSize: '20px', color: '#ffd166', fontStyle: 'bold'
    }).setOrigin(0.5);
    this.tweens.add({ targets: prompt, alpha: 0.4, duration: 600, yoyo: true, repeat: -1 });

    const zone = this.add.rectangle(0, 0, W, H, 0x000000, 0).setOrigin(0).setInteractive();
    zone.on('pointerdown', () => this.restart());
    this.input.keyboard!.on('keydown-R', () => this.restart());
  }

  private restart(): void {
    this.scene.stop('Draft');
    this.scene.stop('Shop');
    this.scene.start('Game');
  }
}