// Umfang eines Pull Requests für checks.yml (infrastructure/23): liest die geänderten Dateien von stdin, eine je Zeile, und
// schreibt `code=…`, `abhaengigkeiten=…`, `probe=…` (Probe „Entfernen“, erweiterungen/22), `plattform=…` (Windows und macOS, testarchitektur/104) und `unit_teile=…` (Teile der
// Unit-Tests eines Entwurfs, testarchitektur/99) für GITHUB_OUTPUT nach stdout.
//
// git diff --name-only <Basis>...<Stand> | node scripts/quality/ci-umfang.mjs
import { readFileSync } from 'node:fs'
import { probeOutput, scopeOutput } from '../lib/ci-umfang.mjs'
import { draftTestOutput } from '../lib/draft-tests.mjs'

const files = readFileSync(0, 'utf8')
process.stdout.write(scopeOutput(files) + probeOutput(files) + draftTestOutput(files))
