// Die Suite Doku der CI (testarchitektur/100): alle Tests, die Doku, Skills, Tickets oder Akten lesen, in einem Aufruf von
// Vitest. Sie läuft bei einem Pull Request, der nur Doku ändert (Job „Umfang“ in checks.yml). Welche Tests dazugehören,
// bestimmt `docTests` in scripts/lib/doc-readers.mjs. Ohne Argumente.
import { spawnSync } from 'node:child_process'
import { readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { docTests, testSources } from '../lib/doc-readers.mjs'
import { gitIn } from '../lib/git-in.mjs'

const root = resolve(import.meta.dirname, '..', '..')
const sources = testSources(gitIn(root), root)
if (!sources) {
  console.error('git nennt die Testdateien nicht.')
  process.exit(2)
}
const tests = docTests(
  sources,
  readdirSync(root).filter((name) => name.endsWith('.md'))
)
console.log(`${tests.length} Testdateien lesen Doku.`)
const vitest = join(root, 'node_modules', 'vitest', 'vitest.mjs')
process.exit(spawnSync(process.execPath, [vitest, 'run', ...tests], { cwd: root, stdio: 'inherit' }).status ?? 1)
