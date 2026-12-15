import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { readDs, tokenBlock } from './ds-source.mjs';
import { toolTheme } from './tool-themes.mjs';

const source = await readDs('tokens.css');
export const themes = ['dawn', 'dusk'].map((name) => {
  const block = tokenBlock(source, `[data-theme="${name}"] {`);
  const tokens = Object.fromEntries([...block.matchAll(/--dd-([\w-]+):\s*([^;]+);/g)].map(([, key, value]) => [key, value.trim()]));
  return toolTheme(name, tokens);
});

export async function writeThemes(only) {
  for (const { files } of themes) {
    for (const [path, contents] of Object.entries(files)) {
      if (only && !path.startsWith(only + '/')) continue;
      const file = new URL('../tools/' + path, import.meta.url);
      await mkdir(new URL('.', file), { recursive: true });
      await writeFile(file, contents);
    }
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await writeThemes();
