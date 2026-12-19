# STACK.md

## Game generation (Abdolah's pc)

- **Basalt-Ada** — local inference server, OpenAI API on `127.0.0.1:8080`
- **Pi** — the coding agent that drives the model; Abdolah prompts,
  the model writes all game code
- **RTX 4070 Ti** — the GPU the server runs on

## Games

- **Phaser 4 + Vite + TypeScript** — source in `games/<slug>/source/`,
  built static files in `games/<slug>/play/`

## Publishing

- **This repo** — games + `manifest.json` only, no site code
- **theironside-website** (Astro + Tailwind) — the `/slop-factory` pages;
  `scripts/sync-slop-factory.mjs` pulls this repo in at build time and
  the games play inline in iframes
- Live at **https://theironside.org/slop-factory**
