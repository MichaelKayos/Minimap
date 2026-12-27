/**
 * Der Server `minimap` für eigene Sessions im Zusammenbau (agenten-zugriff/11, 27): nur mit Schalter
 * `mcpServerMinimap` und in einer Umgebung; Codex bekommt dazu je App Server das Token je Session, Claude nativ je
 * Turn, Codex im Terminal die Adresse der Tür.
 */
import * as v from 'valibot'
import { describe, expect, it, vi } from 'vitest'
import { endWithSessions, sessionServerWiring, sessionServers, tokensWithServer } from '@src/main/app/session-servers'
import { localEvents } from '@src/main/page/local-events'
import { createEventSink } from '@src/main/page/event-sink'
import { providerId } from '@src/shared/sessions/native-values'
import { sid } from '@tests/fakes/session-id'

const server = { command: '/opt/Minimap/minimap', args: ['--minimap-mcp-server=minimap'] }

function setup({ on = true, operations = ['view.show'], door = 'tuer', serverMissing = vi.fn() } = {}) {
  const end = vi.fn()
  const tokenOfSession = vi.fn((_session: object) => ({
    ...{ variables: { MINIMAP_AGENT_TOKEN: 'mma_x' }, end, bind: vi.fn() }
  }))
  const servers = sessionServers({
    ...{ server, tokenOfSession, serverMissing },
    on: () => on,
    inEnvironment: (cwd) => cwd.startsWith('/u'),
    operationsIn: () => operations,
    door: () => door || undefined
  })
  return { servers, tokenOfSession, end, serverMissing }
}

describe('Server minimap für eigene Sessions', () => {
  it('Claude nativ: an in einer Umgebung, sonst aus', () => {
    expect(setup().servers.claude.enabled('/u/work')).toBe(true)
    expect(setup().servers.claude.enabled('/anders')).toBe(false)
    expect(setup({ on: false }).servers.claude.enabled('/u/work')).toBe(false)
    expect(setup().servers.claude.server).toBe(server)
  })

  it('Claude nativ erwartet die Interaktionsseiten nur, wenn der Ordner ihre Operationen hat', () => {
    const operations = ['view.show', 'interactions.create']
    expect(setup({ operations }).servers.claude.interactions?.('/u')).toBe(true)
    expect(setup({ operations }).servers.claude.interactions?.('/anders')).toBe(false)
    expect(setup({ operations, on: false }).servers.claude.interactions?.('/u')).toBe(false)
    expect(setup().servers.claude.interactions?.('/u')).toBe(false)
  })

  it('Codex: Befehl, Variablen und Ende des Tokens je Session; aus ohne Schalter oder Umgebung', () => {
    const { servers, tokenOfSession, end } = setup()
    const issued = servers.codex.issue({ cwd: '/u/work', sessionId: sid('s1') })
    expect(tokenOfSession).toHaveBeenCalledWith({ cwd: '/u/work', sessionId: 's1', provider: 'codex' })
    expect(issued).toMatchObject({ server, variables: { MINIMAP_AGENT_TOKEN: 'mma_x' } })
    issued?.end()
    expect(end).toHaveBeenCalledOnce()
    expect(servers.codex.issue({ cwd: '/anders', sessionId: sid('s2') })).toBeUndefined()
    expect(setup({ on: false }).servers.codex.issue({ cwd: '/u/work', sessionId: sid('s3') })).toBeUndefined()
    expect(tokenOfSession).toHaveBeenCalledOnce()
  })

  it('Codex kennt die Operationen seines Ordners; ohne Server keine', () => {
    expect(setup().servers.codex.operations('/u')).toEqual(['view.show'])
    expect(setup().servers.codex.operations('/anders')).toEqual([])
    expect(setup({ on: false }).servers.codex.operations('/u')).toEqual([])
  })

  it('Codex im Terminal: Befehl und Tür, ohne Tür, Schalter oder Umgebung nichts', () => {
    expect(setup().servers.terminal('/u')).toEqual({ server, door: 'tuer' })
    expect(setup({ door: '' }).servers.terminal('/u')).toBeUndefined()
    expect(setup({ on: false }).servers.terminal('/u')).toBeUndefined()
    expect(setup().servers.terminal('/anders')).toBeUndefined()
  })

  it('fehlt minimap beim Client, geht das bei beiden Anbietern an serverMissing', () => {
    const { servers, serverMissing } = setup()
    servers.claude.missing?.()
    servers.codex.issue({ cwd: '/u', sessionId: sid('s1') })?.missing?.()
    expect(serverMissing).toHaveBeenCalledTimes(2)
  })

  it('Token je Session nur für Turns mit dem Server minimap: ohne Schalter oder Umgebung keins', () => {
    const { servers, tokenOfSession } = setup()
    const tokens = tokensWithServer(tokenOfSession, servers.claude)
    expect(tokens({ cwd: '/u/work' })).toMatchObject({ variables: { MINIMAP_AGENT_TOKEN: 'mma_x' } })
    expect(tokens({ cwd: '/anders' })).toBeUndefined()
    const off = setup({ on: false })
    expect(tokensWithServer(off.tokenOfSession, off.servers.claude)({ cwd: '/u/work' })).toBeUndefined()
    expect(off.tokenOfSession).not.toHaveBeenCalled()
  })

  it('Dateien für claude --bg nur mit Ordner und Befehl; ein fehlender Server steht im Protokoll', () => {
    const log = { error: vi.fn(), warn: vi.fn() }
    const endpoint = {
      ...{ inEnvironment: () => true, operationsIn: () => [], door: () => 'tuer' },
      tokenOfSession: setup().tokenOfSession
    }
    const wired = (parts: Parameters<typeof sessionServerWiring>[0]['parts']) =>
      sessionServerWiring(
        {
          ...{ parts, appFiles: {} as never, endpoint, log, sessions: () => ({}) as never },
          profile: { sessionServerFiles: { read: () => ({ ok: true, value: undefined }), update: vi.fn() } }
        },
        () => true
      )
    const files = () => ({ writeConfig: vi.fn(), clearConfigs: vi.fn(async () => undefined) }) as never
    expect(wired({ agentApiServer: () => server }).sessionServerFiles).toBeUndefined()
    expect(wired({ sessionServerFiles: files }).sessionServerFiles).toBeUndefined()
    const both = wired({ agentApiServer: () => server, sessionServerFiles: files })
    expect(both.sessionServerFiles).toBeDefined()
    both.endpoint.serverMissing?.()
    expect(log.warn).toHaveBeenCalledWith('agent-api.session-server', { reason: 'agent-api-server-missing' })
  })

  it.each([
    ['nicht mehr gelistet: ohne Server', async () => undefined, 1],
    ['ruhend, aber gelistet: bleibt', async () => ({ status: 'idle' }), 0],
    ['Konto antwortet nicht: bleibt', () => Promise.reject(new Error('unbekannt')), 0]
  ])('ob eine Session läuft, sagt eine frische Liste der Sessions; %s', async (_name, listedAfresh, writes) => {
    const writeConfig = vi.fn(async () => '/datei')
    const value = { s1: { key: 'session-1', cwd: '/u/work' } }
    const asked = vi.fn(listedAfresh)
    const { sessionServerFiles } = sessionServerWiring(
      {
        parts: {
          agentApiServer: () => server,
          sessionServerFiles: () => ({ writeConfig, clearConfigs: async () => undefined }) as never
        },
        ...{ appFiles: {} as never, log: { error: vi.fn(), warn: vi.fn() } },
        endpoint: {
          ...{ inEnvironment: () => true, operationsIn: () => [], door: () => 'tuer' },
          tokenOfSession: setup().tokenOfSession
        },
        profile: { sessionServerFiles: { read: () => ({ ok: true, value }), update: vi.fn() } },
        sessions: () => ({ listedAfresh: asked }) as never
      },
      () => true
    )
    await sessionServerFiles?.end(sid('s1'))
    expect(asked).toHaveBeenCalledExactlyOnceWith('s1')
    expect(writeConfig).toHaveBeenCalledTimes(writes)
  })

  it('das gemeldete Ende einer Session aus claude --bg beendet ihr Token, das eines Chats nicht', () => {
    const events = localEvents(vi.fn())
    const sink = createEventSink({ boot: 'a', now: () => 0, outlets: [events] })
    const files = { end: vi.fn(async () => undefined) }
    const watched = endWithSessions(files, events)
    const provider = v.parse(providerId, 'claude')
    sink.publish('session.ended', { sessionId: sid('s1'), kind: 'native', provider })
    expect(files.end).not.toHaveBeenCalled()
    sink.publish('session.ended', { sessionId: sid('s2'), kind: 'cli', provider })
    expect(files.end).toHaveBeenCalledExactlyOnceWith('s2')
    watched.dispose()
    sink.publish('session.ended', { sessionId: sid('s3'), kind: 'cli', provider })
    expect(files.end).toHaveBeenCalledOnce()
  })
})
