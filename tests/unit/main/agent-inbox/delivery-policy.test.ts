import { expect, it } from 'vitest'
import { routeRecipients } from '@src/main/agent-inbox/delivery-policy'
import { message, snapshot } from './delivery-fixture'

it('ignoriert Selbstadressierung, Status, nicht angeforderte Antworten und Archive', () => {
  const sending = message(1, { from: 'agent:architekt', to: ['agent:architekt', 'agent:tester'] })
  const thread = snapshot([sending]).threads[0]!
  expect(routeRecipients(sending, thread)).toEqual(['tester'])
  expect(routeRecipients({ ...sending, kind: 'response' }, thread)).toEqual([])
  expect(routeRecipients({ ...sending, from: 'human:owner', kind: 'response' }, thread)).toEqual([
    'architekt',
    'tester'
  ])
  expect(routeRecipients({ ...sending, kind: 'status' }, thread)).toEqual([])
  expect(routeRecipients({ ...sending, expectsResponse: false }, thread)).toEqual([])
  expect(routeRecipients(sending, { ...thread, lifecycle: 'archived' })).toEqual([])
})
