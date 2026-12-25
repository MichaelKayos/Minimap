/** „Vorhandene aufnehmen“ (workflows/86) neben Läufen, die es schon gibt. */
import { expect, it } from 'vitest'
import { existingPulls } from '@src/main/workflows/triggers/existing-pulls'
import type { Activation } from '@src/main/workflows/triggers/storage'
import { absolutePath } from '@src/shared/brands'
import type { WorkflowRun } from '@src/shared/workflows/journal'
import { labels, pull } from '@tests/fakes/watched-pulls'

const environment = absolutePath('/projects/demo')
const trigger = { kind: 'event', event: 'pull-requests.label-added', where: { label: 'ready-for-dev' } }
const row = { id: 'umsetzen', environment, trigger, existing: true, since: 100 } as unknown as Activation
const run = (changes: object) =>
  ({
    ...{ definition: { id: 'umsetzen' }, occurrence: { key: 'a', lineage: [] }, pull: { number: '2' } },
    ...{ checkpoints: [{ at: 150 }], ...changes }
  }) as unknown as WorkflowRun

it.each([
  ['nimmt ihn auf', undefined, 1],
  ['lässt ihn aus, wenn er seit dem Einschalten schon lief', {}, 0],
  ['nimmt ihn nach einem Lauf von vorher auf', { checkpoints: [{ at: 50 }] }, 1],
  ['nimmt ihn nach einem Lauf eines anderen Autopiloten auf', { definition: { id: 'andere' } }, 1],
  ['nimmt ihn nach einem Start von Hand auf', { occurrence: undefined }, 1]
])('%s', (_, earlier, count) => {
  const pulls = [pull(2, { labels: labels('ready-for-dev') })]
  const facts = { latest: () => ({ at: 0, until: 1000, login: 'kim', pulls }), read: async () => true }
  const source = { now: () => 200, read: async () => undefined }
  const taken = existingPulls(row, environment, facts, source, earlier ? [run(earlier)] : [])
  expect(taken?.events).toHaveLength(count)
  expect(taken?.patch).toEqual({ existing: undefined })
})
