// npm run workflows -- pruefen [name…]
// npm run workflows -- veroeffentlichen <name…> --fassung <fassung>
// Prüft Entwürfe unter .minimap/workflows/ und veröffentlicht sie mit dem Code der App (workflows/79). Nur
// `veroeffentlichen` schreibt. Exit 0 ohne Fehler, 1 bei Befunden, 2 bei falschem Aufruf.
// Die Module der App importieren ohne Endung; darum bündelt rolldown den Befehl wie `minimap` und `inbox`.
import { mkdtempSync, realpathSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { bundleProgram } from '../lib/node-sea.mjs'

const folder = mkdtempSync(join(tmpdir(), 'minimap-workflows-'))
try {
  const program = join(folder, 'workflows.cjs')
  await bundleProgram(join(import.meta.dirname, 'workflows-command.ts'), program)
  const { runWorkflows } = createRequire(import.meta.url)(program)
  const { out, err, exitCode } = await runWorkflows(process.argv.slice(2), realpathSync(process.cwd()))
  if (out) console.log(out)
  if (err) console.error(err)
  process.exitCode = exitCode
} finally {
  rmSync(folder, { recursive: true, force: true })
}
