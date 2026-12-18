// Welche Spec-Dateien der ersten Stufe ein Diff berührt (`node tests/e2e/run.mjs --affected`).
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { AREAS, affectedSpecs } from '../../../scripts/lib/e2e-affected.mjs'
import { stageSpecs } from '../../../scripts/lib/e2e-plan.mjs'

const specs = stageSpecs(join(import.meta.dirname, '../../e2e'))
const job07 = 'jobs/07-backlog-steuern/'

describe('affectedSpecs', () => {
  it('nennt für einen Bereich der Oberfläche seine Specs', () => {
    expect(affectedSpecs(['src/renderer/src/components/workflow/BoardCard.vue'], specs)).toEqual({
      scope: 'files',
      files: [
        'eigenschaften/workflow-board-masse.e2e.mjs',
        ...specs.filter((name) => name.startsWith(job07)),
        'jobs/08-parallel-in-worktrees-arbeiten/tickets-im-worktree.e2e.mjs'
      ]
    })
  })

  it('nimmt beim Bereich den längsten passenden Pfad', () => {
    expect(affectedSpecs(['src/renderer/src/stores/worktrees.ts'], specs)).toEqual({
      scope: 'files',
      files: specs.filter((name) => name.startsWith('jobs/08-'))
    })
  })

  // Neu oder verschoben mit dem Redesign der Seitenleiste (app-rahmen/64–76).
  it.each([
    ['src/renderer/src/components/frame/AppRibbon.vue', ['jobs/02-', 'jobs/06-']],
    ['src/renderer/src/frame/ribbon-counts.ts', ['jobs/02-', 'jobs/06-']],
    ['src/renderer/src/components/frame/SidebarPlaceList.vue', ['jobs/02-', 'jobs/06-']],
    ['src/renderer/src/frame/sidebar-lists.ts', ['jobs/02-', 'jobs/06-']],
    ['src/renderer/src/components/frame/SidebarHeading.vue', ['jobs/02-']],
    ['src/renderer/src/stores/session-filters.ts', ['jobs/02-']],
    ['src/renderer/src/components/sessions/SessionFilterMenu.vue', ['jobs/02-']],
    ['src/renderer/src/sessions/session-flat-list.ts', ['jobs/02-']],
    ['src/renderer/src/components/frame/SidebarFeatureList.vue', ['jobs/07-']],
    ['src/renderer/src/components/agent-inbox/SidebarInboxList.vue', ['jobs/09-']],
    ['src/renderer/src/components/frame/SettingsPage.vue', ['jobs/16-']],
    ['src/renderer/src/components/settings/SettingsGeneral.vue', ['jobs/16-']],
    ['src/renderer/src/stores/settings-page.ts', ['jobs/16-']]
  ] as const)('ordnet %s den Jobs %j zu', (path, jobs) => {
    expect(affectedSpecs([path], specs)).toEqual({
      scope: 'files',
      files: specs.filter((name) => jobs.some((job) => name.startsWith(job)))
    })
  })

  it('der allgemeine Speicher der Einstellungen fährt weiter die ganze Stufe', () => {
    const path = 'src/renderer/src/stores/settings.ts'
    expect(affectedSpecs([path], specs)).toEqual({ scope: 'all', path })
  })

  it('nimmt eine geänderte Spec-Datei immer selbst mit, eine gelöschte nicht', () => {
    const changed = [
      'tests/e2e/eigenschaften/protokoll-und-diagnose.e2e.mjs',
      `tests/e2e/${job07}ticket-anlegen.e2e.mjs`,
      `tests/e2e/${job07}geloescht.e2e.mjs`
    ]
    expect(affectedSpecs(changed, specs)).toEqual({
      scope: 'files',
      files: ['eigenschaften/protokoll-und-diagnose.e2e.mjs', `${job07}ticket-anlegen.e2e.mjs`]
    })
  })

  it('nimmt für die Ausgangslage eines Jobs dessen Journeys, für job.md nichts', () => {
    expect(affectedSpecs([`tests/e2e/${job07}ausgangslage.mjs`], specs)).toEqual({
      scope: 'files',
      files: specs.filter((name) => name.startsWith(job07))
    })
    expect(affectedSpecs([`tests/e2e/${job07}job.md`], specs)).toEqual({ scope: 'core' })
  })

  it('vereint die Specs mehrerer Pfade in der Reihenfolge der Suite', () => {
    const changed = ['src/renderer/src/canvas/flow.ts', 'tests\\e2e\\eigenschaften\\erstes-fenster.e2e.mjs']
    expect(affectedSpecs(changed, specs)).toEqual({
      scope: 'files',
      files: [
        'eigenschaften/erstes-fenster.e2e.mjs',
        'jobs/04-projektdateien-lesen-und-aendern/canvas-bearbeiten.e2e.mjs'
      ]
    })
  })

  it.each([
    'src/main/index.ts',
    'src/shared/i18n/de/app.ts',
    'src/preload/index.ts',
    'src/renderer/src/stores/view.ts',
    'src/renderer/src/components/ui/ModalDialog.vue',
    'tests/e2e/support/harness.mjs',
    'tests/e2e/fixtures/fixtures.mjs',
    'tests/e2e/support/shared.mjs',
    'tests/fake-claude/install.mjs',
    'tests/fakes/platform.ts',
    'package.json',
    'scripts/unbekannt.mjs'
  ])('fährt bei %s die ganze erste Stufe', (path) => {
    expect(affectedSpecs(['docs/x.md', path, 'src/renderer/src/canvas/flow.ts'], specs)).toEqual({
      scope: 'all',
      path
    })
  })

  it('fährt ohne Treffer den Kern, etwa nur für Dokumente und Unit-Tests', () => {
    const changed = [
      'docs/electron-testing.md',
      '.scratch/testing/issues/39.md',
      'README.md',
      'tests/unit/x.test.ts',
      'scripts/dev/live.mjs'
    ]
    expect(affectedSpecs(changed, specs)).toEqual({ scope: 'core' })
    expect(affectedSpecs([], specs)).toEqual({ scope: 'core' })
  })

  it('kennt zu jedem Anfang in der Zuordnung eine Spec-Datei', () => {
    expect(specs.length).toBeGreaterThan(0)
    const missing = AREAS.flatMap(([, prefixes]) => prefixes).filter(
      (prefix) => !specs.some((name) => name.startsWith(prefix))
    )
    expect(missing).toEqual([])
  })
})
