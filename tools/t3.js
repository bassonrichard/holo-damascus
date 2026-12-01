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
  sidebar: c.s1, sidebarForeground: c.text, sidebarMutedForeground: c.muted,
  sidebarControlSurface: c.s2, sidebarRowHover: c.s2, sidebarRowActive: c.accentBg,
  sidebarRowSelected: c.accentBg, sidebarBorder: c.line,
  terminalBackground: c.s0, terminalForeground: c.text, terminalCursor: c.accent,
  terminalSelection: c.selection, terminalScrollbar: c.input, terminalScrollbarHover: c.muted,
})
const light = palette({
  s0: '#e6e9ef', s1: '#eff1f5', s2: '#f8f9fb', s3: '#ffffff', hover: '#dfe3eb', line: '#d3d8e2', input: '#bcc3d0',
  text: '#1c1e24', soft: '#474b55', muted: '#5a5f6b',
  accent: '#6a5cff', accentHover: '#594aea', onAccent: '#ffffff', accentText: '#4a3bd6', accentBg: '#e3e0fb',
  errorText: '#a82722', errorBg: '#f8e3e3', warnText: '#7a5200', warnBg: '#f6ecd6', selection: '#cdc8f7',
})
const dark = palette({
  s0: '#0e0f13', s1: '#15171c', s2: '#1b1e24', s3: '#1f2229', hover: '#262a33', line: '#2a2e38', input: '#3a404d',
  text: '#eef0f4', soft: '#c6cad3', muted: '#a2a7b2',
  accent: '#8b7fff', accentHover: '#9f95ff', onAccent: '#0e0f13', accentText: '#b3abff', accentBg: '#26233f',
  errorText: '#ff8a85', errorBg: '#341a1c', warnText: '#eebb55', warnBg: '#30260f', selection: '#3b3766',
})

// --- contrast check ------------------------------------------------------------
const lum = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
  .map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0)
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }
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
const css = `/* Holo Damascus. Generated by tools/t3.js.
   ::before is a slowly turning disc of colour. ::after is a canvas-coloured sheet with the
   lines cut out of it, so colour only shows through the lines. */
${area} {
  --hd-sheet: ${light.canvas}; --hd-veil: ${light.surface}; --hd-base: #8f99ad; --hd-pool: .85; --hd-hi: var(--hd-lines);
  --hd-lines: ${lines};
  --hd-mid: calc(50% + (var(--chat-lane-inset-start, 0px) - var(--chat-lane-inset-end, 0px)) / 2);
  --hd-half: calc(var(--chat-content-max-width, 48rem) / 2 + 1rem);
  isolation: isolate;
  overflow: clip;
}
.dark ${area} {
  --hd-sheet: ${dark.canvas}; --hd-veil: ${dark.surface}; --hd-base: #59627a; --hd-pool: 1; --hd-hi: none;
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
@keyframes hd-spin { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { ${area}::before { animation: none; } }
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
