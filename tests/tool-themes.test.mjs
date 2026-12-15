import { readFile } from 'node:fs/promises';
import { test } from './lib/test.mjs';
import { themes } from '../scripts/build-themes.mjs';
import { contrastRatio } from '../ds/tool-palette.mjs';

test('app themes serve the exact imports and share colours across the four formats', async ({ open, assert }) => {
  const page = await open('foundations/themes');
  const links = await page.get(() => [...document.querySelectorAll('a[href*="/themes/"]')].map((a) => a.href));
  for (const { palette: p, files } of themes) {
    for (const [path, contents] of Object.entries(files)) {
      const link = links.find((url) => url.endsWith('/themes/' + path));
      assert.ok(link, path);
      const response = await fetch(link);
      assert.equal(response.status, 200);
      assert.equal(await response.text(), contents, link);
      assert.equal(await readFile(new URL('../tools/' + path, import.meta.url), 'utf8'), contents, path);
    }
    const raw = files[`codex/${p.name}.txt`];
    assert.ok(raw.startsWith('codex-theme-v1:'));
    const { theme, variant } = JSON.parse(raw.slice('codex-theme-v1:'.length));
    const { overrides, base } = JSON.parse(files[`claude-code/${p.name}.json`]);
    assert.equal(variant, p.mode);
    assert.equal(base, variant);
    assert.equal(overrides.claude, theme.accent);
    assert.equal(overrides.success, theme.semanticColors.diffAdded);
    assert.equal(overrides.error, theme.semanticColors.diffRemoved);
    assert.equal(overrides.text, theme.ink);
    for (const role of ['diffAdded', 'diffRemoved', 'diffAddedWord', 'diffRemovedWord', 'selectionBg']) {
      assert.ok(contrastRatio(overrides.text, overrides[role]) >= 4.5, role);
    }
    assert.equal(new Set(p.ansi).size, 16);
    assert.equal(await page.attr(`[aria-label="Copy ${p.label} for Codex desktop"]`, 'data-dd-copy'), raw);
    const plist = files[`iterm2/${p.label}.itermcolors`];
    const syntax = files[`codex/${p.name}.tmTheme`];
    const [terminal, editor] = await page.get((xml, tm) => {
      const parse = (s) => new DOMParser().parseFromString(s, 'application/xml');
      const colors = [...parse(xml).querySelectorAll('plist > dict > key')].map((key) => {
        const parts = [...key.nextElementSibling.querySelectorAll('key')];
        const hex = ['Red', 'Green', 'Blue'].map((channel) => {
          const n = parts.find((k) => k.textContent === channel + ' Component').nextElementSibling.textContent;
          return Math.round(Number(n) * 255).toString(16).padStart(2, '0');
        }).join('');
        return [key.textContent, '#' + hex];
      });
      return [Object.fromEntries(colors), [...parse(tm).querySelectorAll('array string')].map((el) => el.textContent)];
    }, plist, syntax);
    assert.equal(terminal['Foreground Color'], theme.ink);
    assert.equal(terminal['Background Color'], theme.surface);
    assert.equal(terminal['Cursor Color'], theme.accent);
    assert.deepEqual(p.ansi.map((_, i) => terminal[`Ansi ${i} Color`]), p.ansi);
    assert.ok(editor.includes(theme.ink) && editor.includes(theme.surface) && editor.includes(theme.accent));
  }
});

test('app themes stack on phones and copy the colour printed in the tooltip', async ({ open, assert }) => {
  const page = await open('foundations/themes', { width: 375, theme: 'dusk' });
  assert.ok(await page.get(() => document.documentElement.scrollWidth <= innerWidth));
  assert.equal(await page.count('.chips [data-dd-copy]'), 32);
  await page.get(() => Object.defineProperty(navigator, 'clipboard', { value: { writeText: (s) => { window.copied = s; } } }));
  await page.tap('.sample[data-theme="dawn"] .chips button:nth-child(2)');
  const hex = await page.get(() => window.copied);
  assert.equal(hex, themes[0].palette.red);
  assert.ok((await page.attr('.chips [data-copied]', 'data-dd-tooltip')).includes(hex));
  await page.tap('[aria-label="Copy Dusk for Codex desktop"]');
  assert.equal(await page.get(() => window.copied), themes[1].files['codex/dusk.txt']);
  await page.tap('[aria-label^="Copy Dawn Accent"]');
  assert.equal(await page.get(() => window.copied), themes[0].palette.accent);
});
