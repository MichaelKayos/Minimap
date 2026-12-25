import { describe, expect, it } from 'vitest'
import type { AutopilotRunView, AutopilotView } from '@src/shared/autopilot/runs'
import type { FailureKind } from '@src/shared/failure'
import AutopilotRecentRow from '@src/renderer/src/components/dialogs/AutopilotRecentRow.vue'
import AutopilotStuckRow from '@src/renderer/src/components/dialogs/AutopilotStuckRow.vue'
import AutopilotWorkingRow from '@src/renderer/src/components/dialogs/AutopilotWorkingRow.vue'
import { ticketSections } from '@src/renderer/src/autopilot/autopilot-view'
import { sid } from '@tests/fakes/session-id'
import { session } from '@tests/unit/builders'
import { mountWithApp } from '@tests/unit/mount'

/** Die Zeitgrenze im Dialog „Autopilot“ (laufgrenzen/05). */
const path = '.scratch/alpha/issues/02-t.md'
const run = (fields: Partial<AutopilotRunView> = {}): AutopilotRunView => ({
  ticket: path,
  sessionId: sid('s'),
  worktree: '/wt/alpha-02',
  start: 1,
  result: 'running',
  ...fields
})
const view = (fields: Partial<AutopilotView> = {}): AutopilotView => ({
  known: true,
  on: true,
  concurrency: 1,
  running: 0,
  trigger: { kind: 'set', column: 'ready' },
  starting: [],
  pickable: [],
  held: [],
  claimed: [],
  stuck: [],
  runs: [],
  ...fields
})
const stopped = run({ result: 'limit-stopped', limit: 'time', end: 9 })

describe('an Grenze gestoppt', () => {
  it('steht rot unter „Hängengeblieben“, mit der Art der Grenze und „Erneut starten“', () => {
    const { stuck } = ticketSections(view({ stuck: [{ ticket: path }], runs: [stopped] }), [], [])
    const { wrapper } = mountWithApp(AutopilotStuckRow, { props: { row: stuck[0]!, expanded: false } })
    expect(wrapper.get('.status.status-failed').text()).toBe('an Grenze gestoppt · Zeit')
    expect(wrapper.get('.retry').text()).toBe('Erneut starten')
  })

  it('steht so auch unter „Letzte Läufe“', () => {
    const { recent } = ticketSections(view({ runs: [stopped] }), [], [])
    const { wrapper } = mountWithApp(AutopilotRecentRow, { props: { row: recent[0]! } })
    expect(wrapper.get('.status.status-failed').text()).toBe('an Grenze gestoppt · Zeit')
  })

  it('nennt einen danach geprüften Lauf nur noch „in Prüfung“', () => {
    const { recent } = ticketSections(view({ runs: [{ ...stopped, result: 'in-review' }] }), [], [])
    const { wrapper } = mountWithApp(AutopilotRecentRow, { props: { row: recent[0]! } })
    expect(wrapper.get('.status').text()).toBe('in Prüfung')
  })
})

describe('Grenze erreicht, Stopp gescheitert', () => {
  const rowsFor = (reason: FailureKind) =>
    ticketSections(
      view({ runs: [run()], stopFailures: [{ ticket: path, start: 1, reason }] }),
      [],
      [session({ id: 's', status: 'running' })]
    ).working

  it.each<[FailureKind, string]>([
    ['busy', 'Session beschäftigt'],
    ['elsewhere', 'nicht im Hintergrund'],
    ['cli-failed', 'Claude meldet Fehler'],
    ['path-unsupported', 'von hier nicht möglich'],
    ['not-ready', 'Grund unbekannt']
  ])('steht bei %s mit dem Grund „%s“ unter „In Arbeit“', (reason, word) => {
    const [row] = rowsFor(reason)
    const { wrapper } = mountWithApp(AutopilotWorkingRow, { props: { row: row! } })
    expect(wrapper.get('.status').text()).toBe('läuft')
    expect(wrapper.get('.stop-failed').text()).toBe(`Grenze erreicht · Stopp gescheitert · ${word}`)
  })
})
