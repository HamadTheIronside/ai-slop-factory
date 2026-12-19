import Phaser from 'phaser';
import { LEVELS, type LevelDef } from './levels';
import { makeTextures } from './textures';

const VIEW_W = 960;
const VIEW_H = 540;

const CARD_W = 260;
const CARD_H = 170;
const GAP_X = 28;
const GAP_Y = 30;

export class LevelSelectScene extends Phaser.Scene {
  constructor() {
    super('levels');
  }

  create(): void {
    makeTextures(this);
    this.cameras.main.setBackgroundColor('#0d0f16');
    this.cameras.main.fadeIn(300, 13, 15, 22);

    const cx = VIEW_W / 2;

    this.add
      .text(cx, 78, 'SELECT LEVEL', {
        fontSize: '40px',
        color: '#e8ecf7',
        fontFamily: 'monospace',
        fontStyle: 'bold'
      })
      .setOrigin(0.5);

    this.add
      .text(cx, 124, 'choose your poison', {
        fontSize: '16px',
        color: '#8b93a8',
        fontFamily: 'monospace'
      })
      .setOrigin(0.5);

    // lay the level cards out in centered, wrapping rows
    const perRow = Math.max(1, Math.floor((VIEW_W - 80 + GAP_X) / (CARD_W + GAP_X)));
    const startY = 250;
    LEVELS.forEach((lvl, i) => {
      const row = Math.floor(i / perRow);
      const col = i % perRow;
      const rowCount = Math.min(perRow, LEVELS.length - row * perRow);
      const rowW = rowCount * CARD_W + (rowCount - 1) * GAP_X;
      const x = cx - rowW / 2 + CARD_W / 2 + col * (CARD_W + GAP_X);
      const y = startY + row * (CARD_H + GAP_Y);
      this.makeCard(x, y, i + 1, lvl, i);
    });

    // back to the title screen
    this.makeSmallButton(86, VIEW_H - 48, '← BACK', () => this.scene.start('menu'));

    this.add
      .text(VIEW_W - 20, VIEW_H - 48, 'pick a level to drop straight in', {
        fontSize: '13px',
        color: '#8b93a8',
        fontFamily: 'monospace'
      })
      .setOrigin(1, 0.5);
  }

  private makeCard(x: number, y: number, num: number, lvl: LevelDef, index: number): void {
    const bg = this.add.rectangle(0, 0, CARD_W, CARD_H, 0x1a1e2a).setStrokeStyle(3, 0x39415a);
    const numTxt = this.add
      .text(0, -48, String(num), {
        fontSize: '52px',
        color: '#8fa3c7',
        fontFamily: 'monospace',
        fontStyle: 'bold'
      })
      .setOrigin(0.5);
    const nameTxt = this.add
      .text(0, 14, lvl.name, {
        fontSize: '22px',
        color: '#e8ecf7',
        fontFamily: 'monospace',
        fontStyle: 'bold'
      })
      .setOrigin(0.5);
    const tagTxt = this.add
      .text(0, 50, lvl.tagline, {
        fontSize: '13px',
        color: '#8b93a8',
        fontFamily: 'monospace',
        wordWrap: { width: CARD_W - 36 },
        align: 'center'
      })
      .setOrigin(0.5);

    const container = this.add.container(x, y, [bg, numTxt, nameTxt, tagTxt]);
    container.setSize(CARD_W, CARD_H);
    container.setInteractive({ useHandCursor: true });
    container.on('pointerover', () => {
      bg.setStrokeStyle(3, 0x7bd88f);
      bg.setFillStyle(0x22283a);
      numTxt.setColor('#7bd88f');
    });
    container.on('pointerout', () => {
      bg.setStrokeStyle(3, 0x39415a);
      bg.setFillStyle(0x1a1e2a);
      numTxt.setColor('#8fa3c7');
    });
    container.on('pointerdown', () => this.scene.start('trap', { level: index, deaths: 0 }));

    // staggered drop-in
    container.setAlpha(0);
    container.y = y - 24;
    this.tweens.add({
      targets: container,
      alpha: 1,
      y: y,
      duration: 320,
      delay: index * 90,
      ease: 'Back.out'
    });
  }

  private makeSmallButton(x: number, y: number, label: string, onClick: () => void): void {
    const w = 130;
    const h = 44;
    const bg = this.add.rectangle(x, y, w, h, 0x39415a).setStrokeStyle(2, 0x8fa3c7);
    this.add
      .text(x, y, label, { fontSize: '17px', color: '#e8ecf7', fontFamily: 'monospace' })
      .setOrigin(0.5);
    const zone = this.add.zone(x, y, w, h).setInteractive({ useHandCursor: true });
    zone.on('pointerover', () => bg.setFillStyle(0x4a5578));
    zone.on('pointerout', () => bg.setFillStyle(0x39415a));
    zone.on('pointerdown', onClick);
  }
}