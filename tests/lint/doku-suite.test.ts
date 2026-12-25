// Ein Regeltest unter tests/lint/, der Doku, Skills, Tickets oder Akten liest, steht in `DOC_RULES` (testarchitektur/100): Sonst
// liefe er bei einem Pull Request nur mit Doku nicht. Die übrigen Tests findet `docTests` von selbst.
import { globSync, readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { DOC_RULES, missingDocRules } from '../../scripts/lib/doc-readers.mjs'

// Ohne diese Datei: Sie nennt die Ordner nur in ihren Beispielen.
const sources = globSync('tests/lint/**/*.ts')
  .map((path) => ({ path: path.replaceAll('\\', '/'), text: readFileSync(path, 'utf8') }))
  .filter(({ path }) => path !== 'tests/lint/doku-suite.test.ts')

it('jeder Regeltest, der Doku liest, gehört zur Suite Doku', () => {
  expect(missingDocRules(sources)).toEqual([])
  expect(sources.map(({ path }) => path)).toEqual(expect.arrayContaining([...DOC_RULES]))
})

it('meldet einen neuen Regeltest, der Tickets liest, auch über eine Hilfe', () => {
  const direct = { path: 'tests/lint/neu.test.ts', text: "readdirSync('.scratch/quality/issues')" }
  const helper = { path: 'tests/lint/hilfe.ts', text: "readFileSync('docs/architecture.md', 'utf8')" }
  const via = { path: 'tests/lint/mit-hilfe.test.ts', text: "import { texts } from './hilfe'" }
  expect(missingDocRules([...sources, direct, helper, via])).toEqual([via.path, direct.path])
})
