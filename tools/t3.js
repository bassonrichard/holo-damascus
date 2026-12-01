// Builds the T3 Code version of Holo Damascus from tools/scene.svg (run gen.js first).
// Usage: node tools/t3.js
// Writes t3-code/holo-damascus.json. Everything is in that one file, lines included,
// because T3 Code's "Add theme" imports a single JSON file and can't bring an image along.
const fs = require('fs')
const path = require('path')

// --- knobs -----------------------------------------------------------------
const SPIN = 70                 // seconds per full turn of the sheen, as in gen.js
const VEIL = 92                 // % the lines are hidden behind the message column
const DISC = 125                // side of the turning colour square, in vmax
const SIDE = { light: [45, 0], dark: [97, 92] }   // % the sidebar lines are hidden, top and bottom
const ROW = { light: [90, 10], dark: [97, 85] }   // % the open thread's lines are hidden, left and right
const INLAY = [65, 22]          // % strength of the message box lines, above and beside its controls

// --- colours -----------------------------------------------------------------
const palette = c => ({
  canvas: c.s0, chrome: c.s0, toolbar: c.s1, toolbarForeground: c.text, toolbarBorder: c.line,
  toolbarControl: c.s2, toolbarControlForeground: c.text, toolbarControlHover: c.hover,
  surface: c.s1, surfaceRaised: c.s2, surfaceOverlay: c.s3, text: c.text, textMuted: c.muted,
  border: c.line, input: c.input, focus: c.accent, accent: c.accent, accentForeground: c.onAccent,
  secondary: c.s2, secondaryForeground: c.text, muted: c.s1, mutedForeground: c.muted,
  placeholder: c.muted, secondaryLabel: c.soft, iconMuted: c.muted,
  error: '#d2443f', errorForeground: c.errorText, errorSurface: c.errorBg,
  warning: '#c48a12', warningForeground: c.warnText, warningSurface: c.warnBg,
  update: c.accent, updateForeground: c.accentText, updateSurface: c.accentBg,
  accentSurface: c.hover, accentSurfaceForeground: c.text,
  messageSurface: c.accentBg, messageForeground: c.text, messageAction: c.accent,
  messageActionForeground: c.onAccent, messageActionHover: c.accentHover,
  codeBackground: c.s3, codeForeground: c.text,
  sidebar: c.s1, sidebarForeground: c.text, sidebarMutedForeground: c.sideMuted,
  sidebarControlSurface: c.s2, sidebarRowHover: c.s2, sidebarRowActive: c.hover,
  sidebarRowSelected: c.hover, sidebarBorder: c.line,
  terminalBackground: c.s0, terminalForeground: c.text, terminalCursor: c.accent,
  terminalSelection: c.selection, terminalScrollbar: c.input, terminalScrollbarHover: c.muted,
})
const light = palette({
  s0: '#e6e9ef', s1: '#eff1f5', s2: '#f8f9fb', s3: '#ffffff', hover: '#dfe3eb', line: '#d3d8e2', input: '#bcc3d0',
  text: '#1c1e24', soft: '#474b55', muted: '#5a5f6b', sideMuted: '#3c404a',
  accent: '#6a5cff', accentHover: '#594aea', onAccent: '#ffffff', accentText: '#4a3bd6', accentBg: '#e3e0fb',
  errorText: '#a82722', errorBg: '#f8e3e3', warnText: '#7a5200', warnBg: '#f6ecd6', selection: '#cdc8f7',
})
const dark = palette({
  s0: '#0e0f13', s1: '#15171c', s2: '#1b1e24', s3: '#1f2229', hover: '#262a33', line: '#2a2e38', input: '#3a404d',
  text: '#eef0f4', soft: '#c6cad3', muted: '#a2a7b2', sideMuted: '#b4b9c4',
  accent: '#8b7fff', accentHover: '#9f95ff', onAccent: '#0e0f13', accentText: '#b3abff', accentBg: '#26233f',
  errorText: '#ff8a85', errorBg: '#341a1c', warnText: '#eebb55', warnBg: '#30260f', selection: '#3b3766',
})

// --- contrast check ------------------------------------------------------------
const lum = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
  .map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0)
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }
const mix = (top, under, pct) => '#' + [1, 3, 5].map(i => Math.round(
  (parseInt(top.slice(i, i + 2), 16) * pct + parseInt(under.slice(i, i + 2), 16) * (100 - pct)) / 100,
).toString(16).padStart(2, '0')).join('')
const STEEL = { light: '#8f99ad', dark: '#59627a' }
// Where the sheen catches the message box: gradient shape, colour.
const BLOOMS = [['34% 150% at 12% 0%', '#2fd6d0'], ['30% 150% at 52% 110%', '#8b5cf6'], ['40% 120% at 78% 20%', '#4d7cff'], ['30% 120% at 100% 90%', '#8b5cf6']]
for (const [name, c] of Object.entries({ light, dark })) {
  for (const [fg, bg] of [
    ['text', 'canvas'], ['textMuted', 'canvas'], ['textMuted', 'surfaceOverlay'], ['accentForeground', 'accent'],
    ['messageForeground', 'messageSurface'], ['messageActionForeground', 'messageActionHover'],
    ['sidebarMutedForeground', 'sidebar'], ['sidebarMutedForeground', 'sidebarRowActive'],
    ['errorForeground', 'errorSurface'], ['warningForeground', 'warningSurface'], ['updateForeground', 'updateSurface'],
  ]) {
    const r = ratio(c[fg], c[bg])
    if (r < 4.5) { console.error(`${name}: ${fg} on ${bg} is only ${r.toFixed(2)}:1`); process.exitCode = 1 }
  }
  // Text over the lines, measured on the line itself. T3 Code fades some sidebar text to 75%.
  const over = [
    ['faded sidebar text', mix(c.sidebarMutedForeground, c.sidebar, 75), c.sidebar],
    ['sidebar text on a line', c.sidebarMutedForeground, mix('#ffffff', c.sidebar, 100 - SIDE[name][1])],
    ['open thread text on a line', c.sidebarMutedForeground, mix('#ffffff', c.sidebarRowActive, 100 - ROW[name][1])],
  ]
  const sideLine = mix('#ffffff', c.sidebar, 100 - SIDE[name][1])
  over.push(['faded sidebar text on a line', mix(c.sidebarMutedForeground, sideLine, 75), sideLine])
  // The first bloom (teal) ends at 46% across and the lines start at 52%, so no text crosses it.
  for (const colour of [STEEL[name], ...BLOOMS.slice(1).map(([, hex]) => mix(hex, STEEL[name], 85))]) {
    over.push([`message text on ${colour}`, c.text, mix(colour, c.surfaceRaised, INLAY[0])])
    over.push([`message box controls on ${colour}`, c.textMuted, mix(colour, c.surfaceRaised, INLAY[1])])
  }
  for (const [what, fg, bg] of over) {
    const r = ratio(fg, bg)
    if (r < 4.5) { console.error(`${name}: ${what} is only ${r.toFixed(2)}:1`); process.exitCode = 1 }
  }
}

// --- css ------------------------------------------------------------------------
// Same colour pools as gen.js (a 3200-wide scene), as percentages of the turning square.
const hues = ['255 90 79', '255 176 46', '244 224 77', '61 220 132', '47 214 208', '77 124 255', '139 92 246', '240 98 192']
const ring = (n, dist, r, shift) => Array.from({ length: n }, (_, k) => {
  const a = (k / n) * Math.PI * 2 + shift
  return [hues[(k * 3 + shift * 2 | 0) % hues.length], dist * Math.cos(a), dist * Math.sin(a), r]
})
const pools = [[hues[5], 0, 0, 560], ...ring(6, 760, 620, 0.4), ...ring(11, 1560, 680, 1.1)]
const pct = v => `${+(v / (32 * DISC) * 100).toFixed(1)}%`
const at = v => `${+(50 + v / (32 * DISC) * 100).toFixed(1)}%`
// SVG paints later circles on top; CSS paints the first background on top.
const disc = pools.reverse().map(([rgb, x, y, r]) =>
  `radial-gradient(${pct(r)} ${pct(r)} at ${at(x)} ${at(y)},rgb(${rgb}/var(--hd-pool)),rgb(${rgb}/0))`).join(',\n    ')

// The lines, white on transparent. T3 Code drops any style whose url() has a backslash, and
// Chrome adds one when it escapes a quote, so every quote is percent-encoded.
const [, stroke, d] = fs.readFileSync(path.join(__dirname, 'scene.svg'), 'utf8').match(/<path id="dm"[^>]* stroke-width="([^"]+)"[^>]* d="([^"]+)"/)
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="3200" height="2000" viewBox="0 0 3200 2000"><path fill="none" stroke="#fff" stroke-width="${stroke}" stroke-linecap="round" d="${d}"/></svg>`
const lines = `url("data:image/svg+xml,${svg.replace(/[%"'#<>]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase())}")`

const area = '[data-workspace-area="conversation"]'
const stops = colour => `linear-gradient(90deg,transparent calc(var(--hd-mid) - var(--hd-half) - 7rem),${colour} calc(var(--hd-mid) - var(--hd-half)),${colour} calc(var(--hd-mid) + var(--hd-half)),transparent calc(var(--hd-mid) + var(--hd-half) + 7rem))`
const row = '[data-thread-item] [aria-current="page"]'
const box = '[data-slot="composer-host"]'
const fade = (hex, pct) => `color-mix(in srgb, ${hex} ${pct}%, transparent)`
const sideVeil = (c, [top, bottom]) => `linear-gradient(${fade(c.sidebar, top)}, ${fade(c.sidebar, bottom)})`
const rowVeil = (c, [left, right]) => `linear-gradient(90deg, ${fade(c.sidebarRowActive, left)} 35%, ${fade(c.sidebarRowActive, right)})`
const css = `/* Holo Damascus. Generated by tools/t3.js.
   ::before is a slowly turning disc of colour. ::after is a canvas-coloured sheet with the
   lines cut out of it, so colour only shows through the lines. */
:root { --hd-lines: ${lines}; --hd-steel: ${STEEL.light}; }
.dark { --hd-steel: ${STEEL.dark}; }
${area} {
  --hd-sheet: ${light.canvas}; --hd-veil: ${light.surface}; --hd-base: ${STEEL.light}; --hd-pool: .85; --hd-hi: var(--hd-lines);
  --hd-mid: calc(50% + (var(--chat-lane-inset-start, 0px) - var(--chat-lane-inset-end, 0px)) / 2);
  --hd-half: calc(var(--chat-content-max-width, 48rem) / 2 + 1rem);
  isolation: isolate;
  overflow: clip;
}
.dark ${area} {
  --hd-sheet: ${dark.canvas}; --hd-veil: ${dark.surface}; --hd-base: ${STEEL.dark}; --hd-pool: 1; --hd-hi: none;
}
${area}::before {
  content: ""; position: absolute; z-index: -2; pointer-events: none;
  width: ${DISC}vmax; height: ${DISC}vmax; left: calc(50% - ${DISC / 2}vmax); top: calc(50% - ${DISC / 2}vmax);
  background:
    ${disc},
    var(--hd-base);
  animation: hd-spin ${SPIN}s linear infinite;
}
${area}::after {
  content: ""; position: absolute; inset: 0; z-index: -1; pointer-events: none;
  background:
    ${stops(`color-mix(in srgb, var(--hd-veil) ${VEIL}%, transparent)`)},
    var(--hd-hi) calc(50% + .8px) calc(50% + .8px) / cover no-repeat,
    var(--hd-sheet);
  mask-image: ${stops(`rgb(0 0 0/${VEIL}%)`)}, linear-gradient(#000,#000), var(--hd-lines);
  mask-position: center; mask-size: 100% 100%, 100% 100%, cover; mask-repeat: no-repeat;
  mask-composite: add, exclude, add;
}
/* Sidebar: still, colourless lines. The open thread is etched deeper. */
[data-slot="sidebar-inner"] {
  background-image: ${sideVeil(light, SIDE.light)}, var(--hd-lines);
  background-size: 100% 100%, auto 100%; background-position: 0 0, 14% 0; background-repeat: no-repeat;
}
.dark [data-slot="sidebar-inner"] { background-image: ${sideVeil(dark, SIDE.dark)}, var(--hd-lines); }
${row} {
  background-image: ${rowVeil(light, ROW.light)}, var(--hd-lines);
  background-size: 100% 100%, 900px auto; background-position: 0 0, 22% 62%; background-repeat: no-repeat;
}
.dark ${row} { background-image: ${rowVeil(dark, ROW.dark)}, var(--hd-lines); }
@property --hd-glow { syntax: "<percentage>"; inherits: false; initial-value: 0%; }
/* Message box: one layer draws the outline and the inlaid lines, behind the text. Plain steel
   until you type, then the colour fades in. The lines are placed from the bottom, so they
   stay still as the box grows. Mask, top to bottom: (border box - padding box) + fades x lines. */
${box}::after {
  border: 1px solid transparent; box-shadow: none;
  background: ${BLOOMS.map(([shape, hex]) => `radial-gradient(${shape}, color-mix(in srgb, ${hex} var(--hd-glow), transparent), transparent) border-box`).join(', ')}, var(--hd-steel) border-box;
  mask-image: linear-gradient(#000,#000), linear-gradient(#000,#000), linear-gradient(90deg, transparent 52%, rgb(0 0 0/${INLAY[0]}%)), linear-gradient(0deg, rgb(0 0 0/${Math.round(INLAY[1] / INLAY[0] * 100)}%) 3rem, #000 5rem, #000 300px, transparent 370px), var(--hd-lines);
  mask-clip: border-box, padding-box, padding-box, padding-box, padding-box;
  mask-origin: border-box, padding-box, padding-box, padding-box, padding-box;
  mask-size: auto, auto, auto, auto, max(100%, 1100px) auto;
  mask-position: 0 0, 0 0, 0 0, 0 0, 70% calc(100% + 310px);
  mask-repeat: no-repeat; mask-composite: exclude, exclude, intersect, intersect, add;
  transition: --hd-glow .2s ease-out;
}
${box}:focus-within::after { --hd-glow: 85%; }
@keyframes hd-spin { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { ${area}::before { animation: none; } ${box}::after { transition: none; } }
`

// --- write ------------------------------------------------------------------------
const theme = { version: 1, name: 'Holo Damascus', appearance: 'light', canvas: light.canvas, accent: light.accent, colors: light, variants: { dark }, css }
const json = JSON.stringify(theme, null, 2) + '\n'
console.log(`css ${css.length} chars (limit 100000), file ${Buffer.byteLength(json)} bytes (limit 262144)`)
if (css.length > 100000 || Buffer.byteLength(json) > 262144) {
  console.error('TOO BIG for T3 Code to import: raise STEP/EPS/BAND in gen.js')
  process.exit(1)
}
const out = path.join(__dirname, '..', 't3-code')
fs.mkdirSync(out, { recursive: true })
fs.writeFileSync(path.join(out, 'holo-damascus.json'), json)
