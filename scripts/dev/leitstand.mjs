// npm run leitstand -- <befehl> [--lauf <lauf.json>]; alle Befehle: npm run leitstand -- hilfe
// Hält den Leitstand eines großen Vorhabens aktuell und baut ihn als Seite und PDF, nur mit Node, Git und dem Klon
// (docs/howto/leitstand.md). Schreibt nur lauf.json und den Ordner von `bauen`. Exit 0, 1 bei Fehlern in den Dateien, 2
// bei falschem Aufruf.
import { join } from 'node:path'
import { runBundled } from '../lib/bundled-command.mjs'

await runBundled(join(import.meta.dirname, '../leitstand/befehle.ts'), 'leitstand')
