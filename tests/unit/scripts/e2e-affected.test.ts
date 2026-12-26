// Welche Spec-Dateien der ersten Stufe ein Diff berührt (`node tests/e2e/run.mjs --affected`).
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  AREAS,
  CI_PARTS,
  CI_PART_SECONDS,
  affectedSpecs,
  ciSelection,
  ciSelectionLine,
  ciSelectionOutput
} from '../../../scripts/lib/e2e-affected.mjs'
import { KERN, stageSpecs, timedShard } from '../../../scripts/lib/e2e-plan.mjs'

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
    ['src/renderer/src/components/settings/SettingsPage.vue', ['jobs/16-']],
    ['src/renderer/src/components/settings/SettingsGeneralSection.vue', ['jobs/16-']],
    ['src/renderer/src/settings/settings-sections.ts', ['jobs/16-']],
    ['src/renderer/src/stores/settings-page.ts', ['jobs/16-']],
    ['src/renderer/src/composables/use-settings-navigation.ts', ['jobs/16-']],
    ['src/renderer/src/composables/use-save-soon.ts', ['jobs/16-']]
  ] as const)('ordnet %s den Jobs %j zu', (path, jobs) => {
    expect(affectedSpecs([path], specs)).toEqual({
      scope: 'files',
      files: specs.filter((name) => jobs.some((job) => name.startsWith(job)))
    })
  })

  // Bereiche, die die Tabelle bis testarchitektur/71 nicht kannte (vorher die ganze Stufe).
  const browser = [
    'jobs/02-sehen-wo-ich-gebraucht-werde/beendete-nachlesen',
    'jobs/03-mit-einer-session-arbeiten/links-aus-der-ausgabe',
    'jobs/04-projektdateien-lesen-und-aendern/fremde-inhalte',
    `${job07}studio-vergleich`,
    'jobs/11-eine-shell-nutzen/ausgabe-der-shell-nutzen',
    'jobs/17-'
  ]
  const studio = [...browser, 'jobs/16-minimap-einstellen/leiste-anpassen']
  const autopilot = ['jobs/07-', 'jobs/09-agenten-koordinieren/autopilot']
  it.each([
    ['src/main/studio/handoff-queue.ts', studio],
    ['src/renderer/src/studio/notes.ts', studio],
    ['src/renderer/src/components/studio/StudioPanel.vue', studio],
    ['src/renderer/src/stores/studio-assistants/personas.ts', studio],
    ['src/renderer/src/components/studio-assistants/StudioInterview.vue', studio],
    ['src/renderer/src/composables/use-studio-draft.ts', studio],
    ['src/renderer/src/browser/tabs.ts', browser],
    ['src/renderer/src/components/browser/StudioView.vue', browser],
    ['src/renderer/src/phone/components/sessions/SessionList.vue', ['jobs/18-']],
    ['src/renderer/src/components/sessions/RemoteControl.vue', ['jobs/18-']],
    ['src/main/remote-control/starts.ts', ['jobs/18-']],
    ['src/main/adapters/remote-control/index.ts', ['jobs/18-']],
    ['src/renderer/src/git-bar/diff-rows.ts', ['jobs/06-', 'jobs/07-', 'jobs/13-']],
    ['src/renderer/src/autopilot/rows.ts', autopilot],
    ['src/renderer/src/components/autopilot/AutopilotPanel.vue', autopilot],
    ['src/renderer/src/components/dialogs/AutopilotDialog.vue', autopilot],
    [
      'src/renderer/src/system-monitor/load.ts',
      ['jobs/02-', 'jobs/06-', 'jobs/07-', 'jobs/09-', 'jobs/14-', 'jobs/16-']
    ]
  ] as const)('ordnet %s den Specs %j zu', (path, prefixes) => {
    expect(affectedSpecs([path], specs)).toEqual({
      scope: 'files',
      files: specs.filter((name) => prefixes.some((prefix) => name.startsWith(prefix)))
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
    'src/shared/studio/studio-tool.ts',
    'src/main/chat-preview/guest-tabs.ts',
    'src/renderer/src/stores/view.ts',
    'src/renderer/src/stores/studio-ideas.ts',
    'src/renderer/src/stores/interviews.ts',
    'src/renderer/src/stores/browser-tabs.ts',
    'src/renderer/src/stores/autopilot.ts',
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

// Die Auswahl eines Entwurfs in der CI (scripts/quality/e2e-auswahl.mjs, testarchitektur/65).
describe('ciSelection', () => {
  const timings = Object.fromEntries(specs.map((spec) => [spec, 30]))

  it('fährt bei Unbekanntem die ganze Stufe in zwei Teilen, ohne Dateiliste', () => {
    const selection = ciSelection(['src/shared/x.ts'], specs, timings)
    expect(selection).toEqual({ scope: 'all', reason: 'src/shared/x.ts', files: [], parts: CI_PARTS })
    expect(ciSelectionOutput(selection)).toBe('dateien=\nteile=[1,2]\n')
  })

  it('fährt ohne Treffer den Kern als genaue Dateien', () => {
    const selection = ciSelection(['docs/x.md'], specs, Object.fromEntries(specs.map((spec) => [spec, 5])))
    expect(selection.scope).toBe('core')
    expect(selection.files).toEqual(specs.filter((spec) => KERN.some((name) => spec.startsWith(name))))
    expect(selection.parts).toBe(1)
    expect(ciSelectionLine(selection)).toMatch(/^Betroffen: keine Spec-Datei, es läuft der Kern, in 1 Teil: /)
  })

  it('nimmt so viele Teile, wie die gemessene Zeit braucht, höchstens zwei', () => {
    const spec = 'jobs/07-backlog-steuern/ticket-anlegen.e2e.mjs'
    expect(ciSelection([`tests/e2e/${spec}`], specs, timings)).toEqual({ scope: 'files', files: [spec], parts: 1 })
    const many = ciSelection(['src/renderer/src/sessions/x.ts'], specs, timings)
    expect(many.parts).toBe(Math.min(CI_PARTS, Math.ceil((many.files.length * 30) / CI_PART_SECONDS)))
  })

  it('startet keinen leeren Teil: nie mehr Teile als Dateien', () => {
    const spec = 'eigenschaften/shell-unter-last.e2e.mjs'
    const selection = ciSelection([`tests/e2e/${spec}`], specs, { [spec]: 900 })
    expect(selection.parts).toBe(1)
    const job = ciSelection([`tests/e2e/${job07}ausgangslage.mjs`], specs, timings)
    expect(job.parts).toBe(CI_PARTS)
    for (let index = 1; index <= job.parts; index++)
      expect(timedShard(job.files, timings, index, job.parts), String(index)).not.toEqual([])
  })
})
