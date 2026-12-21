import type { SpeedId } from './constants';
import { SPEED_ORDER } from './constants';

// All persistence is defensive: private browsing / disabled storage must
// never stop the game from running.
const PREFIX = 'nokia-snake-v1';

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(`${PREFIX}:${key}`);
  } catch {
    return null;
  }
}

function write(key: string, value: string): void {
  try {
    window.localStorage.setItem(`${PREFIX}:${key}`, value);
  } catch {
    // ignore quota / privacy errors
  }
}

function parseScore(value: string | null): number {
  const n = Number.parseInt(value ?? '', 10);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export function loadHighScore(speed: SpeedId): number {
  return parseScore(read(`high:${speed}`));
}

export function saveHighScore(speed: SpeedId, score: number): void {
  write(`high:${speed}`, String(Math.max(0, Math.floor(score))));
}

export function loadSpeed(): SpeedId {
  const stored = read('speed');
  return SPEED_ORDER.includes(stored as SpeedId) ? (stored as SpeedId) : 'classic';
}

export function saveSpeed(speed: SpeedId): void {
  write('speed', speed);
}

export function loadMuted(): boolean {
  return read('muted') === '1';
}

export function saveMuted(muted: boolean): void {
  write('muted', muted ? '1' : '0');
}
