/** Die Eingabe eines Handys an ein Terminal: was es erfährt, wenn das Tor sie ablehnt. */
import { expect, it } from 'vitest'
import { terminalClient } from '@src/main/agent-api/device-terminal-client'

it.each([
  ['no-access', 'forbidden'],
  // Der Entzug kommt mitten im Senden (remote-control/398).
  ['access-revoked', 'forbidden'],
  ['no-window', 'closed'],
  ['rate-limited', 'busy'],
  ['etwas-anderes', 'gone']
])('aus „%s“ wird „%s“', async (reason, shown) => {
  const gate = { call: async () => ({ reason }) } as unknown as Parameters<typeof terminalClient>[0]
  expect(await terminalClient(gate, 'a', () => true).send('ls', 1)).toEqual({ reason: shown })
})
