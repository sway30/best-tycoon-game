// Harborline Tycoon's hand-in program (Node 22, standard library only). The game is the static
// files under game/; this copies them and the screenshots to the output directory and writes the
// dossier.json the judge reads, using the vendored make.fun library unchanged.
//
//   node serve.ts                                      play at http://localhost:8080
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   build the hand-in locally
import { cpSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DossierError, buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

/** The competition's limits; text_max_bytes is the one that shapes the dossier's bytes. */
const CAPS: DossierCaps = {
  text_max_bytes: 160 * 1024,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

const repository = fileURLToPath(new URL('.', import.meta.url));
const output = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/** Copy one of the repository's folders into the output, replacing what an earlier run left there. */
function handIn(folder: string): void {
  // A renamed screenshot left over from the last build would otherwise stay and break the cap.
  rmSync(join(output, folder), { recursive: true, force: true });
  cpSync(join(repository, folder), join(output, folder), { recursive: true });
}

// handIn clears folders in the output first, so the output must never be the repository itself.
if (resolve(output) === resolve(repository)) throw new Error('MAKEFUN_OUTPUT_DIR must not be the repository: pick another directory, such as out.');

mkdirSync(output, { recursive: true });
handIn('game');
handIn('screenshots');

try {
  writeFileSync(join(output, 'dossier.json'), buildDossier(output, CAPS));
  console.log(`Harborline Tycoon: game/, ${readdirSync(join(output, 'screenshots')).length} screenshots and dossier.json written.`);
} catch (error) {
  if (!(error instanceof DossierError)) throw error;
  console.error(`No dossier.json written: ${error.message}`);
  process.exitCode = 1;
}
