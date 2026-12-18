// `npm run clickdummy:build -- <bereich>/<thema>` (Clickdummy-Werkbank, user-interface/16): baut den Clickdummy in eine
// einzige Datei .scratch/<bereich>/prototype/<thema>/dist/clickdummy.html (`beispiel`:
// scripts/clickdummy/beispiel/dist/clickdummy.html), die ohne Server über file:/// öffnet (single-file.ts).
// Dieselben Ziele und Meldungen wie serve.mjs; ein Fehler im Build endet mit Exit 1.
import { join, relative, resolve } from 'node:path'
import { build } from 'vite'
import { chosenClickdummy, root } from './chosen.mjs'

const outDir = join(chosenClickdummy().folder, 'dist')
await build({ configFile: resolve(import.meta.dirname, 'vite.config.ts'), build: { outDir, emptyOutDir: true } })
console.log(`Geschrieben: ${relative(root, join(outDir, 'clickdummy.html'))}`)
