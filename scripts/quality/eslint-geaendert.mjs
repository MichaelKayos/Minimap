// ESLint für die Dateien, die der Zweig gegen die Basis geändert hat: im ersten Tor der CI bei Entwürfen
// (testarchitektur/99, schnellpruefung.yml). Den ganzen Quelltext prüft `npm run lint:eslint` im bereiten Pull Request.
//
// node scripts/quality/eslint-geaendert.mjs origin/main
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { changedFiles } from '../lib/change-scope.mjs'
import { eslintSteps } from '../lib/check-push.mjs'
import { gitIn } from '../lib/git-in.mjs'

const root = resolve(import.meta.dirname, '..', '..')
const base = process.argv[2]
const changed = base ? changedFiles(gitIn(root), base) : null
if (!changed) {
  console.error('Aufruf: node scripts/quality/eslint-geaendert.mjs <Basis>; die Basis fehlt oder git kennt sie nicht.')
  process.exit(2)
}
const steps = eslintSteps(process.execPath, root, changed, (file) => existsSync(join(root, file)))
if (steps.length === 0) console.log('Keine geänderte Datei für ESLint.')
// Nacheinander: Jeder Aufruf lädt die TypeScript-Projekte und braucht bis zu 6 GB.
const results = steps.map(({ name, file, args }) => {
  console.log(`── ${name}`)
  return spawnSync(file, args, { cwd: root, stdio: 'inherit' }).status
})
process.exit(results.every((status) => status === 0) ? 0 : 1)
