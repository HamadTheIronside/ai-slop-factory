// Global tunables for the whole run.
export const WORLD = { width: 1280, height: 720 };

export const FONT = 'monospace';

export const WAVES_TO_WIN = 20;

export const BALANCE = {
  playerHp: 20,
  playerSpeed: 240,
  pickupRange: 110,
  invulnTime: 0.7,
  weaponSlots: 4,
  maxWeaponLevel: 5,
  xpBase: 12,
  xpGrowth: 1.32,
  hpMulPerWave: 0.32,
  dmgMulPerWave: 0.1,
  speedMulPerWave: 0.02,
  maxSpeedMul: 1.35,
  enemyCap: 130,
  waveLength: 24,
  bossWaveLength: 32,
  bossEvery: 5
};

export const isBossWave = (wave: number): boolean => wave % BALANCE.bossEvery === 0;

export const waveLength = (wave: number): number =>
  isBossWave(wave) ? BALANCE.bossWaveLength : BALANCE.waveLength;

export const xpForLevel = (level: number): number =>
  Math.floor(BALANCE.xpBase * Math.pow(BALANCE.xpGrowth, level - 1));

// Materials dropped per kill grow slowly so late waves feel richer.
export const matValue = (wave: number): number => 1 + Math.floor((wave - 1) / 3);

export const formatTime = (seconds: number): string => {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};