import type { Stats } from '../types';

export interface StatUpgrade {
  id: string;
  name: string;
  icon: string;
  desc: string;
  max: number; // max stacks per run
  apply: (s: Stats) => void;
  fmt?: (s: Stats) => string; // current value, shown on the card
}

export const STAT_UPGRADES: StatUpgrade[] = [
  { id: 'hp', name: 'Vitality', icon: '❤️', desc: '+3 Max HP\n(and heal 3)', max: 12, apply: (s) => { s.maxHp += 3; s.hp = Math.min(s.maxHp, s.hp + 3); }, fmt: (s) => `${Math.round(s.maxHp)} max HP` },
  { id: 'dmg', name: 'Raw Power', icon: '💪', desc: '+12% Damage', max: 12, apply: (s) => { s.damagePct += 0.12; }, fmt: (s) => `+${Math.round(s.damagePct * 100)}% damage` },
  { id: 'atkspd', name: 'Trigger Finger', icon: '⏩', desc: '+12% Attack Speed', max: 10, apply: (s) => { s.atkSpeedPct += 0.12; }, fmt: (s) => `+${Math.round(s.atkSpeedPct * 100)}% attack speed` },
  { id: 'crit', name: 'Deadly Precision', icon: '✨', desc: '+6% Crit Chance\n(crits deal 2x)', max: 10, apply: (s) => { s.critChance = Math.min(1, s.critChance + 0.06); }, fmt: (s) => `${Math.round(s.critChance * 100)}% crit chance` },
  { id: 'armor', name: 'Plating', icon: '🛡️', desc: '+1 Armor\n(flat damage reduction)', max: 8, apply: (s) => { s.armor += 1; }, fmt: (s) => `${s.armor} armor` },
  { id: 'dodge', name: 'Nimble', icon: '💨', desc: '+7% Dodge chance', max: 8, apply: (s) => { s.dodge = Math.min(0.6, s.dodge + 0.07); }, fmt: (s) => `${Math.round(s.dodge * 100)}% dodge` },
  { id: 'regen', name: 'Regrowth', icon: '🌿', desc: '+0.6 HP per second', max: 6, apply: (s) => { s.regen += 0.6; }, fmt: (s) => `${s.regen.toFixed(1)} hp/s regen` },
  { id: 'speed', name: 'Turbo Roots', icon: '👟', desc: '+10% Move Speed', max: 5, apply: (s) => { s.speedPct += 0.1; }, fmt: (s) => `+${Math.round(s.speedPct * 100)}% move speed` },
  { id: 'pickup', name: 'Magnetism', icon: '🧲', desc: '+45 Pickup Range', max: 5, apply: (s) => { s.pickup += 45; }, fmt: (s) => `${Math.round(s.pickup)}px pickup range` },
  { id: 'lifesteal', name: 'Vampirism', icon: '🩸', desc: '+4% Lifesteal', max: 6, apply: (s) => { s.lifesteal = Math.min(0.3, s.lifesteal + 0.04); }, fmt: (s) => `${Math.round(s.lifesteal * 100)}% lifesteal` }
];

// Always-available fallback card so drafts never run dry.
export const SNACK: StatUpgrade = {
  id: 'snack', name: 'Snack', icon: '🍟', desc: 'Heal 5 HP right now', max: 99,
  apply: (s) => { s.hp = Math.min(s.maxHp, s.hp + 5); }
};