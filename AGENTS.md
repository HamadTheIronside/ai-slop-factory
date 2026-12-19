# AGENTS.md

How this repo works, and how to add a game.

## Rules

- Game code is written **only** by the local model (Basalt-Ada via Pi).
  No human or cloud-model edits to game code — ever.
- Humans and other agents may touch only: `meta.json`, `prompt.md`,
  thumbnails, the manifest, and docs like this one.
- No site code lives here. Pages live in `theironside-website`.

## Setup (on Abdolah's pc)

1. Start the model server: `~/basalt-ada-exp/start-qwen.sh`
   (Basalt-Ada, OpenAI API on `127.0.0.1:8080`; stop: `stop-qwen.sh`).
2. Pi is preconfigured to use it (provider `basalt` in
   `~/.pi/agent/models.json`). Just run `pi`.
3. Keep every Pi session — its prompts are archived verbatim.

## Publishing with Pi

To publish a finished game, run Pi in this repo and use
`/skill:publish-game <slug>` (or ask the model to use the publish-game
skill). It runs the whole pipeline below.

## Adding a game

1. `games/<slug>/source/` — the model builds the game here, in Pi.
2. Build the static output into `games/<slug>/play/`.
3. Add `meta.json`, generate `prompt.md` with
   `node scripts/extract-prompt.mjs <slug>` (never hand-write it), and
   `thumbnail.png` (a real screenshot of the game running).
4. Run `node scripts/build-manifest.mjs`.
5. Commit and push. The website picks the game up at its next build.
