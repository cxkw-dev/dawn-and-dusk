// Translate one palette to each host's file format. The docs and the standalone downloads use these same strings.
import { channels, toolPalette } from '../ds/tool-palette.mjs';

function desktop(p) {
  const theme = {
    accent: p.accent,
    accentSource: 'custom',
    contrast: p.mode === 'light' ? 45 : 60,
    fonts: { code: 'DM Mono', ui: 'Figtree' },
    ink: p.text,
    opaqueWindows: true,
    semanticColors: { diffAdded: p.green, diffRemoved: p.red, skill: p.magenta },
    surface: p.bg,
  };
  return `codex-theme-v1:${JSON.stringify({ codeThemeId: 'codex', theme, variant: p.mode })}`;
}

// https://code.claude.com/docs/en/terminal-config#create-a-custom-theme
function claudeCode(p) {
  const overrides = {
    claude: p.accent, text: p.text, inverseText: p.bg, inactive: p.muted, subtle: p.muted,
    suggestion: p.blue, permission: p.yellow, remember: p.magenta,
    success: p.green, error: p.red, warning: p.yellow, merged: p.magenta,
    promptBorder: p.accent, planMode: p.cyan, autoAccept: p.green, bashBorder: p.magenta, ide: p.blue, fastMode: p.yellow,
    // These are backgrounds, including the stronger word-level highlights.
    diffAdded: p.added, diffRemoved: p.removed, diffAddedWord: p.addedWord, diffRemovedWord: p.removedWord,
    userMessageBackground: p.surface, userMessageBackgroundHover: p.selection, selectionBg: p.selection,
    bashMessageBackgroundColor: p.surface, memoryBackgroundColor: p.surface, composerSidebarBackground: p.surface,
    briefLabelClaude: p.accent, briefLabelYou: p.text,
  };
  return JSON.stringify({ name: p.label, base: p.mode, overrides }, null, 2) + '\n';
}

// The two plist formats below only contain fixed keys, colour strings, scopes and RGB channels.
function plist(value) {
  const encode = (v) => {
    if (typeof v === 'number') return `<real>${v}</real>`;
    if (typeof v === 'string') return `<string>${v}</string>`;
    if (Array.isArray(v)) return `<array>\n${v.map(encode).join('\n')}\n</array>`;
    return '<dict>\n' + Object.entries(v).map(([k, x]) => `<key>${k}</key>${encode(x)}`).join('\n') + '\n</dict>';
  };
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
${encode(value)}
</plist>
`;
}

function iterm(p) {
  const colors = {
    Background: p.bg, Foreground: p.text, Bold: p.text, Link: p.accent,
    Cursor: p.accent, 'Cursor Text': p.bg, Selection: p.selection, 'Selected Text': p.text,
  };
  p.ansi.forEach((hex, i) => { colors[`Ansi ${i}`] = hex; });
  return plist(Object.fromEntries(Object.entries(colors).map(([key, hex]) => {
    const [r, g, b] = channels(hex).map((n) => n / 255);
    return [`${key} Color`, { 'Color Space': 'sRGB', 'Red Component': r, 'Green Component': g, 'Blue Component': b, 'Alpha Component': 1 }];
  })));
}

function textMate(p) {
  const scopes = {
    comment: p.muted, 'keyword, storage': p.magenta, 'entity.name.tag': p.red,
    'entity.name.function, support.function': p.blue, 'entity.name.type, support.type': p.cyan,
    'constant, variable.language': p.accent, string: p.green, 'entity.other.attribute-name': p.yellow,
    'markup.inserted': p.green, 'markup.deleted, invalid': p.red, 'markup.changed': p.yellow,
  };
  return plist({ name: p.label, settings: [
    { settings: { background: p.bg, foreground: p.text, selection: p.selection, caret: p.accent } },
    ...Object.entries(scopes).map(([scope, foreground]) => ({ scope, settings: { foreground } })),
  ] });
}

export function toolTheme(name, tokens) {
  const p = toolPalette(name, tokens);
  return {
    palette: p,
    files: {
      [`codex/${name}.txt`]: desktop(p),
      [`codex/${name}.tmTheme`]: textMate(p),
      [`claude-code/${name}.json`]: claudeCode(p),
      [`iterm2/${p.label}.itermcolors`]: iterm(p),
    },
  };
}
