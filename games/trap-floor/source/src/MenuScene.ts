import Phaser from 'phaser';
import { makeTextures } from './textures';

const VIEW_W = 960;
const VIEW_H = 540;

export class MenuScene extends Phaser.Scene {
  constructor() {
    super('menu');
  }

  create(): void {
    makeTextures(this);
    this.cameras.main.setBackgroundColor('#0d0f16');
    this.cameras.main.fadeIn(350, 13, 15, 22);

    const cx = VIEW_W / 2;

    // decorative spike border along the bottom
    for (let x = 0; x < VIEW_W; x += 16) {
      this.add.image(x + 8, VIEW_H - 12, 'spike').setDepth(1);
    }

    // title
    const title = this.add
      .text(cx, 118, 'TRAP FLOOR', {
        fontSize: '58px',
        color: '#e8ecf7',
        fontFamily: 'monospace',
        fontStyle: 'bold'
      })
      .setOrigin(0.5)
      .setDepth(2);
    title.setScale(0.86);
    title.setAlpha(0);
    this.tweens.add({ targets: title, scale: 1, alpha: 1, duration: 450, ease: 'Back.out' });

    // mascot: the little horned guy, idling on a platform above the spikes
    this.add.rectangle(cx, 262, 150, 14, 0x39415a).setStrokeStyle(2, 0x232838).setDepth(2);
    this.add.rectangle(cx, 256, 144, 4, 0x8fa3c7).setDepth(2);
    const mascot = this.add.image(cx, 214, 'player').setScale(2.5).setDepth(3);
    this.tweens.add({ targets: mascot, y: 208, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.inOut' });

    // subtitle
    this.add
      .text(cx, 312, 'the floor is lying to you.', {
        fontSize: '17px',
        color: '#8b93a8',
        fontFamily: 'monospace'
      })
      .setOrigin(0.5)
      .setDepth(2);

    // play button
    this.makeButton(cx, 392, 'PLAY', () => this.scene.start('levels'));

    // controls hint
    const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    this.add
      .text(
        cx,
        468,
        isTouch ? 'tap ◀ ▶ to move — JUMP to hop' : 'arrows / WASD to move · space to jump · esc for menu',
        { fontSize: '14px', color: '#8b93a8', fontFamily: 'monospace' }
      )
      .setOrigin(0.5)
      .setDepth(2);
  }

  private makeButton(x: number, y: number, label: string, onClick: () => void): Phaser.GameObjects.Container {
    const w = 230;
    const h = 66;
    const bg = this.add.rectangle(0, 0, w, h, 0x39415a).setStrokeStyle(3, 0x8fa3c7);
    const txt = this.add
      .text(0, 0, label, {
        fontSize: '30px',
        color: '#e8ecf7',
        fontFamily: 'monospace',
        fontStyle: 'bold'
      })
      .setOrigin(0.5);
    const container = this.add.container(x, y, [bg, txt]).setDepth(4);
    container.setSize(w, h);
    container.setInteractive({ useHandCursor: true });
    container.on('pointerover', () => bg.setFillStyle(0x4a5578));
    container.on('pointerout', () => bg.setFillStyle(0x39415a));
    container.on('pointerdown', onClick);
    // gentle pulse to draw the eye
    this.tweens.add({
      targets: container,
      scaleX: 1.05,
      scaleY: 1.05,
      duration: 850,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.inOut'
    });
    return container;
  }
}