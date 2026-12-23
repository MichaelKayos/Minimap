// Umfang eines Pull Requests für checks.yml (infrastructure/23): liest die geänderten Dateien von stdin, eine je Zeile, und
// schreibt `code=…`, `abhaengigkeiten=…` und `probe=…` (Probe „Entfernen“, erweiterungen/22) für GITHUB_OUTPUT nach
// stdout.
//
// git diff --name-only <Basis>...<Stand> | node scripts/quality/ci-umfang.mjs
import { readFileSync } from 'node:fs'
import { probeOutput, scopeOutput } from '../lib/ci-umfang.mjs'

const files = readFileSync(0, 'utf8')
process.stdout.write(scopeOutput(files) + probeOutput(files))
