import { afterEach, describe, expect, it, vi } from 'vitest'
import { RECONNECT_WITHIN_MS } from '@src/shared/terminal/terminal-lifecycle'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { sid } from '@tests/fakes/session-id'
import { ENVIRONMENT, world } from './terminal-route-harness'
import { fakePage as windowPage } from '@tests/fakes/connection'

function fakePage(id: number): Page & { send: ReturnType<typeof vi.fn> } {
  return { ...windowPage(id), isClosed: () => false, send: vi.fn() } as unknown as Page & {
    send: ReturnType<typeof vi.fn>
  }
}

describe('Route terminal.attach für direkte PTY-Sessions (gemini-integration/04)', () => {
  it('spawnt eine reservierte direkte Session mit ihrem vorbereiteten Befehl', async () => {
    const app = world()
    const page = fakePage(1)
    const sessionId = sid('gemini-direkt-1')
    const done = app.terminals.beginStart(page, ENVIRONMENT, 'posix')
    const command = { file: '/opt/homebrew/bin/agy', args: ['--mode', 'auto'], env: {}, startMarker: null }
    done({
      id: sessionId,
      direct: true,
      directCommand: { command, cwd: ENVIRONMENT, instanceId: 'gemini' },
      launch: { root: ENVIRONMENT, cwd: ENVIRONMENT }
    })

    const result = await app.attach(sessionId, page)
    expect(result).toEqual({ ok: true, attached: true })
    expect(app.runtime).toHaveBeenCalledWith(expect.stringMatching(/^t[0-9]+$/), ENVIRONMENT, 'gemini')
    expect(app.ptys.spawned).toHaveLength(1)
    expect(app.ptys.spawned[0]?.request.file).toBe('/opt/homebrew/bin/agy')
  })

  it('lehnt eine direkte Session ab, wenn kein vorbereiteter Befehl hinterlegt ist', async () => {
    const app = world()
    const page = fakePage(2)
    const sessionId = sid('gemini-direkt-ohne-befehl')
    const done = app.terminals.beginStart(page, ENVIRONMENT, 'posix')
    done({ id: sessionId, direct: true, launch: { root: ENVIRONMENT, cwd: ENVIRONMENT } })

    const result = await app.attach(sessionId, page)
    expect(result).toMatchObject({ ok: false, failure: { kind: 'elsewhere' } })
    expect(app.ptys.spawned).toHaveLength(0)
  })
})

const OLD = '00000000-0000-4000-8000-000000000a17'
const NEW = '00000000-0000-4000-8000-000000000e01'
const FOREIGN = '00000000-0000-4000-8000-000000000f00'

describe('Ein direktes Terminal übersteht das Neuladen seines Fensters (terminal/73)', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  /** Eine direkte Session, angehängt mit der alten Verbindung, deren Fenster dann neu lädt. */
  async function reloadedDirect(app: ReturnType<typeof world>, page: ReturnType<typeof fakePage>) {
    const sessionId = sid('codex-direkt')
    const done = app.terminals.beginStart(page, ENVIRONMENT, 'posix')
    const command = { file: '/usr/local/bin/codex', args: [], env: {}, startMarker: null }
    done({
      id: sessionId,
      direct: true,
      directCommand: { command, cwd: ENVIRONMENT },
      launch: { root: ENVIRONMENT, cwd: ENVIRONMENT }
    })
    expect(await app.attach(sessionId, page, OLD)).toEqual({ ok: true, attached: true })
    const agent = app.ptys.last()
    agent.start()
    await Promise.resolve()
    app.scopes.endScopeOf(page, 'reload')
    return { sessionId, agent }
  }

  it('der Agent läuft weiter, und die neue Seite hängt ihn ohne zweiten Prozess wieder an', async () => {
    const app = world()
    const page = fakePage(3)
    const { sessionId, agent } = await reloadedDirect(app, page)
    expect(agent.kills).toEqual([])
    expect(app.terminals.isAttached(sessionId)).toBe(true)

    // Ohne Fenster nimmt es keine Eingabe an.
    app.terminals.write({ kind: 'session', sessionId }, 'x', page)
    expect(agent.written).toEqual([])

    page.send.mockClear()
    expect(await app.attach(sessionId, page, NEW)).toEqual({ ok: true, attached: true })
    // Dieselbe Kennung für die neue Verbindung (terminal/77): Das Terminal lebt weiter.
    expect(page.send).toHaveBeenCalledWith('terminal.opened', {
      connection: NEW,
      terminalId: expect.any(String),
      kind: 'direct'
    })
    expect(app.ptys.spawned).toHaveLength(1)
    expect(agent.kills).toEqual([])
    expect(app.sessions.listedNow).not.toHaveBeenCalled()
    expect(agent.resized.at(-1)).toEqual([80, 24])

    // Ausgabe und Eingabe gehen wieder, an die neue Verbindung.
    page.send.mockClear()
    agent.output('weiter')
    await vi.waitFor(() =>
      expect(page.send).toHaveBeenCalledWith(
        'terminal.data',
        expect.objectContaining({ data: expect.stringContaining('weiter'), connection: NEW })
      )
    )
    app.terminals.write({ kind: 'session', sessionId }, 'y', page)
    expect(agent.written).toEqual(['y'])
  })

  it('ein anderes Fenster bekommt das gehaltene Terminal nicht', async () => {
    const app = world()
    const page = fakePage(4)
    const { sessionId } = await reloadedDirect(app, page)
    expect(await app.attach(sessionId, fakePage(5), FOREIGN)).toEqual({ ok: true, attached: false })
    expect(app.ptys.spawned).toHaveLength(1)
  })

  it('ohne neue Seite innerhalb der Frist endet es wie beim Schließen', async () => {
    const app = world()
    const page = fakePage(6)
    vi.useFakeTimers()
    const { sessionId, agent } = await reloadedDirect(app, page)
    vi.advanceTimersByTime(RECONNECT_WITHIN_MS - 1)
    expect(agent.kills).toEqual([])
    vi.advanceTimersByTime(1)
    expect(agent.kills).toEqual(['hangup'])
    agent.exit({ killed: true })
    expect(app.terminals.isAttached(sessionId)).toBe(false)
  })
})

describe('Ein direktes Terminal zeigt nach dem Neuladen den letzten Bildschirm (terminal/78)', () => {
  it('die neue Seite bekommt zuerst den Puffer mit der Ausgabe von vor und während des Neuladens, dann live', async () => {
    const app = world()
    const page = fakePage(7)
    const sessionId = sid('gemini-puffer')
    const done = app.terminals.beginStart(page, ENVIRONMENT, 'posix')
    const command = { file: '/opt/homebrew/bin/agy', args: [], env: {}, startMarker: null }
    done({
      id: sessionId,
      direct: true,
      directCommand: { command, cwd: ENVIRONMENT },
      launch: { root: ENVIRONMENT, cwd: ENVIRONMENT }
    })
    expect(await app.attach(sessionId, page, OLD)).toEqual({ ok: true, attached: true })
    const agent = app.ptys.last()
    agent.start()
    await Promise.resolve()
    agent.output('gemini> ')
    app.scopes.endScopeOf(page, 'reload')
    agent.output('arbeitet\r\n')

    page.send.mockClear()
    expect(await app.attach(sessionId, page, NEW)).toEqual({ ok: true, attached: true })
    agent.output('weiter')
    const data = () => page.send.mock.calls.filter(([channel]) => channel === 'terminal.data').map(([, value]) => value)
    await vi.waitFor(() => expect(data().at(-1)).toMatchObject({ phase: 'live', data: 'weiter', connection: NEW }))
    expect(data()[0]).toEqual({
      terminalId: expect.any(String),
      phase: 'replay',
      data: 'gemini> arbeitet\r\n',
      connection: NEW
    })
  })
})

it('gibt einen vorbereiteten Start frei, wenn vor dem Anhängen das Recht entfällt', async () => {
  const app = world(() => false)
  const page = fakePage(7)
  const id = sid('gesperrt')
  const abandon = vi.fn()
  const command = { file: 'agent', args: [], env: {}, startMarker: null }
  app.terminals.beginStart(
    page,
    ENVIRONMENT,
    'posix'
  )({ id, direct: true, directCommand: { command, cwd: ENVIRONMENT, abandon } })
  expect(await app.attach(id, page)).toMatchObject({ ok: false })
  expect(abandon).toHaveBeenCalledOnce()
  expect(app.ptys.spawned).toHaveLength(0)
})
