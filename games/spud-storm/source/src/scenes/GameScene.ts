import Phaser from 'phaser';
import {
  BALANCE, FONT, WORLD, WAVES_TO_WIN,
  isBossWave, matValue, waveLength, xpForLevel
} from '../config';
import { ENEMIES, spawnWeights } from '../data/enemies';
import { weaponById } from '../data/weapons';
import { Bullet } from '../entities/Bullet';
import { Enemy } from '../entities/Enemy';
import { Pickup } from '../entities/Pickup';
import { Player } from '../entities/Player';
import { buildShop, cardDesc, cardIcon, cardTitle, type DraftCard, type ShopOffer } from '../systems/offers';
import type { Phase, Stats, WeaponInstance } from '../types';

export class GameScene extends Phaser.Scene {
  // ----- public run state (read by HUD + overlay scenes) -----
  player!: Player;
  stats!: Stats;
  weapons: WeaponInstance[] = [];
  wave = 0;
  waveTime = 0;
  waveLen = 1;
  phase: Phase = 'intro';
  pausedFlag = false;
  xp = 0;
  xpNeed = 1;
  level = 1;
  money = 0;
  kills = 0;
  totalMat = 0;
  runTime = 0;
  pendingDrafts = 0;
  lastPickInfo = '';
  stacks: Record<string, number> = {};
  boss: Enemy | null = null;
  shopOffers: ShopOffer[] = [];

  // ----- internals -----
  private enemies!: Phaser.GameObjects.Group;
  private bullets!: Phaser.GameObjects.Group;
  private ebullets!: Phaser.GameObjects.Group;
  private pickups!: Phaser.GameObjects.Group;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private spawnTimer = 1;
  private poofRed!: Phaser.GameObjects.Particles.ParticleEmitter;
  private sparkYellow!: Phaser.GameObjects.Particles.ParticleEmitter;
  private sparkleGreen!: Phaser.GameObjects.Particles.ParticleEmitter;
  private confetti!: Phaser.GameObjects.Particles.ParticleEmitter;

  constructor() {
    super('Game');
  }

  create(): void {
    const { width: W, height: H } = WORLD;

    // The scene instance is reused across restarts, so reset all run state here.
    this.weapons = [];
    this.stacks = {};
    this.money = 0;
    this.kills = 0;
    this.totalMat = 0;
    this.runTime = 0;
    this.wave = 0;
    this.waveTime = 0;
    this.waveLen = 1;
    this.xp = 0;
    this.level = 1;
    this.xpNeed = xpForLevel(1);
    this.pendingDrafts = 0;
    this.boss = null;
    this.pausedFlag = false;
    this.phase = 'intro';
    this.spawnTimer = 1;
    this.shopOffers = [];

    this.physics.world.setBounds(0, 0, W, H);

    this.add.tileSprite(W / 2, H / 2, W, H, 'tile');
    const border = this.add.graphics();
    border.lineStyle(6, 0x3a4160, 1);
    border.strokeRect(3, 3, W - 6, H - 6);
    border.setDepth(1);

    this.enemies = this.add.group();
    this.bullets = this.add.group();
    this.ebullets = this.add.group();
    this.pickups = this.add.group();

    this.player = new Player(this, W / 2, H / 2);
    this.stats = this.player.stats;
    this.addWeapon('pea');

    // particles
    this.poofRed = this.add.particles(0, 0, 'px', {
      speed: { min: 40, max: 190 }, scale: { start: 1.6, end: 0 },
      alpha: { start: 0.95, end: 0 }, lifespan: 420, tint: 0xff5964,
      blendMode: 'ADD', emitting: false
    });
    this.sparkYellow = this.add.particles(0, 0, 'px', {
      speed: { min: 30, max: 140 }, scale: { start: 1.1, end: 0 },
      alpha: { start: 0.9, end: 0 }, lifespan: 260, tint: 0xffe066,
      blendMode: 'ADD', emitting: false
    });
    this.sparkleGreen = this.add.particles(0, 0, 'px', {
      speed: { min: 30, max: 120 }, scale: { start: 1.2, end: 0 },
      alpha: { start: 0.9, end: 0 }, lifespan: 340, tint: 0x7bf07b,
      blendMode: 'ADD', emitting: false
    });
    this.confetti = this.add.particles(0, 0, 'px', {
      speed: { min: 120, max: 380 }, scale: { start: 1.6, end: 0.4 },
      alpha: { start: 1, end: 0.6 }, lifespan: 1300, gravityY: 320,
      tint: [0xff5964, 0xffe066, 0x7bf07b, 0x59a7ff, 0xc77dff],
      emitting: false
    }).setDepth(40);

    // physics interactions
    this.physics.add.overlap(this.bullets, this.enemies,
      (a, b) => this.onBulletHitEnemy(a as Bullet, b as Enemy));
    this.physics.add.overlap(this.ebullets, this.player,
      (a) => this.onEnemyBulletHit(a as Bullet));
    this.physics.add.overlap(this.enemies, this.player,
      (a) => this.onEnemyTouch(a as Enemy));
    this.physics.add.overlap(this.pickups, this.player,
      (a) => this.collectPickup(a as Pickup));

    this.player.setCollideWorldBounds(true);

    this.keys = this.input.keyboard!.addKeys('W,A,S,D,UP,LEFT,DOWN,RIGHT') as Record<string, Phaser.Input.Keyboard.Key>;
    this.input.keyboard!.on('keydown-P', () => this.togglePause());
    this.input.keyboard!.on('keydown-ESC', () => this.togglePause());

    // clean overlays from a previous run, then bring up the HUD
    this.scene.stop('Draft');
    this.scene.stop('Shop');
    this.scene.stop('GameOver');
    this.scene.stop('Hud');
    this.scene.launch('Hud');

    this.nextWave();
  }

  update(_time: number, delta: number): void {
    if (this.pausedFlag) return;
    const dt = Math.min(delta / 1000, 0.05);

    if (this.phase === 'wave') {
      this.runTime += dt;
      this.updatePlayer(dt);
      this.updateWeapons(dt);
      this.updateEnemies(dt);
      this.separate();
      this.updateSpawning(dt);
      this.magnetPickups(dt);
      this.waveTime -= dt;
      if (this.waveTime <= 0) {
        this.waveTime = 0;
        this.endWave();
      }
    } else if (this.phase === 'intermission') {
      // let lingering drops fly into the player while the shop/draft is open
      this.magnetPickups(dt);
    }
    // bullets keep flying while the shop/draft is open so the screen clears
    this.cullBullets(this.bullets, dt);
    this.cullBullets(this.ebullets, dt);
  }

  // ================= player =================

  private updatePlayer(dt: number): void {
    const k = this.keys;
    let vx = 0;
    let vy = 0;
    if (k.A.isDown || k.LEFT.isDown) vx -= 1;
    if (k.D.isDown || k.RIGHT.isDown) vx += 1;
    if (k.W.isDown || k.UP.isDown) vy -= 1;
    if (k.S.isDown || k.DOWN.isDown) vy += 1;
    const len = Math.hypot(vx, vy) || 1;
    this.player.setVelocity((vx / len) * this.player.moveSpeed, (vy / len) * this.player.moveSpeed);
    if (vx !== 0) this.player.setFlipX(vx < 0);

    // idle/move sway (rotation only — scaling would distort the physics body)
    this.player.swayT += dt * (vx !== 0 || vy !== 0 ? 11 : 3.5);
    this.player.setRotation(Math.sin(this.player.swayT) * 0.06);

    if (this.player.invuln > 0) {
      this.player.invuln -= dt;
      this.player.setAlpha(0.55 + 0.45 * Math.sin(this.player.invuln * 42));
      if (this.player.invuln <= 0) {
        this.player.invuln = 0;
        this.player.setAlpha(1);
      }
    }

    if (this.stats.regen > 0 && this.stats.hp < this.stats.maxHp) {
      this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + this.stats.regen * dt);
    }
    this.player.setDepth(this.player.y);
  }

  private togglePause(): void {
    if (this.phase === 'wave' || this.phase === 'intro') this.pausedFlag = !this.pausedFlag;
  }

  // ================= weapons =================

  addWeapon(id: string): void {
    const def = weaponById(id);
    this.weapons.push({ def, level: 1, cd: 0.3, interval: def.cooldown });
  }

  private nearestEnemy(x: number, y: number, range: number): Enemy | null {
    let best: Enemy | null = null;
    let bestD = range * range;
    for (const e of this.enemies.getChildren() as Enemy[]) {
      if (!e.active) continue;
      const dx = e.x - x;
      const dy = e.y - y;
      const d = dx * dx + dy * dy;
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  private updateWeapons(dt: number): void {
    const rateMul = 1 + this.stats.atkSpeedPct;
    for (const w of this.weapons) {
      w.cd -= dt;
      if (w.cd > 0) continue;
      const target = this.nearestEnemy(this.player.x, this.player.y, w.def.range);
      if (!target) {
        w.cd = 0; // stay ready so the first shot fires instantly
        continue;
      }
      this.fire(w, target, rateMul);
    }
  }

  private fire(w: WeaponInstance, target: Enemy, rateMul: number): void {
    const dmgMul = (1 + this.stats.damagePct) * (1 + 0.15 * (w.level - 1));
    const baseAng = Phaser.Math.Angle.Between(this.player.x, this.player.y, target.x, target.y);
    const spreadRad = Phaser.Math.DegToRad(w.def.spread);

    for (let i = 0; i < w.def.count; i++) {
      const jitter = w.def.count > 1
        ? (i / (w.def.count - 1) - 0.5) * spreadRad
        : (Math.random() - 0.5) * spreadRad * 0.6;
      const ang = baseAng + jitter + (Math.random() - 0.5) * 0.03;
      const crit = Math.random() < this.stats.critChance;
      const dmg = w.def.damage * dmgMul * (crit ? 2 : 1);
      const b = new Bullet(
        this,
        this.player.x + Math.cos(ang) * 16,
        this.player.y + Math.sin(ang) * 16,
        'bullet', 'player', dmg, w.def.speed, ang,
        w.def.pierce, w.def.range / w.def.speed + 0.15,
        crit, w.def.color
      );
      this.bullets.add(b);
    }
    this.sparkYellow.explode(3, this.player.x + Math.cos(baseAng) * 20, this.player.y + Math.sin(baseAng) * 20);
    w.interval = w.def.cooldown / rateMul;
    w.cd = w.interval;
  }

  // ================= enemies =================

  private hpMul(): number { return 1 + (this.wave - 1) * BALANCE.hpMulPerWave; }
  private dmgMul(): number { return 1 + (this.wave - 1) * BALANCE.dmgMulPerWave; }
  private spdMul(): number {
    return Math.min(BALANCE.maxSpeedMul, 1 + (this.wave - 1) * BALANCE.speedMulPerWave);
  }

  private pickType(): string {
    const weights = spawnWeights(this.wave);
    let total = 0;
    for (const w of weights) total += w.weight;
    let roll = Math.random() * total;
    for (const w of weights) {
      roll -= w.weight;
      if (roll <= 0) return w.id;
    }
    return weights[0].id;
  }

  private edgePoint(): { x: number; y: number } {
    const m = 34;
    const { width: W, height: H } = WORLD;
    switch (Phaser.Math.Between(0, 3)) {
      case 0: return { x: Phaser.Math.Between(0, W), y: -m };
      case 1: return { x: Phaser.Math.Between(0, W), y: H + m };
      case 2: return { x: -m, y: Phaser.Math.Between(0, H) };
      default: return { x: W + m, y: Phaser.Math.Between(0, H) };
    }
  }

  private spawnEnemy(typeId?: string, x?: number, y?: number): void {
    if (this.enemies.countActive() >= BALANCE.enemyCap) return;
    const def = ENEMIES[typeId ?? this.pickType()];
    const pos = x !== undefined && y !== undefined ? { x, y } : this.edgePoint();
    const e = new Enemy(this, pos.x, pos.y, def, this.hpMul(), this.dmgMul(), this.spdMul());
    this.enemies.add(e);
    e.setAlpha(0);
    this.tweens.add({ targets: e, alpha: 1, duration: 220 });
  }

  private spawnBoss(): void {
    const def = ENEMIES.boss;
    const b = new Enemy(this, WORLD.width / 2, 120, def, this.hpMul() * (1 + this.wave * 0.12), this.dmgMul(), this.spdMul());
    this.enemies.add(b);
    this.boss = b;
    this.cameras.main.shake(250, 0.006);
  }

  private updateSpawning(dt: number): void {
    this.spawnTimer -= dt;
    if (this.spawnTimer > 0) return;
    const interval = Math.max(0.32, 1.5 - this.wave * 0.07);
    this.spawnTimer = interval * Phaser.Math.FloatBetween(0.7, 1.3);
    const batch = 1 + Math.floor(this.wave / 5);
    for (let i = 0; i < batch; i++) this.spawnEnemy();
  }

  private updateEnemies(dt: number): void {
    const px = this.player.x;
    const py = this.player.y;
    for (const e of this.enemies.getChildren() as Enemy[]) {
      if (!e.active) continue;

      if (e.hitFlash > 0) {
        e.hitFlash -= dt;
        if (e.hitFlash <= 0 && !e.windup) e.clearTint();
      }

      const dx = px - e.x;
      const dy = py - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      const nx = dx / dist;
      const ny = dy / dist;
      let vx = nx;
      let vy = ny;

      if (e.def.behavior === 'ranged') {
        if (dist < 210) {
          vx = -nx; vy = -ny;
        } else if (dist > 330) {
          vx = nx; vy = ny;
        } else {
          vx = -ny * e.strafeDir;
          vy = nx * e.strafeDir;
        }
        e.shootCd -= dt;
        if (e.shootCd <= 0.35 && !e.windup) {
          e.windup = true;
          e.setTint(0xff9df5);
        }
        if (e.shootCd <= 0) {
          e.windup = false;
          if (e.hitFlash <= 0) e.clearTint();
          if (dist < 540) {
            const eb = new Bullet(this, e.x, e.y, 'ebullet', 'enemy', e.damage, 250, Math.atan2(dy, dx), 0, 3.2);
            this.ebullets.add(eb);
          }
          e.shootCd = 2.2 + Math.random() * 0.8;
        }
      }

      if (e.def.behavior === 'boss') {
        e.spawnCd -= dt;
        if (e.spawnCd <= 0) {
          e.spawnCd = 5;
          if (this.enemies.countActive() < BALANCE.enemyCap - 2) {
            for (let i = 0; i < 2; i++) {
              this.spawnEnemy('swarmer', e.x + Phaser.Math.Between(-46, 46), e.y + Phaser.Math.Between(-46, 46));
            }
          }
        }
      }

      e.setVelocity(vx * e.speed + e.knockX, vy * e.speed + e.knockY);
      const decay = Math.exp(-6 * dt);
      e.knockX *= decay;
      e.knockY *= decay;
      e.setDepth(e.y);

      // despawn far strays (e.g. knocked way off-screen)
      if (e.x < -200 || e.x > WORLD.width + 200 || e.y < -200 || e.y > WORLD.height + 200) {
        if (e === this.boss) this.boss = null;
        e.destroy();
      }
    }
  }

  /** Cheap pairwise push so swarms don't stack into one pixel. */
  private separate(): void {
    const list = this.enemies.getChildren() as Enemy[];
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (!a.active || !a.body) continue;
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        if (!b.active || !b.body) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const minD = a.def.radius + b.def.radius;
        if (Math.abs(dx) > minD || Math.abs(dy) > minD) continue;
        const d2 = dx * dx + dy * dy;
        if (d2 >= minD * minD || d2 === 0) continue;
        const d = Math.sqrt(d2);
        const push = ((minD - d) / minD) * 150;
        const ux = dx / d;
        const uy = dy / d;
        a.body.velocity.x -= ux * push;
        a.body.velocity.y -= uy * push;
        b.body.velocity.x += ux * push;
        b.body.velocity.y += uy * push;
      }
    }
  }

  // ================= bullets & pickups =================

  private cullBullets(group: Phaser.GameObjects.Group, dt: number): void {
    for (const b of group.getChildren() as Bullet[]) {
      if (!b.active) continue;
      b.life -= dt;
      if (b.life <= 0 || b.x < -40 || b.x > WORLD.width + 40 || b.y < -40 || b.y > WORLD.height + 40) {
        b.destroy();
      }
    }
  }

  private onBulletHitEnemy(b: Bullet, e: Enemy): void {
    if (!b.active || !e.active || b.team !== 'player') return;
    if (b.hitUids.has(e.uid)) return;
    b.hitUids.add(e.uid);

    const alive = e.hurt(b.damage);
    this.sparkYellow.explode(b.crit ? 6 : 3, b.x, b.y);
    this.floatText(
      e.x + Phaser.Math.Between(-8, 8),
      e.y - e.def.radius - 8,
      String(Math.round(b.damage)),
      b.crit ? '#ffe066' : '#ffffff',
      b.crit ? 17 : 12
    );

    // knockback along the projectile's travel direction
    e.knockX += Math.cos(b.rotation) * 95;
    e.knockY += Math.sin(b.rotation) * 95;

    if (this.stats.lifesteal > 0) {
      this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + b.damage * this.stats.lifesteal);
    }

    if (!alive) this.killEnemy(e);

    b.pierce -= 1;
    if (b.pierce < 0) b.destroy();
  }

  private killEnemy(e: Enemy): void {
    this.kills += 1;
    this.poofRed.explode(12, e.x, e.y);

    const isBoss = e.def.behavior === 'boss';
    if (isBoss) {
      if (this.boss === e) this.boss = null;
      this.confetti.explode(60, e.x, e.y);
      this.cameras.main.shake(320, 0.012);
      this.banner('CHIEF SPOOD DOWN!', '');
      for (let i = 0; i < 14; i++) {
        this.dropPickup(e.x + Phaser.Math.Between(-54, 54), e.y + Phaser.Math.Between(-54, 54), 'mat', matValue(this.wave) * 2);
      }
      this.dropPickup(e.x, e.y, 'heart', 4);
    } else {
      this.dropPickup(e.x, e.y, 'mat', matValue(this.wave));
      if (Math.random() < 0.06) this.dropPickup(e.x + 12, e.y, 'heart', 3);
    }
    e.destroy();

    if (isBoss && this.phase === 'wave') this.endWave();
  }

  private dropPickup(x: number, y: number, kind: 'mat' | 'heart', value: number): void {
    const p = new Pickup(this, x, y, kind, value);
    this.pickups.add(p);
    const ang = Math.random() * Math.PI * 2;
    const sp = Phaser.Math.Between(60, 190);
    p.setVelocity(Math.cos(ang) * sp, Math.sin(ang) * sp);
  }

  private collectPickup(p: Pickup): void {
    if (!p.active || this.phase === 'dead') return;
    p.destroy();
    if (p.kind === 'mat') {
      this.money += p.value;
      this.totalMat += p.value;
      this.addXp(p.value);
      this.sparkleGreen.explode(5, p.x, p.y);
      if (p.value >= 3) this.floatText(p.x, p.y - 12, `+${p.value}`, '#7bf07b', 12);
    } else {
      const healed = this.player.heal(p.value);
      this.floatText(p.x, p.y - 12, healed > 0 ? `+${Math.round(healed)} HP` : 'HP FULL', '#7bf07b', 13);
      this.sparkleGreen.explode(6, p.x, p.y);
    }
  }

  private magnetPickups(dt: number): void {
    const s = this.stats;
    for (const p of this.pickups.getChildren() as Pickup[]) {
      if (!p.active || !p.body) continue;
      const dx = this.player.x - p.x;
      const dy = this.player.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < s.pickup) {
        const sp = 280 + (s.pickup - d) * 3;
        p.setVelocity((dx / d) * sp, (dy / d) * sp);
      } else {
        p.body.velocity.scale(Math.exp(-3 * dt));
      }
      p.setDepth(p.y);
    }
  }

  // ================= damage & death =================

  private onEnemyTouch(e: Enemy): void {
    if (this.phase !== 'wave' || this.player.invuln > 0 || !e.active) return;
    this.hitPlayer(e.damage, e.x, e.y);
  }

  private onEnemyBulletHit(b: Bullet): void {
    if (!b.active || b.team !== 'enemy' || this.phase !== 'wave' || this.player.invuln > 0) return;
    b.destroy();
    this.hitPlayer(b.damage, b.x, b.y);
  }

  private hitPlayer(amount: number, fromX: number, fromY: number): void {
    if (Math.random() < this.stats.dodge) {
      this.floatText(this.player.x, this.player.y - 26, 'MISS', '#9ad1ff', 13);
      this.player.invuln = 0.25;
      return;
    }
    const dmg = Math.max(1, amount - this.stats.armor);
    this.stats.hp -= dmg;
    this.player.invuln = BALANCE.invulnTime;
    this.cameras.main.shake(140, 0.008);
    this.cameras.main.flash(90, 255, 70, 70, false);
    this.floatText(this.player.x, this.player.y - 28, `-${Math.round(dmg)}`, '#ff5964', 15);

    const ang = Math.atan2(this.player.y - fromY, this.player.x - fromX);
    this.player.setVelocity(Math.cos(ang) * 330, Math.sin(ang) * 330);

    if (this.stats.hp <= 0) {
      this.stats.hp = 0;
      this.die();
    }
  }

  private die(): void {
    this.phase = 'dead';
    this.poofRed.explode(34, this.player.x, this.player.y);
    this.cameras.main.shake(420, 0.02);
    this.player.setVisible(false);
    if (this.player.body) (this.player.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
    this.time.delayedCall(1300, () => this.scene.launch('GameOver', { victory: false }));
  }

  // ================= waves & flow =================

  nextWave(): void {
    this.wave += 1;
    this.waveLen = waveLength(this.wave);
    this.waveTime = this.waveLen;
    this.phase = 'wave';
    this.spawnTimer = 0.9;

    const boss = isBossWave(this.wave);
    this.banner(`WAVE ${this.wave}`, boss ? '👑 CHIEF SPOOD APPROACHES!' : 'SURVIVE!');

    const burst = 3 + Math.floor(this.wave * 0.8);
    for (let i = 0; i < burst; i++) this.spawnEnemy();
    if (boss) this.spawnBoss();
  }

  private endWave(): void {
    if (this.phase !== 'wave') return;
    this.phase = 'intermission';

    // sweep the remaining horde
    for (const e of this.enemies.getChildren() as Enemy[]) {
      if (!e.active) continue;
      if (e.body) (e.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
      this.tweens.add({ targets: e, alpha: 0, duration: 280, onComplete: () => e.destroy() });
    }
    for (const b of this.ebullets.getChildren() as Bullet[]) b.destroy();
    this.boss = null;

    if (this.wave >= WAVES_TO_WIN) {
      this.victory();
      return;
    }

    this.banner(`WAVE ${this.wave} CLEAR!`, '');
    if (this.pendingDrafts > 0) this.openDraft();
    else this.openShop();
  }

  private victory(): void {
    this.phase = 'victory';
    this.confetti.explode(90, WORLD.width / 2, WORLD.height / 3);
    this.time.delayedCall(200, () => this.confetti.explode(70, WORLD.width / 3, WORLD.height / 2.4));
    this.time.delayedCall(450, () => this.confetti.explode(70, (WORLD.width * 2) / 3, WORLD.height / 2.4));
    this.time.delayedCall(1500, () => this.scene.launch('GameOver', { victory: true }));
  }

  openDraft(): void {
    this.scene.launch('Draft', { pending: this.pendingDrafts });
  }

  applyDraft(card: DraftCard): void {
    this.pendingDrafts = Math.max(0, this.pendingDrafts - 1);
    switch (card.kind) {
      case 'stat':
        card.up.apply(this.stats);
        this.stacks[card.up.id] = (this.stacks[card.up.id] ?? 0) + 1;
        break;
      case 'heal':
        this.player.heal(card.amount);
        break;
      case 'newWeapon':
        this.addWeapon(card.weaponId);
        break;
      case 'weaponLevel': {
        const w = this.weapons.find((x) => x.def.id === card.weaponId);
        if (w) w.level = Math.min(BALANCE.maxWeaponLevel, w.level + 1);
        break;
      }
    }
    // remember what was picked so the shop can confirm it
    const extra = card.kind === 'weaponLevel'
      ? ` → Lv${this.weapons.find((x) => x.def.id === card.weaponId)?.level ?? '?'}`
      : '';
    this.lastPickInfo = `${cardIcon(card)} ${cardTitle(card)}${extra}: ${cardDesc(card).replace(/\n/g, ' ')}`;
  }

  openShop(): void {
    this.shopOffers = buildShop(this.wave, this.stacks, this.weapons);
    this.scene.launch('Shop', { wave: this.wave });
  }

  applyShopOffer(o: ShopOffer): boolean {
    if (this.money < o.price) return false;
    this.money -= o.price;
    switch (o.kind) {
      case 'newWeapon':
        this.addWeapon(o.weaponId);
        break;
      case 'weaponLevel': {
        const w = this.weapons.find((x) => x.def.id === o.weaponId);
        if (w) w.level = Math.min(BALANCE.maxWeaponLevel, w.level + 1);
        break;
      }
      case 'stat':
        o.up.apply(this.stats);
        this.stacks[o.up.id] = (this.stacks[o.up.id] ?? 0) + 1;
        break;
    }
    return true;
  }

  addXp(n: number): void {
    this.xp += n;
    while (this.xp >= this.xpNeed) {
      this.xp -= this.xpNeed;
      this.level += 1;
      this.pendingDrafts += 1;
      this.xpNeed = xpForLevel(this.level);
      this.floatText(this.player.x, this.player.y - 34, 'LEVEL UP!', '#ffe066', 18);
      this.cameras.main.flash(120, 255, 224, 102, false);
    }
  }

  // ================= juice helpers =================

  private floatText(x: number, y: number, str: string, color: string, size: number): void {
    const t = this.add.text(x, y, str, {
      fontFamily: FONT, fontSize: `${size}px`, color, fontStyle: 'bold',
      stroke: '#000000', strokeThickness: 3
    }).setOrigin(0.5).setDepth(50);
    this.tweens.add({
      targets: t, y: y - 36, alpha: 0, duration: 620,
      ease: 'Cubic.easeOut', onComplete: () => t.destroy()
    });
  }

  private banner(main: string, sub: string): void {
    const { width: W, height: H } = WORLD;
    const t = this.add.text(W / 2, H * 0.32, main, {
      fontFamily: FONT, fontSize: '46px', color: '#ffffff', fontStyle: 'bold',
      stroke: '#000000', strokeThickness: 7
    }).setOrigin(0.5).setDepth(60).setAlpha(0).setScale(0.7);
    this.tweens.add({ targets: t, alpha: 1, scale: 1, duration: 240, ease: 'Back.easeOut' });
    this.time.delayedCall(1400, () => {
      this.tweens.add({ targets: t, alpha: 0, y: t.y - 22, duration: 380, onComplete: () => t.destroy() });
    });
    if (sub) {
      const s = this.add.text(W / 2, H * 0.32 + 44, sub, {
        fontFamily: FONT, fontSize: '19px', color: '#ffd166', fontStyle: 'bold',
        stroke: '#000000', strokeThickness: 5
      }).setOrigin(0.5).setDepth(60).setAlpha(0);
      this.time.delayedCall(260, () => {
        this.tweens.add({ targets: s, alpha: 1, duration: 240 });
      });
      this.time.delayedCall(1400, () => {
        this.tweens.add({ targets: s, alpha: 0, duration: 380, onComplete: () => s.destroy() });
      });
    }
  }
}