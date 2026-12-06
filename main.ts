// VOIDFARER — Deep Field Expedition, a make.fun best-space-exploration-game entry
// (Node 22, standard library only). The game is this directory's game/ folder: plain static
// files a desktop browser loads offline (game/index.html and its ES modules, no library and
// no network request). This program hands it in: it copies game/ and screenshots/ from beside
// this file to /output and writes /output/dossier.json, the summary the judge reads, with the
// vendored make.fun library.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { lstatSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DOSSIER_MAX_IMAGES,
  DossierError,
  buildDossier,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps (reference/gate.json): only text_max_bytes shapes the bytes; the
// others refuse an entry the scorer would refuse (more than 4 screenshots or one over
// 256 KiB; more than 993 files in game/ or 48 MiB of game files, in all, or a path under
// game/ over 1000 bytes: game/ counts beside /output's own 1000-entry cap, its screenshots/
// and dossier.json).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: DOSSIER_MAX_IMAGES, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; print every one, each path with the cap it is
  // over, and exit 1. The grader keeps a run's output from you, so a local run (above) is
  // where you read this before you submit.
  console.error(refusalReport(out, 'game', caps, err));
  process.exitCode = 1;
}

// ---- dossier refusals: the same in every make.fun game and app kit's main.ts ----

/**
 * Every refusal buildDossier would make of `dir` under `caps`, one line each, where
 * buildDossier itself stops at the first: a cap (`dossier cap:`) with the path over it and
 * what was measured, a count or bytes, or another rule a file breaks (`dossier:`). `root`
 * is the directory the kit hands in, game or app. It reads only directory listings and
 * each screenshot's first 8 bytes.
 */
function dossierRefusals(dir: string, root: 'game' | 'app', caps: DossierCaps): string[] {
  const found: string[] = [];
  const n = (v: number): string => v.toLocaleString('en-US');
  const cap = (k: 'max_files' | 'max_bytes' | 'path_max_bytes'): number | undefined =>
    (caps as unknown as Record<string, number | undefined>)[`${root}_${k}`];
  const isDirectory = (path: string): boolean => {
    try {
      return lstatSync(path).isDirectory();
    } catch {
      return false;
    }
  };
  const listing = (path: string, shown: string) => {
    try {
      return readdirSync(path, { withFileTypes: true });
    } catch {
      found.push(`dossier: ${shown} cannot be read`);
      return [];
    }
  };
  const walk = (path: string, shown: string, depth: number): void => {
    if (depth > 64) {
      found.push(`dossier: ${shown} is nested too deep`);
      return;
    }
    for (const entry of listing(path, shown)) {
      const child = join(path, entry.name);
      const shownChild = `${shown}/${entry.name}`;
      const bytes = Buffer.byteLength(shownChild, 'utf8');
      const maxPath = cap('path_max_bytes');
      if (maxPath !== undefined && bytes > maxPath) {
        found.push(`dossier cap: ${shownChild} path is ${n(bytes)} bytes, over ${n(maxPath)}`);
      }
      if (entry.isDirectory()) walk(child, shownChild, depth + 1);
      else if (entry.isFile()) {
        try {
          const size = lstatSync(child).size;
          const maxBytes = cap('max_bytes');
          if (maxBytes !== undefined && size > maxBytes) {
            found.push(`dossier cap: ${shownChild} is ${n(size)} bytes, over ${n(maxBytes)}`);
          }
        } catch {
          found.push(`dossier: ${shownChild} cannot be read`);
        }
      }
    }
  };
  const gameDir = join(dir, root);
  if (isDirectory(gameDir)) {
    walk(gameDir, root, 0);
    const count = (function countFiles(path: string): number {
      let total = 0;
      for (const entry of listing(path, path)) {
        total += 1;
        if (entry.isDirectory()) total += countFiles(join(path, entry.name));
      }
      return total;
    })(gameDir);
    const maxFiles = cap('max_files');
    if (maxFiles !== undefined && count > maxFiles) {
      found.push(`dossier cap: ${root}/ holds ${n(count)} files, over ${n(maxFiles)}`);
    }
  }
  const shotsDir = join(dir, 'screenshots');
  if (isDirectory(shotsDir)) {
    const shots = listing(shotsDir, 'screenshots').filter((e) => e.isFile() && !e.name.startsWith('.'));
    const maxShots = caps.screenshots?.max;
    if (maxShots !== undefined && shots.length > maxShots) {
      found.push(`dossier cap: screenshots/ holds ${n(shots.length)} images, over ${n(maxShots)}`);
    }
    for (const shot of shots) {
      try {
        const size = lstatSync(join(shotsDir, shot.name)).size;
        const maxBytes = caps.screenshots?.max_bytes;
        if (maxBytes !== undefined && size > maxBytes) {
          found.push(`dossier cap: screenshots/${shot.name} is ${n(size)} bytes, over ${n(maxBytes)}`);
        }
      } catch {
        found.push(`dossier: screenshots/${shot.name} cannot be read`);
      }
    }
  }
  return found;
}

function refusalReport(dir: string, root: 'game' | 'app', caps: DossierCaps, err: DossierError): string {
  const lines = dossierRefusals(dir, root, caps);
  lines.unshift(`dossier: ${err.message}`);
  return lines.join('\n');
}
