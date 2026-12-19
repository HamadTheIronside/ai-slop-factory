import { BALANCE } from '../config';
import { SNACK, STAT_UPGRADES, type StatUpgrade } from '../data/upgrades';
import { WEAPONS, weaponById } from '../data/weapons';
import type { WeaponInstance } from '../types';

// ---------------- draft (level-up picks) ----------------

export type DraftCard =
  | { kind: 'stat'; up: StatUpgrade }
  | { kind: 'newWeapon'; weaponId: string }
  | { kind: 'weaponLevel'; weaponId: string }
  | { kind: 'heal'; amount: number };

export function cardTitle(card: DraftCard): string {
  switch (card.kind) {
    case 'stat': return card.up.name;
    case 'heal': return 'Snack';
    case 'newWeapon': return `NEW: ${weaponById(card.weaponId).name}`;
    case 'weaponLevel': {
      const w = weaponById(card.weaponId);
      return `${w.icon} ${w.name} Lv+1`;
    }
  }
}

export function cardIcon(card: DraftCard): string {
  switch (card.kind) {
    case 'stat': return card.up.icon;
    case 'heal': return SNACK.icon;
    case 'newWeapon': return weaponById(card.weaponId).icon;
    case 'weaponLevel': return weaponById(card.weaponId).icon;
  }
}

export function cardDesc(card: DraftCard): string {
  switch (card.kind) {
    case 'stat': return card.up.desc;
    case 'heal': return SNACK.desc;
    case 'newWeapon': {
      const w = weaponById(card.weaponId);
      return `${w.desc}\nDMG ${w.damage} · ${w.count}x projectile${w.count > 1 ? 's' : ''}`;
    }
    case 'weaponLevel': {
      const w = weaponById(card.weaponId);
      return `+15% damage and\n-6% cooldown for ${w.name}`;
    }
  }
}

export function cardColor(card: DraftCard): number {
  switch (card.kind) {
    case 'newWeapon': return 0x59a7ff;
    case 'weaponLevel': return 0xffd166;
    case 'heal': return 0x7bf07b;
    case 'stat': return 0xc77dff;
  }
}

function shuffle<T>(arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function buildDraft(
  stacks: Record<string, number>,
  weapons: WeaponInstance[],
  count = 4
): DraftCard[] {
  const cards: DraftCard[] = [];

  for (const up of STAT_UPGRADES) {
    if ((stacks[up.id] ?? 0) < up.max) cards.push({ kind: 'stat', up });
  }
  if (weapons.length < BALANCE.weaponSlots) {
    const owned = new Set(weapons.map((w) => w.def.id));
    for (const w of WEAPONS) {
      if (!owned.has(w.id)) cards.push({ kind: 'newWeapon', weaponId: w.id });
    }
  }
  for (const w of weapons) {
    if (w.level < BALANCE.maxWeaponLevel) cards.push({ kind: 'weaponLevel', weaponId: w.def.id });
  }

  shuffle(cards);
  const out = cards.slice(0, count);
  while (out.length < count) out.push({ kind: 'heal', amount: 5 });
  return out;
}

// ---------------- shop ----------------

export type ShopOffer =
  | { kind: 'newWeapon'; weaponId: string; price: number }
  | { kind: 'weaponLevel'; weaponId: string; price: number }
  | { kind: 'stat'; up: StatUpgrade; price: number };

export function offerTitle(o: ShopOffer): string {
  switch (o.kind) {
    case 'newWeapon': return weaponById(o.weaponId).name;
    case 'weaponLevel': return `${weaponById(o.weaponId).name} Lv+1`;
    case 'stat': return o.up.name;
  }
}

export function offerIcon(o: ShopOffer): string {
  switch (o.kind) {
    case 'newWeapon': return weaponById(o.weaponId).icon;
    case 'weaponLevel': return weaponById(o.weaponId).icon;
    case 'stat': return o.up.icon;
  }
}

export function offerDesc(o: ShopOffer): string {
  switch (o.kind) {
    case 'newWeapon': return weaponById(o.weaponId).desc;
    case 'weaponLevel': return '+15% damage, -6% cooldown';
    case 'stat': return o.up.desc;
  }
}

export function buildShop(
  wave: number,
  stacks: Record<string, number>,
  weapons: WeaponInstance[],
  count = 3
): ShopOffer[] {
  const offers: ShopOffer[] = [];

  if (weapons.length < BALANCE.weaponSlots) {
    const owned = new Set(weapons.map((w) => w.def.id));
    for (const w of WEAPONS) {
      if (!owned.has(w.id)) offers.push({ kind: 'newWeapon', weaponId: w.id, price: 26 + wave * 6 });
    }
  }
  for (const w of weapons) {
    if (w.level < BALANCE.maxWeaponLevel) {
      offers.push({ kind: 'weaponLevel', weaponId: w.def.id, price: 20 + wave * 5 });
    }
  }
  const statPool = shuffle([...STAT_UPGRADES.filter((u) => (stacks[u.id] ?? 0) < u.max)]);
  for (let i = 0; i < 2; i++) {
    const up = statPool[i] ?? SNACK;
    offers.push({ kind: 'stat', up, price: 14 + wave * 4 });
  }

  shuffle(offers);
  const out = offers.slice(0, count);
  while (out.length < count) out.push({ kind: 'stat', up: SNACK, price: 10 + wave * 3 });
  return out;
}