/**
 * Der Server `minimap` für eigene Sessions im Zusammenbau (agenten-zugriff/11): nur mit Schalter `mcpServerMinimap`
 * und in einer offenen Umgebung; Codex bekommt dazu je App Server das Token je Session, Claude nativ je Turn.
 */
import { describe, expect, it, vi } from 'vitest'
import { sessionServers, tokensWithServer } from '@src/main/app/session-servers'
import { sid } from '@tests/fakes/session-id'

const server = { command: '/opt/Minimap/minimap', args: ['--minimap-mcp-server=minimap'] }

function setup(on = true) {
  const end = vi.fn()
  const tokenOfSession = vi.fn(() => ({ variables: { MINIMAP_AGENT_TOKEN: 'mma_x' }, end }))
  const servers = sessionServers({
    server,
    on: () => on,
    inEnvironment: (cwd) => cwd.startsWith('/u'),
    tokenOfSession
  })
  return { servers, tokenOfSession, end }
}

describe('Server minimap für eigene Sessions', () => {
  it('Claude nativ: an in einer offenen Umgebung, sonst aus', () => {
    expect(setup().servers.claude.enabled('/u/work')).toBe(true)
    expect(setup().servers.claude.enabled('/anders')).toBe(false)
    expect(setup(false).servers.claude.enabled('/u/work')).toBe(false)
    expect(setup().servers.claude.server).toBe(server)
  })

  it('Codex: Befehl, Variablen und Ende des Tokens je Session; aus ohne Schalter oder Umgebung', () => {
    const { servers, tokenOfSession, end } = setup()
    const issued = servers.codex({ cwd: '/u/work', sessionId: sid('s1') })
    expect(tokenOfSession).toHaveBeenCalledWith({ cwd: '/u/work', sessionId: 's1' })
    expect(issued).toMatchObject({ server, variables: { MINIMAP_AGENT_TOKEN: 'mma_x' } })
    issued?.end()
    expect(end).toHaveBeenCalledOnce()
    expect(servers.codex({ cwd: '/anders', sessionId: sid('s2') })).toBeUndefined()
    expect(setup(false).servers.codex({ cwd: '/u/work', sessionId: sid('s3') })).toBeUndefined()
    expect(tokenOfSession).toHaveBeenCalledOnce()
  })

  it('Claude nativ: das Fehlen von minimap im init geht an serverMissing, ohne es gibt es keine Meldung', () => {
    const serverMissing = vi.fn()
    const servers = sessionServers({
      server,
      on: () => true,
      inEnvironment: () => true,
      tokenOfSession: vi.fn(),
      serverMissing
    })
    servers.claude.missing?.()
    expect(serverMissing).toHaveBeenCalledOnce()
    expect(setup().servers.claude.missing).toBeUndefined()
  })

  it('Claude nativ im abgesicherten Modus: kein Server und kein Token; Codex bleibt unberührt', () => {
    let safe = true
    const tokenOfSession = vi.fn(() => ({ variables: { MINIMAP_AGENT_TOKEN: 'mma_x' }, end: vi.fn() }))
    const servers = sessionServers({
      server,
      on: () => true,
      inEnvironment: () => true,
      tokenOfSession,
      claudeSafeMode: () => safe
    })
    expect(servers.claude.enabled('/u/work')).toBe(false)
    expect(tokensWithServer(tokenOfSession, servers.claude)({ cwd: '/u/work' })).toBeUndefined()
    expect(servers.codex({ cwd: '/u/work', sessionId: sid('s1') })).toMatchObject({ server })
    safe = false
    expect(servers.claude.enabled('/u/work')).toBe(true)
  })

  it('Token je Session nur für Turns mit dem Server minimap: ohne Schalter oder Umgebung keins', () => {
    const { servers, tokenOfSession } = setup()
    const tokens = tokensWithServer(tokenOfSession, servers.claude)
    expect(tokens({ cwd: '/u/work' })).toMatchObject({ variables: { MINIMAP_AGENT_TOKEN: 'mma_x' } })
    expect(tokens({ cwd: '/anders' })).toBeUndefined()
    const off = setup(false)
    expect(tokensWithServer(off.tokenOfSession, off.servers.claude)({ cwd: '/u/work' })).toBeUndefined()
    expect(off.tokenOfSession).not.toHaveBeenCalled()
  })
})
