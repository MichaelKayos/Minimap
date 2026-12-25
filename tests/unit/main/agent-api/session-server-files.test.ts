/**
 * Der Server `minimap` für Sessions aus `claude --bg` (agenten-zugriff/27, vorher Q96, R1 und R5 für
 * `minimap-interactions`): Eine Session behält den Pfad aus `--mcp-config` in ihren Startoptionen. Die Datei darf nie
 * verschwinden, solange eine Session sie nennen könnte, auch nach einem unklaren Start; vor jedem Wecken steht darin
 * ein neues Token oder kein Server.
 */
import { describe, expect, it, vi } from 'vitest'
import { createSessionServerFiles, createSessionTokens, sessionVariables } from '@src/main/agent-api'
import { profileDocument, succeedingDocument } from '@src/main/adapters/app-data/profile-document'
import { APP_FILES, type AppFile } from '@src/main/ports/app-data'
import { AGENT_TOKEN_VARIABLE } from '@src/shared/agent-api/caller-tokens'
import { AGENT_DOOR_VARIABLE } from '@src/shared/agent-api/server-identity'
import { absolutePath as at } from '@src/shared/brands'
import { memoryAppData } from '@tests/fakes/app-data'
import { fakeLocalToolHost } from '@tests/fakes/local-tool-host'
import { sid } from '@tests/fakes/session-id'

// Die Fake-Timer von Vitest fassen `node:timers/promises` nicht an; so laufen die Pausen über den Timer, den sie fassen.
vi.mock('node:timers/promises', () => ({
  setTimeout: (ms: number) => new Promise((resolve) => void setTimeout(resolve, ms))
}))

const P = at('/projekt')
const A = sid('11111111-1111-4111-8111-111111111111')
const B = sid('22222222-2222-4222-8222-222222222222')
const C = sid('33333333-3333-4333-8333-333333333333')
const NO_SERVER = { mcpServers: {} }
const server = { command: '/opt/minimap', args: ['--minimap-mcp-server=minimap'] }

function world({ files = {} as Record<string, unknown>, host = fakeLocalToolHost() } = {}) {
  const state = { on: true, door: 'tuer-1' as string | undefined, environment: P as typeof P | undefined, now: 0 }
  /** Was `claude agents` gerade nennt. */
  const listed = new Set<string>()
  const running = vi.fn(async (session: string) => listed.has(session))
  const memory = memoryAppData(files)
  const tokens = createSessionTokens()
  const issue = sessionVariables(tokens, () => state.environment)
  const log = { error: vi.fn() }
  const made = createSessionServerFiles({
    ...{ server, files: host, log },
    ...{ on: () => state.on, now: () => state.now, running },
    tokenOf(session) {
      const issued = issue(session)
      const door = state.door === undefined ? {} : { [AGENT_DOOR_VARIABLE]: state.door }
      return issued && { ...issued, variables: { ...door, ...issued.variables } }
    },
    stored: succeedingDocument(memory.appData, APP_FILES.sessionServerFiles, APP_FILES.interactionSessions)
  })
  const contentOf = (key: string) => JSON.parse(host.configs.get(key) ?? 'null')
  const tokenIn = (key: string): string => contentOf(key).mcpServers.minimap.env[AGENT_TOKEN_VARIABLE]
  const keyOf = () => [...host.configs.keys()].find((key) => key.startsWith('session-'))!
  async function bound(session = A) {
    const started = (await made.start(P))!
    started.bind(session)
    return keyOf()
  }
  /** Lange nach dem Start: Ein gemeldetes Ende zählt sofort. */
  const later = () => void (state.now += 150_000)
  return { state, memory, tokens, log, host, made, contentOf, tokenIn, keyOf, bound, listed, running, later }
}

describe('Start', () => {
  it('eine Datei nur mit minimap, Token und Tür; gebunden gehört das Token der Session', async () => {
    const { made, contentOf, tokenIn, keyOf, tokens } = world()
    const started = await made.start(P)
    const key = keyOf()
    expect(started?.config).toContain(key)
    const env = { MINIMAP_AGENT_DOOR: 'tuer-1', MINIMAP_AGENT_TOKEN: expect.stringMatching(/^mma_/) }
    expect(contentOf(key)).toEqual({ mcpServers: { minimap: { type: 'stdio', ...server, env } } })
    started!.bind(A)
    expect(tokens.recognize(tokenIn(key))).toMatchObject({ environment: P, sessionId: A, run: { provider: 'claude' } })
  })

  it.each([
    ['Schalter aus', { on: false }],
    ['Ordner in keiner Umgebung', { environment: undefined }],
    ['ohne lokale Tür', { door: undefined }]
  ])('%s: keine Datei und kein gültiges Token', async (_name, change) => {
    const { made, state, host, tokens } = world()
    Object.assign(state, change)
    expect(await made.start(P)).toBeUndefined()
    expect(host.configs.size).toBe(0)
    expect(tokens.runs()).toEqual([])
  })

  it('lässt sich die Datei nicht schreiben, geht der Start ohne Server und das Token endet', async () => {
    const host = fakeLocalToolHost()
    host.writeConfig = async () => ({ reason: 'failed' }) as never
    const { made, tokens, log } = world({ host })
    expect(await made.start(P)).toBeUndefined()
    expect(tokens.runs()).toEqual([])
    expect(log.error).toHaveBeenCalledOnce()
  })

  it('ein abgebrochener Start lässt die Datei stehen, aber ohne Server, und beendet das Token (R1)', async () => {
    const { made, host, contentOf, tokenIn, keyOf, tokens } = world()
    const started = await made.start(P)
    const key = keyOf()
    const token = tokenIn(key)
    started!.cancel()
    await vi.waitFor(() => expect(contentOf(key)).toEqual(NO_SERVER))
    expect(host.removed).not.toContain(key)
    expect(tokens.ended(token)).toBe(true)
  })

  it('räumt die Dateien je Lauf früherer Fassungen weg, nie die einer Session', async () => {
    const host = fakeLocalToolHost()
    host.configs.set('interactions-1', '{}').set('session-alt', '{}')
    await world({ host }).made.start(P)
    expect(host.removed).toEqual(['interactions-1'])
  })
})

describe('Wecken', () => {
  it('derselbe Pfad mit neuem Token; das alte gilt nicht mehr', async () => {
    const { made, bound, tokenIn, tokens, host } = world()
    const key = await bound()
    const first = tokenIn(key)
    await made.wake(A)
    expect(tokenIn(key)).not.toBe(first)
    expect(tokens.ended(first)).toBe(true)
    expect(tokens.recognize(tokenIn(key))).toMatchObject({ sessionId: A })
    expect(host.configs.size).toBe(1)
  })

  it('Agenten-API inzwischen aus: dieselbe Datei ohne Server, kein altes Token bleibt gültig', async () => {
    const { made, state, bound, contentOf, tokenIn, tokens } = world()
    const key = await bound()
    const first = tokenIn(key)
    state.on = false
    await made.wake(A)
    expect(contentOf(key)).toEqual(NO_SERVER)
    expect(tokens.ended(first)).toBe(true)
  })

  it('eine gelöschte Datei entsteht neu, auch ohne Server, damit das Fortsetzen nicht scheitert', async () => {
    const { made, state, host, bound, contentOf } = world()
    const key = await bound()
    host.configs.delete(key)
    await made.wake(A)
    expect(contentOf(key).mcpServers).toHaveProperty('minimap')
    host.configs.delete(key)
    state.on = false
    await made.wake(A)
    expect(contentOf(key)).toEqual(NO_SERVER)
  })

  it('eine Session ohne Datei bleibt unberührt', async () => {
    const { made, host, bound } = world()
    await bound()
    const writeConfig = vi.spyOn(host, 'writeConfig')
    await made.wake(B)
    expect(writeConfig).not.toHaveBeenCalled()
  })

  it('weiß nach einem Neustart der App noch, welche Datei zu welcher Session gehört', async () => {
    const first = world()
    const key = await first.bound()
    const again = world({ files: Object.fromEntries(first.memory.files), host: first.host })
    await again.made.wake(A)
    expect(again.tokens.recognize(again.tokenIn(key))).toMatchObject({ sessionId: A })
  })
})

describe('Wecken, wenn etwas dazwischenkommt', () => {
  it('scheitert das Schreiben, gilt das Token weiter, das noch in der Datei steht; das neue endet, der Grund im Protokoll', async () => {
    const { made, bound, host, tokenIn, tokens, log } = world()
    const key = await bound()
    const first = tokenIn(key)
    const writeConfig = vi.spyOn(host, 'writeConfig').mockResolvedValueOnce({ reason: 'failed' })
    await made.wake(A)
    expect(tokenIn(key)).toBe(first)
    expect(tokens.recognize(first)).toMatchObject({ sessionId: A })
    expect(tokens.runs()).toHaveLength(1)
    expect(log.error).toHaveBeenCalledExactlyOnceWith('Datei des Servers minimap schreiben', 'failed')
    writeConfig.mockRestore()
    await made.wake(A)
    expect(tokens.ended(first)).toBe(true)
    expect(tokens.recognize(tokenIn(key))).toMatchObject({ sessionId: A })
  })

  it('ist die Agenten-API aus, endet das Token auch, wenn das Schreiben scheitert', async () => {
    const { made, state, bound, host, tokens } = world()
    await bound()
    state.on = false
    vi.spyOn(host, 'writeConfig').mockResolvedValueOnce({ reason: 'failed' })
    await made.wake(A)
    expect(tokens.runs()).toEqual([])
  })

  it('zwei gleichzeitige Wecken schreiben nacheinander; am Ende gilt genau das Token in der Datei', async () => {
    const { made, bound, host, tokenIn, tokens } = world()
    const key = await bound()
    const write = host.writeConfig.bind(host)
    let open = 0
    let most = 0
    host.writeConfig = async (...args) => {
      most = Math.max(most, ++open)
      await new Promise((resolve) => setTimeout(resolve, 5))
      open -= 1
      return write(...args)
    }
    await Promise.all([made.wake(A), made.wake(A)])
    expect(most).toBe(1)
    expect(tokens.runs()).toHaveLength(1)
    expect(tokens.recognize(tokenIn(key))).toMatchObject({ sessionId: A })
  })
})

describe('Ende der Session (agenten-zugriff/29)', () => {
  it('läuft sie nicht mehr, endet ihr Token, und in der Datei steht kein Server; das nächste Wecken gibt ein neues', async () => {
    const { made, bound, later, contentOf, tokenIn, tokens } = world()
    const key = await bound()
    const first = tokenIn(key)
    later()
    await made.end(A)
    expect(tokens.ended(first)).toBe(true)
    expect(contentOf(key)).toEqual(NO_SERVER)
    await made.wake(A)
    expect(tokens.recognize(tokenIn(key))).toMatchObject({ sessionId: A })
  })

  it.each([
    ['ruht nur (noch gelistet)', async () => true],
    ['ihr Konto antwortet nicht', () => Promise.reject(new Error('unbekannt'))]
  ])('%s: Das Token bleibt', async (_name, answer) => {
    const { made, bound, later, running, tokenIn, tokens } = world()
    const key = await bound()
    later()
    running.mockImplementationOnce(answer)
    await made.end(A)
    expect(tokens.recognize(tokenIn(key))).toMatchObject({ sessionId: A })
  })

  it('ein Ende von vor dem Wecken trifft das neue Token nicht, auch wenn der Prozess noch nicht gelistet ist', async () => {
    vi.useFakeTimers()
    try {
      const { made, bound, later, running, listed, tokenIn, tokens } = world()
      const key = await bound()
      later()
      await made.wake(A)
      const ending = made.end(A)
      await vi.advanceTimersByTimeAsync(149_000)
      expect(running).not.toHaveBeenCalled()
      listed.add(A)
      await vi.advanceTimersByTimeAsync(2_000)
      await ending
      expect(running).toHaveBeenCalledOnce()
      expect(tokens.recognize(tokenIn(key))).toMatchObject({ sessionId: A })
    } finally {
      vi.useRealTimers()
    }
  })

  it('ein Wecken während der Abfrage gewinnt', async () => {
    const { made, bound, later, running, tokenIn, tokens } = world()
    const key = await bound()
    later()
    running.mockImplementationOnce(async () => {
      await made.wake(A)
      return false
    })
    await made.end(A)
    expect(tokens.recognize(tokenIn(key))).toMatchObject({ sessionId: A })
  })

  it('nach /clear gehört die Datei der neuen Session: Das Ende der alten ändert nichts, ihr eigenes beendet das Token', async () => {
    const { made, bound, later, tokenIn, tokens, contentOf } = world()
    const key = await bound()
    const token = tokenIn(key)
    later()
    made.moved(A, B)
    await made.end(A)
    expect(tokens.ended(token)).toBe(false)
    await made.end(B)
    expect(tokens.ended(token)).toBe(true)
    expect(contentOf(key)).toEqual(NO_SERVER)
    await made.wake(B)
    expect(tokens.recognize(tokenIn(key))).toMatchObject({ sessionId: B })
  })

  it('nach /clear während der Abfrage bleibt die Datei der laufenden Session', async () => {
    const { made, bound, later, running, tokenIn, tokens, contentOf } = world()
    const key = await bound()
    const token = tokenIn(key)
    later()
    running.mockImplementationOnce(async () => {
      made.moved(A, B)
      return false
    })
    await made.end(A)
    expect(tokens.ended(token)).toBe(false)
    expect(contentOf(key).mcpServers).toHaveProperty('minimap')
  })

  it('nach /clear während der Schonfrist ebenso, ohne Abfrage', async () => {
    vi.useFakeTimers()
    try {
      const { made, bound, running, tokenIn, tokens } = world()
      const key = await bound()
      const ending = made.end(A)
      made.moved(A, B)
      await vi.advanceTimersByTimeAsync(151_000)
      await ending
      expect(running).not.toHaveBeenCalled()
      expect(tokens.ended(tokenIn(key))).toBe(false)
    } finally {
      vi.useRealTimers()
    }
  })

  it('nach /clear, während ein anderer Schreiber die Datei hat, ebenso', async () => {
    const { made, bound, later, host, tokenIn, tokens } = world()
    const key = await bound()
    later()
    const write = host.writeConfig.bind(host)
    vi.spyOn(host, 'writeConfig').mockImplementationOnce(async () => {
      made.moved(A, B)
      return { reason: 'failed' } as never
    })
    // Das Wecken scheitert beim Schreiben, das Token bleibt; das Ende wartet hinter ihm.
    const waking = made.wake(A)
    const ending = made.end(A)
    await Promise.all([waking, ending])
    host.writeConfig = write
    expect(tokens.ended(tokenIn(key))).toBe(false)
  })

  it('nach einem Neustart ebenso: /clear während der Abfrage lässt die Datei, wie sie ist', async () => {
    const before = world()
    const key = await before.bound(A)
    const after = world({ files: Object.fromEntries(before.memory.files), host: before.host })
    after.running.mockImplementationOnce(async () => {
      after.made.moved(A, B)
      return false
    })
    await after.made.endGone()
    expect(after.contentOf(key).mcpServers).toHaveProperty('minimap')
  })

  it('endGone prüft jede Session mit Token und beendet nur die, die nicht mehr laufen', async () => {
    const { made, bound, later, listed, running, tokens } = world()
    await bound(A)
    await bound(B)
    listed.add(B)
    later()
    await made.endGone()
    expect(running.mock.calls).toEqual([
      [A, true],
      [B, true]
    ])
    expect(tokens.runs()).toMatchObject([{ sessionId: B }])
  })

  it('endGone nach einem Neustart: Wessen Session inzwischen endete, dessen Datei nennt keinen Server mehr', async () => {
    const before = world()
    const gone = await before.bound(A)
    before.made.moved(A, C)
    await before.bound(B)
    const kept = [...before.host.configs.keys()].find((key) => key !== gone && key.startsWith('session-'))!
    const after = world({ files: Object.fromEntries(before.memory.files), host: before.host })
    after.listed.add(B)

    // Ein Konto antwortet nicht: Nichts ändert sich, bis eine Abfrage gelingt.
    after.running.mockRejectedValue(new Error('keine Antwort'))
    await after.made.endGone()
    expect(after.tokenIn(gone)).toMatch(/^mma_/)

    after.running.mockReset().mockImplementation(async (session) => after.listed.has(session))
    await after.made.endGone()
    expect(after.contentOf(gone)).toEqual(NO_SERVER)
    expect(after.tokenIn(kept)).toMatch(/^mma_/)
    // Nach `/clear` zählt nur die neue Session der Datei.
    expect(after.running.mock.calls).toEqual([
      [C, true],
      [B, true]
    ])

    // Eine geleerte Datei fragt nicht noch einmal; das Wecken gibt ihr wieder einen Server.
    after.running.mockClear()
    await after.made.endGone()
    expect(after.running.mock.calls).toEqual([[B, true]])
    await after.made.wake(C)
    expect(after.tokens.recognize(after.tokenIn(gone))).toMatchObject({ sessionId: C })
  })

  it('eine Session ohne Datei löst keine Abfrage aus', async () => {
    const { made, running } = world()
    await made.end(A)
    expect(running).not.toHaveBeenCalled()
  })
})

describe('Sessions mit einer Datei von minimap-interactions (agenten-zugriff/28)', () => {
  const former = { [APP_FILES.interactionSessions]: { [A]: { key: 'session-alt-1', cwd: '/projekt' } } }
  const oldHost = () => {
    const host = fakeLocalToolHost()
    host.configs.set('session-alt-1', JSON.stringify({ mcpServers: { 'minimap-interactions': { command: 'alt' } } }))
    return host
  }

  it('das nächste Wecken schreibt minimap unter demselben Pfad, ohne den alten Eintrag', async () => {
    const { made, contentOf, host, tokens, tokenIn } = world({ files: former, host: oldHost() })
    await made.wake(A)
    expect(Object.keys(contentOf('session-alt-1').mcpServers)).toEqual(['minimap'])
    expect([...host.configs.keys()]).toEqual(['session-alt-1'])
    expect(tokens.recognize(tokenIn('session-alt-1'))).toMatchObject({ sessionId: A, environment: P })
  })

  it('ohne Agenten-API steht danach kein Server darin', async () => {
    const { made, state, contentOf } = world({ files: former, host: oldHost() })
    state.on = false
    await made.wake(A)
    expect(contentOf('session-alt-1')).toEqual(NO_SERVER)
  })

  it('ein neuer Start übernimmt die früheren Einträge in die neue Datei; die alte bleibt, wie sie ist', async () => {
    const { bound, memory } = world({ files: former, host: oldHost() })
    await bound(B)
    const kept = memory.files.get(APP_FILES.sessionServerFiles) as Record<string, unknown>
    expect(Object.keys(kept).sort()).toEqual([A, B])
    expect(memory.files.get(APP_FILES.interactionSessions)).toEqual(former[APP_FILES.interactionSessions])
  })
})

it('Einträge nur der früheren Datei zählen weiter (Downgrade und zweites Update), sonst gewinnt die neue', () => {
  const former = { alt: 1, beide: 'früher' }
  const { appData, files } = memoryAppData({
    [APP_FILES.sessionServerFiles]: { neu: 1, beide: 'neu' },
    [APP_FILES.interactionSessions]: former
  })
  const document = succeedingDocument(appData, APP_FILES.sessionServerFiles, APP_FILES.interactionSessions)
  const both = { alt: 1, neu: 1, beide: 'neu' }
  expect(document.read()).toEqual({ ok: true, value: both })
  document.update((now) => ({ ...(now as object), mehr: 1 }))
  const own = profileDocument(appData, APP_FILES.sessionServerFiles)
  expect(own.read()).toEqual({ ok: true, value: { ...both, mehr: 1 } })
  expect(files.get(APP_FILES.interactionSessions)).toEqual(former)
})

it('was die neue Datei hat, steht in ihrer Folge hinten: Über der Grenze fallen zuerst die früheren Einträge', () => {
  const { appData } = memoryAppData({
    [APP_FILES.sessionServerFiles]: { b: 1, a: 1, neu: 1 },
    [APP_FILES.interactionSessions]: { a: 0, alt: 0, b: 0 }
  })
  const document = succeedingDocument(appData, APP_FILES.sessionServerFiles, APP_FILES.interactionSessions)
  const read = document.read()
  expect(Object.keys((read.ok && read.value) as object)).toEqual(['alt', 'b', 'a', 'neu'])
})

it('eine unlesbare frühere Datei verschwindet nicht hinter der neuen: Das erste Schreiben scheitert mit dem Grund', () => {
  const { appData, files } = memoryAppData({ [APP_FILES.interactionSessions]: { alt: 1 } })
  const read = (file: AppFile) =>
    file === APP_FILES.interactionSessions ? ({ ok: false, reason: 'io' } as const) : appData.read(file)
  const document = succeedingDocument({ ...appData, read }, APP_FILES.sessionServerFiles, APP_FILES.interactionSessions)
  expect(document.read()).toEqual({ ok: false, reason: 'io' })
  expect(document.update(() => ({ neu: 1 }))).toEqual({ ok: false, reason: 'io' })
  expect(files.has(APP_FILES.sessionServerFiles)).toBe(false)
  // Mit der neuen Datei hält eine unlesbare frühere nichts auf.
  files.set(APP_FILES.sessionServerFiles, { neu: 1 })
  expect(document.read()).toEqual({ ok: true, value: { neu: 1 } })
  expect(document.update((now) => ({ ...(now as object), mehr: 1 })).ok).toBe(true)
})
