import { expect, it } from 'vitest'
import { deviationsOf } from '@src/shared/claude/deviations'

it('zählt unbekannte Arten, Status und Zustände je Art', () => {
  const found = deviationsOf([
    { sessionId: 'a', kind: 'neu', status: 'neu', state: 'neu' },
    { sessionId: 'b', kind: 'neu2' }
  ] as never)
  expect(Object.fromEntries(found)).toEqual({ 'unknown-kind': 2, 'unknown-status': 1, 'unknown-state': 1 })
})

it('wertet bekannte und fehlende Werte nicht als Abweichung', () => {
  const found = deviationsOf([
    { sessionId: 'a', kind: 'background', status: 'busy', state: 'working' },
    { sessionId: 'b' }
  ] as never)
  expect(found.size).toBe(0)
})
