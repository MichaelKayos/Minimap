/** „Vorhandene aufnehmen“ (workflows/86): für welche Ereignisse der Stand eines Pull Requests reicht. */
import { expect, it } from 'vitest'
import { existingDetails, takesExisting } from '@src/shared/workflows/autopilots/existing'

const on = (event: string) => ({ kind: 'event', event }) as Parameters<typeof takesExisting>[0]
const state = { draft: false, labels: ['ui', 'P1'], checks: 'failed' } as const

it.each(['pull-requests.merged', 'pull-requests.review-submitted', 'ticket.moved', 'ext.demo.fertig'])(
  'geht nicht bei %s',
  (event) => {
    expect(takesExisting(on(event))).toBe(false)
    expect(existingDetails(on(event), state)).toEqual([])
  }
)

it('geht nicht bei einem Zeitplan', () => {
  expect(takesExisting({ kind: 'schedule', minutes: 5, limit: 1, missed: 'skip' })).toBe(false)
})

it('nennt, was das Ereignis gesagt hätte', () => {
  expect(existingDetails(on('pull-requests.label-added'), state)).toEqual([{ label: 'ui' }, { label: 'P1' }])
  expect(existingDetails(on('pull-requests.opened'), state)).toEqual([{}])
  expect(existingDetails(on('pull-requests.ready-for-review'), state)).toEqual([{}])
  expect(existingDetails(on('pull-requests.ready-for-review'), { ...state, draft: true })).toEqual([])
  expect(existingDetails(on('pull-requests.checks-finished'), state)).toEqual([{ result: 'failed' }])
  for (const checks of ['running', null] as const)
    expect(existingDetails(on('pull-requests.checks-finished'), { ...state, checks })).toEqual([])
})
