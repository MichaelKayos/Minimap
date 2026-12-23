// Dauerhafte Grants für Sessions aus `claude --bg` (Q96): Die Datei entsteht vor dem Start, die Session nennt `bind`
// erst danach. Ein Aufruf davor wartet auf `bind`; ein Widerruf beendet das Warten. Für das Abschalten (Ticket 10)
// zählt so ein Grant nur, solange ein MCP-Prozess verbunden ist.
import { describe, expect, it, vi } from 'vitest'
import { createInteractionGateway } from '@src/main/interaction-mcp'
import type { InteractionController } from '@src/main/ports/interaction-controller'
import { absolutePath } from '@src/shared/brands'
import { sid } from '@tests/fakes/session-id'
import { sessionA } from './harness'

function lastingWorld() {
  const controller: InteractionController = {
    call: vi.fn(async (caller) => ({ value: { session: caller.sessionId } }))
  }
  const gateway = createInteractionGateway({
    now: () => 0,
    token: () => 'token-1',
    platform: 'posix',
    canonical: async (path) => path,
    controller
  })
  const { token, grant } = gateway.issue({
    environmentId: absolutePath('/projekt'),
    root: absolutePath('/projekt'),
    principal: 'claude',
    runId: 'r1',
    lasting: true
  })
  const peer = gateway.connect()
  const redeem = () => peer.receive({ id: 1, op: 'redeem', token, pid: 1, ppid: 2, cwd: '/projekt' })
  const ask = () => peer.receive({ id: 2, op: 'call', tool: 'get_capabilities', input: {} })
  return { gateway, grant, peer, redeem, ask, controller }
}

describe('Dauerhafter Grant ohne Session (Q96)', () => {
  it('ein Aufruf vor bind wartet und läuft danach mit der genannten Session', async () => {
    const world = lastingWorld()
    expect(await world.redeem()).toEqual({ id: 1, value: { bound: true } })
    let answered = false
    const asked = world.ask().then((reply) => {
      answered = true
      return reply
    })
    await new Promise((done) => setImmediate(done))
    expect(answered).toBe(false)
    expect(world.controller.call).not.toHaveBeenCalled()
    world.gateway.bind(world.grant.id, sessionA)
    expect(await asked).toEqual({ id: 2, value: { session: sessionA } })
  })

  it('ein Widerruf während des Wartens beendet den Aufruf mit unavailable, ohne Controller', async () => {
    const world = lastingWorld()
    await world.redeem()
    const asked = world.ask()
    await new Promise((done) => setImmediate(done))
    world.gateway.revoke(world.grant.id)
    expect(await asked).toEqual({ id: 2, reason: 'unavailable' })
    expect(world.controller.call).not.toHaveBeenCalled()
  })

  it('bind nennt die Session nur einmal', async () => {
    const world = lastingWorld()
    await world.redeem()
    world.gateway.bind(world.grant.id, sessionA)
    world.gateway.bind(world.grant.id, sid('andere'))
    expect(await world.ask()).toEqual({ id: 2, value: { session: sessionA } })
  })

  it('zählt für live nur mit offener Verbindung', async () => {
    const world = lastingWorld()
    expect(world.gateway.live()).toBe(0)
    await world.redeem()
    expect(world.gateway.live()).toBe(1)
    world.peer.closed()
    expect(world.gateway.live()).toBe(0)
  })
})
