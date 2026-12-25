// Die Unit-Tests eines Entwurfs in der CI (testarchitektur/99): die von der Änderung gegen die Basis betroffenen, bei
// Abhängigkeiten und Testkonfiguration alle. Was gewählt wird, steht in scripts/lib/draft-tests.mjs.
//
// node scripts/quality/unit-entwurf.mjs origin/main 1/2
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import { changedFiles } from '../lib/change-scope.mjs'
import { testSources } from '../lib/doc-readers.mjs'
import { draftTestSteps } from '../lib/draft-tests.mjs'
import { gitIn } from '../lib/git-in.mjs'

const [base, part] = process.argv.slice(2)
if (!base || !part || !/^\d+\/\d+$/.test(part)) {
  console.error('Aufruf: node scripts/quality/unit-entwurf.mjs <Basis> <Teil>/<Teile>')
  process.exit(2)
}
const root = resolve(import.meta.dirname, '..', '..')
const git = gitIn(root)
const files = changedFiles(git, base)
const sources = testSources(git, root)
if (!files || !sources) {
  console.error(`Umfang der Änderung unbekannt: keine Merge-Basis mit ${base}, oder git antwortet nicht.`)
  process.exit(2)
}
// Jeder Aufruf läuft, auch nach einem roten: Ein Lauf zeigt alle Fehler.
let failed = false
for (const step of draftTestSteps(process.execPath, root, { files, sources, base, part })) {
  console.log(`\n── ${step.name}`)
  if (spawnSync(step.file, step.args, { cwd: root, stdio: 'inherit' }).status !== 0) failed = true
}
process.exit(failed ? 1 : 0)
