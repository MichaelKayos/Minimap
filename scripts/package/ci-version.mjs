// Version, kurzer SHA und Titel des Releases für den Workflow pakete.yml: Test-Build
// `<Version aus package.json>-ci.<Laufnummer>` (release-workflow/02, Entscheidung 7),
// Beta-Release `<Version aus package.json>-beta.<Laufnummer>` (release-workflow/06, Entscheidung 20).
//
// `node scripts/package/ci-version.mjs <Laufnummer> <Commit-SHA> [<Art>] >> "$GITHUB_OUTPUT"`
// Art ist `Test-Build` (auch ohne Angabe) oder `Beta-Release`. Gibt `kind=…`, `version=…`, `base=…`,
// `run=…`, `sha=…` und `title=…` aus; bei falscher Angabe Exit-Code 1.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ciOutputs } from '../lib/ci-package.mjs'

const manifest = JSON.parse(readFileSync(join(import.meta.dirname, '..', '..', 'package.json'), 'utf8'))
const outputs = ciOutputs(manifest.version, process.argv[2], process.argv[3], process.argv[4])
if ('problem' in outputs) {
  console.error(`Version: ${outputs.problem}`)
  process.exit(1)
}
process.stdout.write(outputs.text)
