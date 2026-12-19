import Phaser from 'phaser';
import { LEVELS, type EntityDef, type LevelDef, type Rect } from './levels';
import { makeTextures } from './textures';

const VIEW_W = 960;
const VIEW_H = 540;
const PLAYER_W = 24;
const PLAYER_H = 32;
const MOVE_SPEED = 280;
const JUMP_VELOCITY = -580;
const COYOTE_MS = 90;
const JUMP_BUFFER_MS = 120;

const TAUNTS = [
  'ouch.',
  'really?',
  'the floor said no.',
  'spikes: 1, you: 0',
  'try looking down.',
  'not that door.',
  'skill issue.'
];

interface TrapRecord {
  zone: Phaser.GameObjects.Zone;
  visuals: Phaser.GameObjects.GameObject[];
  triggered: boolean;
  instant: boolean; // fake floors vanish on contact; crumbles shake first
}

interface MoverRecord {
  zone: Phaser.GameObjects.Zone;
  body: Phaser.Physics.Arcade.Body;
  from: Rect;
  to: { x: number; y: number };
  speed: number;
  dir: number;
}

interface PopRecord {
  rect: Rect;
  trigger: Rect;
  images: Phaser.GameObjects.Image[];
  body: Phaser.Physics.Arcade.Body;
  done: boolean;
}

export class TrapScene extends Phaser.Scene {
  private levelIndex = 0;
  private deaths = 0;
  private level!: LevelDef;

  private player!: Phaser.Physics.Arcade.Sprite;
  private playerBody!: Phaser.Physics.Arcade.Body;

  private solids: Phaser.GameObjects.Zone[] = [];
  private hiddenColliders: Phaser.GameObjects.Zone[] = [];
  private hiddenVisuals: { zone: Phaser.GameObjects.Zone; visual: Phaser.GameObjects.Rectangle }[] = [];
  private traps: TrapRecord[] = [];
  private trapByZone = new Map<Phaser.GameObjects.Zone, TrapRecord>();
  private deadlyZones: Phaser.GameObjects.Zone[] = [];
  private pops: PopRecord[] = [];
  private movers: MoverRecord[] = [];
  private doorZones: Phaser.GameObjects.Zone[] = [];
  private decoyZones: Phaser.GameObjects.Zone[] = [];
  private decoyHit = new Set<Phaser.GameObjects.Zone>();

  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private escKey!: Phaser.Input.Keyboard.Key;
  private touchLeft = false;
  private touchRight = false;
  private touchJumpHeld = false;
  private touchJumpQueued = false;
  private jumpQueuedAt = -9999;
  // Native key handler (see setupInput): queues jumps straight from the
  // DOM so a press can never be lost inside Phaser's keyboard plugin.
  private onDomKeyDown = (e: KeyboardEvent): void => {
    if (e.repeat) return;
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
      this.jumpQueuedAt = performance.now();
    }
    if (e.code === 'KeyF') this.scale.toggleFullscreen();
  };
  private onDomDblClick = (): void => {
    this.scale.toggleFullscreen();
  };

  private lastGrounded = -9999;
  private riding: MoverRecord | null = null;
  private rideOffset = 0;
  private dead = false;
  private won = false;

  constructor() {
    super('trap');
  }

  init(data: { level?: number; deaths?: number }): void {
    this.levelIndex = data?.level ?? 0;
    this.deaths = data?.deaths ?? 0;
    this.dead = false;
    this.won = false;
    this.riding = null;
    this.touchLeft = false;
    this.touchRight = false;
    this.touchJumpHeld = false;
    this.touchJumpQueued = false;
    this.jumpQueuedAt = -9999;
  }

  create(): void {
    this.level = LEVELS[this.levelIndex];
    // fresh state every (re)start — scene.restart keeps the same instance
    this.solids = [];
    this.hiddenColliders = [];
    this.hiddenVisuals = [];
    this.traps = [];
    this.trapByZone.clear();
    this.deadlyZones = [];
    this.pops = [];
    this.movers = [];
    this.doorZones = [];
    this.decoyZones = [];
    this.decoyHit.clear();
    this.makeTextures();
    this.buildLevel();
    this.spawnPlayer();
    this.setupCollisions();
    this.setupInput();
    this.setupHud();

    this.cameras.main.setBounds(0, 0, this.level.width, this.level.height);
    this.cameras.main.startFollow(this.player, false, 0.12, 0.12);
    this.cameras.main.fadeIn(350, 13, 15, 22);
  }

  // ── setup ──────────────────────────────────────────────────────────────────

  private makeTextures(): void {
    makeTextures(this);
  }

  private buildLevel(): void {
    const L = this.level;
    // faint background dots for a bit of depth
    for (let i = 0; i < 70; i++) {
      const s = this.add.circle(
        Phaser.Math.Between(0, L.width),
        Phaser.Math.Between(0, L.height),
        Phaser.Math.Between(1, 2),
        0x8fa3c7,
        0.22
      );
      s.setScrollFactor(0.3).setDepth(-10);
    }
    for (const e of L.entities) this.spawnEntity(e);
  }

  private spawnEntity(e: EntityDef): void {
    switch (e.kind) {
      case 'solid':
        this.addPlatformVisuals(e.rect);
        this.solids.push(this.makeZone(e.rect, true));
        break;
      case 'crumble':
      case 'fake': {
        const visuals = this.addPlatformVisuals(e.rect);
        const zone = this.makeZone(e.rect, true);
        const rec: TrapRecord = { zone, visuals, triggered: false, instant: e.kind === 'fake' };
        this.traps.push(rec);
        this.trapByZone.set(zone, rec);
        break;
      }
      case 'hidden': {
        const zone = this.makeZone(e.rect, true);
        const c = this.center(e.rect);
        const visual = this.add
          .rectangle(c.x, c.y, e.rect.w, e.rect.h, 0x8fa3c7, 0.25)
          .setStrokeStyle(2, 0x8fa3c7)
          .setAlpha(0)
          .setDepth(1);
        this.hiddenColliders.push(zone);
        this.hiddenVisuals.push({ zone, visual });
        break;
      }
      case 'spikes':
        this.addSpikes(e.rect, true);
        break;
      case 'popSpikes': {
        const images = this.addSpikes(e.rect, false);
        const zone = this.makeZone(e.rect, false);
        const body = zone.body as Phaser.Physics.Arcade.Body;
        body.allowGravity = false;
        body.enable = false;
        this.pops.push({ rect: e.rect, trigger: e.trigger, images, body, done: false });
        this.deadlyZones.push(zone);
        break;
      }
      case 'mover': {
        const c = this.center(e.rect);
        this.add.rectangle(c.x, c.y, e.rect.w, e.rect.h, 0x4a6fa5).setStrokeStyle(2, 0x22304f).setDepth(0);
        this.add.rectangle(c.x, c.y - e.rect.h / 2 + 2, e.rect.w - 6, 4, 0x9fb0d0).setDepth(0);
        const zone = this.makeZone(e.rect, false);
        const body = zone.body as Phaser.Physics.Arcade.Body;
        body.allowGravity = false;
        body.setImmovable(true);
        this.movers.push({ zone, body, from: e.rect, to: e.to, speed: e.speed ?? 110, dir: 1 });
        break;
      }
      case 'door':
        this.addDoorVisuals(e.rect);
        this.doorZones.push(this.makeZone(e.rect, true));
        break;
      case 'decoyDoor':
        this.addDoorVisuals(e.rect);
        this.decoyZones.push(this.makeZone(e.rect, true));
        break;
    }
  }

  private spawnPlayer(): void {
    const s = this.level.spawn;
    this.player = this.physics.add.sprite(s.x + PLAYER_W / 2, s.y + PLAYER_H / 2, 'player');
    this.player.setDepth(3);
    this.playerBody = this.player.body as Phaser.Physics.Arcade.Body;
  }

  private setupCollisions(): void {
    this.physics.add.collider(this.player, this.solids);
    this.physics.add.collider(this.player, this.hiddenColliders);
    this.physics.add.collider(this.player, this.movers.map((m) => m.zone));
    this.physics.add.collider(this.player, this.traps.map((t) => t.zone), (_p, zone) => {
      this.steppedOn(zone as Phaser.GameObjects.Zone);
    });
    this.physics.add.overlap(this.player, this.deadlyZones, () => this.die());
    this.physics.add.overlap(this.player, this.doorZones, () => this.winLevel());
    this.physics.add.overlap(this.player, this.decoyZones, (_p, zone) => {
      this.hitDecoy(zone as Phaser.GameObjects.Zone);
    });
  }

  private setupInput(): void {
    this.cursors = this.input.keyboard!.createCursorKeys();
    this.keys = this.input.keyboard!.addKeys('W,A,S,D,R,SPACE') as Record<string, Phaser.Input.Keyboard.Key>;
    this.escKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.ESC);

    // Jump input also arrives via a native DOM listener. Phaser's
    // KeyboardPlugin edge detection (JustDown) can drop a jump press when
    // a held movement key is flooding it with auto-repeat events — the
    // press is queued here at DOM level instead and consumed in update().
    // removeEventListener first: create() re-runs on scene restart and
    // must not stack duplicate listeners.
    window.removeEventListener('keydown', this.onDomKeyDown);
    window.addEventListener('keydown', this.onDomKeyDown);
    window.removeEventListener('dblclick', this.onDomDblClick);
    window.addEventListener('dblclick', this.onDomDblClick);

    const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    if (isTouch) this.setupTouchControls();
  }

  private setupTouchControls(): void {
    const btnY = VIEW_H - 74;
    this.makeTouchButton(74, btnY, 46, '◀', (down) => (this.touchLeft = down));
    this.makeTouchButton(186, btnY, 46, '▶', (down) => (this.touchRight = down));
    this.makeTouchButton(VIEW_W - 92, btnY, 56, 'JUMP', (down) => {
      if (down) this.touchJumpQueued = true;
      this.touchJumpHeld = down;
    });
  }

  private makeTouchButton(
    x: number,
    y: number,
    r: number,
    label: string,
    onChange: (down: boolean) => void
  ): void {
    const circle = this.add
      .circle(x, y, r, 0xffffff, 0.1)
      .setScrollFactor(0)
      .setDepth(100)
      .setInteractive();
    this.add
      .text(x, y, label, { fontSize: label.length > 1 ? '15px' : '22px', color: '#cdd6ee', fontFamily: 'monospace' })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(101);
    circle.on('pointerdown', () => {
      circle.setFillStyle(0xffffff, 0.25);
      onChange(true);
    });
    const release = (): void => {
      circle.setFillStyle(0xffffff, 0.1);
      onChange(false);
    };
    circle.on('pointerup', release);
    circle.on('pointerout', release);
    circle.on('pointerupoutside', release);
  }

  private setupHud(): void {
    const L = this.level;
    this.add
      .text(16, 12, L.name, { fontSize: '20px', color: '#e8ecf7', fontFamily: 'monospace' })
      .setScrollFactor(0)
      .setDepth(10);
    this.add
      .text(16, 40, L.tagline, { fontSize: '14px', color: '#8b93a8', fontFamily: 'monospace' })
      .setScrollFactor(0)
      .setDepth(10);
    this.add
      .text(VIEW_W - 16, 12, `deaths: ${this.deaths}`, { fontSize: '16px', color: '#8b93a8', fontFamily: 'monospace' })
      .setOrigin(1, 0)
      .setScrollFactor(0)
      .setDepth(10);

    const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    const hint = this.add
      .text(
        VIEW_W / 2,
        VIEW_H - 20,
        isTouch ? 'tap ◀ ▶ to move — JUMP to hop' : 'arrows / WASD to move · space to jump · R to restart',
        { fontSize: '14px', color: '#8b93a8', fontFamily: 'monospace' }
      )
      .setOrigin(0.5, 1)
      .setScrollFactor(0)
      .setDepth(10);
    this.tweens.add({ targets: hint, alpha: 0, delay: 6000, duration: 800 });
    this.makeMenuButton();
  }

  private makeMenuButton(): void {
    const w = 92;
    const h = 30;
    const x = VIEW_W - 16 - w / 2;
    const y = 50;
    const bg = this.add
      .rectangle(x, y, w, h, 0x1a1e2a, 0.9)
      .setStrokeStyle(2, 0x39415a)
      .setScrollFactor(0)
      .setDepth(10);
    const txt = this.add
      .text(x, y, 'MENU', { fontSize: '13px', color: '#8b93a8', fontFamily: 'monospace' })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(11);
    const zone = this.add.zone(x, y, w, h).setScrollFactor(0).setDepth(12).setInteractive({ useHandCursor: true });
    zone.on('pointerover', () => {
      bg.setStrokeStyle(2, 0x8fa3c7);
      txt.setColor('#e8ecf7');
    });
    zone.on('pointerout', () => {
      bg.setStrokeStyle(2, 0x39415a);
      txt.setColor('#8b93a8');
    });
    zone.on('pointerdown', () => {
      if (!this.won && !this.dead) this.scene.start('levels');
    });
  }

  // ── visual helpers ─────────────────────────────────────────────────────────

  private center(r: Rect): { x: number; y: number } {
    return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
  }

  private addPlatformVisuals(r: Rect): Phaser.GameObjects.GameObject[] {
    const c = this.center(r);
    const base = this.add.rectangle(c.x, c.y, r.w, r.h, 0x39415a).setStrokeStyle(2, 0x232838).setDepth(0);
    const top = this.add.rectangle(c.x, r.y + 2, r.w - 6, 4, 0x8fa3c7).setDepth(0);
    return [base, top];
  }

  private addSpikes(r: Rect, visible: boolean): Phaser.GameObjects.Image[] {
    const images: Phaser.GameObjects.Image[] = [];
    for (let x = r.x; x < r.x + r.w; x += 16) {
      const img = this.add.image(x + 8, r.y + 12, 'spike').setDepth(2);
      img.setVisible(visible);
      images.push(img);
    }
    // static spike beds get a body right away; pop spikes manage theirs
    if (visible) {
      const zone = this.makeZone(r, true);
      this.deadlyZones.push(zone);
    }
    return images;
  }

  private addDoorVisuals(r: Rect): void {
    const c = this.center(r);
    this.add.rectangle(c.x, c.y, r.w, r.h, 0x6b4a2f).setStrokeStyle(3, 0x3a2a1c).setDepth(1);
    this.add.rectangle(c.x, c.y, r.w - 10, r.h - 10, 0x8a5f3c).setDepth(1);
    this.add.circle(c.x + r.w / 2 - 12, c.y, 3, 0xffd166).setDepth(2);
    this.add
      .text(c.x, r.y - 16, 'EXIT', { fontSize: '12px', color: '#9fb0d0', fontFamily: 'monospace' })
      .setOrigin(0.5)
      .setDepth(1);
  }

  private makeZone(r: Rect, isStatic: boolean): Phaser.GameObjects.Zone {
    const c = this.center(r);
    const zone = this.add.zone(c.x, c.y, r.w, r.h);
    this.physics.add.existing(zone, isStatic);
    return zone;
  }

  // ── trap behaviour ─────────────────────────────────────────────────────────

  private steppedOn(zone: Phaser.GameObjects.Zone): void {
    const rec = this.trapByZone.get(zone);
    if (!rec || rec.triggered) return;
    if (!this.playerBody.blocked.down) return; // only when landing on top
    rec.triggered = true;
    if (rec.instant) {
      this.killTrap(rec, 0);
    } else {
      // crumble: shake as a warning (~0.5s), then give up
      this.tweens.add({
        targets: rec.visuals,
        x: '+=3',
        duration: 50,
        yoyo: true,
        repeat: 9,
        onComplete: () => this.killTrap(rec, 0)
      });
    }
  }

  private killTrap(rec: TrapRecord, delay: number): void {
    this.time.delayedCall(delay, () => {
      const body = rec.zone.body as Phaser.Physics.Arcade.StaticBody;
      body.checkCollision.none = true;
      for (const v of rec.visuals) {
        this.tweens.add({ targets: v, alpha: 0, duration: 120, onComplete: () => v.destroy() });
      }
    });
  }

  private hitDecoy(zone: Phaser.GameObjects.Zone): void {
    if (this.decoyHit.has(zone)) return;
    this.decoyHit.add(zone);
    const body = zone.body as Phaser.Physics.Arcade.StaticBody;
    body.checkCollision.none = true;
    const taunt = this.add
      .text(this.player.x, this.player.y - 34, 'nice try.', {
        fontSize: '16px',
        color: '#ffd166',
        fontFamily: 'monospace'
      })
      .setOrigin(0.5)
      .setDepth(5);
    this.tweens.add({ targets: taunt, y: taunt.y - 40, alpha: 0, duration: 1100, onComplete: () => taunt.destroy() });
  }

  private activatePop(pop: PopRecord): void {
    pop.done = true;
    pop.body.enable = true;
    this.cameras.main.shake(120, 0.008);
    for (const img of pop.images) {
      img.setVisible(true);
      const targetY = img.y;
      img.y = targetY + pop.rect.h;
      this.tweens.add({ targets: img, y: targetY, duration: 130, ease: 'Quad.out' });
    }
  }

  // ── flow ───────────────────────────────────────────────────────────────────

  private die(): void {
    if (this.dead || this.won) return;
    this.dead = true;
    this.player.setTint(0xff6b6b);
    this.cameras.main.shake(160, 0.012);
    this.tweens.add({ targets: this.player, scaleX: 1.4, scaleY: 0.2, duration: 180 });
    const taunt = this.add
      .text(this.player.x, this.player.y - 30, Phaser.Utils.Array.GetRandom(TAUNTS), {
        fontSize: '16px',
        color: '#ff8f8f',
        fontFamily: 'monospace'
      })
      .setOrigin(0.5)
      .setDepth(5);
    this.tweens.add({ targets: taunt, y: taunt.y - 44, alpha: 0, duration: 900, onComplete: () => taunt.destroy() });
    this.time.delayedCall(750, () => {
      this.scene.restart({ level: this.levelIndex, deaths: this.deaths + 1 });
    });
  }

  private winLevel(): void {
    if (this.won || this.dead) return;
    this.won = true;
    this.physics.pause();
    this.add.rectangle(VIEW_W / 2, VIEW_H / 2, VIEW_W, VIEW_H, 0x0d0f16, 0.72).setScrollFactor(0).setDepth(20);
    if (this.levelIndex < LEVELS.length - 1) {
      // more levels to go: cleared screen, then roll into the next one
      this.add
        .text(VIEW_W / 2, VIEW_H / 2 - 50, 'LEVEL CLEARED', {
          fontSize: '42px',
          color: '#7bd88f',
          fontFamily: 'monospace',
          fontStyle: 'bold'
        })
        .setOrigin(0.5)
        .setScrollFactor(0)
        .setDepth(21);
      this.add
        .text(VIEW_W / 2, VIEW_H / 2 + 6, `deaths: ${this.deaths}`, {
          fontSize: '20px',
          color: '#e8ecf7',
          fontFamily: 'monospace'
        })
        .setOrigin(0.5)
        .setScrollFactor(0)
        .setDepth(21);
      this.add
        .text(VIEW_W / 2, VIEW_H / 2 + 50, 'tap or press R for the next level', {
          fontSize: '16px',
          color: '#8b93a8',
          fontFamily: 'monospace'
        })
        .setOrigin(0.5)
        .setScrollFactor(0)
        .setDepth(21);
      const advance = () => this.scene.restart({ level: this.levelIndex + 1, deaths: this.deaths });
      this.time.delayedCall(1800, advance);
      this.input.once('pointerdown', advance);
      return;
    }
    this.add
      .text(VIEW_W / 2, VIEW_H / 2 - 60, 'YOU ESCAPED!', {
        fontSize: '42px',
        color: '#7bd88f',
        fontFamily: 'monospace',
        fontStyle: 'bold'
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(21);
    this.add
      .text(VIEW_W / 2, VIEW_H / 2, `deaths: ${this.deaths}`, {
        fontSize: '20px',
        color: '#e8ecf7',
        fontFamily: 'monospace'
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(21);
    this.add
      .text(VIEW_W / 2, VIEW_H / 2 + 44, 'tap or press R to pick a level', {
        fontSize: '16px',
        color: '#8b93a8',
        fontFamily: 'monospace'
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(21);
    this.input.once('pointerdown', () => this.restartAll());
  }

  private restartAll(): void {
    this.scene.start('levels');
  }

  // ── per-frame ──────────────────────────────────────────────────────────────

  update(time: number, _delta: number): void {
    if (!this.won && !this.dead && Phaser.Input.Keyboard.JustDown(this.escKey)) {
      this.scene.start('levels');
      return;
    }
    if (this.won) {
      if (Phaser.Input.Keyboard.JustDown(this.keys.R)) {
        if (this.levelIndex < LEVELS.length - 1) {
          this.scene.restart({ level: this.levelIndex + 1, deaths: this.deaths });
        } else {
          this.restartAll();
        }
      }
      return;
    }
    if (this.dead) return;

    const b = this.playerBody;

    // moving platforms: ping-pong between ends
    for (const m of this.movers) {
      if (m.dir > 0 && m.body.position.x >= m.to.x) m.dir = -1;
      if (m.dir < 0 && m.body.position.x <= m.from.x) m.dir = 1;
      m.body.setVelocityX(m.dir * m.speed);
    }

    // ride a platform: carry the player by position so collision pushes can
    // never drift them off the edge. The snap runs every frame and overwrites
    // any horizontal push the physics applies.
    if (this.riding) {
      const mb = this.riding.body;
      const onTop = b.bottom >= mb.top - 5 && b.bottom <= mb.bottom + 5;
      const overlapX = b.right > mb.left + 2 && b.left < mb.right - 2;
      if (!onTop || !overlapX) {
        this.riding = null;
      } else {
        b.position.x = mb.position.x + this.rideOffset;
      }
    }
    if (b.blocked.down) {
      // detect landing on a mover; record where on it the player landed
      for (const m of this.movers) {
        const top = m.body.top;
        if (Math.abs(b.bottom - top) < 5 && b.right > m.body.left && b.left < m.body.right) {
          if (this.riding !== m) this.rideOffset = b.position.x - m.body.position.x;
          this.riding = m;
          break;
        }
      }
    }

    // input
    const left = this.cursors.left.isDown || this.keys.A.isDown || this.touchLeft;
    const right = this.cursors.right.isDown || this.keys.D.isDown || this.touchRight;
    if (this.riding) {
      // carried by a moving platform: the position snap above does the
      // carrying, so horizontal input is locked and vx stays 0.
      b.setVelocityX(0);
    } else {
      b.setVelocityX((right ? MOVE_SPEED : 0) - (left ? MOVE_SPEED : 0));
    }

    if (b.blocked.down) this.lastGrounded = time;
    const jumpPressed =
      Phaser.Input.Keyboard.JustDown(this.cursors.up) ||
      Phaser.Input.Keyboard.JustDown(this.keys.W) ||
      Phaser.Input.Keyboard.JustDown(this.keys.SPACE) ||
      this.touchJumpQueued ||
      performance.now() - this.jumpQueuedAt < JUMP_BUFFER_MS;
    this.touchJumpQueued = false;
    if (jumpPressed && (b.blocked.down || time - this.lastGrounded < COYOTE_MS)) {
      b.setVelocityY(JUMP_VELOCITY);
      this.lastGrounded = -9999;
      this.jumpQueuedAt = -9999; // consumed
      this.riding = null; // jumped off a platform: regain air control
    }
    // variable jump height: release early for a shorter hop
    const held =
      this.cursors.up.isDown || this.keys.W.isDown || this.keys.SPACE.isDown || this.touchJumpHeld;
    if (!held && b.velocity.y < -220) b.setVelocityY(-220);

    // keep the player inside the level horizontally
    if (b.left < 0) {
      b.position.x = 0;
      b.setVelocityX(0);
    }
    if (b.right > this.level.width) {
      b.position.x = this.level.width - b.width;
      b.setVelocityX(0);
    }

    // hidden platforms shimmer when you get close
    for (const h of this.hiddenVisuals) {
      const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, h.zone.x, h.zone.y);
      h.visual.setAlpha(d < 180 ? 0.35 : 0);
    }

    // pop spikes erupt when the player enters the trigger zone
    const playerRect = new Phaser.Geom.Rectangle(b.x, b.y, b.width, b.height);
    for (const p of this.pops) {
      if (!p.done && Phaser.Geom.Rectangle.Overlaps(playerRect, new Phaser.Geom.Rectangle(p.trigger.x, p.trigger.y, p.trigger.w, p.trigger.h))) {
        this.activatePop(p);
      }
    }

    // fell off the world
    if (this.player.y > this.level.height + 60) this.die();

    // manual restart
    if (Phaser.Input.Keyboard.JustDown(this.keys.R)) {
      this.scene.restart({ level: this.levelIndex, deaths: this.deaths });
    }
  }
}