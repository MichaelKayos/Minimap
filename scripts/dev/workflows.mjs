// npm run workflows -- pruefen [name…]
// npm run workflows -- veroeffentlichen <name…> --fassung <fassung>
// Prüft Entwürfe unter .minimap/workflows/ und veröffentlicht sie mit dem Code der App (workflows/79). Nur
// `veroeffentlichen` schreibt. Exit 0 ohne Fehler, 1 bei Befunden, 2 bei falschem Aufruf.
import { join } from 'node:path'
import { runBundled } from '../lib/bundled-command.mjs'

await runBundled(join(import.meta.dirname, 'workflows-command.ts'), 'runWorkflows')
