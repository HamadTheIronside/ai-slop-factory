---
name: publish-game
description: Package and publish a finished game in the AI Slop Factory repo — generate prompt.md from the Pi session, build the playable output, write meta.json, take a real thumbnail screenshot, rebuild the manifest, commit and push. Use when asked to add, package, or publish a game in this repo.
---

# Publish a game

Run everything from the repo root. `<slug>` is the game's folder name under `games/`.

Rules: game code is written only by the local model (you) — no human or
cloud-model code, ever. No site code lives in this repo. Never use a
specific model name in anything you write; say "a local model" or
"Basalt-Ada" (the engine that serves it).

## Steps

1. **Source + build.** Confirm the game is in `games/<slug>/source/` and
   builds. Build its static output into `games/<slug>/play/` with relative
   asset paths (the site embeds it in an iframe).
2. **prompt.md — generate, never write.** Run
   `node scripts/extract-prompt.mjs <slug>`. Never hand-write, summarize,
   or invent prompts. If the script cannot find the Pi session, stop and
   report that — do not create prompt.md yourself.
3. **meta.json.** Write `games/<slug>/meta.json` with: title, slug, date
   (today), genre, engine, model (exactly: "A local model via Basalt-Ada,
   driven via Pi"), description, controls, knownBugs (state honestly what
   came up in the build session and what is unverified), rating and
   slopScore (null unless Abdolah gave them), play: "play/index.html",
   thumbnail: "thumbnail.png".
4. **Thumbnail — real or missing.** Serve `games/<slug>/play/` locally and
   screenshot the menu/first screen with a headless browser if one is
   available; save it as `games/<slug>/thumbnail.png`. Never generate or
   fake an image. If no screenshot tool is available, say so in your
   report and leave the thumbnail missing.
5. **Manifest + verify.** Run `node scripts/build-manifest.mjs`. Check
   `games/<slug>/play/index.html` exists and `manifest.json` now lists
   the slug.
6. **Commit + push.** Commit everything for this game with the repo's
   configured identity and push. Report what you did, the commit hash,
   and anything unverified (e.g. known bugs you did not re-test).
