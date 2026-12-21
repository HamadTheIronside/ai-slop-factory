import Phaser from 'phaser';
import {
  BOARD_H,
  BOARD_W,
  BOARD_X,
  BOARD_Y,
  CELL,
  COLS,
  FONT,
  INK,
  INK_HEX,
  LCD,
  LCD_HEX,
  LIGHT,
  MID,
  MID_HEX,
  ROWS,
  SPEEDS,
  SPEED_ORDER,
  VIEW_H,
  VIEW_W,
  cycleSpeed,
  type SpeedId
} from './constants';
import { SnakeGame, type Direction, type StepResult } from './logic';
import { loadHighScore, loadMuted, loadSpeed, saveHighScore, saveMuted, saveSpeed } from './storage';
import { Synth } from './synth';
import { makeTextures } from './textures';

type GameStatus = 'title' | 'playing' | 'paused' | 'dying' | 'gameover';

interface TextOptions {
  originX?: number;
  originY?: number;
  letterSpacing?: number;
  alpha?: number;
  bold?: boolean;
}

interface SpeedBox {
  id: SpeedId;
  container: Phaser.GameObjects.Container;
  graphics: Phaser.GameObjects.Graphics;
  label: Phaser.GameObjects.Text;
}

interface PadButtonConfig {
  x: number;
  y: number;
  w: number;
  h: number;
  radius?: number;
  circle?: boolean;
  icon?: string;
  label?: string;
  labelSize?: number;
  labelColor?: string;
  onPress: () => void;
}

const INK_STR = INK;
const LCD_STR = LCD;

function formatScore(score: number, digits = 4): string {
  const n = Math.max(0, Math.floor(score));
  return n.toString().padStart(digits, '0');
}

export class SnakeScene extends Phaser.Scene {
  private readonly logic = new SnakeGame();

  private bgG!: Phaser.GameObjects.Graphics;
  private stage!: Phaser.GameObjects.Container;
  private stageScale = 1;

  private snakeG!: Phaser.GameObjects.Graphics;
  private foodImage!: Phaser.GameObjects.Image;
  private fxLayer!: Phaser.GameObjects.Container;
  private boardZone!: Phaser.GameObjects.Zone;

  private titleLayer!: Phaser.GameObjects.Container;
  private pauseLayer!: Phaser.GameObjects.Container;
  private overLayer!: Phaser.GameObjects.Container;

  private scoreText!: Phaser.GameObjects.Text;
  private highText!: Phaser.GameObjects.Text;
  private levelText!: Phaser.GameObjects.Text;
  private footerText!: Phaser.GameObjects.Text;

  private titleHighText!: Phaser.GameObjects.Text;
  private titleBlurbText!: Phaser.GameObjects.Text;
  private titlePromptText!: Phaser.GameObjects.Text;
  private speedBoxes: SpeedBox[] = [];

  private pauseScoreText!: Phaser.GameObjects.Text;
  private overTitleText!: Phaser.GameObjects.Text;
  private overScoreText!: Phaser.GameObjects.Text;
  private overHighText!: Phaser.GameObjects.Text;
  private overNewText!: Phaser.GameObjects.Text;

  private softLeftBtn!: Phaser.GameObjects.Container;
  private softRightBtn!: Phaser.GameObjects.Container;
  private soundBtn!: Phaser.GameObjects.Container;

  private status: GameStatus = 'title';
  private speed: SpeedId = 'classic';
  private highScore = 0;
  private tickAccumulator = 0;
  private stateChangedAt = 0;

  private muted = false;
  private synth!: Synth;

  private swipe: { id: number; x: number; y: number } | null = null;

  constructor() {
    super('snake');
  }

  create(): void {
    makeTextures(this);
    this.synth = new Synth(loadMuted());
    this.muted = this.synth.isMuted;
    this.speed = loadSpeed();
    this.highScore = loadHighScore(this.speed);
    this.status = 'title';
    this.stateChangedAt = this.time.now;
    this.swipe = null;
    this.tickAccumulator = 0;

    this.bgG = this.add.graphics().setDepth(0);
    this.stage = this.add.container(0, 0).setDepth(1);

    this.createPhone();
    this.createLcdStatic();

    // Invisible board hit area: handles swipes and taps inside the LCD board.
    this.boardZone = this.add
      .zone(BOARD_X + BOARD_W / 2, BOARD_Y + BOARD_H / 2, BOARD_W, BOARD_H)
      .setInteractive({ useHandCursor: true });
    this.stage.add(this.boardZone);
    this.boardZone.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, this.onBoardPointerDown, this);

    this.snakeG = this.add.graphics();
    this.stage.add(this.snakeG);

    this.foodImage = this.add.image(0, 0, 'food').setVisible(false);
    this.stage.add(this.foodImage);
    this.tweens.add({
      targets: this.foodImage,
      scaleX: 1.08,
      scaleY: 1.08,
      duration: 480,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.inOut'
    });

    this.fxLayer = this.add.container(0, 0);
    this.stage.add(this.fxLayer);

    this.createTitleLayer();
    this.createPauseLayer();
    this.createOverLayer();
    this.createControls();

    this.layout();

    // Input wiring
    this.input.on(Phaser.Input.Events.POINTER_DOWN, this.onAnyPointerDown, this);
    this.input.on(Phaser.Input.Events.POINTER_UP, this.onPointerUp, this);
    this.input.keyboard?.on(Phaser.Input.Keyboard.Events.ANY_KEY_DOWN, this.onKeyDown, this);
    this.input.keyboard?.addCapture('UP,DOWN,LEFT,RIGHT,SPACE,ENTER,P,M,F,W,A,S,D,R');

    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.cleanup, this);

    this.goToTitle(true);
  }

  // ---------------------------------------------------------------------------
  // Layout / background
  // ---------------------------------------------------------------------------

  private layout(): void {
    const w = Math.max(240, this.scale.width);
    const h = Math.max(320, this.scale.height);
    if (
      this.status === 'playing' &&
      window.matchMedia?.('(orientation: landscape) and (max-height: 480px) and (pointer: coarse)').matches
    ) {
      this.pauseGame();
    }
    const s = Math.min(w / VIEW_W, h / VIEW_H);
    this.stageScale = s;
    this.stage.setScale(s);
    this.stage.setPosition(Math.round((w - VIEW_W * s) / 2), Math.round((h - VIEW_H * s) / 2));

    const g = this.bgG;
    g.clear();
    g.fillStyle(0x06100b, 1);
    g.fillRect(0, 0, w, h);

    const cx = w / 2;
    const cy = h / 2;
    const maxDim = Math.max(w, h);
    g.fillStyle(0x0a1a11, 1);
    g.fillCircle(cx, cy, maxDim * 0.62);
    g.fillStyle(0x0d2417, 0.9);
    g.fillCircle(cx, cy, maxDim * 0.46);
    g.fillStyle(0x10301e, 0.72);
    g.fillCircle(cx, cy, maxDim * 0.32);

    g.fillStyle(0x2f6044, 0.22);
    let row = 0;
    for (let y = 12; y < h; y += 28, row++) {
      for (let x = row % 2 === 0 ? 12 : 26; x < w; x += 28) {
        g.fillRect(x, y, 2, 2);
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Procedural Nokia shell + keypad
  // ---------------------------------------------------------------------------

  private createPhone(): void {
    const g = this.add.graphics();
    this.stage.add(g);

    // Drop shadow, rim, body
    g.fillStyle(0x000000, 0.45);
    g.fillRoundedRect(48, 24, 400, 578, 46);
    g.fillStyle(0x090f15, 1);
    g.fillRoundedRect(40, 14, 400, 578, 46);
    g.fillStyle(0x263542, 1);
    g.fillRoundedRect(45, 19, 390, 568, 42);
    g.lineStyle(2, 0x44586b, 0.65);
    g.strokeRoundedRect(47, 21, 386, 564, 40);

    // Subtle side shine and lower shading
    g.fillStyle(0x3a4f62, 0.32);
    g.fillRoundedRect(53, 40, 6, 380, 3);
    g.fillStyle(0x0b1218, 0.35);
    g.fillRoundedRect(52, 480, 376, 98, 34);

    // Earpiece
    g.fillStyle(0x080d12, 1);
    g.fillRoundedRect(207, 31, 66, 8, 4);
    g.fillStyle(0x44586b, 0.6);
    g.fillRect(214, 34, 52, 1);

    // Screen housing and recessed LCD
    g.fillStyle(0x060b0f, 1);
    g.fillRoundedRect(58, 78, 364, 342, 24);
    g.fillStyle(0x18232e, 1);
    g.fillRoundedRect(61, 81, 358, 336, 21);
    g.lineStyle(2, 0x3b4f61, 0.85);
    g.strokeRoundedRect(61, 81, 358, 336, 21);
    g.fillStyle(0x050907, 1);
    g.fillRoundedRect(69, 89, 342, 320, 10);
    g.fillStyle(LCD_HEX, 1);
    g.fillRoundedRect(72, 92, 336, 314, 7);

    // Navigation rocker between the soft keys
    g.fillStyle(0x080d12, 1);
    g.fillRoundedRect(178, 428, 124, 36, 16);
    g.fillStyle(0x22303d, 1);
    g.fillRoundedRect(181, 430, 118, 28, 13);
    g.lineStyle(1, 0x44586b, 0.7);
    g.strokeRoundedRect(181, 430, 118, 28, 13);
    g.fillStyle(0x8ba0b4, 0.9);
    g.fillTriangle(240, 434, 235, 440, 245, 440);
    g.fillTriangle(240, 450, 235, 444, 245, 444);

    // Brand
    const brand = this.makeText('NOKIA', 15, '#a8b8c7', {
      originX: 0.5,
      originY: 0.5,
      letterSpacing: 5
    });
    brand.setPosition(240, 60);
    this.stage.add(brand);

    // Number keypad (decorative, like the real candybar phone)
    const keypad: { main: string; sub: string }[] = [
      { main: '1', sub: '' },
      { main: '2', sub: 'ABC' },
      { main: '3', sub: 'DEF' },
      { main: '4', sub: 'GHI' },
      { main: '5', sub: 'JKL' },
      { main: '6', sub: 'MNO' },
      { main: '7', sub: 'PQRS' },
      { main: '8', sub: 'TUV' },
      { main: '9', sub: 'WXYZ' },
      { main: '*', sub: '+' },
      { main: '0', sub: '_' },
      { main: '#', sub: '' }
    ];
    const colsX = [128, 240, 352];
    const rowsY = [494, 519, 544, 569];
    for (let i = 0; i < keypad.length; i++) {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const x = colsX[col];
      const y = rowsY[row];
      g.fillStyle(0x080d12, 0.9);
      g.fillRoundedRect(x - 42, y - 10 + 2, 84, 19, 9);
      g.fillStyle(0x1b2530, 1);
      g.fillRoundedRect(x - 42, y - 10, 84, 19, 9);
      g.lineStyle(1, 0x3a4a5a, 0.8);
      g.strokeRoundedRect(x - 42, y - 10, 84, 19, 9);
      const text = keypad[i].sub ? `${keypad[i].main} ${keypad[i].sub}` : keypad[i].main;
      const label = this.makeText(text, 10, '#91a2b1', { originX: 0.5, originY: 0.5, bold: true });
      label.setPosition(x, y - 1);
      this.stage.add(label);
    }

    const model = this.makeText('3310', 8, '#65788a', {
      originX: 0.5,
      originY: 0.5,
      letterSpacing: 2,
      alpha: 0.9
    });
    model.setPosition(240, 585);
    this.stage.add(model);

    // Context-sensitive soft keys
    this.softLeftBtn = this.makePadButton({
      x: 112,
      y: 445,
      w: 92,
      h: 28,
      radius: 10,
      label: 'SPEED',
      labelSize: 11,
      labelColor: '#d4dfe9',
      onPress: () => this.handleMenu()
    });
    this.softRightBtn = this.makePadButton({
      x: 368,
      y: 445,
      w: 92,
      h: 28,
      radius: 10,
      label: 'START',
      labelSize: 11,
      labelColor: '#d4dfe9',
      onPress: () => this.handlePrimary()
    });
  }

  private createLcdStatic(): void {
    const g = this.add.graphics();
    this.stage.add(g);

    // Faint grid on the playfield
    g.lineStyle(1, MID_HEX, 0.16);
    for (let x = 0; x <= COLS; x++) {
      g.lineBetween(BOARD_X + x * CELL, BOARD_Y, BOARD_X + x * CELL, BOARD_Y + BOARD_H);
    }
    for (let y = 0; y <= ROWS; y++) {
      g.lineBetween(BOARD_X, BOARD_Y + y * CELL, BOARD_X + BOARD_W, BOARD_Y + y * CELL);
    }

    // A slightly darker frame marks the lethal wall boundary.
    g.lineStyle(2, INK_HEX, 0.34);
    g.strokeRect(BOARD_X - 1, BOARD_Y - 1, BOARD_W + 2, BOARD_H + 2);

    // Subtle LCD scanlines
    g.lineStyle(1, INK_HEX, 0.035);
    for (let y = 94; y < 405; y += 3) {
      g.lineBetween(74, y, 406, y);
    }

    // HUD separator
    g.lineStyle(1, MID_HEX, 0.48);
    for (let x = 82; x < 398; x += 8) {
      g.lineBetween(x, 129, Math.min(x + 4, 398), 129);
    }

    this.scoreText = this.makeText('SCORE 0000', 14, INK_STR, { originX: 0, originY: 0.5 });
    this.scoreText.setPosition(82, 113);
    this.stage.add(this.scoreText);

    this.highText = this.makeText('HIGH 0000', 14, INK_STR, { originX: 0.5, originY: 0.5 });
    this.highText.setPosition(240, 113);
    this.stage.add(this.highText);

    this.levelText = this.makeText('LV --', 14, INK_STR, { originX: 1, originY: 0.5 });
    this.levelText.setPosition(398, 113);
    this.stage.add(this.levelText);

    this.footerText = this.makeText('ARROWS/WASD · SWIPE · P PAUSE · M SOUND', 11, INK_STR, {
      originX: 0.5,
      originY: 0.5,
      alpha: 0.85
    });
    this.footerText.setPosition(240, 384);
    this.stage.add(this.footerText);
  }

  // ---------------------------------------------------------------------------
  // Title / pause / game-over layers (all live inside the board rectangle)
  // ---------------------------------------------------------------------------

  private createTitleLayer(): void {
    const layer = this.add.container(BOARD_X, BOARD_Y);
    this.stage.add(layer);
    this.titleLayer = layer;

    const bg = this.add.rectangle(BOARD_W / 2, BOARD_H / 2, BOARD_W, BOARD_H, LCD_HEX, 1);
    layer.add(bg);

    const top = this.makeText('NOKIA CLASSIC', 10, MID, {
      originX: 0.5,
      originY: 0.5,
      letterSpacing: 2
    });
    top.setPosition(160, 12);
    layer.add(top);

    const logo = this.makeText('SNAKE', 50, INK_STR, {
      originX: 0.5,
      originY: 0.5,
      letterSpacing: 2
    });
    logo.setPosition(160, 43);
    layer.add(logo);

    // Decorative pixel snake chasing a pixel apple under the logo.
    const deco = this.add.graphics();
    deco.fillStyle(INK_HEX, 1);
    for (let i = 0; i < 7; i++) {
      const x = 108 + i * 12;
      deco.fillRoundedRect(x - 4, 77, 8, 8, 2);
    }
    const hx = 196;
    deco.fillRoundedRect(hx - 5, 75, 10, 10, 3);
    deco.fillStyle(LCD_HEX, 1);
    deco.fillRect(hx + 2, 77, 2, 2);
    deco.fillRect(hx + 2, 81, 2, 2);
    deco.fillStyle(INK_HEX, 1);
    deco.fillRect(hx + 5, 80, 4, 2);
    // apple
    deco.fillRect(235, 76, 2, 3);
    deco.fillRect(233, 79, 8, 7);
    deco.fillRect(235, 86, 4, 1);
    deco.fillStyle(LCD_HEX, 1);
    deco.fillRect(235, 80, 2, 2);
    layer.add(deco);

    this.titleHighText = this.makeText('HIGH SCORE  0000', 15, INK_STR, {
      originX: 0.5,
      originY: 0.5
    });
    this.titleHighText.setPosition(160, 103);
    layer.add(this.titleHighText);

    const speedLabel = this.makeText('SPEED', 10, MID, {
      originX: 0.5,
      originY: 0.5,
      letterSpacing: 2
    });
    speedLabel.setPosition(160, 121);
    layer.add(speedLabel);

    this.speedBoxes = [];
    SPEED_ORDER.forEach((id, index) => {
      const container = this.add.container(60 + index * 100, 143);
      const graphics = this.add.graphics();
      const label = this.makeText(SPEEDS[id].label, 12, INK_STR, {
        originX: 0.5,
        originY: 0.5
      });
      label.setPosition(0, -1);
      container.add([graphics, label]);
      container.setSize(88, 26);
      container.setInteractive({ useHandCursor: true });
      container.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => {
        this.selectSpeed(id);
      });
      container.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OVER, () => {
        container.setScale(1.05);
      });
      container.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OUT, () => {
        container.setScale(1);
      });
      layer.add(container);
      this.speedBoxes.push({ id, container, graphics, label });
    });

    this.titleBlurbText = this.makeText(SPEEDS.classic.blurb, 9, MID, {
      originX: 0.5,
      originY: 0.5,
      letterSpacing: 1
    });
    this.titleBlurbText.setPosition(160, 164);
    layer.add(this.titleBlurbText);

    this.titlePromptText = this.makeText('PRESS ENTER / OK', 14, INK_STR, {
      originX: 0.5,
      originY: 0.5
    });
    this.titlePromptText.setPosition(160, 183);
    layer.add(this.titlePromptText);
    this.tweens.add({
      targets: this.titlePromptText,
      alpha: 0.25,
      duration: 560,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.inOut'
    });

    const hint = this.makeText('TAP THE SCREEN TO PLAY', 9, MID, {
      originX: 0.5,
      originY: 0.5,
      letterSpacing: 1
    });
    hint.setPosition(160, 202);
    layer.add(hint);
  }

  private createPauseLayer(): void {
    const layer = this.add.container(BOARD_X, BOARD_Y);
    this.stage.add(layer);
    this.pauseLayer = layer;

    const bg = this.add.rectangle(BOARD_W / 2, BOARD_H / 2, BOARD_W, BOARD_H, INK_HEX, 0.9);
    layer.add(bg);

    const title = this.makeText('PAUSED', 36, LCD_STR, {
      originX: 0.5,
      originY: 0.5,
      letterSpacing: 2
    });
    title.setPosition(160, 72);
    layer.add(title);

    this.pauseScoreText = this.makeText('SCORE  0000', 15, LCD_STR, {
      originX: 0.5,
      originY: 0.5
    });
    this.pauseScoreText.setPosition(160, 108);
    layer.add(this.pauseScoreText);

    const prompt = this.makeText('OK / P TO RESUME', 14, LIGHT, {
      originX: 0.5,
      originY: 0.5
    });
    prompt.setPosition(160, 142);
    layer.add(prompt);
    this.tweens.add({
      targets: prompt,
      alpha: 0.3,
      duration: 520,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.inOut'
    });

    const hint = this.makeText('MENU RETURNS TO TITLE', 10, LCD_STR, {
      originX: 0.5,
      originY: 0.5,
      alpha: 0.85
    });
    hint.setPosition(160, 174);
    layer.add(hint);

    layer.setVisible(false);
  }

  private createOverLayer(): void {
    const layer = this.add.container(BOARD_X, BOARD_Y);
    this.stage.add(layer);
    this.overLayer = layer;

    const bg = this.add.rectangle(BOARD_W / 2, BOARD_H / 2, BOARD_W, BOARD_H, LCD_HEX, 0.94);
    layer.add(bg);

    const deco = this.add.graphics();
    deco.lineStyle(1, INK_HEX, 0.55);
    for (let x = 20; x < 300; x += 8) {
      deco.lineBetween(x, 64, Math.min(x + 4, 300), 64);
      deco.lineBetween(x, 136, Math.min(x + 4, 300), 136);
    }
    layer.add(deco);

    this.overTitleText = this.makeText('GAME OVER', 34, INK_STR, {
      originX: 0.5,
      originY: 0.5,
      letterSpacing: 1
    });
    this.overTitleText.setPosition(160, 38);
    layer.add(this.overTitleText);

    this.overScoreText = this.makeText('SCORE  0000', 20, INK_STR, {
      originX: 0.5,
      originY: 0.5
    });
    this.overScoreText.setPosition(160, 81);
    layer.add(this.overScoreText);

    this.overHighText = this.makeText('HIGH   0000', 15, INK_STR, {
      originX: 0.5,
      originY: 0.5
    });
    this.overHighText.setPosition(160, 104);
    layer.add(this.overHighText);

    this.overNewText = this.makeText('NEW HIGH SCORE!', 13, MID, {
      originX: 0.5,
      originY: 0.5
    });
    this.overNewText.setPosition(160, 124);
    layer.add(this.overNewText);
    this.tweens.add({
      targets: this.overNewText,
      alpha: 0.3,
      duration: 420,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.inOut'
    });

    const prompt = this.makeText('OK / ENTER TO RETRY', 14, INK_STR, {
      originX: 0.5,
      originY: 0.5
    });
    prompt.setPosition(160, 156);
    layer.add(prompt);
    this.tweens.add({
      targets: prompt,
      alpha: 0.3,
      duration: 520,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.inOut'
    });

    const hint = this.makeText('MENU / ESC FOR TITLE', 10, MID, {
      originX: 0.5,
      originY: 0.5
    });
    hint.setPosition(160, 180);
    layer.add(hint);

    layer.setVisible(false);
  }

  // ---------------------------------------------------------------------------
  // On-screen controls
  // ---------------------------------------------------------------------------

  private createControls(): void {
    const heading = this.makeText('— CONTROLS —', 10, '#4f735e', {
      originX: 0.5,
      originY: 0.5,
      letterSpacing: 2
    });
    heading.setPosition(240, 613);
    this.stage.add(heading);

    const pressDir = (dir: Direction) => () => this.handleDirection(dir);

    this.makePadButton({
      x: 136,
      y: 655,
      w: 74,
      h: 50,
      icon: 'arrow_up',
      onPress: pressDir('up')
    });
    this.makePadButton({
      x: 72,
      y: 712,
      w: 54,
      h: 60,
      icon: 'arrow_left',
      onPress: pressDir('left')
    });
    this.makePadButton({
      x: 136,
      y: 712,
      w: 60,
      h: 60,
      label: 'OK',
      labelSize: 11,
      labelColor: LCD_STR,
      onPress: () => this.handlePrimary()
    });
    this.makePadButton({
      x: 200,
      y: 712,
      w: 54,
      h: 60,
      icon: 'arrow_right',
      onPress: pressDir('right')
    });
    this.makePadButton({
      x: 136,
      y: 769,
      w: 74,
      h: 50,
      icon: 'arrow_down',
      onPress: pressDir('down')
    });

    // Big thumb-friendly OK button
    this.makePadButton({
      x: 360,
      y: 672,
      w: 80,
      h: 80,
      circle: true,
      label: 'OK',
      labelSize: 20,
      labelColor: LCD_STR,
      onPress: () => this.handlePrimary()
    });

    this.makePadButton({
      x: 360,
      y: 741,
      w: 92,
      h: 32,
      radius: 11,
      label: 'MENU',
      labelSize: 12,
      labelColor: '#d4dfe9',
      onPress: () => this.handleMenu()
    });

    this.soundBtn = this.makePadButton({
      x: 360,
      y: 785,
      w: 92,
      h: 32,
      radius: 11,
      label: 'SOUND ON',
      labelSize: 11,
      labelColor: '#d4dfe9',
      onPress: () => this.toggleMute()
    });

    const hint = this.makeText('SWIPE OR D-PAD TO TURN  ·  MENU TO QUIT', 10, '#6f9480', {
      originX: 0.5,
      originY: 0.5
    });
    hint.setPosition(240, 824);
    this.stage.add(hint);
  }

  private makePadButton(cfg: PadButtonConfig): Phaser.GameObjects.Container {
    const container = this.add.container(cfg.x, cfg.y);
    const g = this.add.graphics();
    const w = cfg.w;
    const h = cfg.h;

    const draw = (pressed: boolean): void => {
      g.clear();
      if (cfg.circle) {
        const r = w / 2;
        g.fillStyle(0x03070a, 0.85);
        g.fillCircle(0, 4, r);
        g.fillStyle(pressed ? 0x16232e : 0x2b3a49, 1);
        g.fillCircle(0, 0, r - 2);
        g.lineStyle(3, pressed ? LCD_HEX : 0x4a5e72, 1);
        g.strokeCircle(0, 0, r - 2);
      } else {
        const r = cfg.radius ?? 12;
        g.fillStyle(0x03070a, 0.85);
        g.fillRoundedRect(-w / 2, -h / 2 + 4, w, h, r);
        g.fillStyle(pressed ? 0x16232e : 0x2b3a49, 1);
        g.fillRoundedRect(-w / 2, -h / 2, w, h - 4, r);
        g.lineStyle(2, pressed ? LCD_HEX : 0x43576a, 1);
        g.strokeRoundedRect(-w / 2, -h / 2, w, h - 4, r);
      }
    };
    draw(false);
    container.add(g);

    if (cfg.icon) {
      const icon = this.add.image(0, cfg.circle ? 0 : -2, cfg.icon);
      container.add(icon);
    }
    if (cfg.label) {
      const text = this.makeText(cfg.label, cfg.labelSize ?? 13, cfg.labelColor ?? '#d4dfe9', {
        originX: 0.5,
        originY: 0.5
      });
      text.setPosition(0, cfg.circle ? -1 : -2);
      container.add(text);
      container.setData('label', text);
    }

    container.setSize(w + 4, h + 2);
    container.setInteractive({ useHandCursor: true });

    const release = (): void => {
      draw(false);
      container.setScale(1);
    };
    container.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => {
      this.synth.unlock();
      draw(true);
      container.setScale(0.94);
      cfg.onPress();
    });
    container.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, release);
    container.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OUT, release);

    this.stage.add(container);
    return container;
  }

  private setButtonLabel(button: Phaser.GameObjects.Container, label: string): void {
    const text = button.getData('label') as Phaser.GameObjects.Text | undefined;
    if (text) text.setText(label);
  }

  private makeText(text: string, size: number, color: string, opts: TextOptions = {}): Phaser.GameObjects.Text {
    const t = this.add.text(0, 0, text, {
      fontFamily: FONT,
      fontSize: `${size}px`,
      color,
      fontStyle: opts.bold === false ? 'normal' : 'bold'
    });
    t.setOrigin(opts.originX ?? 0, opts.originY ?? 0);
    if (opts.letterSpacing !== undefined) t.setLetterSpacing(opts.letterSpacing);
    if (opts.alpha !== undefined) t.setAlpha(opts.alpha);
    return t;
  }

  // ---------------------------------------------------------------------------
  // Game flow
  // ---------------------------------------------------------------------------

  private goToTitle(initial = false): void {
    if (this.status === 'dying' && !initial) return;
    this.status = 'title';
    this.stateChangedAt = this.time.now;
    this.swipe = null;
    this.tickAccumulator = 0;

    this.tweens.killTweensOf(this.snakeG);
    this.snakeG.setAlpha(1);
    this.snakeG.clear();
    this.fxLayer.removeAll(true);
    this.foodImage.setVisible(false);

    this.titleLayer.setVisible(true);
    this.pauseLayer.setVisible(false);
    this.overLayer.setVisible(false);

    this.highScore = loadHighScore(this.speed);
    this.refreshTitle();
    this.updateHud();
    this.updateSoftLabels();
    this.updateSoundLabel();
    if (!initial) this.synth.uiMove();
  }

  private refreshTitle(): void {
    for (const box of this.speedBoxes) {
      const selected = box.id === this.speed;
      box.graphics.clear();
      if (selected) {
        box.graphics.fillStyle(INK_HEX, 1);
        box.graphics.fillRoundedRect(-44, -13, 88, 26, 6);
        box.label.setColor(LCD_STR);
      } else {
        box.graphics.fillStyle(LCD_HEX, 1);
        box.graphics.fillRoundedRect(-44, -13, 88, 26, 6);
        box.graphics.lineStyle(2, INK_HEX, 1);
        box.graphics.strokeRoundedRect(-44, -13, 88, 26, 6);
        box.label.setColor(INK_STR);
      }
    }
    this.titleHighText.setText(`HIGH SCORE  ${formatScore(this.highScore, 4)}`);
    this.titleBlurbText.setText(SPEEDS[this.speed].blurb);
  }

  private selectSpeed(id: SpeedId): void {
    if (this.status !== 'title') return;
    if (this.speed !== id) {
      this.speed = id;
      saveSpeed(id);
    }
    this.highScore = loadHighScore(id);
    this.refreshTitle();
    this.updateHud();
    this.synth.uiMove();
  }

  private changeSpeed(step: number): void {
    if (this.status !== 'title') return;
    const next = cycleSpeed(this.speed, step);
    this.selectSpeed(next);
  }

  private startGame(): void {
    if (this.status === 'dying') return;
    this.synth.unlock();
    this.synth.start();

    this.status = 'playing';
    this.stateChangedAt = this.time.now;
    this.logic.reset(this.speed);
    this.highScore = loadHighScore(this.speed);
    this.tickAccumulator = 0;
    this.swipe = null;

    this.tweens.killTweensOf(this.snakeG);
    this.snakeG.setAlpha(1);
    this.fxLayer.removeAll(true);

    this.titleLayer.setVisible(false);
    this.pauseLayer.setVisible(false);
    this.overLayer.setVisible(false);

    this.foodImage.setVisible(true);
    this.positionFood();
    this.renderSnake();
    this.updateHud();
    this.updateSoftLabels();
  }

  private pauseGame(): void {
    if (this.status !== 'playing') return;
    this.status = 'paused';
    this.stateChangedAt = this.time.now;
    this.swipe = null;
    this.pauseScoreText.setText(`SCORE  ${formatScore(this.logic.score, 4)}`);
    this.pauseLayer.setVisible(true);
    this.updateHud();
    this.updateSoftLabels();
    this.synth.pause();
  }

  private resumeGame(): void {
    if (this.status !== 'paused') return;
    this.status = 'playing';
    this.stateChangedAt = this.time.now;
    this.swipe = null;
    this.tickAccumulator = 0;
    this.pauseLayer.setVisible(false);
    this.updateSoftLabels();
    this.synth.resume();
  }

  private beginDeath(): void {
    this.status = 'dying';
    this.stateChangedAt = this.time.now;
    this.tickAccumulator = 0;
    this.swipe = null;
    this.foodImage.setVisible(false);
    this.updateSoftLabels();
    this.synth.death();
    this.flashBoard(0.5, 2, 70);
    this.tweens.add({
      targets: this.snakeG,
      alpha: 0.15,
      duration: 85,
      yoyo: true,
      repeat: 2,
      ease: 'Sine.inOut'
    });
    this.time.delayedCall(470, () => {
      if (this.status === 'dying') this.finishGameOver(false);
    });
  }

  private finishGameOver(won: boolean): void {
    if (this.status === 'gameover') return;
    this.tweens.killTweensOf(this.snakeG);
    this.snakeG.setAlpha(1);
    this.foodImage.setVisible(false);
    this.status = 'gameover';
    this.stateChangedAt = this.time.now;
    this.swipe = null;

    const score = this.logic.score;
    const newHigh = score > this.highScore && score > 0;
    if (newHigh) {
      this.highScore = score;
      saveHighScore(this.speed, score);
      this.synth.highScore();
    }

    this.overTitleText.setText(won ? 'YOU WIN!' : 'GAME OVER');
    this.overScoreText.setText(`SCORE  ${formatScore(score, 4)}`);
    this.overHighText.setText(`HIGH   ${formatScore(this.highScore, 4)}`);
    if (newHigh) {
      this.overNewText.setText('NEW HIGH SCORE!');
      this.overNewText.setVisible(true);
    } else if (won) {
      this.overNewText.setText('BOARD CLEARED!');
      this.overNewText.setVisible(true);
    } else {
      this.overNewText.setVisible(false);
    }

    this.overLayer.setVisible(true);
    this.updateHud();
    this.updateSoftLabels();
  }

  private handlePrimary(): void {
    this.synth.unlock();
    if (this.status === 'title') {
      this.startGame();
    } else if (this.status === 'playing') {
      this.pauseGame();
    } else if (this.status === 'paused') {
      this.resumeGame();
    } else if (this.status === 'gameover' && this.time.now - this.stateChangedAt >= 120) {
      this.startGame();
    }
  }

  private handleMenu(): void {
    this.synth.unlock();
    if (this.status === 'dying') return;
    if (this.status === 'title') {
      this.changeSpeed(1);
    } else {
      this.goToTitle();
    }
  }

  private handleDirection(direction: Direction): void {
    if (this.status === 'playing') {
      this.logic.queueTurn(direction);
    } else if (this.status === 'title') {
      if (direction === 'left') this.changeSpeed(-1);
      else if (direction === 'right') this.changeSpeed(1);
    }
  }

  private toggleMute(): void {
    this.synth.unlock();
    this.muted = !this.muted;
    this.synth.setMuted(this.muted);
    saveMuted(this.muted);
    this.updateSoundLabel();
    if (!this.muted) this.synth.uiConfirm();
  }

  private toggleFullscreen(): void {
    if (this.scale.fullscreen.available) {
      this.scale.toggleFullscreen();
    }
  }

  private updateHud(): void {
    const onTitle = this.status === 'title';
    const score = onTitle ? 0 : this.logic.score;
    const high = onTitle ? this.highScore : Math.max(this.highScore, this.logic.score);
    const level = onTitle ? 0 : this.logic.level;
    this.scoreText.setText(`SCORE ${formatScore(score, 4)}`);
    this.highText.setText(`HIGH ${formatScore(high, 4)}`);
    this.levelText.setText(level > 0 ? `LV ${level.toString().padStart(2, '0')}` : 'LV --');
  }

  private updateSoftLabels(): void {
    this.setButtonLabel(this.softLeftBtn, this.status === 'title' ? 'SPEED' : 'MENU');
    let right = '...';
    if (this.status === 'title') right = 'START';
    else if (this.status === 'playing') right = 'PAUSE';
    else if (this.status === 'paused') right = 'RESUME';
    else if (this.status === 'gameover') right = 'RETRY';
    this.setButtonLabel(this.softRightBtn, right);
  }

  private updateSoundLabel(): void {
    this.setButtonLabel(this.soundBtn, this.muted ? 'SOUND OFF' : 'SOUND ON');
  }

  private onBoardTap(): void {
    if (this.status === 'title') {
      this.startGame();
    } else if (this.status === 'paused') {
      this.resumeGame();
    } else if (this.status === 'gameover' && this.time.now - this.stateChangedAt >= 120) {
      this.startGame();
    }
  }

  // ---------------------------------------------------------------------------
  // Rendering of the dynamic playfield
  // ---------------------------------------------------------------------------

  private renderSnake(): void {
    const g = this.snakeG;
    g.clear();
    const snake = this.logic.snake;
    if (snake.length === 0) return;

    const cx = (cell: { x: number; y: number }): number => BOARD_X + cell.x * CELL + CELL / 2;
    const cy = (cell: { x: number; y: number }): number => BOARD_Y + cell.y * CELL + CELL / 2;

    // First draw connectors under the blocks so the snake reads as one
    // continuous Nokia-style line with rounded corners.
    g.fillStyle(INK_HEX, 1);
    for (let i = 1; i < snake.length; i++) {
      const a = snake[i - 1];
      const b = snake[i];
      const ax = cx(a);
      const ay = cy(a);
      const bx = cx(b);
      const by = cy(b);
      if (ax === bx) {
        g.fillRect(ax - 6, Math.min(ay, by), 12, Math.abs(ay - by));
      } else {
        g.fillRect(Math.min(ax, bx), ay - 6, Math.abs(ax - bx), 12);
      }
    }

    // Body blocks, tail to neck. The tail gets a smaller cap.
    for (let i = snake.length - 1; i >= 1; i--) {
      const cell = snake[i];
      const x = BOARD_X + cell.x * CELL;
      const y = BOARD_Y + cell.y * CELL;
      const isTail = i === snake.length - 1 && snake.length > 3;
      const inset = isTail ? 3 : 2;
      const size = CELL - inset * 2;
      g.fillRoundedRect(x + inset, y + inset, size, size, isTail ? 2 : 3);
    }

    // Head, drawn last so its eyes stay readable.
    const head = snake[0];
    const hx = BOARD_X + head.x * CELL;
    const hy = BOARD_Y + head.y * CELL;
    g.fillRoundedRect(hx + 1, hy + 1, CELL - 2, CELL - 2, 4);

    g.fillStyle(LCD_HEX, 1);
    switch (this.logic.dir) {
      case 'right':
        g.fillRect(hx + 10, hy + 5, 3, 3);
        g.fillRect(hx + 10, hy + 10, 3, 3);
        g.fillStyle(INK_HEX, 1);
        g.fillRect(hx + CELL - 1, hy + 7, 4, 2);
        break;
      case 'left':
        g.fillRect(hx + 3, hy + 5, 3, 3);
        g.fillRect(hx + 3, hy + 10, 3, 3);
        g.fillStyle(INK_HEX, 1);
        g.fillRect(hx - 3, hy + 7, 4, 2);
        break;
      case 'up':
        g.fillRect(hx + 4, hy + 3, 3, 3);
        g.fillRect(hx + 9, hy + 3, 3, 3);
        g.fillStyle(INK_HEX, 1);
        g.fillRect(hx + 7, hy - 3, 2, 4);
        break;
      case 'down':
        g.fillRect(hx + 4, hy + 10, 3, 3);
        g.fillRect(hx + 9, hy + 10, 3, 3);
        g.fillStyle(INK_HEX, 1);
        g.fillRect(hx + 7, hy + CELL - 1, 2, 4);
        break;
    }
  }

  private positionFood(): void {
    const food = this.logic.food;
    if (!food) {
      this.foodImage.setVisible(false);
      return;
    }
    this.foodImage.setVisible(true);
    this.foodImage.setPosition(BOARD_X + food.x * CELL + CELL / 2, BOARD_Y + food.y * CELL + CELL / 2);
  }

  private spawnBurst(cellX: number, cellY: number): void {
    const cx = BOARD_X + cellX * CELL + CELL / 2;
    const cy = BOARD_Y + cellY * CELL + CELL / 2;
    for (let i = 0; i < 8; i++) {
      const img = this.add.image(cx, cy, 'px');
      this.fxLayer.add(img);
      const angle = Math.random() * Math.PI * 2;
      const dist = 12 + Math.random() * 16;
      this.tweens.add({
        targets: img,
        x: cx + Math.cos(angle) * dist,
        y: cy + Math.sin(angle) * dist,
        alpha: 0,
        duration: 220 + Math.random() * 140,
        ease: 'Quad.out',
        onComplete: () => img.destroy()
      });
    }
  }

  private flashBoard(alpha: number, repeat = 0, duration = 90): void {
    const flash = this.add.rectangle(
      BOARD_X + BOARD_W / 2,
      BOARD_Y + BOARD_H / 2,
      BOARD_W,
      BOARD_H,
      LCD_HEX,
      0
    );
    this.fxLayer.add(flash);
    this.tweens.add({
      targets: flash,
      alpha,
      duration,
      yoyo: true,
      repeat,
      ease: 'Sine.inOut',
      onComplete: () => flash.destroy()
    });
  }

  private pulseLevelText(): void {
    this.tweens.add({
      targets: this.levelText,
      scaleX: 1.22,
      scaleY: 1.22,
      duration: 110,
      yoyo: true,
      ease: 'Quad.out'
    });
  }

  private onStepResult(result: StepResult): void {
    this.renderSnake();
    if (result.ate) {
      const head = this.logic.snake[0];
      this.spawnBurst(head.x, head.y);
      this.positionFood();
      this.synth.eat();
      if (result.levelUp) {
        this.synth.levelUp();
        this.pulseLevelText();
        this.flashBoard(0.24);
      }
      this.updateHud();
    }
    if (result.won) {
      this.finishGameOver(true);
      return;
    }
    if (result.died) this.beginDeath();
  }

  // ---------------------------------------------------------------------------
  // Input
  // ---------------------------------------------------------------------------

  private onAnyPointerDown(): void {
    this.synth.unlock();
  }

  private onBoardPointerDown(pointer: Phaser.Input.Pointer): void {
    this.synth.unlock();
    this.swipe = { id: pointer.id, x: pointer.x, y: pointer.y };
  }

  private onPointerUp(pointer: Phaser.Input.Pointer): void {
    const start = this.swipe;
    if (!start || start.id !== pointer.id) return;
    this.swipe = null;

    const dx = pointer.x - start.x;
    const dy = pointer.y - start.y;
    const threshold = 16 * this.stageScale;

    if (Math.max(Math.abs(dx), Math.abs(dy)) >= threshold) {
      const horizontal = Math.abs(dx) >= Math.abs(dy);
      const dir: Direction = horizontal ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
      if (this.status === 'playing') {
        this.handleDirection(dir);
      } else if (this.status === 'title' && horizontal) {
        this.changeSpeed(dx < 0 ? 1 : -1);
      }
    } else {
      this.onBoardTap();
    }
  }

  private onKeyDown(event: KeyboardEvent): void {
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    this.synth.unlock();
    const code = event.code;

    if (code === 'KeyM') {
      event.preventDefault();
      this.toggleMute();
      return;
    }
    if (code === 'KeyF') {
      event.preventDefault();
      this.toggleFullscreen();
      return;
    }

    if (this.status === 'title') {
      if (code === 'ArrowLeft' || code === 'KeyA') this.changeSpeed(-1);
      else if (code === 'ArrowRight' || code === 'KeyD') this.changeSpeed(1);
      else if (code === 'Enter' || code === 'NumpadEnter' || code === 'Space') this.handlePrimary();
      return;
    }

    if (this.status === 'playing') {
      switch (code) {
        case 'ArrowUp':
        case 'KeyW':
          this.handleDirection('up');
          break;
        case 'ArrowDown':
        case 'KeyS':
          this.handleDirection('down');
          break;
        case 'ArrowLeft':
        case 'KeyA':
          this.handleDirection('left');
          break;
        case 'ArrowRight':
        case 'KeyD':
          this.handleDirection('right');
          break;
        case 'Space':
        case 'Enter':
        case 'NumpadEnter':
        case 'KeyP':
        case 'Escape':
          this.handlePrimary();
          break;
      }
      return;
    }

    if (this.status === 'paused') {
      if (code === 'Space' || code === 'Enter' || code === 'NumpadEnter' || code === 'KeyP' || code === 'Escape') {
        this.handlePrimary();
      }
      return;
    }

    if (this.status === 'gameover') {
      if (code === 'Space' || code === 'Enter' || code === 'NumpadEnter' || code === 'KeyR') {
        this.handlePrimary();
      } else if (code === 'Escape') {
        this.goToTitle();
      }
    }
  }

  private readonly onWindowBlur = (): void => {
    if (this.status === 'playing') this.pauseGame();
  };

  private readonly onVisibilityChange = (): void => {
    if (document.hidden && this.status === 'playing') this.pauseGame();
  };

  private cleanup(): void {
    this.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.input.off(Phaser.Input.Events.POINTER_DOWN, this.onAnyPointerDown, this);
    this.input.off(Phaser.Input.Events.POINTER_UP, this.onPointerUp, this);
    if (this.input.keyboard) {
      this.input.keyboard.off(Phaser.Input.Keyboard.Events.ANY_KEY_DOWN, this.onKeyDown, this);
      this.input.keyboard.clearCaptures();
    }
  }

  // ---------------------------------------------------------------------------
  // Main loop
  // ---------------------------------------------------------------------------

  update(_time: number, delta: number): void {
    if (this.status !== 'playing') return;
    this.tickAccumulator += Math.min(delta, 100);
    let guard = 0;
    while (this.tickAccumulator >= this.logic.tickMs && this.status === 'playing' && guard < 4) {
      this.tickAccumulator -= this.logic.tickMs;
      const result = this.logic.tick();
      this.onStepResult(result);
      guard++;
    }
    if (this.status === 'playing' && this.tickAccumulator > this.logic.tickMs * 2) {
      this.tickAccumulator = 0;
    }
  }
}
