import Phaser from 'phaser';
import { FONT, WORLD } from '../config';
import type { GameScene } from './GameScene';

interface Chip {
  icon: Phaser.GameObjects.Text;
  name: Phaser.GameObjects.Text;
  lvl: Phaser.GameObjects.Text;
}

const CHIP_W = 138;
const CHIP_H = 42;
const CHIP_GAP = 8;

export class HudScene extends Phaser.Scene {
  private gs!: GameScene;
  private g!: Phaser.GameObjects.Graphics;
  private hpText!: Phaser.GameObjects.Text;
  private statLine1!: Phaser.GameObjects.Text;
  private statLine2!: Phaser.GameObjects.Text;
  private lvlText!: Phaser.GameObjects.Text;
  private waveText!: Phaser.GameObjects.Text;
  private timerText!: Phaser.GameObjects.Text;
  private moneyText!: Phaser.GameObjects.Text;
  private killsText!: Phaser.GameObjects.Text;
  private bossText!: Phaser.GameObjects.Text;
  private pauseDim!: Phaser.GameObjects.Rectangle;
  private pauseTitle!: Phaser.GameObjects.Text;
  private pauseSub!: Phaser.GameObjects.Text;
  private chips: Chip[] = [];
  private chipCount = -1;

  constructor() {
    super('Hud');
  }

  create(): void {
    this.gs = this.scene.get('Game') as GameScene;
    const { width: W, height: H } = WORLD;
    this.g = this.add.graphics().setDepth(100);

    const stroke = { stroke: '#000000', strokeThickness: 3 } as Phaser.Types.GameObjects.Text.TextStyle;

    this.hpText = this.add.text(136, 24, '', { fontFamily: FONT, fontSize: '13px', color: '#ffffff', fontStyle: 'bold', ...stroke })
      .setOrigin(0.5).setDepth(101);
    this.statLine1 = this.add.text(16, 78, '', { fontFamily: FONT, fontSize: '11px', color: '#cfd6ff', ...stroke })
      .setOrigin(0, 0).setDepth(101);
    this.statLine2 = this.add.text(16, 94, '', { fontFamily: FONT, fontSize: '11px', color: '#cfd6ff', ...stroke })
      .setOrigin(0, 0).setDepth(101);
    this.lvlText = this.add.text(264, 63, '', { fontFamily: FONT, fontSize: '14px', color: '#7bf07b', fontStyle: 'bold', ...stroke })
      .setOrigin(0, 0.5).setDepth(101);

    this.waveText = this.add.text(W / 2, 14, '', { fontFamily: FONT, fontSize: '22px', color: '#ffffff', fontStyle: 'bold', ...stroke })
      .setOrigin(0.5, 0).setDepth(101);
    this.timerText = this.add.text(W / 2, 42, '', { fontFamily: FONT, fontSize: '15px', color: '#ffd166', fontStyle: 'bold', ...stroke })
      .setOrigin(0.5, 0).setDepth(101);

    this.add.image(W - 118, 26, 'material').setDepth(101);
    this.moneyText = this.add.text(W - 104, 26, '0', { fontFamily: FONT, fontSize: '19px', color: '#7bf07b', fontStyle: 'bold', ...stroke })
      .setOrigin(0, 0.5).setDepth(101);
    this.killsText = this.add.text(W - 16, 52, '', { fontFamily: FONT, fontSize: '12px', color: '#cfd6ff', ...stroke })
      .setOrigin(1, 0).setDepth(101);

    this.bossText = this.add.text(W / 2, 78, '', { fontFamily: FONT, fontSize: '13px', color: '#ff8f98', fontStyle: 'bold', ...stroke })
      .setOrigin(0.5, 0).setDepth(101).setVisible(false);

    this.add.text(W - 14, H - 12, 'WASD/arrows move · weapons fire automatically · P pause', {
      fontFamily: FONT, fontSize: '11px', color: '#8890b8'
    }).setOrigin(1, 1).setDepth(101);

    this.pauseDim = this.add.rectangle(0, 0, W, H, 0x000000, 0.6).setOrigin(0).setDepth(110).setVisible(false);
    this.pauseTitle = this.add.text(W / 2, H / 2 - 20, 'PAUSED', {
      fontFamily: FONT, fontSize: '44px', color: '#ffffff', fontStyle: 'bold'
    }).setOrigin(0.5).setDepth(111).setVisible(false);
    this.pauseSub = this.add.text(W / 2, H / 2 + 24, 'press P to resume', {
      fontFamily: FONT, fontSize: '16px', color: '#cfd6ff'
    }).setOrigin(0.5).setDepth(111).setVisible(false);
  }

  update(): void {
    const gs = this.gs;
    if (!gs || !gs.player) return;
    const { width: W } = WORLD;
    const g = this.g;
    g.clear();

    const s = gs.stats;

    // --- HP bar ---
    const hpFrac = Phaser.Math.Clamp(s.hp / s.maxHp, 0, 1);
    g.fillStyle(0x000000, 0.55);
    g.fillRoundedRect(14, 12, 244, 22, 7);
    if (hpFrac > 0) {
      g.fillStyle(hpFrac > 0.3 ? 0xff4d5a : 0xff2233, 1);
      g.fillRoundedRect(16, 14, Math.max(6, 240 * hpFrac), 18, 6);
    }
    g.lineStyle(2, 0xffffff, 0.25);
    g.strokeRoundedRect(14, 12, 244, 22, 7);
    this.hpText.setText(`${Math.ceil(s.hp)} / ${Math.round(s.maxHp)}`);

    // --- stats (all ten, so every upgrade pick is visible) ---
    const pct = (v: number) => Math.round(v * 100);
    this.statLine1.setText(
      `💪 +${pct(s.damagePct)}% dmg    ⏩ +${pct(s.atkSpeedPct)}% atk spd    ✨ ${pct(s.critChance)}% crit    👟 +${pct(s.speedPct)}% move`
    );
    this.statLine2.setText(
      `🛡️ ${s.armor} armor    💨 ${pct(s.dodge)}% dodge    🩸 ${pct(s.lifesteal)}% lifesteal    🌿 ${s.regen.toFixed(1)}/s regen    🧲 ${Math.round(s.pickup)}px`
    );

    // --- XP bar ---
    const xpFrac = Phaser.Math.Clamp(gs.xp / gs.xpNeed, 0, 1);
    g.fillStyle(0x000000, 0.55);
    g.fillRoundedRect(14, 58, 244, 12, 5);
    if (xpFrac > 0) {
      g.fillStyle(0x59d965, 1);
      g.fillRoundedRect(16, 60, Math.max(4, 240 * xpFrac), 8, 4);
    }
    this.lvlText.setText(`Lv ${gs.level}`);

    // --- wave + timer ---
    this.waveText.setText(`WAVE ${gs.wave}`);
    this.timerText.setText(`${Math.ceil(gs.waveTime)}s`);
    const tFrac = Phaser.Math.Clamp(gs.waveTime / gs.waveLen, 0, 1);
    g.fillStyle(0x000000, 0.55);
    g.fillRoundedRect(W / 2 - 112, 62, 224, 8, 4);
    g.fillStyle(tFrac < 0.25 ? 0xff5964 : 0xffd166, 1);
    g.fillRoundedRect(W / 2 - 110, 64, Math.max(2, 220 * tFrac), 4, 2);

    // --- boss bar ---
    const boss = gs.boss && gs.boss.active ? gs.boss : null;
    if (boss) {
      this.bossText.setVisible(true).setText(`👑 CHIEF SPOOD  ${Math.ceil(boss.hp)}`);
      const bw = 420;
      g.fillStyle(0x000000, 0.55);
      g.fillRoundedRect(W / 2 - bw / 2 - 2, 96, bw + 4, 14, 6);
      g.fillStyle(0xff2233, 1);
      g.fillRoundedRect(W / 2 - bw / 2, 98, Math.max(2, bw * Phaser.Math.Clamp(boss.hp / boss.maxHp, 0, 1)), 10, 5);
    } else {
      this.bossText.setVisible(false);
    }

    // --- money / kills ---
    this.moneyText.setText(String(gs.money));
    this.killsText.setText(`💀 ${gs.kills} kills`);

    // --- weapon chips ---
    this.syncChips();
    for (let i = 0; i < this.chips.length; i++) {
      const w = gs.weapons[i];
      const chip = this.chips[i];
      if (!w) continue;
      chip.lvl.setText(`Lv${w.level}`);
      const x = 14 + i * (CHIP_W + CHIP_GAP);
      const y = WORLD.height - CHIP_H - 12;
      if (w.cd > 0 && w.interval > 0) {
        const f = Phaser.Math.Clamp(w.cd / w.interval, 0, 1);
        g.fillStyle(0x000000, 0.55);
        g.fillRoundedRect(x, y, CHIP_W * f, CHIP_H, 8);
      }
    }

    // --- pause overlay ---
    const paused = gs.pausedFlag;
    this.pauseDim.setVisible(paused);
    this.pauseTitle.setVisible(paused);
    this.pauseSub.setVisible(paused);
  }

  private syncChips(): void {
    const gs = this.gs;
    if (gs.weapons.length === this.chipCount) return;
    this.chipCount = gs.weapons.length;
    for (const c of this.chips) {
      c.icon.destroy();
      c.name.destroy();
      c.lvl.destroy();
    }
    this.chips = [];
    const y = WORLD.height - CHIP_H - 12;
    gs.weapons.forEach((w, i) => {
      const x = 14 + i * (CHIP_W + CHIP_GAP);
      this.chips.push({
        icon: this.add.text(x + 8, y + CHIP_H / 2, w.def.icon, { fontSize: '18px' }).setOrigin(0, 0.5).setDepth(102),
        name: this.add.text(x + 32, y + 13, w.def.name, {
          fontFamily: FONT, fontSize: '11px', color: '#ffffff', fontStyle: 'bold'
        }).setOrigin(0, 0.5).setDepth(102),
        lvl: this.add.text(x + CHIP_W - 8, y + CHIP_H - 12, `Lv${w.level}`, {
          fontFamily: FONT, fontSize: '10px', color: '#ffd166'
        }).setOrigin(1, 0.5).setDepth(102)
      });
    });
  }
}