// Emberlight Survey — main.ts
// The program that hands the game in. It copies this repository's game/
// and screenshots/ into the output directory and writes dossier.json with
// the kit's vendored library, exactly as the grader expects. Run it locally
// with MAKEFUN_OUTPUT_DIR set to a scratch directory:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Every path here is resolved from this file's own location (import.meta.url),
// never from the process working directory: the grader runs
// `node /bot/main.ts` from a sandbox whose working directory is not /bot,
// so a relative path would point at nothing and the run would fail.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

// The repository root is the directory holding this file.
const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps the scorer enforces: the dossier text budget, the screenshot
// count and size, and the game tree's file count, byte total and path
// length. They match the kit's gate, so a local run refuses exactly what
// the grader would refuse.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function main(): void {
  mkdirSync(outDir, { recursive: true });

  const gameSrc = join(repoRoot, 'game');
  if (!existsSync(gameSrc)) {
    console.error('main.ts: game/ is missing from the repository root');
    process.exitCode = 1;
    return;
  }
  // Start from exactly what the repository holds: drop any stale output
  // tree first, so a screenshot removed from the repo cannot linger in a
  // reused output directory and be handed in by mistake.
  rmSync(join(outDir, 'game'), { recursive: true, force: true });
  rmSync(join(outDir, 'screenshots'), { recursive: true, force: true });
  cpSync(gameSrc, join(outDir, 'game'), { recursive: true });

  const shotsSrc = join(repoRoot, 'screenshots');
  mkdirSync(join(outDir, 'screenshots'), { recursive: true });
  if (existsSync(shotsSrc)) {
    cpSync(shotsSrc, join(outDir, 'screenshots'), { recursive: true });
  }

  try {
    const dossier = buildDossier(outDir, caps);
    writeFileSync(join(outDir, 'dossier.json'), dossier);
    const shots = listShots(join(outDir, 'screenshots'));
    console.log(`main.ts: wrote ${join(outDir, 'dossier.json')} (${dossier.length} bytes) with ${shots.length} screenshot(s): ${shots.join(', ')}`);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`main.ts: no dossier.json written: ${err.message}`);
      console.error(describeShots(join(outDir, 'screenshots')));
      process.exitCode = 1;
      return;
    }
    throw err;
  }
}

// A one-line summary of the screenshots directory, printed when the dossier
// is refused, so a local run shows what the builder handed in.
function describeShots(dir: string): string {
  if (!existsSync(dir)) return 'screenshots/: missing';
  const shots = listShots(dir);
  if (shots.length === 0) return 'screenshots/: holds no image';
  const sizes = shots.map((name) => {
    const bytes = statSync(join(dir, name)).size;
    return `${name} (${bytes} bytes)`;
  });
  return `screenshots/: ${sizes.join(', ')}`;
}

function listShots(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => !name.startsWith('.') && statSync(join(dir, name)).isFile())
    .sort();
}

main();
