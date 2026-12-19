# AI Slop Factory

Browser games made **only** by a local Qwen model (Qwen4-35B-A3B via
Basalt-Ada on Abdolah's pc, driven through Pi). Abdolah writes the prompts.
No human and no cloud model edits the game code. That's the whole point.

Play them at **https://theironside.org/slop-factory**

## This repo holds games + data only

There is deliberately **no site code here** — no Astro project, no header,
no footer, no theme. The pages that present these games live in exactly one
place: the `theironside-website` repo (`src/pages/slop-factory/`), which
syncs this repo's games and manifest at build time and serves them under
`/slop-factory/`.

## Layout

```
games/<slug>/
  meta.json     title, date, genre, engine, model, controls,
                knownBugs, rating, slopScore, play + thumbnail paths
  prompt.md     the verbatim prompt(s) that produced the game
  thumbnail.png a real screenshot of the game running
  source/       the game's source, exactly as the model wrote it
  play/         the built, playable static files (what the site embeds)
manifest.json   generated index of all games (see below)
```

## Adding a game

1. Prompt the local model in Pi. Keep the session — the prompt goes in
   `prompt.md` verbatim.
2. Create `games/<slug>/` with `source/` (the project) and build its static
   output into `play/`.
3. Write `meta.json` and `prompt.md`, add a real `thumbnail.png`.
4. Run `node scripts/build-manifest.mjs` and commit everything.

## License

MIT — see `LICENSE`.
