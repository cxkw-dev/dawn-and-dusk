// Colour roles for native apps and terminals. These hosts take literal sRGB values, so resolve the
// small set of mixes here. Keep the CSS button fills separate from accents used for small text.
export const channels = (hex) => {
  if (!/^#[\da-f]{6}$/i.test(hex)) throw new Error(`Expected a six-digit sRGB colour, got ${hex}`);
  return hex.slice(1).match(/../g).map((channel) => Number.parseInt(channel, 16));
};

function mix(color, toward, amount) {
  const target = channels(toward);
  const result = channels(color).map((channel, i) => Math.round(channel + (target[i] - channel) * amount));
  return `#${result.map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;
}

function luminance(hex) {
  const [r, g, b] = channels(hex).map((channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(first, second) {
  const a = luminance(first) + 0.05;
  const b = luminance(second) + 0.05;
  return Math.max(a, b) / Math.min(a, b);
}

export const ansiNames = ['black', 'red', 'green', 'yellow', 'blue', 'magenta', 'cyan', 'white'];

export function toolPalette(name, tokens) {
  const light = name === 'dawn';
  const { bg, text, muted, surface } = tokens;
  const ink = (color, amount) => mix(color, text, amount);
  // Sunset orange, olive, clay, honey, slate and wine. A separate sea glass hue keeps cyan distinct from blue.
  const accent = light ? '#b64a00' : '#ff922f';
  const green = light ? ink(tokens.ok, 0.3) : tokens.ok;
  const red = light ? ink(tokens.bad, 0.1) : tokens.bad;
  const yellow = light ? ink(tokens.warn, 0.44) : tokens.warn;
  const blue = light ? ink(tokens.info, 0.28) : tokens.info;
  const magenta = light ? tokens['set-6'] : ink(tokens['set-6'], 0.22);
  const cyan = light ? '#2c6967' : '#83c6bd';
  const hues = [red, green, yellow, blue, magenta, cyan];
  // Bright means stronger emphasis on either ground. Keep black and bright white available as
  // contrasting backgrounds for programs that use explicit black-on-white or white-on-black.
  const ansi = [
    light ? text : '#100f0e', ...hues, light ? ink(muted, 0.5) : ink(muted, 0.7),
    muted, ...hues.map((color) => ink(color, light ? 0.28 : 0.36)), light ? tokens['well-card'] : '#fffaf2',
  ];
  const added = tokens['ok-soft'];
  const removed = tokens['bad-soft'];
  const addedWord = mix(added, green, 0.28);
  const removedWord = mix(removed, red, 0.28);
  const selection = mix(bg, accent, light ? 0.38 : 0.49);
  const colors = { bg, text, surface, muted, accent, red, green, yellow, blue, magenta, cyan, added, removed, addedWord, removedWord, selection };
  const check = (role, fg, ground) => {
    const ratio = contrastRatio(fg, ground);
    if (ratio < 4.5) throw new Error(`${name} ${role} has only ${ratio.toFixed(2)}:1 contrast (${fg} on ${ground})`);
  };
  for (const [role, fg] of Object.entries({ text, accent, muted, ...ansi })) {
    if (role !== (light ? '15' : '0')) check(role, fg, bg);
  }
  for (const [role, ground] of Object.entries({ surface, added, removed, addedWord, removedWord, selection })) {
    check(role, text, ground);
  }
  check('ANSI black and white', ansi[0], ansi[15]);
  return { name, label: light ? 'Dawn' : 'Dusk', mode: light ? 'light' : 'dark', ...colors, ansi };
}
