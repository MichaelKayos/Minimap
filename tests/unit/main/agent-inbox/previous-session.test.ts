/** Welche Session ein Auftrag fortsetzt (agent-inbox/61): Der zuletzt gestartete entscheidet, auch wenn er keine hat. */
import { expect, it } from 'vitest'
import { deliveryView, previousSession, type DeliveryRecord } from '@src/main/agent-inbox/delivery-journal'
import { sid } from '@tests/fakes/session-id'

const first = sid('11111111-1111-4111-8111-111111111111')
const second = sid('22222222-2222-4222-8222-222222222222')
const row = (change: Partial<DeliveryRecord>) =>
  ({ threadId: 't', recipient: 'a', checkout: null, attempt: 1, updatedAt: 1, ...change }) as DeliveryRecord
const next = row({ attempt: 0, updatedAt: 9 })

it.each<[string, Partial<DeliveryRecord>[], string | undefined]>([
  [
    'die jüngste bestätigte',
    [
      { sessionId: first, starts: [1] },
      { sessionId: second, starts: [2] }
    ],
    second
  ],
  ['keine, wenn der jüngste Lauf keine bekam', [{ sessionId: first, starts: [1] }, { starts: [2] }], undefined],
  [
    'keine, wenn der Anbieter sie nie bestätigte',
    [
      { sessionId: first, starts: [1] },
      { sessionId: second, sessionState: 'pending', starts: [2] }
    ],
    undefined
  ],
  ['keine, die der Anbieter verworfen hat', [{ sessionId: first, sessionState: 'ended', starts: [1] }], undefined],
  [
    'nach dem Start, nicht nach der letzten Änderung',
    [
      { sessionId: first, starts: [1], updatedAt: 8 },
      { sessionId: second, starts: [2], updatedAt: 3 }
    ],
    second
  ],
  ['auch die eines Auftrags von früher ohne Startzeit', [{ sessionId: first }], first]
])('%s', (_name, rows, expected) => {
  expect(previousSession(next, [...rows.map(row), next])?.sessionId).toBe(expected)
})

it('zeigt eine verworfene Session nicht mehr', () => {
  expect(deliveryView(row({ sessionId: first, sessionState: 'ended' })).sessionId).toBeUndefined()
  expect(deliveryView(row({ sessionId: first })).sessionId).toBe(first)
})
