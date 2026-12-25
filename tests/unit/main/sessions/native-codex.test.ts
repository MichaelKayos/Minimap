import { afterEach, describe, it, expect, vi } from 'vitest'
import { fakeNativeFolders } from '@tests/fakes/native-folders'
import { createSessionOwnership } from '@src/main/providers'
import { nativeAppData, testSessions } from '@tests/fakes/native-app-data'
import { createNativeSessions } from '@src/main/sessions'
import { open, config, bound, setup } from '../adapters/codex/test-server'
it('führt Text und bestätigtes Ende im selben Eintrag des nativen Registers', async () => {
  const { provider, latest } = setup()
  const sessions = createNativeSessions(
    {
      load: () => ({ value: [] }),
      replace: () => ({ value: true })
    },
    provider,
    fakeNativeFolders()
  )
  const opened = await sessions.open(open.cwd)
  if ('reason' in opened) throw Error(opened.reason)
  const { sessionId } = opened.value.snapshot
  const found = sessions.find(open.cwd, sessionId)
  if ('reason' in found) throw Error(found.reason)
  const started = await found.value.start({
    commandId: 'one',
    sessionId,
    prompt: 'Test',
    references: [],
    options: { model: config.model, profile: 'read-only', effort: 'low' }
  })
  expect(started).toMatchObject({ value: { snapshot: { sessionId, phase: 'active' } } })
  latest().send('item/agentMessage/delta', { ...bound, delta: 'Text' })
  latest().send('turn/completed', { threadId: 'thread', turn: { id: 'turn', status: 'completed' } })
  expect(found.value.replay(0)).toMatchObject({
    events: [
      { sessionId, kind: 'started' },
      { sessionId, kind: 'text-delta', text: 'Text' },
      { sessionId, kind: 'completed' }
    ]
  })
  expect(found.value.snapshot.lastRun?.result.kind).toBe('completed')
  sessions.dispose()
  provider.dispose()
})

describe('ein leerer Codex-Chat vor seiner ersten Nachricht (cli-aufrufe/58)', () => {
  const disposables: { dispose(): void }[] = []
  afterEach(() => disposables.splice(0).forEach((item) => item.dispose()))

  /**
   * Öffnet einen Chat, wahlweise mit einem Turn, und beendet ihn, außer mit `stays`; `reopen` liest ihn mit einer neuen
   * Registry, wie nach einem Neustart der App.
   */
  async function chat({ turn, stays = false }: { turn: boolean; stays?: boolean }) {
    const data = nativeAppData()
    const server = setup(false, false, true)
    disposables.push(server.provider)
    const ownership = createSessionOwnership()
    const registry = () => {
      const sessions = testSessions(data, server.provider, fakeNativeFolders(), undefined, undefined, ownership)
      disposables.push(sessions)
      return sessions
    }
    const first = registry()
    const opened = await first.open(open.cwd)
    if ('reason' in opened) throw Error(opened.reason)
    const { sessionId } = opened.value.snapshot
    const itemOf = (sessions: typeof first) => {
      const found = sessions.find(open.cwd, sessionId)
      if ('reason' in found) throw Error(found.reason)
      return found.value
    }
    const send = (item: ReturnType<typeof itemOf>, commandId: string) =>
      item.start({
        commandId,
        sessionId,
        prompt: 'Test',
        references: [],
        options: { model: config.model, profile: 'workspace', effort: 'low' }
      })
    if (turn) {
      expect(await send(itemOf(first), 'eins')).toHaveProperty('value')
      server.latest().send('turn/completed', { threadId: 'thread', turn: { id: 'turn', status: 'completed' } })
    }
    const item = itemOf(first)
    if (!stays) expect(await item.close()).toEqual({ value: true })
    server.runtime.answer = {
      thread: { id: 'neu', modelProvider: 'openai_chatgpt_plan', status: { type: 'idle' }, turns: [] }
    }
    return { ...server, data, item, ownership, sessionId, send, reopen: () => itemOf(registry()) }
  }
  const alias = (thread: string) => ({ provider: 'codex', instance: 'codex', scope: 'native', account: 'one', thread })
  const calls = (sent: Record<string, unknown>[]) =>
    sent.map((item) => String(item['method'])).filter((method) => /^(thread|turn)\/(start|resume)$/.test(method))

  it('ohne Turn: ein neuer Thread tritt an die Stelle des leeren, die erste Nachricht kommt an', async () => {
    const { runtime, send, reopen, latest, connect, ownership, sessionId } = await chat({ turn: false })
    runtime.noRollout = true
    const item = reopen()
    expect(await item.resume()).toMatchObject({ value: { snapshot: { phase: 'free', threadId: 'neu' } } })
    expect(await send(item, 'eins')).toMatchObject({ value: { snapshot: { phase: 'active', threadId: 'neu' } } })
    // Der Turn mit anderem Profil bleibt im selben Prozess: Auch der neue Thread hat noch keinen Verlauf.
    expect(connect).toHaveBeenCalledTimes(2)
    expect(calls(latest().sent)).toEqual(['thread/resume', 'thread/start', 'turn/start'])
    expect(latest().sent.at(-1)?.['params']).toMatchObject({ threadId: 'neu' })
    // Die Belegung folgt dem neuen Thread, der alte ist frei.
    expect(ownership.reserve(open.sessionId, alias('neu'))).toBeUndefined()
    expect(ownership.reserve(open.sessionId, alias('thread'))).toBeDefined()
    // Gespeichert ist der neue: Der nächste Neustart setzt ihn fort.
    latest().send('turn/completed', { threadId: 'neu', turn: { id: 'turn', status: 'completed' } })
    expect(await item.close()).toEqual({ value: true })
    runtime.noRollout = false
    expect(await reopen().resume()).toMatchObject({ value: { snapshot: { sessionId, threadId: 'neu' } } })
    expect(latest().sent.find((sent) => sent['method'] === 'thread/resume')?.['params']).toMatchObject({
      threadId: 'neu'
    })
  })

  it('mit Verlauf bei Minimap: nie ersetzt, auch wenn Codex keinen kennt', async () => {
    const { runtime, reopen, latest } = await chat({ turn: true })
    runtime.noRollout = true
    const item = reopen()
    expect(await item.resume()).toEqual({ reason: 'failed' })
    expect(calls(latest().sent)).toEqual(['thread/resume'])
    expect(item.snapshot.threadId).toBe('thread')
  })

  it('mit Verlauf bei Codex: ein fremder Thread in der Antwort wird abgewiesen', async () => {
    const { reopen, latest } = await chat({ turn: false })
    const item = reopen()
    expect(await item.resume()).toEqual({ reason: 'wrong-session' })
    expect(calls(latest().sent)).toEqual(['thread/resume'])
    expect(item.snapshot.threadId).toBe('thread')
  })

  /** Der Chat bekommt vor der nächsten Nachricht einen neuen App Server. */
  const restarts = {
    'neues Token': (server: Pick<Awaited<ReturnType<typeof chat>>, 'rotate' | 'latest'>) => server.rotate(),
    'verlorene Verbindung': (server: Pick<Awaited<ReturnType<typeof chat>>, 'rotate' | 'latest'>) =>
      server.latest().end()
  }
  const turns = (sent: Record<string, unknown>[]) => sent.filter((item) => item['method'] === 'turn/start')

  describe.each(Object.keys(restarts) as (keyof typeof restarts)[])('offen, %s', (kind) => {
    it('ohne Verlauf: Die erste Nachricht geht genau einmal an den neuen Thread, auch nach einem Neustart', async () => {
      const server = await chat({ turn: false, stays: true })
      const { runtime, item, send, latest, allSent, ownership, reopen } = server
      runtime.noRollout = true
      restarts[kind](server)
      await vi.waitFor(async () =>
        expect(await send(item, 'eins')).toMatchObject({ value: { snapshot: { phase: 'active', threadId: 'neu' } } })
      )
      expect(calls(latest().sent)).toEqual(['thread/resume', 'thread/start', 'turn/start'])
      expect(turns(allSent())).toMatchObject([{ params: { threadId: 'neu' } }])
      expect(ownership.reserve(open.sessionId, alias('neu'))).toBeUndefined()
      expect(ownership.reserve(open.sessionId, alias('thread'))).toBeDefined()
      latest().send('turn/completed', { threadId: 'neu', turn: { id: 'turn', status: 'completed' } })
      expect(await item.close()).toEqual({ value: true })
      runtime.noRollout = false
      expect(await reopen().resume()).toMatchObject({ value: { snapshot: { threadId: 'neu' } } })
    })

    it('ohne Auftrag bei Minimap, aber mit Verlauf bei Codex: derselbe Thread', async () => {
      const server = await chat({ turn: false, stays: true })
      delete server.runtime.answer
      restarts[kind](server)
      await vi.waitFor(async () =>
        expect(await server.send(server.item, 'eins')).toMatchObject({ value: { snapshot: { threadId: 'thread' } } })
      )
      expect(calls(server.latest().sent).filter((method) => method === 'thread/start')).toEqual([])
      expect(turns(server.allSent())).toHaveLength(1)
    })

    it('mit Verlauf bei Minimap: nie ersetzt, die Nachricht geht nicht hinaus', async () => {
      const server = await chat({ turn: true, stays: true })
      server.runtime.noRollout = true
      restarts[kind](server)
      expect(await server.send(server.item, 'zwei')).toHaveProperty('reason')
      expect(calls(server.allSent()).filter((method) => method === 'thread/start')).toHaveLength(1)
      expect(turns(server.allSent())).toHaveLength(1)
      expect(server.item.snapshot.threadId).toBe('thread')
    })
  })

  it('mit unklarem Ausgang der ersten Nachricht: kein zweiter Versand und kein neuer Thread', async () => {
    const { runtime, item, send, allSent } = await chat({ turn: false, stays: true })
    runtime.endsOnTurn = true
    expect(await send(item, 'eins')).toEqual({ reason: 'unclear' })
    runtime.endsOnTurn = false
    runtime.noRollout = true
    expect(await send(item, 'eins')).toEqual({ reason: 'unclear' })
    expect(await send(item, 'zwei')).toHaveProperty('reason')
    await vi.waitFor(async () => expect(await item.resume()).toEqual({ reason: 'failed' }))
    expect(turns(allSent())).toHaveLength(1)
    expect(calls(allSent()).filter((method) => method === 'thread/start')).toHaveLength(1)
    expect(item.snapshot.threadId).toBe('thread')
  })

  it('lässt sich der neue Thread nicht speichern, geht nichts hinaus; der nächste Versuch gelingt', async () => {
    const { runtime, item, send, rotate, data, allSent } = await chat({ turn: false, stays: true })
    runtime.noRollout = true
    rotate()
    const update = vi.spyOn(data, 'update').mockReturnValueOnce({ ok: false, reason: 'io' })
    expect(await send(item, 'eins')).toEqual({ reason: 'storage' })
    expect(update).toHaveBeenCalledOnce()
    expect(turns(allSent())).toEqual([])
    expect(await send(item, 'eins')).toMatchObject({ value: { snapshot: { phase: 'active', threadId: 'neu' } } })
    expect(turns(allSent())).toHaveLength(1)
  })
})
