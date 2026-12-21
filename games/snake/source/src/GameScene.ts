import Phaser from 'phaser';
import {
  BOARD_H,
  BOARD_W,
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
  parent: Phaser.GameObjects.Container;
  onPress: () => void;
}

const INK_STR = INK;
const LCD_STR = LCD;
const CONTROL_W = 320;
const CONTROL_H = 196;

function formatScore(score: number, digits = 4): string {
  const n = Math.max(0, Math.floor(score));
  return n.toString().padStart(digits, '0');
}

export class SnakeScene extends Phaser.Scene {
  private readonly logic = new SnakeGame();

  private bgG!: Phaser.GameObjects.Graphics;
  private boardG!: Phaser.GameObjects.Graphics;
  private snakeG!: Phaser.GameObjects.Graphics;
  private foodImage!: Phaser.GameObjects.Image;
  private fxLayer!: Phaser.GameObjects.Container;
  private boardZone!: Phaser.GameObjects.Zone;

  private titleLayer!: Phaser.GameObjects.Container;
  private pauseLayer!: Phaser.GameObjects.Container;
  private overLayer!: Phaser.GameObjects.Container;
  private controlsRoot!: Phaser.GameObjects.Container;

  private scoreText!: Phaser.GameObjects.Text;
  private highText!: Phaser.GameObjects.Text;
  private levelText!: Phaser.GameObjects.Text;
  private speedText!: Phaser.GameObjects.Text;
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

  private soundBtn!: Phaser.GameObjects.Container;

  // Dynamic full-page layout, recomputed on every resize.
  private boardX = 0;
  private boardY = 0;
  private boardPxW = BOARD_W;
  private boardPxH = BOARD_H;
  private cellSize = CELL;
  private uiScale = 1;

  private foodBaseScale = 1;
  private foodTween?: Phaser.Tweens.Tween;
  private overlayTextResolution = 0;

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
    this.boardG = this.add.graphics().setDepth(1);

    // Invisible board hit area: handles swipes and taps inside the playfield.
    // It keeps the base 320 x 224 size and is scaled along with the board.
    this.boardZone = this.add
      .zone(0, 0, BOARD_W, BOARD_H)
      .setInteractive({ useHandCursor: true })
      .setDepth(2);
    this.boardZone.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, this.onBoardPointerDown, this);

    this.snakeG = this.add.graphics().setDepth(3);

    this.foodImage = this.add.image(0, 0, 'food').setVisible(false).setDepth(4);

    this.fxLayer = this.add.container(0, 0).setDepth(5);

    this.createHeader();
    this.createTitleLayer();
    this.createPauseLayer();
    this.createOverLayer();
    this.createFooter();
    this.createControls();

    // Input wiring
    this.input.on(Phaser.Input.Events.POINTER_DOWN, this.onAnyPointerDown, this);
    this.input.on(Phaser.Input.Events.POINTER_UP, this.onPointerUp, this);
    this.input.keyboard?.on(Phaser.Input.Keyboard.Events.ANY_KEY_DOWN, this.onKeyDown, this);
    this.input.keyboard?.addCapture('UP,DOWN,LEFT,RIGHT,SPACE,ENTER,P,M,F,W,A,S,D,R');

    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.cleanup, this);

    this.layout();
    this.goToTitle(true);
  }

  // ---------------------------------------------------------------------------
  // Full-page responsive layout
  // ---------------------------------------------------------------------------

  private layout(): void {
    const w = Math.max(240, this.scale.width);
    const h = Math.max(320, this.scale.height);
    const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
    const touch = coarse || navigator.maxTouchPoints > 0 || 'ontouchstart' in window;
    const showControls = touch || w < 720;
    const landscape = w > h * 1.15;

    let headerH = 44;
    let footerH = 0;
    let topPad = 10;
    let bottomPad = 8;
    let areaX = 0;
    let areaY = 0;
    let areaW = 0;
    let areaH = 0;
    let controlsRect: { x: number; y: number; w: number; h: number } | null = null;

    if (showControls && landscape) {
      // Phone/tablet in landscape: board on the left, controller pad on the right.
      headerH = Math.max(36, Math.min(56, Math.round(h * 0.11)));
      topPad = Math.max(6, Math.round(h * 0.025));
      bottomPad = Math.max(6, Math.round(h * 0.025));
      const rightW = Math.max(210, Math.min(330, Math.round(w * 0.36)));
      areaX = Math.max(8, Math.round(w * 0.018));
      areaY = topPad + headerH;
      areaW = w - rightW - areaX - 8;
      areaH = h - areaY - bottomPad;
      controlsRect = { x: w - rightW, y: areaY, w: rightW, h: areaH };
    } else if (showControls) {
      // Phone/tablet in portrait: HUD on top, board centered, controllers at the bottom.
      headerH = Math.max(36, Math.min(52, Math.round(h * 0.06)));
      topPad = Math.max(6, Math.round(h * 0.015));
      bottomPad = Math.max(6, Math.round(h * 0.015));
      const controlsH = Math.max(190, Math.min(260, Math.round(h * 0.26)));
      areaX = Math.max(8, Math.round(w * 0.025));
      areaY = topPad + headerH;
      areaW = w - areaX * 2;
      areaH = h - areaY - controlsH - bottomPad;
      controlsRect = { x: 0, y: areaY + areaH, w, h: controlsH + bottomPad };
    } else {
      // Desktop: big board, keyboard hints in the footer, no touch chrome.
      headerH = Math.max(44, Math.min(64, Math.round(h * 0.07)));
      footerH = Math.max(24, Math.min(38, Math.round(h * 0.045)));
      const padX = Math.max(16, Math.min(56, Math.round(w * 0.04)));
      topPad = Math.max(8, Math.min(24, Math.round(h * 0.02)));
      bottomPad = 8;
      areaX = padX;
      areaY = topPad + headerH;
      areaW = w - padX * 2;
      areaH = h - areaY - footerH - bottomPad;
    }

    // Pick an even, integer cell size so the grid and snake stay pixel-crisp.
    const rawCell = Math.min(areaW / COLS, areaH / ROWS);
    const cell = Math.max(12, Math.min(72, Math.floor(rawCell / 2) * 2));
    this.cellSize = cell;
    this.boardPxW = cell * COLS;
    this.boardPxH = cell * ROWS;
    this.boardX = Math.round(areaX + (areaW - this.boardPxW) / 2);
    this.boardY = Math.round(areaY + (areaH - this.boardPxH) / 2);
    this.uiScale = cell / CELL;

    const boardCx = this.boardX + this.boardPxW / 2;
    const boardCy = this.boardY + this.boardPxH / 2;

    this.drawBackground(w, h, boardCx, boardCy);
    this.drawBoardFrame();

    this.boardZone.setPosition(boardCx, boardCy);
    this.boardZone.setScale(this.uiScale);

    // HUD, centered over the board width (or over the whole top area on mobile).
    const hudSize = Math.max(12, Math.min(26, Math.round(cell * 0.45)));
    this.scoreText.setFontSize(hudSize);
    this.highText.setFontSize(hudSize);
    this.levelText.setFontSize(hudSize);
    this.speedText.setFontSize(hudSize);

    let headerCenterY: number;
    if (showControls) {
      headerCenterY = topPad + headerH / 2;
    } else {
      headerCenterY = Math.max(hudSize, this.boardY - Math.max(22, headerH * 0.62));
    }
    const headerLeft = showControls ? areaX : this.boardX;
    const headerW = showControls ? areaW : this.boardPxW;
    const columns = [0.125, 0.375, 0.625, 0.875];
    this.scoreText.setPosition(headerLeft + headerW * columns[0], headerCenterY);
    this.highText.setPosition(headerLeft + headerW * columns[1], headerCenterY);
    this.levelText.setPosition(headerLeft + headerW * columns[2], headerCenterY);
    this.speedText.setPosition(headerLeft + headerW * columns[3], headerCenterY);

    // A thin rule under the HUD.
    this.bgG.lineStyle(1, 0x2f6044, 0.55);
    this.bgG.lineBetween(headerLeft, headerCenterY + hudSize * 1.05, headerLeft + headerW, headerCenterY + hudSize * 1.05);

    // Overlays keep their 320 x 224 design space and scale with the board.
    for (const layer of [this.titleLayer, this.pauseLayer, this.overLayer]) {
      layer.setPosition(this.boardX, this.boardY);
      layer.setScale(this.uiScale);
    }
    const textRes = Math.max(1, Math.min(4, Math.round(this.uiScale)));
    if (textRes !== this.overlayTextResolution) {
      this.overlayTextResolution = textRes;
      for (const layer of [this.titleLayer, this.pauseLayer, this.overLayer]) {
        this.applyTextResolution(layer, textRes);
      }
    }

    // Footer (desktop only)
    if (!showControls) {
      const footerSize = Math.max(11, Math.min(15, Math.round(h * 0.018)));
      this.footerText.setFontSize(footerSize);
      const footerY = Math.min(
        h - bottomPad - footerSize * 0.7,
        this.boardY + this.boardPxH + Math.max(18, footerH * 0.62)
      );
      this.footerText.setPosition(boardCx, footerY);
      this.footerText.setVisible(true);
    } else {
      this.footerText.setVisible(false);
    }

    // Touch controller panel
    if (controlsRect) {
      const pad = landscape ? 8 : 10;
      const availW = controlsRect.w - pad * 2;
      const availH = controlsRect.h - pad * 2;
      const scale = Math.max(0.55, Math.min(1.6, Math.min(availW / CONTROL_W, availH / CONTROL_H)));
      const px = controlsRect.x + (controlsRect.w - CONTROL_W * scale) / 2;
      const py = controlsRect.y + (controlsRect.h - CONTROL_H * scale) / 2;
      this.controlsRoot.setPosition(Math.round(px), Math.round(py));
      this.controlsRoot.setScale(scale);
      this.controlsRoot.setVisible(true);
    } else {
      this.controlsRoot.setVisible(false);
    }

    // Re-render dynamic elements at their new size/position.
    this.fxLayer.removeAll(true);
    this.renderSnake();
    this.positionFood();
    this.foodBaseScale = (this.cellSize * 0.9) / 16;
    this.setupFoodTween();
  }

  private drawBackground(w: number, h: number, cx: number, cy: number): void {
    const g = this.bgG;
    g.clear();
    g.fillStyle(0x06100b, 1);
    g.fillRect(0, 0, w, h);

    const maxDim = Math.max(w, h);
    g.fillStyle(0x0a1a11, 1);
    g.fillCircle(cx, cy, maxDim * 0.7);
    g.fillStyle(0x0d2417, 0.9);
    g.fillCircle(cx, cy, maxDim * 0.52);
    g.fillStyle(0x10301e, 0.72);
    g.fillCircle(cx, cy, maxDim * 0.36);

    g.fillStyle(0x2f6044, 0.2);
    let row = 0;
    for (let y = 12; y < h; y += 30, row++) {
      for (let x = row % 2 === 0 ? 12 : 27; x < w; x += 30) {
        g.fillRect(x, y, 2, 2);
      }
    }
  }

  private drawBoardFrame(): void {
    const g = this.boardG;
    const { boardX, boardY, boardPxW, boardPxH, cellSize } = this;
    g.clear();

    // Drop shadow, frame, LCD screen
    g.fillStyle(0x020604, 0.55);
    g.fillRoundedRect(boardX - 2, boardY + 6, boardPxW + 4, boardPxH, 12);
    g.fillStyle(0x0a1a11, 1);
    g.fillRoundedRect(boardX - 5, boardY - 5, boardPxW + 10, boardPxH + 10, 12);
    g.lineStyle(2, 0x35684a, 0.95);
    g.strokeRoundedRect(boardX - 5, boardY - 5, boardPxW + 10, boardPxH + 10, 12);
    g.fillStyle(LCD_HEX, 1);
    g.fillRoundedRect(boardX, boardY, boardPxW, boardPxH, 6);

    // Cell grid
    g.lineStyle(1, MID_HEX, 0.2);
    for (let x = 0; x <= COLS; x++) {
      g.lineBetween(boardX + x * cellSize, boardY, boardX + x * cellSize, boardY + boardPxH);
    }
    for (let y = 0; y <= ROWS; y++) {
      g.lineBetween(boardX, boardY + y * cellSize, boardX + boardPxW, boardY + y * cellSize);
    }

    // Lethal wall boundary
    const wallW = Math.max(2, Math.round(cellSize * 0.08));
    g.lineStyle(wallW, INK_HEX, 0.38);
    g.strokeRect(boardX + 1, boardY + 1, boardPxW - 2, boardPxH - 2);

    // Subtle LCD scanlines
    const scanStep = Math.max(3, Math.round(cellSize / 5));
    g.lineStyle(1, INK_HEX, 0.03);
    for (let y = boardY + 2; y < boardY + boardPxH; y += scanStep) {
      g.lineBetween(boardX + 3, y, boardX + boardPxW - 3, y);
    }
  }

  private applyTextResolution(layer: Phaser.GameObjects.Container, resolution: number): void {
    for (const child of layer.list) {
      if (child instanceof Phaser.GameObjects.Text) {
        child.setResolution(resolution);
      } else if (child instanceof Phaser.GameObjects.Container) {
        this.applyTextResolution(child, resolution);
      }
    }
  }

  // ---------------------------------------------------------------------------
  // HUD, title, pause and game-over UI
  // ---------------------------------------------------------------------------

  private createHeader(): void {
    this.scoreText = this.makeText('SCORE 0000', 18, LCD_STR, { originX: 0.5, originY: 0.5 }).setDepth(7);
    this.highText = this.makeText('HIGH 0000', 18, LCD_STR, { originX: 0.5, originY: 0.5 }).setDepth(7);
    this.levelText = this.makeText('LV --', 18, LCD_STR, { originX: 0.5, originY: 0.5 }).setDepth(7);
    this.speedText = this.makeText('CLASSIC', 18, LIGHT, {
      originX: 0.5,
      originY: 0.5,
      letterSpacing: 1
    }).setDepth(7);
  }

  private createFooter(): void {
    this.footerText = this.makeText(
      'ARROWS / WASD TURN  ·  ENTER START / PAUSE  ·  P PAUSE  ·  M SOUND  ·  F FULLSCREEN',
      13,
      '#6f9480',
      { originX: 0.5, originY: 0.5 }
    ).setDepth(7);
  }

  private createTitleLayer(): void {
    const layer = this.add.container(0, 0).setDepth(6);
    this.titleLayer = layer;

    const bg = this.add.rectangle(BOARD_W / 2, BOARD_H / 2, BOARD_W, BOARD_H, LCD_HEX, 1);
    layer.add(bg);

    const top = this.makeText('RETRO ARCADE', 10, MID, {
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
    const layer = this.add.container(0, 0).setDepth(6);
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
    const layer = this.add.container(0, 0).setDepth(6);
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
  // Mobile controller panel (virtual 320 x 196, scaled to fit)
  // ---------------------------------------------------------------------------

  private createControls(): void {
    this.controlsRoot = this.add.container(0, 0).setDepth(8);

    const pressDir = (dir: Direction) => () => this.handleDirection(dir);

    this.makePadButton({
      x: 92,
      y: 44,
      w: 74,
      h: 50,
      icon: 'arrow_up',
      parent: this.controlsRoot,
      onPress: pressDir('up')
    });
    this.makePadButton({
      x: 28,
      y: 101,
      w: 54,
      h: 60,
      icon: 'arrow_left',
      parent: this.controlsRoot,
      onPress: pressDir('left')
    });
    this.makePadButton({
      x: 92,
      y: 101,
      w: 60,
      h: 60,
      label: 'OK',
      labelSize: 11,
      labelColor: LCD_STR,
      parent: this.controlsRoot,
      onPress: () => this.handlePrimary()
    });
    this.makePadButton({
      x: 156,
      y: 101,
      w: 54,
      h: 60,
      icon: 'arrow_right',
      parent: this.controlsRoot,
      onPress: pressDir('right')
    });
    this.makePadButton({
      x: 92,
      y: 158,
      w: 74,
      h: 50,
      icon: 'arrow_down',
      parent: this.controlsRoot,
      onPress: pressDir('down')
    });

    // Big thumb-friendly OK button
    this.makePadButton({
      x: 266,
      y: 60,
      w: 80,
      h: 80,
      circle: true,
      label: 'OK',
      labelSize: 20,
      labelColor: LCD_STR,
      parent: this.controlsRoot,
      onPress: () => this.handlePrimary()
    });

    this.makePadButton({
      x: 266,
      y: 124,
      w: 92,
      h: 32,
      radius: 11,
      label: 'MENU',
      labelSize: 12,
      labelColor: '#d4dfe9',
      parent: this.controlsRoot,
      onPress: () => this.handleMenu()
    });

    this.soundBtn = this.makePadButton({
      x: 266,
      y: 166,
      w: 92,
      h: 32,
      radius: 11,
      label: 'SOUND ON',
      labelSize: 11,
      labelColor: '#d4dfe9',
      parent: this.controlsRoot,
      onPress: () => this.toggleMute()
    });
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
        g.fillStyle(pressed ? 0x16232e : 0x22402c, 1);
        g.fillCircle(0, 0, r - 2);
        g.lineStyle(3, pressed ? LCD_HEX : 0x4f8f5a, 1);
        g.strokeCircle(0, 0, r - 2);
      } else {
        const r = cfg.radius ?? 12;
        g.fillStyle(0x03070a, 0.85);
        g.fillRoundedRect(-w / 2, -h / 2 + 4, w, h, r);
        g.fillStyle(pressed ? 0x16232e : 0x22382a, 1);
        g.fillRoundedRect(-w / 2, -h / 2, w, h - 4, r);
        g.lineStyle(2, pressed ? LCD_HEX : 0x3f6d4b, 1);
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

    cfg.parent.add(container);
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
    this.selectSpeed(cycleSpeed(this.speed, step));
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

    this.positionFood();
    this.renderSnake();
    this.updateHud();
  }

  private pauseGame(): void {
    if (this.status !== 'playing') return;
    this.status = 'paused';
    this.stateChangedAt = this.time.now;
    this.swipe = null;
    this.pauseScoreText.setText(`SCORE  ${formatScore(this.logic.score, 4)}`);
    this.pauseLayer.setVisible(true);
    this.updateHud();
    this.synth.pause();
  }

  private resumeGame(): void {
    if (this.status !== 'paused') return;
    this.status = 'playing';
    this.stateChangedAt = this.time.now;
    this.swipe = null;
    this.tickAccumulator = 0;
    this.pauseLayer.setVisible(false);
    this.synth.resume();
  }

  private beginDeath(): void {
    this.status = 'dying';
    this.stateChangedAt = this.time.now;
    this.tickAccumulator = 0;
    this.swipe = null;
    this.foodImage.setVisible(false);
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
    this.speedText.setText(SPEEDS[this.speed].label);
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

    const cell = this.cellSize;
    const bx = this.boardX;
    const by = this.boardY;
    const s = cell / 16;

    const cx = (c: { x: number; y: number }): number => bx + c.x * cell + cell / 2;
    const cy = (c: { x: number; y: number }): number => by + c.y * cell + cell / 2;

    const inset = Math.max(2, Math.round(2 * s));
    const bodySize = cell - inset * 2;
    const radius = Math.max(2, Math.round(3 * s));

    // Connectors under the blocks make the snake read as one continuous line.
    g.fillStyle(INK_HEX, 1);
    for (let i = 1; i < snake.length; i++) {
      const a = snake[i - 1];
      const b = snake[i];
      const ax = cx(a);
      const ay = cy(a);
      const ax2 = cx(b);
      const ay2 = cy(b);
      if (ax === ax2) {
        g.fillRect(ax - Math.round(bodySize / 2), Math.min(ay, ay2), bodySize, Math.abs(ay2 - ay));
      } else {
        g.fillRect(Math.min(ax, ax2), ay - Math.round(bodySize / 2), Math.abs(ax2 - ax), bodySize);
      }
    }

    // Body blocks, tail to neck. The tail gets a smaller cap.
    const tailInset = Math.max(3, Math.round(3 * s));
    const tailSize = cell - tailInset * 2;
    for (let i = snake.length - 1; i >= 1; i--) {
      const c = snake[i];
      const x = bx + c.x * cell;
      const y = by + c.y * cell;
      const isTail = i === snake.length - 1 && snake.length > 3;
      if (isTail) {
        g.fillRoundedRect(x + tailInset, y + tailInset, tailSize, tailSize, Math.max(2, Math.round(2 * s)));
      } else {
        g.fillRoundedRect(x + inset, y + inset, bodySize, bodySize, radius);
      }
    }

    // Head, drawn last so its eyes stay readable.
    const head = snake[0];
    const hx = bx + head.x * cell;
    const hy = by + head.y * cell;
    const headInset = Math.max(1, Math.round(1 * s));
    const headSize = cell - headInset * 2;
    g.fillRoundedRect(hx + headInset, hy + headInset, headSize, headSize, Math.max(3, Math.round(4 * s)));

    const eye = Math.max(2, Math.round(3 * s));
    const tongueW = Math.max(3, Math.round(4 * s));
    const tongueT = Math.max(2, Math.round(2 * s));
    g.fillStyle(LCD_HEX, 1);
    switch (this.logic.dir) {
      case 'right':
        g.fillRect(hx + Math.round(10 * s), hy + Math.round(5 * s), eye, eye);
        g.fillRect(hx + Math.round(10 * s), hy + Math.round(10 * s), eye, eye);
        g.fillStyle(INK_HEX, 1);
        g.fillRect(hx + cell - Math.round(1 * s), hy + Math.round(7 * s), tongueW, tongueT);
        break;
      case 'left':
        g.fillRect(hx + Math.round(3 * s), hy + Math.round(5 * s), eye, eye);
        g.fillRect(hx + Math.round(3 * s), hy + Math.round(10 * s), eye, eye);
        g.fillStyle(INK_HEX, 1);
        g.fillRect(hx - Math.round(3 * s), hy + Math.round(7 * s), tongueW, tongueT);
        break;
      case 'up':
        g.fillRect(hx + Math.round(4 * s), hy + Math.round(3 * s), eye, eye);
        g.fillRect(hx + Math.round(9 * s), hy + Math.round(3 * s), eye, eye);
        g.fillStyle(INK_HEX, 1);
        g.fillRect(hx + Math.round(7 * s), hy - Math.round(3 * s), tongueT, tongueW);
        break;
      case 'down':
        g.fillRect(hx + Math.round(4 * s), hy + Math.round(10 * s), eye, eye);
        g.fillRect(hx + Math.round(9 * s), hy + Math.round(10 * s), eye, eye);
        g.fillStyle(INK_HEX, 1);
        g.fillRect(hx + Math.round(7 * s), hy + cell - Math.round(1 * s), tongueT, tongueW);
        break;
    }
  }

  private positionFood(): void {
    const food = this.logic.food;
    const visible = !!food && (this.status === 'playing' || this.status === 'paused');
    if (!food || !visible) {
      this.foodImage.setVisible(false);
      return;
    }
    this.foodImage.setVisible(true);
    this.foodImage.setPosition(
      this.boardX + food.x * this.cellSize + this.cellSize / 2,
      this.boardY + food.y * this.cellSize + this.cellSize / 2
    );
  }

  private setupFoodTween(): void {
    if (this.foodTween) {
      this.foodTween.stop();
      this.foodTween = undefined;
    }
    const base = this.foodBaseScale;
    this.foodImage.setScale(base);
    this.foodTween = this.tweens.add({
      targets: this.foodImage,
      scaleX: base * 1.08,
      scaleY: base * 1.08,
      duration: 480,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.inOut'
    });
  }

  private spawnBurst(cellX: number, cellY: number): void {
    const cell = this.cellSize;
    const cx = this.boardX + cellX * cell + cell / 2;
    const cy = this.boardY + cellY * cell + cell / 2;
    const imgScale = Math.max(1, (cell / 16) * 0.9);
    for (let i = 0; i < 8; i++) {
      const img = this.add.image(cx, cy, 'px').setScale(imgScale);
      this.fxLayer.add(img);
      const angle = Math.random() * Math.PI * 2;
      const dist = cell * (0.8 + Math.random() * 1.0);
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
      this.boardX + this.boardPxW / 2,
      this.boardY + this.boardPxH / 2,
      this.boardPxW,
      this.boardPxH,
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
    const threshold = Math.max(12, this.cellSize * 0.55);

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
