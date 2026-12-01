// main.ts — the entry program for EMBERWOOD: Survive the Long Night.
// Node 22, standard library only. It copies game/ and screenshots/ from
// this repository into the output directory and writes dossier.json with
// buildDossier from vendor/makefun-game.ts. It runs twice and writes the
// same bytes both times: no timestamps, no random data, sorted walks.

import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

// The scorer's caps for this bounty: text 160 KiB, at most 4 screenshots
// of at most 256 KiB each, game/ at most 993 entries and 48 MiB, paths
// at most 1000 bytes.
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)));
const outDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

function fail(message: string): never {
  throw new Error(`main.ts: ${message}`);
}

function main(): void {
  const gameDir = join(repoRoot, 'game');
  const shotsDir = join(repoRoot, 'screenshots');
  if (!existsSync(gameDir)) fail(`game/ not found in ${repoRoot}`);
  if (!existsSync(shotsDir)) fail(`screenshots/ not found in ${repoRoot}`);

  // Start from a clean output directory so a second run cannot inherit
  // stale files from a first one.
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });

  cpSync(gameDir, join(outDir, 'game'), { recursive: true });
  cpSync(shotsDir, join(outDir, 'screenshots'), { recursive: true });

  const dossier = buildDossier(outDir, CAPS);
  // The gate refuses a dossier over 1.5 MiB; fail loudly here instead of
  // handing the top-level agent a bundle that cannot pass.
  if (dossier.byteLength > 1536 * 1024) {
    fail(`dossier.json is ${dossier.byteLength} bytes, over the 1.5 MiB gate cap`);
  }
  writeFileSync(join(outDir, 'dossier.json'), dossier);
}

main();
