// Einlösen eines Tokens (agent-driven-interactions/02): Der Arbeitsordner, den der MCP-Prozess meldet,
// zählt in seiner kanonischen Form (realpath), nicht in seiner Schreibung. Ein falscher Ordner verbraucht
// das Token nicht; zwei gleichzeitige Einlösungen binden es nur einmal.
import { describe, expect, it, vi } from 'vitest'
import { createBookController, createInteractionGateway, createStoredController } from '@src/main/interaction-mcp'
import { absolutePath } from '@src/shared/brands'
import { eventIdFrom, interactionIdFrom } from '@src/shared/interactions/ids'
import { memoryInteractionStore } from '@tests/fakes/interaction-store'
import { choice, sessionA } from './harness'

/** Kanonische Formen wie von realpath: ein Link zeigt auf den echten Ordner, Unbekanntes gibt es nicht. */
const REAL: Record<string, string> = {
  '/echt/projekt': '/echt/projekt',
  '/echt/projekt/app': '/echt/projekt/app',
  '/link/projekt': '/echt/projekt',
  '/link/projekt/app': '/echt/projekt/app',
  '/anders': '/anders'
}

function gatewayWith(canonical = async (path: string) => REAL[path]) {
  const gateway = createInteractionGateway({
    now: () => 0,
    token: () => 'token-1',
    platform: 'posix',
    canonical,
    controller: createBookController({ now: () => 0, newId: vi.fn(), newEventId: vi.fn() })
  })
  const { token } = gateway.issue({
    environmentId: absolutePath('/link/projekt'),
    root: absolutePath('/link/projekt'),
    principal: 'claude',
    sessionId: sessionA,
    runId: 'run-1'
  })
  const redeem = (cwd: string, value = token) =>
    gateway.connect().receive({ id: 1, op: 'redeem', token: value, pid: 9, ppid: 8, cwd })
  return { redeem, gateway }
}

const bound = { id: 1, value: { bound: true } }

describe('Einlösen mit Arbeitsordner', () => {
  it('vergleicht die kanonischen Formen: ein Lauf im echten Ordner hinter dem Link wird gebunden', async () => {
    expect(await gatewayWith().redeem('/echt/projekt/app')).toEqual(bound)
  })

  it('ein fremder Ordner ist unauthorized und verbraucht das Token nicht', async () => {
    const { redeem } = gatewayWith()
    expect(await redeem('/anders')).toEqual({ id: 1, reason: 'unauthorized' })
    expect(await redeem('/link/projekt')).toEqual(bound)
    expect(await redeem('/link/projekt')).toEqual({ id: 1, reason: 'unavailable' })
  })

  it('ein Ordner, den es nicht gibt, ist unauthorized', async () => {
    expect(await gatewayWith().redeem('/gibt/es/nicht')).toEqual({ id: 1, reason: 'unauthorized' })
  })

  it('zwei gleichzeitige Einlösungen binden das Token nur einmal', async () => {
    const { redeem } = gatewayWith()
    const replies = await Promise.all([redeem('/link/projekt'), redeem('/echt/projekt')])
    expect(replies).toContainEqual(bound)
    expect(replies).toContainEqual({ id: 1, reason: 'unavailable' })
  })
})

describe('Aktuelle Bindung einer Session (agent-driven-interactions/20)', () => {
  it('nennt nur einen eingelösten Grant als Aufrufer, nie ein bloß ausgegebenes Token oder einen widerrufenen', async () => {
    const { redeem, gateway } = gatewayWith()
    expect(gateway.boundCaller('/link/projekt', sessionA)).toBeUndefined()
    await redeem('/link/projekt')
    expect(gateway.boundCaller('/link/projekt', sessionA)).toEqual({
      caller: {
        environmentId: '/link/projekt',
        workdir: '/link/projekt',
        principal: 'claude',
        sessionId: sessionA,
        runId: 'run-1'
      },
      root: '/link/projekt'
    })
    expect(gateway.boundCaller('/anders', sessionA)).toBeUndefined()
    gateway.dispose()
    expect(gateway.boundCaller('/link/projekt', sessionA)).toBeUndefined()
  })
})

describe('Ausschalten der Interaktionen für die Umgebung (Ticket 10, B27)', () => {
  it('wirkt auf einen laufenden Lauf: Einlösen und Aufrufe sind danach unavailable', async () => {
    let on = true
    const gateway = createInteractionGateway({
      now: () => 0,
      token: () => 'token-1',
      platform: 'posix',
      canonical: async (path) => REAL[path],
      controller: createBookController({ now: () => 0, newId: vi.fn(), newEventId: vi.fn() }),
      enabled: () => on
    })
    const grant = {
      environmentId: absolutePath('/link/projekt'),
      root: absolutePath('/link/projekt'),
      principal: 'claude',
      sessionId: sessionA
    }
    const { token } = gateway.issue({ ...grant, runId: 'run-1' })
    const peer = gateway.connect()
    expect(await peer.receive({ id: 1, op: 'redeem', token, pid: 9, ppid: 8, cwd: '/link/projekt' })).toEqual(bound)
    const capabilities = { id: 2, op: 'call', tool: 'get_capabilities', input: {} }
    expect(await peer.receive(capabilities)).toHaveProperty('value')
    on = false
    expect(await peer.receive(capabilities)).toEqual({ id: 2, reason: 'unavailable' })
    const second = gateway.issue({ ...grant, runId: 'run-2' })
    const other = gateway.connect()
    const redeem = { id: 3, op: 'redeem', token: second.token, pid: 9, ppid: 8, cwd: '/link/projekt' }
    expect(await other.receive(redeem)).toEqual({ id: 3, reason: 'unavailable' })
  })

  it('beendet ein schon offenes wait_for_response mit unavailable, sobald die Wahl aus ist (R8)', async () => {
    let on = true
    const I1 = interactionIdFrom('i1')!
    let events = 0
    const controller = createStoredController(
      { now: () => 0, newId: () => I1, newEventId: () => eventIdFrom(`e${++events}`)! },
      memoryInteractionStore(() => 0).restart()
    )
    const gateway = createInteractionGateway({
      now: () => 0,
      token: () => 'token-1',
      platform: 'posix',
      canonical: async (path) => REAL[path],
      controller,
      enabled: () => on
    })
    const { token } = gateway.issue({
      environmentId: absolutePath('/link/projekt'),
      root: absolutePath('/link/projekt'),
      principal: 'claude',
      sessionId: sessionA,
      runId: 'run-1'
    })
    const peer = gateway.connect()
    await peer.receive({ id: 1, op: 'redeem', token, pid: 9, ppid: 8, cwd: '/link/projekt' })
    const created = await peer.receive({ id: 2, op: 'call', tool: 'create_interaction', input: choice('k1') })
    expect(created).toHaveProperty('value')
    const input = { interactionId: 'i1', afterSequence: 0, waitMs: 30_000 }
    const waiting = peer.receive({ id: 3, op: 'call', tool: 'wait_for_response', input })
    await new Promise((done) => setImmediate(done))
    on = false
    gateway.recheck()
    expect(await waiting).toEqual({ id: 3, reason: 'unavailable' })
  })
})
