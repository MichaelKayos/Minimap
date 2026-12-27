// Umfang eines Pull Requests für die CI (infrastructure/23): Ändert er nur Doku, laufen nur die Schnellprüfung und das Tor;
// ändert er Abhängigkeiten, läuft zusätzlich Node 26.
import { describe, expect, it } from 'vitest'
import { ciScope, platformScope, probeOutput, probeScope, scopeOutput } from '../../../scripts/lib/ci-umfang.mjs'

describe('ciScope', () => {
  it('zählt Doku, Tickets, Skills und Markdown im Wurzelordner nicht als Code', () => {
    expect(
      ciScope([
        'docs/adr/0023-e2e.md',
        '.scratch/technik/issues/237-ci.md',
        '.claude/skills/testing/SKILL.md',
        'README.md',
        '.minimap/pull-requests/pr-a.md'
      ])
    ).toEqual({ code: false, dependencies: false })
    expect(ciScope(['.minimap/workflow.json']).code).toBe(true)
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

  it('zählt Skripte und JSON der Skills als Code: oxlint und die Typprüfung lesen sie (testarchitektur/100)', () => {
    expect(ciScope(['.claude/skills/claim-pr/pr-record.mjs']).code).toBe(true)
    expect(ciScope(['.claude/settings.json']).code).toBe(true)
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

describe('probeScope: Probe „Entfernen“ (erweiterungen/22, testarchitektur/104)', () => {
  it('läuft bei der Liste der Kern-Erweiterungen, der Liste ihrer Dateien und dem Skript', () => {
    for (const file of [
      'src/shared/plugins/index.ts',
      'scripts/quality/plugin-removal.json',
      'scripts/quality/plugin-removal.mjs',
      'scripts/lib/plugin-removal-run.mjs'
    ])
      expect(probeScope(['docs/a.md', file]), file).toBe(true)
  })

  it('läuft nicht bei anderem Quelltext, Tests, Abhängigkeiten, Doku oder Workflows', () => {
    expect(
      probeScope([
        'src/main/index.ts',
        'tests/unit/main/app/compose-fakes.ts',
        'package-lock.json',
        'docs/a.md',
        '.github/workflows/checks.yml'
      ])
    ).toBe(false)
  })
})

describe('platformScope: Windows und macOS im bereiten Pull Request (testarchitektur/104)', () => {
  it('startet bei Abhängigkeiten, Paketbau, nativem Code, Terminal-Adapter und der Plattform-Suite', () => {
    for (const file of [
      'package.json',
      'package-lock.json',
      '.nvmrc',
      'electron-builder.yml',
      'native/job-object/src/job_object.cc',
      'scripts/native/build-job-object.mjs',
      'scripts/package/smoke-win-package.mjs',
      'src/main/adapters/node-pty/terminals.ts',
      'src/main/adapters/platform/paths.ts',
      'tests/unit/main/adapters/pipe-lines.platform.test.ts',
      'tests/unit/main/adapters/node-pty/unix.pty.test.ts',
      'tests/pty/windows-main.ts',
      'vitest.pty.config.ts',
      '.github/workflows/checks.yml',
      '.github/actions/setup/action.yml'
    ])
      expect(platformScope(['docs/a.md', file]), file).toBe(true)
  })

  it('startet nicht bei anderem Quelltext, Tests, Doku oder Workflows', () => {
    expect(
      platformScope([
        'src/main/index.ts',
        'src/shared/a.ts',
        'tests/unit/a.test.ts',
        'docs/a.md',
        '.github/workflows/pakete.yml'
      ])
    ).toBe(false)
  })

  it('ohne Dateiliste laufen Probe und Plattform; die Zeilen für GITHUB_OUTPUT', () => {
    expect([probeScope([]), platformScope([])]).toEqual([true, true])
    expect(probeOutput('docs/a.md\r\n\nnative/x.cc\n')).toBe('probe=false\nplattform=true\n')
  })
})
