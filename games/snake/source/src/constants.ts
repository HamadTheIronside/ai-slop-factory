// Shared dimensions, palette and speed tuning for the game.
// Everything is laid out in a fixed 480 x 840 "stage" that is scaled to fit
// the real viewport, so the Nokia shell stays crisp on any screen.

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
  stepMs: number;
}

export const SPEEDS: Record<SpeedId, SpeedConfig> = {
  classic: {
    id: 'classic',
    label: 'CLASSIC',
    blurb: 'NOKIA 3310 PACE',
    startMs: 180,
    minMs: 75,
    stepMs: 5
  },
  fast: {
    id: 'fast',
    label: 'FAST',
    blurb: 'QUICK REFLEXES',
    startMs: 125,
    minMs: 60,
    stepMs: 4
  },
  insane: {
    id: 'insane',
    label: 'INSANE',
    blurb: 'NO MERCY',
    startMs: 88,
    minMs: 45,
    stepMs: 3
  }
};

export const SPEED_ORDER: SpeedId[] = ['classic', 'fast', 'insane'];

export function cycleSpeed(current: SpeedId, step: number): SpeedId {
  const index = SPEED_ORDER.indexOf(current);
  const next = (index + step + SPEED_ORDER.length) % SPEED_ORDER.length;
  return SPEED_ORDER[next];
}
