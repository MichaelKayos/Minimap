// Auswahl der Linux-E2E eines Entwurfs-Pull-Requests für electron-e2e-plattform.yml (testarchitektur/65): liest die geänderten
// Dateien von stdin, eine je Zeile, schreibt `dateien=…` und `teile=…` für GITHUB_OUTPUT nach stdout und die gewählten
// Dateien ins Protokoll (stderr).
//
// git diff --name-only --no-renames <Basis>...HEAD | node scripts/quality/e2e-auswahl.mjs
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ciSelection, ciSelectionLine, ciSelectionOutput } from '../lib/e2e-affected.mjs'
import { loadImpact } from '../lib/e2e-impact.mjs'
import { stageSpecs } from '../lib/e2e-plan.mjs'
import { parseTimings } from '../lib/e2e-timings.mjs'

const e2e = join(import.meta.dirname, '../../tests/e2e')
const changed = readFileSync(0, 'utf8')
  .split('\n')
  .map((line) => line.trim())
  .filter(Boolean)
const timings = parseTimings(JSON.parse(readFileSync(join(e2e, 'timings.json'), 'utf8')))
// Die gemessene Zuordnung (testarchitektur/71), sonst allein die Tabelle.
const selection = ciSelection(changed, stageSpecs(e2e), timings, loadImpact(join(e2e, 'impact.json')))
console.error(ciSelectionLine(selection))
process.stdout.write(ciSelectionOutput(selection))
