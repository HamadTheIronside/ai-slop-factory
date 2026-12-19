#!/usr/bin/env node
// Generates games/<slug>/prompt.md from the Pi session that built the game.
// Pi saves every session as JSONL under ~/.pi/agent/sessions/ — those user
// messages are the prompts, verbatim. Never hand-write prompt.md.
//
// Usage (from the repo root):
//   node scripts/extract-prompt.mjs <slug> [--session <path-to-jsonl>] [--dry-run]
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join, resolve } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const sessionsDir = join(homedir(), '.pi', 'agent', 'sessions');

const args = process.argv.slice(2);
const slug = args.find((a) => !a.startsWith('--'));
const dryRun = args.includes('--dry-run');
const sessionFlag = args.indexOf('--session');
const sessionArg = sessionFlag >= 0 ? args[sessionFlag + 1] : null;

if (!slug) {
  console.error('usage: node scripts/extract-prompt.mjs <slug> [--session <path-to-jsonl>] [--dry-run]');
  process.exit(1);
}
const gameDir = join(root, 'games', slug);
if (!existsSync(gameDir)) {
  console.error(`no such game: games/${slug}`);
  process.exit(1);
}
const promptPath = join(gameDir, 'prompt.md');

const expandHome = (p) => (p.startsWith('~/') ? join(homedir(), p.slice(2)) : p);
const displayPath = (p) => (p.startsWith(homedir() + '/') ? '~/' + p.slice(homedir().length + 1) : p);

function mostRecentJsonl(dir) {
  if (!existsSync(dir)) return null;
  const files = readdirSync(dir)
    .filter((f) => f.endsWith('.jsonl'))
    .map((f) => join(dir, f))
    .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);
  return files[0] ?? null;
}

// Pi encodes a session folder from the project path:
// /home/abdolah/.t3/projects/2d-game -> --home-abdolah-.t3-projects-2d-game--
const encodeDir = (p) => '--' + p.replace(/^\//, '').replaceAll('/', '-') + '--';

function sessionCwd(file) {
  for (const line of readFileSync(file, 'utf8').split('\n').slice(0, 10)) {
    if (!line.trim()) continue;
    try {
      const o = JSON.parse(line);
      if (o.type === 'session') return o.cwd ?? null;
    } catch { /* keep looking */ }
  }
  return null;
}

function parseEntries(file) {
  const entries = [];
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    if (!line.trim()) continue;
    try { entries.push(JSON.parse(line)); } catch { /* skip malformed lines */ }
  }
  return entries;
}

function userTexts(entries) {
  return entries
    .filter((o) => o.type === 'message' && o.message?.role === 'user')
    .map((o) => {
      const c = o.message.content;
      if (typeof c === 'string') return c;
      if (Array.isArray(c)) return c.filter((p) => p?.type === 'text').map((p) => p.text ?? '').join('\n');
      return '';
    });
}

function sessionStartMs(file, entries) {
  const head = entries.find((o) => o.type === 'session');
  const t = head?.timestamp ? Date.parse(head.timestamp) : NaN;
  return Number.isNaN(t) ? statSync(file).mtimeMs : t;
}

// Root-session lookup. Games are now built from Pi sessions started in the
// repo root, so every game's session lands in the same root bucket and a
// plain "most recent in bucket" pick would grab the wrong game. Heuristic:
// a session belongs to a game if its content (user messages or tool calls)
// references `games/<slug>/` — the model creates and edits the game's files
// under that path. Among matches, prefer sessions whose first user message
// opens a game build ("Make a game…" / "Make me a game…"); break remaining
// ties by earliest session start. Deterministic: the same bucket always
// yields the same pick.
function findRootSession() {
  const bucket = join(sessionsDir, encodeDir(resolve(root)));
  if (!existsSync(bucket)) return null;
  const needle = `games/${slug}/`;
  const openers = [];
  const others = [];
  for (const f of readdirSync(bucket).filter((x) => x.endsWith('.jsonl'))) {
    const file = join(bucket, f);
    if (!readFileSync(file, 'utf8').includes(needle)) continue;
    const entries = parseEntries(file);
    const rec = { file, start: sessionStartMs(file, entries) };
    if (/make (me )?a game/i.test(userTexts(entries)[0] ?? '')) openers.push(rec);
    else others.push(rec);
  }
  const pool = openers.length > 0 ? openers : others;
  pool.sort((a, b) => a.start - b.start);
  return pool[0]?.file ?? null;
}

function findSession() {
  if (sessionArg) return { path: resolve(expandHome(sessionArg)), how: '--session flag' };

  // 1. The session an existing prompt.md already cites (covers games whose
  //    project folder moved after the session was recorded).
  if (existsSync(promptPath)) {
    const m = readFileSync(promptPath, 'utf8').match(/\.pi\/agent\/sessions\/[^\s)`]+\.jsonl/);
    if (m) {
      const p = join(homedir(), m[0]);
      if (existsSync(p)) return { path: p, how: 'session cited in existing prompt.md' };
    }
  }

  const gameDirs = [join(gameDir, 'source'), gameDir];

  // 2. The encoded session folder for the source dir or the game dir.
  for (const dir of gameDirs) {
    const found = mostRecentJsonl(join(sessionsDir, encodeDir(dir)));
    if (found) return { path: found, how: `most recent session for ${dir}` };
  }

  // 3. Root bucket: sessions started in the repo root, matched to this
  //    game by content (see findRootSession above).
  const rootHit = findRootSession();
  if (rootHit) return { path: rootHit, how: `root session referencing games/${slug}/` };

  // 4. Scan every session's header for a cwd matching the source/game dir.
  if (existsSync(sessionsDir)) {
    const matches = [];
    for (const folder of readdirSync(sessionsDir)) {
      const dir = join(sessionsDir, folder);
      for (const f of readdirSync(dir).filter((x) => x.endsWith('.jsonl'))) {
        const file = join(dir, f);
        if (gameDirs.includes(sessionCwd(file))) matches.push(file);
      }
    }
    matches.sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);
    if (matches[0]) return { path: matches[0], how: 'session header cwd match' };
  }
  return null;
}

const found = findSession();
if (!found || !existsSync(found.path)) {
  console.error(`no Pi session found for games/${slug} — pass one with --session <path-to-jsonl>`);
  process.exit(1);
}
console.error(`session: ${displayPath(found.path)} (${found.how})`);

// Extract only the human's messages, verbatim. In the JSONL these are
// type:"message" entries with message.role:"user"; content is a list of
// parts: {type:"text", text} and {type:"image", data, mimeType}.
// Pi appends an "[Attached image ...]" note to the text when an image is
// attached — that note is Pi's, not the human's, so it is stripped and
// replaced by the screenshot note in the output.
const prompts = [];
for (const line of readFileSync(found.path, 'utf8').split('\n')) {
  if (!line.trim()) continue;
  let o;
  try { o = JSON.parse(line); } catch { continue; }
  if (o.type !== 'message' || o.message?.role !== 'user') continue;
  const content = o.message.content;
  let text = '';
  let hasImage = false;
  if (typeof content === 'string') {
    text = content;
  } else if (Array.isArray(content)) {
    text = content.filter((p) => p?.type === 'text').map((p) => p.text ?? '').join('\n');
    hasImage = content.some((p) => p?.type === 'image');
  }
  text = text.replace(/\n*\[Attached image[^\]]*\]\s*$/, '').trim();
  if (!text && !hasImage) continue;
  prompts.push({ text, hasImage });
}
if (prompts.length === 0) {
  console.error('no user messages found in that session — prompt.md not written');
  process.exit(1);
}

const quote = ({ text, hasImage }) => {
  const lines = text ? text.split('\n').map((l) => (l ? `> ${l}` : '>')) : [];
  if (hasImage) lines.push('> *(with a screenshot attached)*');
  return lines.join('\n');
};

let out = `# The prompt\n\nVerbatim, from the Pi session that built this game\n(\`${displayPath(found.path)}\` on pc).\n\n## Main prompt\n\n${quote(prompts[0])}\n`;
if (prompts.length > 1) {
  out += `\n## Follow-up prompts in the same session\n\n${prompts.slice(1).map(quote).join('\n\n')}\n`;
}

// Lineage is hand-written history below the generated part — keep it verbatim.
if (existsSync(promptPath)) {
  const existing = readFileSync(promptPath, 'utf8');
  const idx = existing.indexOf('\n## Lineage');
  if (idx >= 0) out += '\n' + existing.slice(idx + 1);
}
if (!out.endsWith('\n')) out += '\n';

if (dryRun) {
  process.stdout.write(out);
  console.error(`dry run: ${prompts.length} prompt(s) extracted, nothing written`);
} else {
  writeFileSync(promptPath, out);
  console.log(`games/${slug}/prompt.md written from ${basename(found.path)} (${prompts.length} prompt(s))`);
}
