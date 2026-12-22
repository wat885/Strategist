import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';

const src = resolve('apps/maple-rpg/dist');
const dest = resolve('apps/san11-web/dist/rpg');

if (!existsSync(src)) {
  console.error(`Missing RPG build output at: ${src}`);
  process.exit(1);
}

rmSync(dest, { recursive: true, force: true });
mkdirSync(dest, { recursive: true });
cpSync(src, dest, { recursive: true });
console.log(`Copied MapleStory RPG dist -> ${dest}`);
