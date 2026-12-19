# 🥔 Spud Storm

A Brotato-like arena survivor built with **Phaser 4**, **Vite** and **TypeScript**.
All art is baked procedurally at load time — zero external assets.

## How it plays

- **Move** with WASD / arrow keys. Weapons **fire automatically** at the nearest enemy.
- Kills drop **materials** 🟩 — they are both **XP** and **shop money**.
- Filling the XP bar queues a **level-up draft**: between waves you pick 1 of 4
  upgrade cards (stats, new weapons, weapon levels).
- After the drafts, a small **shop** sells weapons and stat items.
- Waves get denser and tougher; a **boss** crashes every 5th wave.
- Survive **20 waves** to win. Die and the run ends — press **R** to go again.

| Key | Action |
| --- | --- |
| WASD / arrows | move |
| 1–4 | pick draft card / buy shop item |
| Space / Enter | next wave (shop) · start (menu) |
| P / Esc | pause |
| R | restart (game over) |

## Develop

```bash
npm install
npm run dev        # vite dev server on :5173
```

## Build

```bash
npm run build      # typecheck + vite build -> dist/
npm run preview    # serve the production build
```

## Layout

```
src/
  main.ts            Phaser game setup
  config.ts          world size + all balance tunables
  types.ts           shared interfaces
  textures.ts        procedural texture baking (canvas primitives)
  data/              weapons, enemies, stat-upgrade definitions
  systems/offers.ts  draft-card + shop-stock generators
  entities/          Player, Enemy, Bullet, Pickup
  scenes/            Boot, Menu, Game, Hud, Draft, Shop, GameOver
```