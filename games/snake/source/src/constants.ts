// Shared dimensions, palette and speed tuning for the game.
// The playfield uses a 20 x 14 grid; overlays are designed in a 320 x 224
// space and scaled to match the responsive board.

export const VIEW_W = 480;
export const VIEW_H = 840;

export const COLS = 20;
export const ROWS = 14;
export const CELL = 16;

export const LCD_X = 72;
export const LCD_Y = 92;
export const LCD_W = 336;
export const LCD_H = 314;

export const BOARD_X = 80;
export const BOARD_Y = 136;
export const BOARD_W = COLS * CELL; // 320
export const BOARD_H = ROWS * CELL; // 224

export const LCD = '#9bbc0f';
export const LCD_HEX = 0x9bbc0f;
export const INK = '#0f380f';
export const INK_HEX = 0x0f380f;
export const MID = '#306230';
export const MID_HEX = 0x306230;
export const LIGHT = '#b8d94a';
export const LIGHT_HEX = 0xb8d94a;

export const FONT = 'monospace';

export type SpeedId = 'classic' | 'fast' | 'insane';

export interface SpeedConfig {
  id: SpeedId;
  label: string;
  blurb: string;
  startMs: number;
  minMs: number;
  // Milliseconds shaved off the tick for every level gained (every 5 apples).
  stepMs: number;
}

export const SPEEDS: Record<SpeedId, SpeedConfig> = {
  classic: {
    id: 'classic',
    label: 'CLASSIC',
    blurb: 'ORIGINAL PACE',
    startMs: 180,
    minMs: 120,
    stepMs: 8
  },
  fast: {
    id: 'fast',
    label: 'FAST',
    blurb: 'QUICK REFLEXES',
    startMs: 130,
    minMs: 90,
    stepMs: 6
  },
  insane: {
    id: 'insane',
    label: 'INSANE',
    blurb: 'NO MERCY',
    startMs: 95,
    minMs: 70,
    stepMs: 5
  }
};

export const SPEED_ORDER: SpeedId[] = ['classic', 'fast', 'insane'];

export function cycleSpeed(current: SpeedId, step: number): SpeedId {
  const index = SPEED_ORDER.indexOf(current);
  const next = (index + step + SPEED_ORDER.length) % SPEED_ORDER.length;
  return SPEED_ORDER[next];
}
