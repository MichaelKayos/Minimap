import { expect, it, vi, afterEach } from 'vitest'
import { createDiscovery } from '@src/main/adapters/codex/discovery'
import { createRpc } from '@src/main/adapters/codex/rpc'
import { setup, open } from './test-server'

const thread = { id: 'a', cwd: 'C:/code/sub', name: 'Projekt', modelProvider: 'openai_chatgpt_plan' }
const next = { ...thread, id: 'b' }
const list = { kind: 'list' as const, archived: false }
function fixture() {
  const pages: unknown[] = []
  const read = vi.fn(async (_method: string, _params: unknown) => ({ value: pages.shift() }))
  const discover = createDiscovery(open.cwd, read)
  return { read, pages, discover }
}
afterEach(() => vi.useRealTimers())
it('prüft das aktuelle Konto vor und nach jedem Abruf ohne neue Verbindung', async () => {
  const check = vi.fn(async () => true)
  const { provider, connect, latest } = setup(false, false, false, check)
  await provider.open(open, () => {})
  const count = latest().sent.length
  expect(await provider.discover?.(open.sessionId, list, new Set())).toMatchObject({
    value: { items: [{ title: 'Beispiel' }] }
  })
  check.mockResolvedValueOnce(true).mockResolvedValueOnce(false)
  expect(await provider.discover?.(open.sessionId, list, new Set())).toEqual({ reason: 'wrong-account' })
  expect(connect).toHaveBeenCalledOnce()
  expect(
    latest()
      .sent.slice(count)
      .map((item) => item['method'])
  ).toEqual(['thread/list', 'thread/list'])
  provider.dispose()
})
it('blättert mit lokalen Schlüsseln, trennt Profile und verwirft fremde Ordner und doppelte Quellen', async () => {
  const { read, pages, discover } = fixture()
  pages.push({
    data: [
      thread,
      thread,
      { ...thread, id: 'x', cwd: 'C:/code2' },
      { ...thread, id: 'y', cwd: 'C:/code/../code2' },
      next
    ],
    nextCursor: 'zweite'
  })
  const first = await discover(list, new Set(['b']))
  if ('reason' in first || first.value.kind !== 'list' || !first.value.next) throw Error('Liste fehlt')
  expect(first.value.items).toEqual([{ key: expect.any(String), title: 'Projekt' }])
  expect(JSON.stringify(first)).not.toContain('zweite')
  const more = { kind: 'page' as const, key: first.value.next }
  expect(await fixture().discover(more, new Set())).toEqual({ reason: 'missing' })
  pages.push({ data: [thread, next], nextCursor: null })
  expect(await discover(more, new Set())).toMatchObject({ value: { items: [{ title: 'Projekt' }] } })
  expect(read).toHaveBeenLastCalledWith(
    'thread/list',
    expect.objectContaining({ cursor: 'zweite', useStateDbOnly: true })
  )
})
it('liest auf ausdrückliche Auswahl nur bestätigte Threads, ohne Start oder Übernahme', async () => {
  const { read, pages, discover } = fixture()
  pages.push(
    { data: [thread], nextCursor: null },
    { thread },
    {
      data: [
        {
          id: 'one',
          items: [
            { type: 'userMessage', content: [{ type: 'text', text: 'Frage' }] },
            { type: 'agentMessage', text: 'Antwort' },
            { type: 'commandExecution', command: 'privat' },
            { type: 'permissionsRequestApproval', payload: 'privat' },
            { type: 'future', secret: 'privat' }
          ],
          error: { message: 'privat' }
        }
      ],
      nextCursor: null
    }
  )
  const first = await discover({ ...list, archived: true }, new Set())
  if ('reason' in first || first.value.kind !== 'list' || !first.value.items[0]) throw Error('Liste fehlt')
  const history = await discover({ kind: 'page', key: first.value.items[0].key }, new Set())
  if ('reason' in history || history.value.kind !== 'history') throw Error('Verlauf fehlt')
  expect(history.value.items.map((item) => item.kind)).toEqual([
    'user',
    'assistant',
    'tool',
    'approval',
    'other',
    'failure'
  ])
  expect(JSON.stringify(history)).not.toContain('privat')
  expect(read.mock.calls.map(([method]) => method)).toEqual(['thread/list', 'thread/read', 'thread/turns/list'])
})
it('hält Verweise bei kaputter Folgeseite und sperrt Pfadwechsel und Cursor-Schleifen', async () => {
  const { pages, discover } = fixture()
  pages.push(
    { data: [thread], nextCursor: 'same' },
    null,
    { data: [], nextCursor: 'same' },
    { thread: { ...thread, cwd: 'C:/outside' } }
  )
  const first = await discover(list, new Set())
  if ('reason' in first || first.value.kind !== 'list' || !first.value.next || !first.value.items[0])
    throw Error('Liste fehlt')
  const more = { kind: 'page' as const, key: first.value.next }
  expect(await discover(more, new Set())).toEqual({ reason: 'invalid-result' })
  expect(await discover(more, new Set())).toEqual({ reason: 'invalid-result' })
  expect(await discover({ kind: 'page', key: first.value.items[0].key }, new Set())).toEqual({
    reason: 'wrong-session'
  })
})
it('baut beim Lesen keinen Server auf und verweigert ungeprüfte Profile', async () => {
  const { provider, connect } = setup()
  expect(await provider.discover?.(open.sessionId, list, new Set())).toEqual({ reason: 'connection-lost' })
  expect(connect).not.toHaveBeenCalled()
  await provider.open(open, () => {})
  expect(await provider.discover?.(open.sessionId, list, new Set())).toEqual({ reason: 'unsupported' })
  provider.dispose()
})
it('schließt bei einer abgelaufenen Leseabfrage niemals die Chat-Verbindung', async () => {
  vi.useFakeTimers()
  const pipe = {
    send: vi.fn(),
    listen: vi.fn(),
    close: vi.fn(),
    exited: Promise.resolve(),
    claim: vi.fn(),
    markWriter: vi.fn()
  }
  const rpc = createRpc(pipe, vi.fn())
  const result = rpc.inspect('thread/list', {})
  await vi.advanceTimersByTimeAsync(18000)
  expect(await result).toEqual({ reason: 'timeout' })
  expect(pipe.close).not.toHaveBeenCalled()
  // Wer länger wartet, etwa auf den Start eines MCP-Servers, sagt es dem Aufruf.
  const slow = vi.fn()
  void rpc.call('thread/start', {}, true, 40_000).then(slow)
  await vi.advanceTimersByTimeAsync(39_999)
  expect(slow).not.toHaveBeenCalled()
  await vi.advanceTimersByTimeAsync(1)
  expect(slow).toHaveBeenCalledWith({ reason: 'timeout' })
  rpc.close()
})
