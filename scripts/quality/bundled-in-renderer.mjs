// Pakete, die Vite in out/renderer bündelt: Sie stehen in devDependencies, damit
// electron-builder sie nicht ein zweites Mal einpackt, landen aber im Paket. Ihre
// Lizenzen schreibt scripts/package/licenses.mjs mit in die Lizenzdatei.
//
// Eigene Datei, damit tests/lint/gebuendelte-pakete.test.ts die Liste lesen kann,
// ohne dass licenses.mjs beim Laden Dateien schreibt. Der Test hält sie im
// Gleichschritt mit dem, was src/renderer und src/shared zur Laufzeit importieren.
export const BUNDLED_IN_RENDERER = [
  'vue',
  'pinia',
  '@xterm/xterm',
  '@xterm/addon-fit',
  '@xterm/addon-web-links',
  '@xterm/addon-webgl',
  '@xyflow/vue',
  'shiki',
  'markdown-it',
  'pele'
]
