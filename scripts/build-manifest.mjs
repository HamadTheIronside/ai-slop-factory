// Regenerates manifest.json from games/*/meta.json.
// Run from the repo root: node scripts/build-manifest.mjs
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const gamesDir = join(root, 'games');
const games = [];
for (const name of readdirSync(gamesDir).sort()) {
  const metaPath = join(gamesDir, name, 'meta.json');
  if (!existsSync(metaPath)) continue;
  const meta = JSON.parse(readFileSync(metaPath, 'utf8'));
  if (!existsSync(join(gamesDir, name, 'prompt.md'))) {
    console.warn(`warning: games/${name}/prompt.md is missing — generate it with: node scripts/extract-prompt.mjs ${name}`);
  }
  games.push(meta);
}
games.sort((a, b) => (a.date < b.date ? 1 : -1));
writeFileSync(join(root, 'manifest.json'), JSON.stringify({ games }, null, 2) + '\n');
console.log(`manifest.json written with ${games.length} game(s)`);
