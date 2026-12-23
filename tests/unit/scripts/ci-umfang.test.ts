// Umfang eines Pull Requests für die CI (infrastructure/23): Ändert er nur Doku, laufen nur die Schnellprüfung und das Tor;
// ändert er Abhängigkeiten, läuft zusätzlich Node 26.
import { describe, expect, it } from 'vitest'
import { ciScope, probeOutput, probeScope, scopeOutput } from '../../../scripts/lib/ci-umfang.mjs'

describe('ciScope', () => {
  it('zählt Doku, Tickets, Skills und Markdown im Wurzelordner nicht als Code', () => {
    expect(
      ciScope([
        'docs/adr/0023-e2e.md',
        '.scratch/technik/issues/237-ci.md',
        '.claude/skills/testing/SKILL.md',
        'README.md'
      ])
    ).toEqual({ code: false, dependencies: false })
  })

  it('zählt Markdown unter fixtures/ und src/ als Code: Tests lesen es', () => {
    expect(ciScope(['fixtures/design-studio/studio/handoffs/a.md']).code).toBe(true)
    expect(ciScope(['src/renderer/src/hilfe.md']).code).toBe(true)
  })

  it('zählt die Quellen eines Vue-Clickdummys unter .scratch/ als Code: Die CI baut den Piloten (user-interface/17)', () => {
    expect(ciScope(['.scratch/hotkeys-anzeigen/prototype/uebersicht/main.ts']).code).toBe(true)
    expect(ciScope(['.scratch/hotkeys-anzeigen/prototype/uebersicht/Uebersicht.vue']).code).toBe(true)
    expect(ciScope(['.scratch/hotkeys-anzeigen/prototype/uebersicht/README.md']).code).toBe(false)
    expect(ciScope(['.scratch/hotkeys-anzeigen/prototype/uebersicht/clickdummy.html']).code).toBe(false)
  })

  it('zählt Workflows als Code: Unit-Tests lesen .github/workflows/', () => {
    expect(ciScope(['.github/workflows/checks.yml']).code).toBe(true)
  })

  it('meldet Abhängigkeiten bei package.json, package-lock.json und .nvmrc', () => {
    for (const file of ['package.json', 'package-lock.json', '.nvmrc'])
      expect(ciScope(['docs/a.md', file]), file).toEqual({ code: true, dependencies: true })
    expect(ciScope(['src/main/index.ts']).dependencies).toBe(false)
  })

  it('prüft im Zweifel alles: Ohne Dateiliste gilt Code und Abhängigkeiten', () => {
    expect(ciScope([])).toEqual({ code: true, dependencies: true })
  })
})

describe('scopeOutput', () => {
  it('schreibt die Zeilen für GITHUB_OUTPUT und ignoriert leere Zeilen', () => {
    expect(scopeOutput('docs/a.md\n\nsrc/x.ts\n')).toBe('code=true\nabhaengigkeiten=false\n')
    expect(scopeOutput('docs/a.md\r\n')).toBe('code=false\nabhaengigkeiten=false\n')
  })
})

describe('probeScope: Probe „Entfernen“ (erweiterungen/22)', () => {
  it('läuft bei Quelltext, Tests, Liste, Skript, tsconfigs, Abhängigkeiten und checks.yml', () => {
    for (const file of [
      'src/main/index.ts',
      'tests/unit/main/app/compose-fakes.ts',
      'scripts/quality/plugin-removal.json',
      'scripts/quality/plugin-removal.mjs',
      'scripts/lib/plugin-removal-run.mjs',
      'scripts/lib/parallel-steps.mjs',
      'tsconfig.web.json',
      'tsconfig.base.json',
      'package-lock.json',
      '.github/workflows/checks.yml',
      '.scratch/hotkeys-anzeigen/prototype/uebersicht/main.ts'
    ])
      expect(probeScope(['docs/a.md', file]), file).toBe(true)
  })

  it('läuft nicht bei Doku, anderen Skripten, anderen Workflows oder Fixtures', () => {
    expect(
      probeScope([
        'docs/a.md',
        'README.md',
        'scripts/quality/ci-umfang.mjs',
        '.github/workflows/pakete.yml',
        'fixtures/canvas/one-line.canvas'
      ])
    ).toBe(false)
  })

  it('ohne Dateiliste läuft sie; die Zeile für GITHUB_OUTPUT', () => {
    expect(probeScope([])).toBe(true)
    expect(probeOutput('docs/a.md\r\n\nsrc/x.ts\n')).toBe('probe=true\n')
    expect(probeOutput('docs/a.md\n')).toBe('probe=false\n')
  })
})
