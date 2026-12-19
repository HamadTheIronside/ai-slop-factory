// ─────────────────────────────────────────────────────────────────────────────
// Level data. The whole game is driven by this file — to add a level, append
// one more LevelDef to LEVELS at the bottom. Nothing else needs to change.
//
// Coordinates: x grows right, y grows DOWN, (0,0) is the top-left of the level.
// A rect is { x, y, w, h } — x/y is its top-left corner.
//
// Entity kinds:
//   solid      — plain floor/wall. Looks real, is real.
//   crumble    — looks identical to solid, but collapses ~0.5s after you step
//                on it. Keep moving!
//   fake       — looks identical to solid, vanishes the instant you land on it.
//   hidden     — invisible but solid. Faintly shimmers when you get close.
//   spikes     — static spike strip. Touching it kills you.
//   popSpikes  — hidden spike bed that erupts from the ground when the player
//                enters `trigger` (another rect). Deadly once popped.
//   mover      — platform sliding between `rect` and `to` (same w/h, new x/y).
//                `speed` is px/second, default 110.
//   door       — the real exit. Touch it to finish the level.
//   decoyDoor  — looks exactly like the real door. Touching it… doesn't work.
// ─────────────────────────────────────────────────────────────────────────────

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type EntityDef =
  | { kind: 'solid'; rect: Rect }
  | { kind: 'crumble'; rect: Rect }
  | { kind: 'fake'; rect: Rect }
  | { kind: 'hidden'; rect: Rect }
  | { kind: 'spikes'; rect: Rect }
  | { kind: 'popSpikes'; rect: Rect; trigger: Rect }
  | { kind: 'mover'; rect: Rect; to: { x: number; y: number }; speed?: number }
  | { kind: 'door'; rect: Rect }
  | { kind: 'decoyDoor'; rect: Rect };

export interface LevelDef {
  /** Shown in the HUD, e.g. "Level 1". */
  name: string;
  /** Small flavour line under the level name. */
  tagline: string;
  /** Level size in pixels. The camera is clamped to this box. */
  width: number;
  height: number;
  /** Player spawn, top-left corner of the player (24x32 px). */
  spawn: { x: number; y: number };
  entities: EntityDef[];
}

// ── Level 1: "The Floor Lies" ────────────────────────────────────────────────
// Mean but fair: every trap is visible-or-learnable, death restarts instantly.
// Pits are lined with spikes — falling is never a free pass.
const level1: LevelDef = {
  name: 'Level 1',
  tagline: 'The floor lies.',
  width: 2600,
  height: 540,
  spawn: { x: 48, y: 412 },
  entities: [
    // Starting ground.
    { kind: 'solid', rect: { x: 0, y: 460, w: 420, h: 80 } },

    // Honest spike pit (420 → 580): you can see it, you can jump it.
    { kind: 'solid', rect: { x: 420, y: 510, w: 160, h: 30 } },
    { kind: 'spikes', rect: { x: 436, y: 486, w: 128, h: 24 } },

    // Short landing pad (580 → 700).
    { kind: 'solid', rect: { x: 580, y: 460, w: 120, h: 80 } },

    // THE TRAP: a stretch of "floor" (700 → 840) that looks exactly like the
    // real thing but vanishes the instant you step on it. Spike pit below.
    // The honest way past: jump the whole thing.
    { kind: 'fake', rect: { x: 700, y: 460, w: 140, h: 20 } },
    { kind: 'solid', rect: { x: 700, y: 510, w: 140, h: 30 } },
    { kind: 'spikes', rect: { x: 700, y: 486, w: 140, h: 24 } },

    // Corridor part 1 (840 → 1040) with a spike bed that erupts almost the
    // instant you step on its trigger. Jump it — and the spiked gap after.
    { kind: 'solid', rect: { x: 840, y: 460, w: 200, h: 80 } },
    {
      kind: 'popSpikes',
      rect: { x: 984, y: 432, w: 48, h: 28 },
      trigger: { x: 956, y: 380, w: 28, h: 80 }
    },

    // Spiked gap (1040 → 1120).
    { kind: 'solid', rect: { x: 1040, y: 510, w: 80, h: 30 } },
    { kind: 'spikes', rect: { x: 1040, y: 486, w: 80, h: 24 } },

    // Corridor part 2 (1120 → 1400), second spike bed, same rules.
    { kind: 'solid', rect: { x: 1120, y: 460, w: 280, h: 80 } },
    {
      kind: 'popSpikes',
      rect: { x: 1264, y: 432, w: 48, h: 28 },
      trigger: { x: 1236, y: 380, w: 28, h: 80 }
    },

    // Invisible bridge (1400 → 1650) over a spiked pit. Small platforms,
    // real gaps. Fall = spikes.
    { kind: 'solid', rect: { x: 1400, y: 510, w: 250, h: 30 } },
    { kind: 'spikes', rect: { x: 1400, y: 486, w: 250, h: 24 } },
    { kind: 'hidden', rect: { x: 1450, y: 430, w: 60, h: 20 } },
    { kind: 'hidden', rect: { x: 1570, y: 430, w: 60, h: 20 } },

    // Solid ground (1650 → 2040) with a decoy door — identical to the exit —
    // and a second fake-floor hole halfway across it.
    { kind: 'solid', rect: { x: 1650, y: 460, w: 250, h: 80 } },
    { kind: 'decoyDoor', rect: { x: 1740, y: 396, w: 44, h: 64 } },
    { kind: 'fake', rect: { x: 1900, y: 460, w: 80, h: 20 } },
    { kind: 'solid', rect: { x: 1900, y: 510, w: 80, h: 30 } },
    { kind: 'spikes', rect: { x: 1900, y: 486, w: 80, h: 24 } },
    { kind: 'solid', rect: { x: 1980, y: 460, w: 60, h: 80 } },

    // Final pit (2040 → 2340), spiked, crossed by a fast sliding platform.
    { kind: 'solid', rect: { x: 2040, y: 510, w: 300, h: 30 } },
    { kind: 'spikes', rect: { x: 2040, y: 486, w: 300, h: 24 } },
    {
      kind: 'mover',
      rect: { x: 2060, y: 430, w: 70, h: 16 },
      to: { x: 2250, y: 430 },
      speed: 130
    },

    // Victory ground + the real door.
    { kind: 'solid', rect: { x: 2340, y: 440, w: 260, h: 100 } },
    { kind: 'door', rect: { x: 2480, y: 376, w: 44, h: 64 } }
  ]
};

// ── Level 2: "Running Fumes" ────────────────────────────────────────────────
// Harder than level 1: a sprint-across crumble bridge, a fake/solid rhythm
// section, an invisible bridge, two decoy doors, a fast mover and a spike bed
// guarding the exit. Every pit is spiked — no free falls.
const level2: LevelDef = {
  name: 'Level 2',
  tagline: 'The floors are tired of you.',
  width: 3100,
  height: 540,
  spawn: { x: 48, y: 412 },
  entities: [
    // Start ground (0 → 280).
    { kind: 'solid', rect: { x: 0, y: 460, w: 280, h: 80 } },

    // Crumble bridge over a spiked pit (280 → 750). Four flush tiles: sprint
    // across without stopping, or each one quits under you ~0.5s after it
    // takes your weight.
    { kind: 'solid', rect: { x: 280, y: 510, w: 470, h: 30 } },
    { kind: 'spikes', rect: { x: 280, y: 486, w: 470, h: 24 } },
    { kind: 'crumble', rect: { x: 350, y: 460, w: 100, h: 20 } },
    { kind: 'crumble', rect: { x: 450, y: 460, w: 100, h: 20 } },
    { kind: 'crumble', rect: { x: 550, y: 460, w: 100, h: 20 } },
    { kind: 'crumble', rect: { x: 650, y: 460, w: 100, h: 20 } },

    // Brief rest (750 → 910).
    { kind: 'solid', rect: { x: 750, y: 460, w: 160, h: 80 } },

    // Fake/solid rhythm section (910 → 1400) over one long spike pit:
    // hop fake, land solid, hop fake, land solid. Hesitate anywhere and the
    // floor stops being floor.
    { kind: 'solid', rect: { x: 910, y: 510, w: 490, h: 30 } },
    { kind: 'spikes', rect: { x: 910, y: 486, w: 490, h: 24 } },
    { kind: 'solid', rect: { x: 910, y: 460, w: 100, h: 80 } },
    { kind: 'fake', rect: { x: 1010, y: 460, w: 80, h: 20 } },
    { kind: 'solid', rect: { x: 1090, y: 460, w: 100, h: 80 } },
    { kind: 'fake', rect: { x: 1190, y: 460, w: 80, h: 20 } },
    { kind: 'solid', rect: { x: 1270, y: 460, w: 130, h: 80 } },

    // Checkpoint-ish ground (1400 → 1660) with a decoy door and a pop-spike
    // bed with ~240ms of warning before it erupts.
    { kind: 'solid', rect: { x: 1400, y: 460, w: 260, h: 80 } },
    { kind: 'decoyDoor', rect: { x: 1450, y: 396, w: 44, h: 64 } },
    { kind: 'popSpikes', rect: { x: 1500, y: 432, w: 40, h: 28 }, trigger: { x: 1408, y: 380, w: 26, h: 80 } },

    // Invisible bridge over spikes (1660 → 2200). Three faint platforms;
    // the gaps between them are real.
    { kind: 'solid', rect: { x: 1660, y: 510, w: 540, h: 30 } },
    { kind: 'spikes', rect: { x: 1660, y: 486, w: 540, h: 24 } },
    { kind: 'hidden', rect: { x: 1700, y: 430, w: 160, h: 20 } },
    { kind: 'hidden', rect: { x: 1880, y: 420, w: 120, h: 20 } },
    { kind: 'hidden', rect: { x: 2040, y: 430, w: 120, h: 20 } },

    // Landing ground (2200 → 2380) with the second decoy door.
    { kind: 'solid', rect: { x: 2200, y: 460, w: 180, h: 80 } },
    { kind: 'decoyDoor', rect: { x: 2250, y: 396, w: 44, h: 64 } },

    // Final spiked pit (2380 → 2780), crossed by a fast sliding platform.
    { kind: 'solid', rect: { x: 2380, y: 510, w: 400, h: 30 } },
    { kind: 'spikes', rect: { x: 2380, y: 486, w: 400, h: 24 } },
    {
      kind: 'mover',
      rect: { x: 2400, y: 430, w: 60, h: 16 },
      to: { x: 2640, y: 430 },
      speed: 170
    },

    // Exit ground (2780 → 3100). A spike bed guards the door: land short of
    // it, let it pop, then jump it — or land long and walk straight in.
    { kind: 'solid', rect: { x: 2780, y: 440, w: 320, h: 100 } },
    { kind: 'popSpikes', rect: { x: 2878, y: 412, w: 48, h: 28 }, trigger: { x: 2790, y: 370, w: 26, h: 70 } },
    { kind: 'door', rect: { x: 2980, y: 376, w: 44, h: 64 } }
  ]
};

// ── All levels, in play order ────────────────────────────────────────────────
// Add level 3 like this:
//
//   const level3: LevelDef = { name: 'Level 3', tagline: '…', width: …, … };
//   export const LEVELS: LevelDef[] = [level1, level2, level3];
//
export const LEVELS: LevelDef[] = [level1, level2];