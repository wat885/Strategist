import { execSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');
const rpgSrc = resolve(repoRoot, 'apps/maple-rpg/dist');
const rpgDest = resolve(repoRoot, 'apps/san11-web/dist/rpg');

console.log('[copy-rpg-dist] Building @maple/rpg...');
execSync('npm --workspace=@maple/rpg run build', {
  cwd: repoRoot,
  stdio: 'inherit',
});

if (!existsSync(rpgSrc)) {
  console.error(`Missing RPG build output at: ${rpgSrc}`);
  process.exit(1);
}

rmSync(rpgDest, { recursive: true, force: true });
mkdirSync(rpgDest, { recursive: true });
cpSync(rpgSrc, rpgDest, { recursive: true });
console.log(`[copy-rpg-dist] Copied MapleStory RPG dist -> ${rpgDest}`);
