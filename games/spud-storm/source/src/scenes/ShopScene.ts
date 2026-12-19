import Phaser from 'phaser';
import { FONT, WORLD } from '../config';
import { offerDesc, offerIcon, offerTitle, type ShopOffer } from '../systems/offers';
import type { GameScene } from './GameScene';

const CARD_W = 280;
const CARD_H = 330;
const GAP = 26;

interface CardRef {
  bg: Phaser.GameObjects.Rectangle;
  price: Phaser.GameObjects.Text;
}

export class ShopScene extends Phaser.Scene {
  private gs!: GameScene;
  private sold: boolean[] = [];
  private moneyText!: Phaser.GameObjects.Text;
  private cardRefs: CardRef[] = [];

  constructor() {
    super('Shop');
  }

  init(): void {
    this.sold = [];
    this.cardRefs = [];
  }

  create(): void {
    this.gs = this.scene.get('Game') as GameScene;
    const { width: W, height: H } = WORLD;

    this.add.rectangle(0, 0, W, H, 0x05060c, 0.84).setOrigin(0);

    this.add.text(W / 2, 64, `🛒 SHOP — after wave ${this.gs.wave}`, {
      fontFamily: FONT, fontSize: '36px', color: '#ffffff', fontStyle: 'bold',
      stroke: '#000000', strokeThickness: 6
    }).setOrigin(0.5);

    const loadout = this.gs.weapons.map((w) => `${w.def.icon}Lv${w.level}`).join('  ');
    this.add.text(W / 2, 106, `Loadout: ${loadout}   ·   HP ${Math.ceil(this.gs.stats.hp)}/${Math.round(this.gs.stats.maxHp)}`, {
      fontFamily: FONT, fontSize: '14px', color: '#aab2d8'
    }).setOrigin(0.5);

    if (this.gs.lastPickInfo) {
      this.add.text(W / 2, 128, `Last level-up pick:  ${this.gs.lastPickInfo}`, {
        fontFamily: FONT, fontSize: '13px', color: '#ffe066', fontStyle: 'bold'
      }).setOrigin(0.5);
    }

    this.add.image(W / 2 - 54, 158, 'material').setScale(1.3);
    this.moneyText = this.add.text(W / 2 - 40, 158, '', {
      fontFamily: FONT, fontSize: '22px', color: '#7bf07b', fontStyle: 'bold'
    }).setOrigin(0, 0.5);
    this.refreshMoney();

    const totalW = 3 * CARD_W + 2 * GAP;
    const startX = (W - totalW) / 2 + CARD_W / 2;
    const cy = H / 2 + 26;

    this.gs.shopOffers.forEach((offer, i) => {
      this.makeCard(startX + i * (CARD_W + GAP), cy, offer, i);
    });

    // next-wave button
    const btn = this.add.rectangle(W / 2, H - 64, 320, 52, 0x2e7d4f, 1)
      .setStrokeStyle(3, 0x7bf07b, 0.9);
    btn.setInteractive({ useHandCursor: true });
    const btnText = this.add.text(W / 2, H - 64, 'NEXT WAVE  ▶  [SPACE]', {
      fontFamily: FONT, fontSize: '18px', color: '#ffffff', fontStyle: 'bold'
    }).setOrigin(0.5);
    btn.on('pointerover', () => btn.setFillStyle(0x3a9b64, 1));
    btn.on('pointerout', () => btn.setFillStyle(0x2e7d4f, 1));
    btn.on('pointerdown', () => this.leave());
    void btnText;

    this.input.keyboard!.on('keydown-SPACE', () => this.leave());
    this.input.keyboard!.on('keydown-ENTER', () => this.leave());
    (['ONE', 'TWO', 'THREE'] as const).forEach((k, i) => {
      this.input.keyboard!.on(`keydown-${k}`, () => this.buy(i));
    });
  }

  private makeCard(cx: number, cy: number, offer: ShopOffer, index: number): void {
    const y = cy - CARD_H / 2;

    const bg = this.add.rectangle(cx, cy, CARD_W, CARD_H, 0x171b2c, 1)
      .setStrokeStyle(3, 0x3a4160, 1);
    bg.setInteractive({ useHandCursor: true });

    this.add.text(cx, y + 54, offerIcon(offer), { fontSize: '46px' }).setOrigin(0.5);

    this.add.text(cx, y + 116, offerTitle(offer), {
      fontFamily: FONT, fontSize: '17px', color: '#ffffff', fontStyle: 'bold',
      align: 'center', wordWrap: { width: CARD_W - 24 }
    }).setOrigin(0.5, 0);

    this.add.text(cx, y + 172, offerDesc(offer), {
      fontFamily: FONT, fontSize: '13px', color: '#aab2d8', align: 'center',
      wordWrap: { width: CARD_W - 30 }, lineSpacing: 5
    }).setOrigin(0.5, 0);

    const price = this.add.text(cx, y + CARD_H - 44, `🟩 ${offer.price}`, {
      fontFamily: FONT, fontSize: '19px', color: '#7bf07b', fontStyle: 'bold'
    }).setOrigin(0.5);

    this.add.text(cx, y + CARD_H - 18, `press [${index + 1}] to buy`, {
      fontFamily: FONT, fontSize: '11px', color: '#68709c'
    }).setOrigin(0.5);

    this.cardRefs.push({ bg, price });

    bg.on('pointerover', () => { if (!this.sold[index]) bg.setFillStyle(0x232a44, 1); });
    bg.on('pointerout', () => { if (!this.sold[index]) bg.setFillStyle(0x171b2c, 1); });
    bg.on('pointerdown', () => this.buy(index));
  }

  private refreshMoney(): void {
    this.moneyText.setText(String(this.gs.money));
    this.cardRefs.forEach((ref, i) => {
      if (this.sold[i]) return;
      const offer = this.gs.shopOffers[i];
      const afford = this.gs.money >= offer.price;
      ref.price.setColor(afford ? '#7bf07b' : '#ff5964');
    });
  }

  private buy(index: number): void {
    if (this.sold[index]) return;
    const offer = this.gs.shopOffers[index];
    const ref = this.cardRefs[index];
    if (!this.gs.applyShopOffer(offer)) {
      // can't afford — flash the price
      this.tweens.add({
        targets: ref.price, scale: 1.25, duration: 90, yoyo: true
      });
      return;
    }
    this.sold[index] = true;
    ref.bg.setStrokeStyle(3, 0x7bf07b, 0.9);
    ref.price.setText('SOLD').setColor('#68709c');
    this.refreshMoney();
  }

  private leave(): void {
    this.scene.stop();
    this.gs.nextWave();
  }
}