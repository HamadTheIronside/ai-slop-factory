import Phaser from 'phaser';
import { BALANCE, FONT, WORLD } from '../config';
import { buildDraft, cardColor, cardDesc, cardIcon, cardTitle, type DraftCard } from '../systems/offers';
import type { GameScene } from './GameScene';

const CARD_W = 250;
const CARD_H = 320;
const GAP = 22;

export class DraftScene extends Phaser.Scene {
  private pending = 1;
  private cards: DraftCard[] = [];

  constructor() {
    super('Draft');
  }

  init(data: { pending?: number }): void {
    this.pending = data.pending ?? 1;
    this.cards = [];
  }

  create(): void {
    const gs = this.scene.get('Game') as GameScene;
    const { width: W, height: H } = WORLD;
    this.cards = buildDraft(gs.stacks, gs.weapons, 4);

    this.add.rectangle(0, 0, W, H, 0x05060c, 0.82).setOrigin(0);

    this.add.text(W / 2, 74, '⭐ LEVEL UP! ⭐', {
      fontFamily: FONT, fontSize: '40px', color: '#ffe066', fontStyle: 'bold',
      stroke: '#000000', strokeThickness: 6
    }).setOrigin(0.5);

    this.add.text(W / 2, 122, this.pending > 1
      ? `Choose an upgrade — ${this.pending} picks remaining`
      : 'Choose an upgrade', {
      fontFamily: FONT, fontSize: '16px', color: '#cfd6ff'
    }).setOrigin(0.5);

    const totalW = 4 * CARD_W + 3 * GAP;
    const startX = (W - totalW) / 2 + CARD_W / 2;
    const cy = H / 2 + 40;

    this.cards.forEach((card, i) => {
      this.makeCard(startX + i * (CARD_W + GAP), cy, card, i + 1, gs);
    });

    (['ONE', 'TWO', 'THREE', 'FOUR'] as const).forEach((k, i) => {
      this.input.keyboard!.on(`keydown-${k}`, () => this.choose(i));
    });
  }

  private makeCard(cx: number, cy: number, card: DraftCard, hotkey: number, gs: GameScene): void {
    const color = cardColor(card);
    const y = cy - CARD_H / 2;

    const bg = this.add.rectangle(cx, cy, CARD_W, CARD_H, 0x171b2c, 1)
      .setStrokeStyle(3, color, 0.9);
    bg.setInteractive({ useHandCursor: true });

    const head = this.add.rectangle(cx, y + 46, CARD_W - 24, 76, color, 0.16);

    this.add.text(cx, y + 46, cardIcon(card), { fontSize: '44px' }).setOrigin(0.5);

    this.add.text(cx, y + 108, cardTitle(card), {
      fontFamily: FONT, fontSize: '17px', color: '#ffffff', fontStyle: 'bold',
      align: 'center', wordWrap: { width: CARD_W - 24 }
    }).setOrigin(0.5, 0);

    this.add.text(cx, y + 168, cardDesc(card), {
      fontFamily: FONT, fontSize: '13px', color: '#aab2d8', align: 'center',
      wordWrap: { width: CARD_W - 30 }, lineSpacing: 5
    }).setOrigin(0.5, 0);

    // show the value the player has right now, so picks visibly "increase something"
    let nowLine: string | null = null;
    if (card.kind === 'stat' && card.up.fmt) {
      nowLine = `now: ${card.up.fmt(gs.stats)}`;
    } else if (card.kind === 'weaponLevel') {
      const w = gs.weapons.find((x) => x.def.id === card.weaponId);
      if (w) nowLine = `now: Lv${w.level} → Lv${Math.min(BALANCE.maxWeaponLevel, w.level + 1)}`;
    } else if (card.kind === 'newWeapon') {
      nowLine = `weapon slot ${gs.weapons.length + 1} of ${BALANCE.weaponSlots}`;
    }
    if (nowLine) {
      this.add.text(cx, y + CARD_H - 52, nowLine, {
        fontFamily: FONT, fontSize: '12px', color: '#7bf07b', fontStyle: 'bold'
      }).setOrigin(0.5);
    }

    this.add.text(cx, y + CARD_H - 26, `press [${hotkey}]`, {
      fontFamily: FONT, fontSize: '12px', color: '#68709c'
    }).setOrigin(0.5);

    bg.on('pointerover', () => {
      bg.setFillStyle(0x232a44, 1);
      bg.setScale(1.03);
      head.setScale(1.03);
    });
    bg.on('pointerout', () => {
      bg.setFillStyle(0x171b2c, 1);
      bg.setScale(1);
      head.setScale(1);
    });
    bg.on('pointerdown', () => this.choose(this.cards.indexOf(card)));
  }

  private choose(index: number): void {
    const card = this.cards[index];
    if (!card) return;
    const gs = this.scene.get('Game') as GameScene;
    gs.applyDraft(card);

    if (gs.pendingDrafts > 0) {
      this.pending = gs.pendingDrafts;
      this.scene.restart({ pending: gs.pendingDrafts });
    } else {
      this.scene.stop();
      gs.openShop();
    }
  }
}