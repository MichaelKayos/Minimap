// `npm run clickdummy:build -- <bereich>/<thema> [--app]` (Clickdummy-Werkbank, user-interface/16): baut den Clickdummy
// in eine einzige Datei .scratch/<bereich>/prototype/<thema>/dist/clickdummy.html (`beispiel`:
// scripts/clickdummy/beispiel/dist/clickdummy.html), die ohne Server über file:/// öffnet (single-file.ts).
// Danach stehen Größe, Bauzeit und die größten Teile da (size-report.ts). Über dem Budget endet der Build mit Exit 1:
// Ein Clickdummy zeigt seinen Ausschnitt, nicht die App. `--app` ist für einen Clickdummy der ganzen App, mit größerem
// Budget. Dieselben Ziele und Meldungen wie serve.mjs; ein Fehler im Build endet mit Exit 1.
import { statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { build } from 'vite'
import { chosenClickdummy, root } from './chosen.mjs'
import { budgetVerdict } from './budget.ts'
import { measuredSizes, resetSizes } from './size-report.ts'

const app = process.argv.includes('--app')
process.argv = process.argv.filter((arg) => arg !== '--app')
const outDir = join(chosenClickdummy().folder, 'dist')
const started = performance.now()
resetSizes()
await build({
  configFile: resolve(import.meta.dirname, 'vite.config.ts'),
  logLevel: 'warn',
  build: { outDir, emptyOutDir: true }
})
const file = join(outDir, 'clickdummy.html')
const verdict = budgetVerdict({
  bytes: statSync(file).size,
  seconds: (performance.now() - started) / 1000,
  app,
  parts: measuredSizes()
})
console.log(`Geschrieben: ${relative(root, file)}`)
console.log(verdict.message)
if (!verdict.ok) process.exit(1)
