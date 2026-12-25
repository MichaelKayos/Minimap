// Der Nachtlauf fällt nur aus, wenn der Stand schon einen grünen hat (testarchitektur/105).
import { expect, it } from 'vitest'
import { nightlyNeeded } from '../../../scripts/lib/nachtlauf-noetig.mjs'

const run = (conclusion: string | null, head_sha = 'a', event = 'schedule') => ({ conclusion, head_sha, event })

it('fällt nur nach einem grünen geplanten Lauf desselben Stands aus', () => {
  expect(nightlyNeeded('schedule', 'a', [run('failure'), run('success')])).toBe(false)
  expect(nightlyNeeded('schedule', 'a', [])).toBe(true)
  expect(nightlyNeeded('schedule', 'a', [run('success', 'b')])).toBe(true)
})

it('zählt rote, abgebrochene, laufende und von Hand gestartete Läufe nicht als erledigt', () => {
  const others = [run('failure'), run('cancelled'), run(null), run('success', 'a', 'workflow_dispatch')]
  expect(nightlyNeeded('schedule', 'a', others)).toBe(true)
})

it('fällt von Hand und mit dem Label nie aus', () => {
  expect(nightlyNeeded('workflow_dispatch', 'a', [run('success')])).toBe(true)
  expect(nightlyNeeded('pull_request', 'a', [run('success')])).toBe(true)
})
