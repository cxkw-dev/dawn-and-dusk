# Dawn & Dusk for Codex

Copy the full line from [Dawn](dawn.txt) or [Dusk](dusk.txt), starting with `codex-theme-v1:`. In Codex desktop, open **Settings → Appearance**, choose **Import** under **Light theme** for Dawn or **Dark theme** for Dusk, then paste the line and apply it. Each import belongs in its matching Light or Dark dialog. Use **System** to switch between the two with your system appearance. [Codex Appearance settings](https://learn.chatgpt.com/docs/reference/settings#appearance)

The imports use Figtree for the interface and DM Mono for code. Install those fonts in macOS to use them. The desktop importer displays the built-in syntax palette name, **Codex**, for both imports. Dawn and Dusk are the export names. The desktop import format has no independent display-name field.

The themes take their backgrounds and text colors directly from `ds/tokens.css`. Dusk uses a bright sunset orange (`#FF922F`) for the link accent. Dawn uses a deeper orange (`#B64A00`) for readability on the light background. Rebuild both imports with `node scripts/build-codex-themes.mjs` from the repository root.

## Codex CLI

For syntax highlighting, save [dawn.tmTheme](dawn.tmTheme) and [dusk.tmTheme](dusk.tmTheme) under
`$CODEX_HOME/themes/` (normally `~/.codex/themes/`). Choose `dawn` or `dusk` in `/theme`.
Pair it with the matching [terminal preset](../iterm2/).
