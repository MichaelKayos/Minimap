/** Die Route der lokalen Tür (agenten-zugriff/16): ihr Zustand für Einstellungen › MCP-Server, gegen den Vertrag. */
import { describe, expect, it } from 'vitest'
import { routeAgentDoor } from '@src/main/ipc/routes/agent-door'
import type { AgentDoorState } from '@src/shared/agent-api/door-state'
import { agentDoor as contract } from '@src/shared/contract/agent-door'
import { fakePage } from '@tests/fakes/connection'
import { routeHarness } from '@tests/support/route-harness'

describe('Route der lokalen Tür', () => {
  it('liest den Zustand der Tür, auch geschlossen mit Grund', async () => {
    let state: AgentDoorState = { state: 'opening' }
    const route = routeHarness((router) => routeAgentDoor(router, { state: () => state }))
    expect(await route.call(contract.state, undefined, fakePage(1))).toEqual({ state: 'opening' })
    state = { state: 'closed', reason: 'access-list-failed' }
    expect(await route.call(contract.state, undefined, fakePage(1))).toEqual({
      state: 'closed',
      reason: 'access-list-failed'
    })
  })

  it('ohne Tür gilt sie als noch beim Öffnen', async () => {
    const route = routeHarness((router) => routeAgentDoor(router, undefined))
    expect(await route.call(contract.state, undefined, fakePage(1))).toEqual({ state: 'opening' })
  })
})
