// Die Unit-Tests eines Entwurfs in der CI (testarchitektur/99): welche laufen und in wie vielen Teilen.
import { describe, expect, it } from 'vitest'
import { draftTestOutput, draftTestParts, draftTestSteps } from '../../../scripts/lib/draft-tests.mjs'

const sources = [
  { path: 'tests/unit/main/styles.test.ts', text: "readFileSync('src/renderer/src/styles/tokens.css')" },
  { path: 'tests/unit/shared/flow.testutil.ts', text: "new URL('../../../fixtures/workflow-board/a.md', x)" },
  { path: 'tests/unit/shared/flow.test.ts', text: "import { flow } from './flow.testutil'" },
  { path: 'tests/unit/scripts/ci.test.ts', text: "new URL('../../../.github/workflows/x.yml', import.meta.url)" },
  { path: 'tests/unit/shared/plain.test.ts', text: "import { a } from '@src/shared/a'" }
]
const steps = (files: string[], part = '1/1') =>
  draftTestSteps('node', '/r', { files, sources, base: 'origin/main', part })
const named = (files: string[], part?: string) => steps(files, part).map(({ name }) => name)
const readers = (files: string[]) =>
  steps(files)
    .find(({ name }) => name.startsWith('Tests, die'))
    ?.args.filter((arg) => arg.endsWith('.test.ts')) ?? []

describe('draftTestSteps', () => {
  it('fährt bei Quelltext nur die gegen die Basis betroffenen Tests und einmal die Regeltests', () => {
    expect(named(['src/main/a.ts'])).toEqual(['Betroffene Unit-Tests', 'Regeltests'])
    const [affected, rules] = steps(['src/main/a.ts'])
    expect(affected?.args.join(' ')).toContain(
      'run --passWithNoTests --changed origin/main --shard=1/1 --project node '
    )
    expect(affected?.args).not.toContain('lint')
    expect(rules?.args).toContain('tests/lint/feste-texte.test.ts')
  })

  it.each([
    'package.json',
    'package-lock.json',
    '.nvmrc',
    'vitest.config.ts',
    'packages/extension-api/template/package.json',
    'packages/extension-api/template/vite.config.ts',
    'tsconfig.base.json',
    'tests/unit/setup-dom.ts',
    'tests/unit/dom-reset.ts'
  ])('fährt bei %s alle', (file) => {
    const [all] = steps(['src/main/a.ts', file])
    expect(all?.name).toBe('Alle Unit-Tests')
    expect(all?.args).not.toContain('--changed')
    expect(draftTestParts([file])).toBe(2)
  })

  it('fährt ohne Dateiliste alle: Der Umfang ist unbekannt', () => {
    expect(named([])[0]).toBe('Alle Unit-Tests')
    expect(draftTestParts([])).toBe(2)
  })

  it('wählt für CSS, Fixtures und Workflows die Tests, die sie lesen, auch über eine Testhilfe', () => {
    expect(readers(['src/renderer/src/styles/tokens.css'])).toEqual(['tests/unit/main/styles.test.ts'])
    expect(readers(['fixtures/workflow-board/b.md'])).toEqual(['tests/unit/shared/flow.test.ts'])
    expect(readers(['.github/workflows/checks.yml'])).toEqual(['tests/unit/scripts/ci.test.ts'])
    expect(readers(['src/main/plain.ts'])).toEqual([])
    // Nur der Name zählt, nicht der Ordner: `styles` oder `components` nennen zu viele Tests.
    expect(readers(['src/renderer/src/styles/other.css'])).toEqual([])
  })

  it('fährt Leser und Regeltests nur im ersten Teil', () => {
    const files = ['src/shared/a.ts', 'src/renderer/src/styles/tokens.css']
    expect(named(files, '1/2')).toHaveLength(3)
    expect(named(files, '2/2')).toEqual(['Betroffene Unit-Tests'])
  })
})

describe('draftTestParts', () => {
  it('nimmt einen Teil, zwei bei src/shared oder sehr vielen Modulen, nie mehr', () => {
    const many = (count: number) => Array.from({ length: count }, (_, index) => `src/main/${index}.ts`)
    expect(draftTestParts(['src/main/a.ts', 'docs/a.md'])).toBe(1)
    expect(draftTestParts(['src/shared/a.ts'])).toBe(2)
    expect(draftTestParts(many(100))).toBe(1)
    expect(draftTestParts(many(2000))).toBe(2)
  })

  it('schreibt die Teile als Liste für die Matrix', () => {
    expect(draftTestOutput('src/main/a.ts\r\n')).toBe('unit_teile=[1]\n')
    expect(draftTestOutput('src/shared/a.ts\n')).toBe('unit_teile=[1,2]\n')
  })
})
