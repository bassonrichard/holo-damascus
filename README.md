# Holo Damascus

A theme for Claude and [T3 Code](https://t3.codes): a pearl-white page covered in fine Damascus contour lines that carry a slow prismatic sheen. In dark mode the same lines become glowing foil on near-black.

**T3 Code**

![Holo Damascus in T3 Code, with dark mode on the left and light mode on the right](docs/t3-code.png)

**Claude desktop app**

![Holo Damascus in the Claude desktop app, with dark mode on the left and light mode on the right](docs/claude.png)

## Install in T3 Code

1. Open [holo-damascus.json](https://github.com/bassonrichard/holo-damascus/blob/main/t3-code/holo-damascus.json) and click **Download raw file**.
2. In T3 Code, go to **Settings → Appearance → Add theme**.
3. Under **or import a file**, drop in the file or choose it, then click **Add theme**.

T3 Code switches to it straight away. It's one file with the colours, line pattern and animation, and it follows T3 Code's light or dark mode. It works on web and desktop; T3 Code's mobile app doesn't use themes. To update, download the file again, add it the same way and choose **Update existing**.

Or, with the `t3` command on the machine that runs T3 Code:

```bash
curl -fsSLO https://raw.githubusercontent.com/bassonrichard/holo-damascus/main/t3-code/holo-damascus.json && t3 theme set holo-damascus.json
```

Run the same command to update.

## Install in Claude

It themes the Claude desktop and mobile apps (colours, code highlighting accents and an animated backdrop). The terminal draws no theme, so nothing changes there.

**Needs Claude Code v2.1.324 or later.** Check the version in the desktop app's Code tab before installing.

In the Claude desktop app: click **+** next to the prompt box, then **Plugins**, **Add marketplace** with `bassonrichard/holo-damascus`, then **Add plugin**.

Or, at the prompt of a Claude Code terminal session:

```
/plugin install holo-damascus --marketplace bassonrichard/holo-damascus
```

Answer `y` to add the marketplace, then press Enter to install for your user. Or from a shell:

```bash
claude plugin install holo-damascus --marketplace bassonrichard/holo-damascus
```

Start a new session and the theme paints. It follows the app's light or dark mode.

## Update in Claude

When a new version is out, run these two commands, then start a new session:

```bash
claude plugin marketplace update holo-damascus
```

```bash
claude plugin update holo-damascus@holo-damascus
```

## If the theme doesn't show up in Claude

- **Start a new session.** A session keeps the look it started with, so one that was already open won't change.
- **Turn off other themes.** Only one theme can stand per session. With two enabled you get one theme's colours with the other's backdrop, or the wrong one entirely. Disable the other in **+** → **Plugins**.
- **Update Claude.** Themes need Claude Code v2.1.324 or later. Older versions install the plugin and paint nothing.
- **Stuck in dark mode?** That is another theme winning. Holo Damascus follows the app's light or dark setting; some themes are dark-only.

## Good to know about the Claude version

- Only one theme can stand per session. If you have another theme mod enabled, turn it off, or the two will fight over the look.
- The background is animated: the colours sweep around the lines once every 70 seconds, and stop when your system asks for reduced motion. `SPIN` in `tools/gen.js` sets the speed.
- To remove it: `claude plugin uninstall holo-damascus`.

## Make it yours

The line pattern is generated, not drawn by hand. For a different swirl, run the generator with any number as the seed:

```bash
node tools/gen.js 42
```

It rewrites `hooks/scene.ts`. The knobs at the top of `tools/gen.js` set line spacing, the gap inside each pair of lines, feature size and how hard the pattern folds. Colours are in `hooks/register.tsx`, and `glass.opacity` there sets how much of the pattern shows through panels.

For T3 Code, run `node tools/t3.js` after `gen.js`. It rebuilds `t3-code/holo-damascus.json`, and stops if the pattern is too big for T3 Code to import. The T3 Code colours are in `tools/t3.js`, and `VEIL` there sets how much the lines are hidden behind messages.

## Licence

MIT. The files `hooks/make-colors.js` and `hooks/make-colors.d.ts` come from Claude Code's plugin authoring kit.
