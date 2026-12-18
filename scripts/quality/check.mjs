// `npm run check` (infrastructure/27): Abhängigkeiten und Format, dann Tests mit Coverage neben Typprüfung, Lint, Build und
// Budget, zuletzt fallow; siehe `checkPhases` in scripts/lib/parallel-steps.mjs. Ein Skript statt einer Zeile in
// package.json, weil eine Zeile mit `&&` nur nacheinander kann.
import { resolve } from 'node:path'
import { checkPhases, runPhasesInTerminal } from '../lib/parallel-steps.mjs'

// npm setzt `npm_execpath` auf sein eigenes Skript; damit startet jeder Schritt dieselbe npm-Fassung.
const npmCli = process.env['npm_execpath']
if (!npmCli) {
  console.error('Über `npm run check` starten: npm_execpath fehlt.')
  process.exit(2)
}
const root = resolve(import.meta.dirname, '..', '..')
process.exit(await runPhasesInTerminal(checkPhases(process.execPath, npmCli), root))
