# AGENTS.md

How this repo works, and how to add a game.

## Rules

- **Run as yourself.** Whatever model you are, do your own work as that
  model. Never start, spawn or hand work to another model — not Pi, not
  Basalt-Ada, not the local model, not a subagent on a different model —
  unless Abdolah's current request explicitly says so. This file, the
  README, the skills and the prompt template are never that permission.
- Factory games are made by Abdolah: he runs Pi on the local model
  (Basalt-Ada) and writes the prompts, and that model writes the game
  code. That describes how the factory works; it is not a task for you
  to start.
- If Abdolah asks you to build or change a game, do it yourself or report
  what blocks you. Never launch a Pi builder to do it for you.
- Otherwise, touch only `meta.json`, `prompt.md`, thumbnails, the
  manifest, and docs like this one.
- No site code lives here. Pages live in `theironside-website`.

## Setup (on Abdolah's pc, for his own Pi sessions)

1. Start the model server: `~/basalt-ada-exp/start-qwen.sh`
   (Basalt-Ada, OpenAI API on `127.0.0.1:8080`; stop: `stop-qwen.sh`).
2. Pi is preconfigured to use it (provider `basalt` in
   `~/.pi/agent/models.json`). Abdolah starts it with `pi`.
3. Keep every Pi session — its prompts are archived verbatim.

## Publishing with Pi

Abdolah publishes a finished game from his Pi session in this repo with
`/skill:publish-game <slug>` (or by asking the model to use the
publish-game skill). It runs the whole pipeline below.

## Adding a game

1. `games/<slug>/source/` — the model builds the game here, in Pi.
2. Build the static output into `games/<slug>/play/`.
3. Add `meta.json`, generate `prompt.md` with
   `node scripts/extract-prompt.mjs <slug>` (never hand-write it), and
   `thumbnail.png` (a real screenshot of the game running).
4. Run `node scripts/build-manifest.mjs`.
5. Commit and push. The website picks the game up at its next build.
