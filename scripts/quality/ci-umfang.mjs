// Umfang eines Pull Requests für checks.yml (infrastructure/23): liest die geänderten Dateien von stdin, eine je Zeile, und
// schreibt `code=…` und `abhaengigkeiten=…` für GITHUB_OUTPUT nach stdout.
//
// git diff --name-only <Basis>...<Stand> | node scripts/quality/ci-umfang.mjs
import { readFileSync } from 'node:fs'
import { scopeOutput } from '../lib/ci-umfang.mjs'

process.stdout.write(scopeOutput(readFileSync(0, 'utf8')))
