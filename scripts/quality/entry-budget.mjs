// Prüft nach `npm run build` den gebauten Einstieg (quality/33), Teil von `npm run check`:
//   - der Einstieg der Oberfläche (out/renderer/assets/index-*.js samt statischen Importen) bleibt unter
//     dem Budget in scripts/quality/entry-budget.json, und verbotene Pakete, Module
//     und Texte außerhalb der Startseite stehen nicht darin;
//   - jedes gebündelte Paket aus devDependencies steht in toolingDependencies von .fallowrc.jsonc,
//     sonst fehlt seine Lizenz in der Lizenzdatei (scripts/package/licenses.mjs).
// Exit 0 eingehalten, 1 verletzt, 2 kein Bericht (der Build fehlt).
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { toolingDependencies, unlistedBundledPackages } from '../lib/bundled-packages.mjs'
import { entryBudgetProblems } from '../lib/entry-budget.mjs'

const root = join(import.meta.dirname, '..', '..')
const reportFolder = join(root, 'out', 'renderer', '.vite')
const read = (...path) => readFileSync(join(root, ...path), 'utf8')

if (!existsSync(reportFolder)) {
  console.error('Kein Bericht über den Build (out/renderer/.vite): erst `npm run build` ausführen.')
  process.exit(2)
}
const reports = readdirSync(reportFolder)
  .filter((file) => /^entry-report-.*\.json$/.test(file))
  .map((file) => JSON.parse(readFileSync(join(reportFolder, file), 'utf8')))
const budget = JSON.parse(read('scripts', 'quality', 'entry-budget.json'))
const manifest = JSON.parse(read('package.json'))

const problems = [
  ...entryBudgetProblems(
    reports.find((report) => report.name === 'index'),
    budget
  ),
  ...unlistedBundledPackages(reports, manifest.devDependencies, toolingDependencies(read('.fallowrc.jsonc'))).map(
    (name) =>
      `${name} steckt im Build der Oberfläche und steht in devDependencies, aber nicht unter toolingDependencies in .fallowrc.jsonc (dort eintragen, sonst fehlt seine Lizenz).`
  )
]
for (const problem of problems) console.error(problem)
process.exit(problems.length > 0 ? 1 : 0)
