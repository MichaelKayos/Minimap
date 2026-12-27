// Tests, die Doku, Skills, Tickets, Abläufe oder Workflows des Repositorys lesen (infrastructure/38): `check:fast` startet
// sie, wenn eine dieser Dateien geändert ist.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { DOC_RULES, docReaders, docTests, touchesDocs } from '../../../scripts/lib/doc-readers.mjs'

const skill = {
  path: 'tests/unit/shared/skill.test.ts',
  text: "const body = readFileSync(join('.claude', 'skills', name, 'SKILL.md'), 'utf8')"
}
const doc = {
  path: 'tests/unit/main/doc.test.ts',
  text: "const DOC = join(__dirname, '../../../docs/ereignisse.md')"
}
const helper = {
  path: 'tests/unit/shared/flow.testutil.ts',
  text: "readFileSync(join(process.cwd(), '.minimap', 'workflows', id))"
}
const viaHelper = { path: 'tests/unit/shared/flow.test.ts', text: "import { flow } from './flow.testutil'" }
const plain = { path: 'tests/unit/shared/plain.test.ts', text: "import { join } from 'node:path'" }
const sources = [skill, doc, helper, viaHelper, plain]

describe('docTests: die Suite Doku der CI (testarchitektur/100)', () => {
  it('nimmt jeden Test auf, der Doku liest, auch einen neuen, und die Regeltests; ein Test ohne Doku bleibt draußen', () => {
    const readme = { path: 'tests/unit/readme.test.ts', text: "readFileSync('README.md', 'utf8')" }
    expect(docTests([...sources, readme], ['README.md'])).toEqual(
      [skill.path, doc.path, viaHelper.path, readme.path].sort().concat(DOC_RULES)
    )
  })
})

describe('docReaders', () => {
  it('wählt die Tests, die den Ordner der geänderten Datei im Repository lesen', () => {
    expect(docReaders(['.claude/skills/testing/SKILL.md'], sources)).toEqual([skill.path])
    expect(docReaders(['docs/ereignisse.md'], sources)).toEqual([doc.path])
  })

  it('wählt die Tests, die über eine Testhilfe lesen, nicht die Hilfe selbst', () => {
    expect(docReaders(['.minimap/workflows/a.bpmn'], sources)).toEqual([viaHelper.path])
  })

  it('erkennt Markdown im Wurzelordner am Namen', () => {
    const readme = { path: 'tests/unit/readme.test.ts', text: "readFileSync('README.md', 'utf8')" }
    expect(docReaders(['README.md'], [...sources, readme])).toEqual([readme.path])
    expect(docReaders(['GLOSSARY.md'], [...sources, readme])).toEqual([])
  })

  it('lässt Tests aus, die in keinem Projekt von check:fast laufen', () => {
    const lint = { ...doc, path: 'tests/lint/doc.test.ts' }
    const pty = { ...doc, path: 'tests/unit/main/doc.pty.test.ts' }
    expect(docReaders(['docs/a.md'], [lint, pty])).toEqual([])
  })

  it('wählt nichts, wenn nur Code geändert ist', () => {
    expect(touchesDocs(['src/main/index.ts', 'package.json'])).toBe(false)
    expect(docReaders(['src/main/index.ts'], sources)).toEqual([])
  })

  it('findet im Repository die Tests für Skills, Abläufe und Workflows', () => {
    const folders = ['tests/unit/scripts', 'tests/unit/shared/workflows/bpmn']
    const real = folders.flatMap((folder) =>
      readdirSync(join(process.cwd(), folder))
        .filter((name) => name.endsWith('.ts'))
        .map((name) => ({ path: `${folder}/${name}`, text: readFileSync(join(process.cwd(), folder, name), 'utf8') }))
    )
    expect(docReaders(['.claude/skills/pr-retro/SKILL.md'], real)).toContain(
      'tests/unit/shared/workflows/bpmn/wertstrom.test.ts'
    )
    expect(docReaders(['.minimap/workflows/pr-lebenszyklus.bpmn'], real)).toContain(
      'tests/unit/shared/workflows/bpmn/pr-lebenszyklus.test.ts'
    )
    expect(docReaders(['.github/workflows/checks.yml'], real)).toContain('tests/unit/scripts/ci-workflows.test.ts')
  })
})
