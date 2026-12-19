import Phaser from 'phaser';
import { FONT, WAVES_TO_WIN, WORLD } from '../config';

export class MenuScene extends Phaser.Scene {
  constructor() {
    super('Menu');
  }

  create(): void {
    const { width: W, height: H } = WORLD;

    this.add.tileSprite(W / 2, H / 2, W, H, 'tile');
    const border = this.add.graphics();
    border.lineStyle(6, 0x3a4160, 1);
    border.strokeRect(3, 3, W - 6, H - 6);

    const spud = this.add.image(W / 2, 190, 'player').setScale(3.2);
    this.tweens.add({
      targets: spud, y: 178, angle: { from: -4, to: 4 },
      duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut'
    });

    this.add.text(W / 2, 320, 'SPUD STORM', {
      fontFamily: FONT, fontSize: '64px', color: '#ffd166', fontStyle: 'bold',
      stroke: '#000000', strokeThickness: 10
    }).setOrigin(0.5);

    this.add.text(W / 2, 372, `a Brotato-like arena survivor — survive ${WAVES_TO_WIN} waves`, {
      fontFamily: FONT, fontSize: '17px', color: '#cfd6ff'
    }).setOrigin(0.5);

    const howto = [
      '🕹️  Move with WASD or arrow keys — your weapons fire on their own',
      '🟩  Collect materials from kills: they are XP *and* money',
      '⭐  Level up to draft upgrades between waves',
      '🛒  Spend materials in the shop: new weapons, stat boosts',
      '👑  A boss crashes every 5th wave. Wave 20 decides everything.'
    ];
    howto.forEach((line, i) => {
      this.add.text(W / 2, 440 + i * 30, line, {
        fontFamily: FONT, fontSize: '15px', color: '#aab2d8'
      }).setOrigin(0.5);
    });

    const start = this.add.text(W / 2, H - 70, 'Press  ENTER  or click to start', {
      fontFamily: FONT, fontSize: '22px', color: '#7bf07b', fontStyle: 'bold'
    }).setOrigin(0.5);
    this.tweens.add({ targets: start, alpha: 0.35, duration: 550, yoyo: true, repeat: -1 });

    const zone = this.add.rectangle(0, 0, W, H, 0x000000, 0).setOrigin(0).setInteractive();
    zone.on('pointerdown', () => this.begin());
    this.input.keyboard!.on('keydown-ENTER', () => this.begin());
    this.input.keyboard!.on('keydown-SPACE', () => this.begin());
  }

  private begin(): void {
    this.scene.start('Game');
  }
}