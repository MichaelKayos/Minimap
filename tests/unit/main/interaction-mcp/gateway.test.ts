// Einlösen eines Tokens (agent-driven-interactions/02): Der Arbeitsordner, den der MCP-Prozess meldet,
// zählt in seiner kanonischen Form (realpath), nicht in seiner Schreibung. Ein falscher Ordner verbraucht
// das Token nicht; zwei gleichzeitige Einlösungen binden es nur einmal.
import { describe, expect, it, vi } from 'vitest'
import { createBookController, createInteractionGateway } from '@src/main/interaction-mcp'
import { absolutePath } from '@src/shared/brands'
import { sessionA } from './harness'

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
  return { redeem }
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
