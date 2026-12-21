import type { SpeedId } from './constants';
import { COLS, ROWS, SPEEDS } from './constants';

export type Direction = 'up' | 'down' | 'left' | 'right';

export interface Cell {
  x: number;
  y: number;
}

export interface StepResult {
  moved: boolean;
  ate: boolean;
  levelUp: boolean;
  died: boolean;
  won: boolean;
  scoreGain: number;
}

const VECTORS: Record<Direction, Cell> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 }
};

const OPPOSITE: Record<Direction, Direction> = {
  up: 'down',
  down: 'up',
  left: 'right',
  right: 'left'
};

export const DIRECTION_VECTORS = VECTORS;
export const OPPOSITE_DIRECTION = OPPOSITE;

// Pure grid game rules, independent of rendering and input. Easy to reason
// about and verify separately from Phaser.
export class SnakeGame {
  readonly cols = COLS;
  readonly rows = ROWS;

  snake: Cell[] = [];
  dir: Direction = 'right';
  food: Cell | null = null;
  score = 0;
  foodEaten = 0;
  level = 1;
  alive = true;
  won = false;
  speedId: SpeedId = 'classic';

  private turnQueue: Direction[] = [];
  private readonly rng: () => number;

  constructor(rng: () => number = Math.random) {
    this.rng = rng;
    this.reset('classic');
  }

  reset(speed: SpeedId): void {
    this.speedId = speed;
    const centerX = Math.floor(this.cols / 2);
    const centerY = Math.floor(this.rows / 2);
    // Classic three-segment snake, heading right from the middle of the LCD.
    this.snake = [
      { x: centerX, y: centerY },
      { x: centerX - 1, y: centerY },
      { x: centerX - 2, y: centerY }
    ];
    this.dir = 'right';
    this.turnQueue = [];
    this.food = null;
    this.score = 0;
    this.foodEaten = 0;
    this.level = 1;
    this.alive = true;
    this.won = false;
    this.spawnFood();
  }

  get tickMs(): number {
    const cfg = SPEEDS[this.speedId];
    return Math.max(cfg.minMs, cfg.startMs - (this.level - 1) * cfg.stepMs);
  }

  queueTurn(direction: Direction): boolean {
    if (!this.alive || this.won) return false;
    const reference = this.turnQueue.length > 0 ? this.turnQueue[this.turnQueue.length - 1] : this.dir;
    // Ignore duplicates and 180-degree reversals against the last committed turn.
    if (direction === reference || OPPOSITE[reference] === direction) return false;
    if (this.turnQueue.length >= 2) return false;
    this.turnQueue.push(direction);
    return true;
  }

  tick(): StepResult {
    if (!this.alive || this.won) {
      return { moved: false, ate: false, levelUp: false, died: false, won: this.won, scoreGain: 0 };
    }

    // Consume queued turns, skipping any that became invalid after the previous one.
    while (this.turnQueue.length > 0) {
      const next = this.turnQueue.shift() as Direction;
      if (next !== this.dir && OPPOSITE[this.dir] !== next) {
        this.dir = next;
        break;
      }
    }

    const head = this.snake[0];
    const v = VECTORS[this.dir];
    const nx = head.x + v.x;
    const ny = head.y + v.y;

    if (nx < 0 || ny < 0 || nx >= this.cols || ny >= this.rows) {
      this.alive = false;
      return { moved: false, ate: false, levelUp: false, died: true, won: false, scoreGain: 0 };
    }

    const eating = this.food !== null && this.food.x === nx && this.food.y === ny;
    // When not growing, the tail cell is vacated this same tick and is safe.
    const collisionLimit = eating ? this.snake.length : this.snake.length - 1;
    for (let i = 0; i < collisionLimit; i++) {
      if (this.snake[i].x === nx && this.snake[i].y === ny) {
        this.alive = false;
        return { moved: false, ate: false, levelUp: false, died: true, won: false, scoreGain: 0 };
      }
    }

    this.snake.unshift({ x: nx, y: ny });

    if (!eating) {
      this.snake.pop();
      return { moved: true, ate: false, levelUp: false, died: false, won: false, scoreGain: 0 };
    }

    const scoreGain = 10 * this.level;
    this.score += scoreGain;
    this.foodEaten++;
    const newLevel = 1 + Math.floor(this.foodEaten / 5);
    const levelUp = newLevel > this.level;
    if (levelUp) this.level = newLevel;

    this.spawnFood();
    let won = false;
    if (this.snake.length >= this.cols * this.rows) {
      won = true;
      this.alive = false;
      this.won = true;
    }

    return { moved: true, ate: true, levelUp, died: false, won, scoreGain };
  }

  private spawnFood(): void {
    const occupied = new Set<number>();
    for (const c of this.snake) occupied.add(c.y * this.cols + c.x);
    const free: Cell[] = [];
    for (let y = 0; y < this.rows; y++) {
      for (let x = 0; x < this.cols; x++) {
        if (!occupied.has(y * this.cols + x)) free.push({ x, y });
      }
    }
    if (free.length === 0) {
      this.food = null;
      this.won = true;
      this.alive = false;
      return;
    }
    const index = Math.min(free.length - 1, Math.floor(this.rng() * free.length));
    this.food = free[index];
  }
}
