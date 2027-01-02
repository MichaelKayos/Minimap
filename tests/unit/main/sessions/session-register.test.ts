import { createSessionService } from '@src/main/sessions'
/** Session-Register auf der Profilnaht, ohne Backend und ohne Fenster. */
import { createSessionEvents } from '@src/main/sessions/session-events'
import { fakeNativeFolders } from '@tests/fakes/native-folders'
import { fakeNativeProvider } from '@tests/fakes/native-agent-provider'
import { nativeAppData, testSessions } from '@tests/fakes/native-app-data'
import { describe, expect, it, vi } from 'vitest'
import { testSessionRegister, confirmedSession } from '@tests/fakes/session-service'
import { storedFile } from '@src/main/adapters/app-data/call-files'
import { APP_FILES } from '@src/main/ports/app-data'
import { absolutePath } from '@src/shared/brands'
import { readSessionRecords } from '@src/shared/sessions/session-record'
import { memoryAppData } from '@tests/fakes/app-data'
import { sid } from '@tests/fakes/session-id'

const place = { environment: absolutePath('/projekt'), cwd: absolutePath('/projekt') }
const input = { place, provider: 'claude', kind: 'native', holder: 'core' } as const
function setup() {
  const { appData } = memoryAppData()
  const file = storedFile(appData, APP_FILES.sessionRegister)
  const open = () => testSessionRegister(file, { error: vi.fn() })
  return { open, file, update: vi.spyOn(file, 'update'), book: open() }
}
describe('Register im Kern', () => {
  it('behält die Kennung bei clear und Fortsetzen, ungültige Zeilen fallen einzeln weg', async () => {
    const { book, open } = setup()
    const { id } = book.start(input)
    expect(book.moved(id, sid('neu'))).toBe(true)
    expect(book.moved(sid('neu'), sid('noch-neuer'))).toBe(true)
    await Promise.resolve()
    const row = open().get(sid('noch-neuer'))
    expect(row).toMatchObject({ id, backend: { handles: [id, 'neu', 'noch-neuer'] }, lifecycle: 'unreconciled' })
    expect(readSessionRecords([{}, row, { ...row, activity: 'ended' }, { ...row, place: { cwd: 'relativ' } }])).toEqual(
      [row]
    )
  })
  it('schreibt bei Start und Ende später und bei 100 Aktivitätswechseln gar nicht', async () => {
    const { book, update } = setup()
    const { id } = book.start(input)
    expect(update).not.toHaveBeenCalled()
    await Promise.resolve()
    expect(update).toHaveBeenCalledOnce()
    for (let i = 0; i < 100; i++) book.activity(id, i % 2 ? 'free' : 'running')
    await Promise.resolve()
    expect(update).toHaveBeenCalledOnce()
    book.finish(id, 'closed')
    await Promise.resolve()
    expect(update).toHaveBeenCalledTimes(2)
  })
  it('überschreibt keine neuere Fassung, auch bei einem Wechsel nach dem Lesen', async () => {
    const { book, file, open } = setup()
    file.update(() => ({ format: 2, records: ['neuer'] }))
    book.start(input)
    const next = open()
    expect(next.writable).toBe(false)
    next.start(input)
    await Promise.resolve()
    expect(file.read()).toEqual({ ok: true, value: { format: 2, records: ['neuer'] } })
  })
  it('vergibt einen neuen Zaun und liefert demselben Besitzer die Vormerkungen in Reihenfolge', async () => {
    const { book } = setup()
    const { id } = book.start(input)
    const ownership = createSessionService(book, (a, b) => a.split(':')[0] === b.split(':')[0]).ownership
    const first = ownership.reserve(id, 'owner:1')!
    expect(ownership.request(id, 'agent')).toEqual({ reason: 'session-busy' })
    const waiting = ownership.request(id, 'owner:2')
    const last = ownership.request(id, 'owner:3')
    first.release(true)
    const second = await waiting.waiting!
    expect(book.get(id)?.writer?.by).toBe('owner:2')
    expect(ownership.accepts(id, first.fence)).toBe(false)
    first.release(true)
    expect(second.current()).toBe(true)
    second.release(true)
    const third = await last.waiting!
    expect(third.fence).toBe(3)
    third.release(true)
    expect(book.get(id)).toMatchObject({ writer: null, fence: 3 })
  })
  it('blockiert den Schreiber nach unbestätigtem Prozessende auch nach Neustart', async () => {
    const { book, open } = setup()
    const { id } = book.start(input)
    book.ownership.reserve(id, 'test')!.release(false)
    await Promise.resolve()
    const next = open()
    expect(next.get(id)).toMatchObject({ lifecycle: 'unclear', reason: 'connection-lost' })
    expect(next.ownership.reserve(id, 'test')).toBeUndefined()
  })

  it('ignoriert verspätete Meldungen der alten Kennung nach /clear', () => {
    const { book } = setup()
    const old = sid('old')
    book.background(old, place.environment, place.cwd)
    book.moved(old, sid('next'))
    book.project(place.environment, { id: old, cwd: place.cwd, status: 'ended', archived: false, lastActivity: 1 })
    expect(book.get(old)).toMatchObject({ lifecycle: 'live', activity: 'running' })
  })
  it('übernimmt Start und Ende nur von der aktuellen PTY', () => {
    const { book } = setup()
    const handle = sid('direct')
    const entry = { ...place, handle, provider: 'gemini', kind: 'terminal', owner: 'window' } as const
    const old = book.terminal({ ...entry, terminalId: 'old' })
    const next = book.terminal({ ...entry, terminalId: 'next' })
    next.end('unknown')
    old.live()
    old.end('ended')
    expect(book.get(handle)).toMatchObject({ lifecycle: 'unclear', activity: 'unknown', observers: [] })
  })
})

it('behält beim Schreiben die Änderungen eines zweiten Kerns und vergisst entfernte Ordner', () => {
  const { book, open, file } = setup()
  const other = open()
  const a = book.start(input)
  const b = other.start(input)
  book.shutdown()
  other.shutdown()
  expect(
    open()
      .snapshot()
      .records.map((row) => row.id)
  ).toEqual([a.id, b.id])
  file.update(() => ({ format: 1, byEnvironment: {} }))
  book.change(a.id, { title: 'nach dem Entfernen' })
  book.shutdown()
  expect(open().snapshot().records).toEqual([])
})

it('lässt die Prüfung einer externen Session nach Neustart zu und erfindet kein Ende', () => {
  const { book, open } = setup()
  const row = { id: sid('external'), cwd: place.cwd, status: 'free', lastActivity: 1, archived: false } as const
  book.project(place.environment, row)
  book.shutdown()
  const again = open()
  expect(again.ownership.reserve(row.id, 'terminal')).toBeDefined()
  again.finish(row.id, 'exited')
  expect(again.project(place.environment, { ...row, status: undefined }).status).toBeUndefined()
  expect(again.get(row.id)?.activity).toBe('unknown')
})

it('lässt einen freien nativen Chat nach zwei geordneten Neustarts wieder schreiben', async () => {
  const { open } = setup()
  const history = nativeAppData()
  function restart() {
    const book = open()
    const sessions = createSessionEvents({ sessionRegister: book, sink: undefined, environments: () => [] })
    const chats = testSessions(
      history,
      fakeNativeProvider('complete'),
      fakeNativeFolders(),
      undefined,
      undefined,
      book.ownership,
      [],
      { sessions, sessionRegister: book }
    )
    return {
      book,
      chats,
      async close() {
        await chats.shutdown()
        chats.dispose()
        book.shutdown()
        book.dispose()
      }
    }
  }
  const first = restart()
  const opened = await first.chats.open(place.environment)
  if ('reason' in opened) throw new Error(opened.reason)
  const id = opened.value.snapshot.sessionId
  expect(first.book.get(id)?.writer).toMatchObject({ fence: 1, by: 'native' })
  await first.close()
  for (const commandId of ['eins', 'zwei']) {
    const next = restart()
    expect(next.book.get(id)?.lifecycle).toBe('unreconciled')
    const found = next.chats.find(place.environment, id)
    if ('reason' in found) throw new Error(found.reason)
    expect(await found.value.resume()).toHaveProperty('value')
    expect(
      await found.value.start({
        commandId,
        sessionId: id,
        prompt: 'Hallo',
        references: [],
        options: { profile: 'read-only', effort: null, model: 'm' }
      })
    ).toHaveProperty('value')
    await vi.waitFor(() => expect(found.value.snapshot.phase).toBe('free'))
    await next.close()
  }
})

it('eine Liste allein gibt eine unklare direkte PTY ohne Prozessbeleg nicht frei', async () => {
  const { book, open } = setup()
  const handle = sid('gemini')
  book.terminal({ ...place, handle, provider: 'gemini', kind: 'terminal', owner: 'window', terminalId: 'pty' }).live()
  book.shutdown()
  const next = open()
  const ownership = next.ownership
  const row = { id: handle, cwd: place.cwd, lastActivity: 1, archived: false }
  expect(next.project(place.environment, { ...row, status: undefined }).unclear).toBe(true)
  expect(ownership.reserve(handle, 'terminal')).toBeUndefined()
  expect(next.project(place.environment, { ...row, status: 'ended' }).unclear).toBe(true)
  expect(ownership.reserve(handle, 'terminal')).toBeUndefined()
  expect(await next.commands.settle(handle, confirmedSession())).toBe('clear')
  expect(ownership.reserve(handle, 'terminal')).toBeDefined()
})

it('begrenzt beendete fremde Einträge, behält offene und unklare Sessions, Ketten und den höchsten alten Zaun', () => {
  const { book, open } = setup()
  const input = { place, provider: 'claude', kind: 'terminal', holder: 'external', own: false } as const
  const held = book.start(input)
  const unclear = book.start(input)
  book.change(unclear.id, { lifecycle: 'unclear' })
  const chain = book.start(input)
  book.moved(chain.id, sid('anderer-handle'))
  book.finish(chain.id, 'closed')
  const oldest = book.start(input)
  const first = book.ownership.reserve(oldest.id, 'test')!
  first.release(true)
  book.finish(oldest.id, 'closed')
  let latest = oldest
  for (let i = 0; i < 500; i++) {
    latest = book.start(input)
    book.finish(latest.id, 'closed')
  }
  book.shutdown()
  for (const current of [book, open()]) {
    expect(current.snapshot().records).toHaveLength(503)
    expect(current.get(oldest.id)).toBeUndefined()
    expect(current.get(latest.id)?.lifecycle).toBe('ended')
    expect(current.get(held.id)).toBeDefined()
    expect(current.get(unclear.id)?.lifecycle).toBe('unclear')
    expect(current.get(sid('anderer-handle'))?.id).toBe(chain.id)
  }
  const next = open()
  next.start({ ...input, handle: oldest.id })
  expect(next.ownership.reserve(oldest.id, 'test')?.fence).toBeGreaterThan(first.fence)
})

it('gleicht eine weiterlaufende Hintergrund-Session erst mit der nächsten Anbieterliste ab', () => {
  const { book, open } = setup()
  const id = sid('background')
  book.background(id, place.environment, place.cwd)
  book.shutdown()
  const next = open()
  expect(next.get(id)).toMatchObject({
    lifecycle: 'unreconciled',
    holder: 'external',
    activity: 'unknown',
    writer: null
  })
  next.project(place.environment, { id, cwd: place.cwd, status: 'running', lastActivity: 1, archived: false })
  expect(next.get(id)).toMatchObject({ lifecycle: 'live', activity: 'running', writer: null })
})

it.each([true, false])(
  'nach Verbindungsabbruch und Listenabruf zählt die Bestätigung des Anbieters (%s)',
  async (confirmed) => {
    const { book, open } = setup()
    const provider = fakeNativeProvider('wait')
    if (!confirmed) provider.close = async () => ({ reason: 'timeout' })
    const history = nativeAppData()
    function load(register: typeof book) {
      const sessions = createSessionEvents({ sessionRegister: register, sink: undefined, environments: () => [] })
      return testSessions(
        history,
        register === book ? provider : fakeNativeProvider('complete'),
        fakeNativeFolders(),
        undefined,
        undefined,
        register.ownership,
        [],
        { sessions, sessionRegister: register }
      )
    }
    const chats = load(book)
    const root = place.environment
    const opened = await chats.open(root)
    if ('reason' in opened) throw Error(opened.reason)
    const id = opened.value.snapshot.sessionId
    const found = chats.find(root, id)
    if ('reason' in found) throw Error(found.reason)
    expect(
      await found.value.start({
        commandId: 'one',
        sessionId: id,
        prompt: 'Hallo',
        references: [],
        options: { profile: 'read-only', effort: null, model: 'm' }
      })
    ).toHaveProperty('value')
    provider.report(id, { kind: 'connection-lost' })
    await vi.waitFor(() => expect(book.get(id)?.lifecycle).toBe(confirmed ? 'ended' : 'unclear'))
    chats.overview.list(root)
    if (confirmed) {
      expect(await found.value.resume()).toHaveProperty('value')
    } else {
      expect(await found.value.resume()).toHaveProperty('reason')
      book.shutdown()
      const again = open()
      const next = load(again)
      next.overview.list(root)
      const item = next.find(root, id)
      if ('reason' in item) throw Error(item.reason)
      expect(await item.value.resume()).toEqual({ reason: 'busy' })
      expect(again.get(id)?.lifecycle).toBe('unclear')
      const result = await item.value.resume(confirmedSession())
      expect(result).toHaveProperty('value')
    }
  }
)

it('übernimmt Anbieterstatus trotz direkter PTY und erkennt einen späteren externen Start', () => {
  const { book } = setup()
  const handle = sid('gemini')
  const t = book.terminal({
    ...place,
    handle,
    provider: 'gemini',
    kind: 'terminal',
    owner: 'window',
    terminalId: 'pty'
  })
  t.live()
  const row = { id: handle, cwd: place.cwd, providerId: 'gemini', lastActivity: 1, archived: false }
  for (const status of ['running', 'free', 'needs-you'] as const) {
    expect(book.project(place.environment, { ...row, status }).status).toBe(status)
    expect(book.get(handle)?.activity).toBe(status)
  }
  t.end('ended')
  expect(book.project(place.environment, { ...row, status: 'running' }).status).toBe('running')
  expect(book.get(handle)?.holder).toBe('external')
})

it('liest 501 beendete Sessions wiederholt ohne neue Änderungen und nimmt einen Neustart wahr', async () => {
  const { book, update, open } = setup()
  const rows = Array.from({ length: 501 }, (_, i) => ({
    id: sid('alt-' + i),
    cwd: place.cwd,
    lastActivity: i,
    archived: false,
    status: 'ended' as const
  }))
  for (const row of rows) book.project(place.environment, row)
  await Promise.resolve()
  for (const current of [book, open()]) {
    const changed = vi.fn()
    current.subscribe(changed)
    update.mockClear()
    for (const row of rows) current.project(place.environment, row)
    await Promise.resolve()
    expect(changed).not.toHaveBeenCalled()
    expect(update).not.toHaveBeenCalled()
    expect(current.snapshot().records).toHaveLength(500)
  }
  book.project(place.environment, { ...rows[0]!, status: 'running' })
  expect(book.get(rows[0]!.id)?.lifecycle).toBe('live')
})

it('bestätigt den Verlust nicht, solange ein Schreiber lebt', async () => {
  const { book } = setup()
  const { id } = book.start(input)
  const ownership = book.ownership
  const writer = ownership.reserve(id, 'live')!
  book.change(id, { lifecycle: 'unclear' })
  await book.commands.settle(id, confirmedSession())
  expect(book.get(id)).toMatchObject({ lifecycle: 'unclear', writer: { by: 'live' } })
  expect(ownership.accepts(id, writer.fence)).toBe(true)
  await book.commands.settle(id, confirmedSession())
  expect(book.get(id)?.lifecycle).toBe('unclear')
  writer.release(false)
  // Selbst wenn der letzte Stand des Registers den Schreiber nicht mehr nennt, lebt seine Belegung noch.
  book.change(id, { writer: null })
  await book.commands.settle(id, confirmedSession())
  expect(book.get(id)?.lifecycle).toBe('unclear')
  writer.release(true)
  await book.commands.settle(id, confirmedSession())
  expect(book.get(id)?.lifecycle).toBe('ended')
})
