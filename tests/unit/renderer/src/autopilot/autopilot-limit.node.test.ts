import { expect, it } from 'vitest'
import type { AutopilotRunView, AutopilotView } from '@src/shared/autopilot/runs'
import { ticketSections } from '@src/renderer/src/autopilot/autopilot-view'
import { sid } from '@tests/fakes/session-id'
import { session } from '@tests/unit/builders'

/** Die Zeitgrenze in den Listen des Dialogs „Autopilot“ (laufgrenzen/05); die Zeilen selbst prüft `AutopilotLimitRows.test.ts`. */
const path = '.scratch/alpha/issues/02-t.md'
const running: AutopilotRunView = { ticket: path, sessionId: sid('s'), start: 1, result: 'running' }
const empty: AutopilotView = {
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
  runs: []
}

it('an der Grenze gestoppt: das Ticket trägt Ergebnis, Art der Grenze und Ende des Laufs', () => {
  const stopped = { ...running, result: 'limit-stopped', limit: 'time', end: 9 } as const
  const { stuck } = ticketSections({ ...empty, stuck: [{ ticket: path }], runs: [stopped] }, [], [])
  expect(stuck).toMatchObject([{ result: 'limit-stopped', limit: 'time', at: 9 }])
})

it.each([
  ['derselbe Lauf', 1, 'Grenze erreicht · Stopp gescheitert · Session beschäftigt'],
  ['ein anderer Lauf', 7, undefined]
])('ein gescheiterter Stopp gilt nur für seinen Lauf: %s', (_name, start, stopFailed) => {
  const view: AutopilotView = { ...empty, runs: [running], stopFailures: [{ ticket: path, start, reason: 'busy' }] }
  const [row] = ticketSections(view, [], [session({ id: 's', status: 'running' })]).working
  expect(row?.stopFailed).toBe(stopFailed)
})
