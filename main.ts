// EMBERCORE hand-in (Node 22, standard library only). The game itself is the static
// game/ folder beside this file — plain files a desktop browser loads offline, no build
// step, no network. This program copies game/ and screenshots/ into the output directory
// and writes dossier.json there with the vendored make.fun library, refusing (exit 1,
// reasons on stderr) anything the scorer would refuse, so a local run shows every problem
// before an entry is ever submitted.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts     (locally)
//   node main.ts                                            (in the grader, /output)

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for this competition (kit reference/gate.json): source text under
// 160 KiB, at most 4 screenshots of 256 KiB, game/ under 993 files and 48 MiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('main.ts: dossier.json written to', out);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error('main.ts: no dossier.json written:', err.message);
  console.error(preCheck());
  process.exitCode = 1;
}

/**
 * A plain-language listing of the tree main.ts just copied — file counts and byte totals
 * for game/ and screenshots/ — printed only when buildDossier refuses, so the refusal can
 * be matched against the cap it names without a second tool.
 */
function preCheck(): string {
  const lines: string[] = [];
  const walk = (dir: string, label: string): { files: number; bytes: number } => {
    let files = 0;
    let bytes = 0;
    if (!existsSync(dir)) return { files, bytes };
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) {
        const sub = walk(path, label);
        files += sub.files;
        bytes += sub.bytes;
      } else if (entry.isFile()) {
        files += 1;
        bytes += lstatSync(path).size;
      }
    }
    return { files, bytes };
  };
  const game = walk(join(out, 'game'), 'game');
  lines.push(`  game/: ${game.files} files, ${game.bytes.toLocaleString('en-US')} bytes (caps: 993 files, 50,331,648 bytes)`);
  const shotsDir = join(out, 'screenshots');
  if (existsSync(shotsDir)) {
    for (const name of readdirSync(shotsDir).sort()) {
      lines.push(`  screenshots/${name}: ${lstatSync(join(shotsDir, name)).size.toLocaleString('en-US')} bytes (cap: 262,144)`);
    }
  }
  return lines.join('\n');
}
