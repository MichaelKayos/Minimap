/**
 * Was das Register nicht kennt, bewahrt es (sessions/102): Felder und Zeilen einer neueren Fassung stehen nach jedem
 * Speichern unverändert da, und zu einer unlesbaren Zeile entsteht kein zweiter Schreiber.
 */
import { describe, expect, it, vi } from 'vitest'
import { storedFile } from '@src/main/adapters/app-data/call-files'
import { APP_FILES } from '@src/main/ports/app-data'
import { testSessionRegister, confirmedSession } from '@tests/fakes/session-service'
import { createSessionEvents } from '@src/main/sessions/session-events'
import { absolutePath } from '@src/shared/brands'
import type { SessionRecord } from '@src/shared/sessions/session-record'
import { asObject } from '@src/shared/util/as-object'
import { memoryAppData } from '@tests/fakes/app-data'
import { fakeNativeProvider } from '@tests/fakes/native-agent-provider'
import { nativeAppData, testSessions } from '@tests/fakes/native-app-data'
import { fakeNativeFolders } from '@tests/fakes/native-folders'
import { sid } from '@tests/fakes/session-id'

const place = { environment: absolutePath('/projekt'), cwd: absolutePath('/projekt') }
const input = { place, provider: 'claude', kind: 'native', holder: 'core' } as const
const OTHER = absolutePath('/anderes')

/** Eine gültige Zeile, wie diese Fassung sie schreibt. */
const line = (id: string, more: object = {}): SessionRecord & Record<string, unknown> => ({
  id: sid(id),
  kind: 'native',
  backend: { provider: 'claude', handles: [sid(id)] },
  place,
  origin: {},
  title: id,
  createdAt: 1,
  updatedAt: 1,
  seq: 1,
  holder: 'core',
  lifecycle: 'ended',
  reason: 'closed',
  activity: 'free',
  source: 'harness',
  fence: 0,
  writer: null,
  observers: [],
  ...more
})

function setup(byEnvironment: Record<string, unknown>, more: Record<string, unknown> = {}, turnProcess?: object) {
  const { appData } = memoryAppData()
  const plain = storedFile(appData, APP_FILES.sessionRegister)
  plain.update(() => ({ format: 1, byEnvironment, ...more }))
  const file = { ...plain, ...(turnProcess && { turnProcess: turnProcess as never }) }
  const open = () => testSessionRegister(file, { error: vi.fn() })
  const content = () => {
    const read = plain.read()
    if (!read.ok) throw new Error(read.reason)
    return asObject(read.value)
  }
  const rows = (root: string = place.environment) => (asObject(content()['byEnvironment'])[root] ?? []) as unknown[]
  return { file: plain, open, content, rows, book: open() }
}

const settle = () => Promise.resolve()

describe('eine Zeile mit unbekannten Feldern', () => {
  it('behält, was die Datei über den Schreiber mehr sagt, solange es derselbe ist', async () => {
    const writer = { fence: 3, by: 'native', host: 'neu' }
    const held = line('gehalten', { lifecycle: 'live', reason: undefined, fence: 3, writer })
    const { book, rows } = setup({ [place.environment]: [held, line('andere')] })
    const writerIn = () => rows().map((row) => asObject(row)['writer'])
    book.change(sid('andere'), { title: 'Umbenannt' })
    await settle()
    expect(writerIn()).toEqual([writer, null])
    book.ownership.reserve(sid('andere'), 'test')
    await settle()
    expect(writerIn()[1]).toEqual({ fence: 1, by: 'test' })
  })

  const future = line('neuer', {
    mode: { kind: 'plan' },
    backend: { provider: 'claude', handles: [sid('neuer')], region: 'eu' },
    place: { ...place, pane: 3 },
    origin: { source: 'app', team: ['a'] }
  })

  it('bleibt nutzbar, und jedes Feld steht nach einer eigenen Änderung noch da', async () => {
    const { book, open, rows } = setup({ [place.environment]: [future] })
    const id = sid('neuer')
    expect(book.get(id)).toMatchObject({ lifecycle: 'ended', title: 'neuer' })
    expect(JSON.stringify(book.snapshot())).not.toMatch(/region|pane|team|mode/)
    book.change(id, { title: 'Umbenannt' })
    expect(book.moved(id, sid('weiter'))).toBe(true)
    book.ownership.reserve(id, 'test')!.release(true)
    await settle()
    expect(rows()).toEqual([
      expect.objectContaining({
        title: 'Umbenannt',
        mode: { kind: 'plan' },
        backend: { provider: 'claude', handles: [id, 'weiter'], region: 'eu' },
        place: { ...place, pane: 3 },
        origin: { source: 'app', team: ['a'] },
        fence: 1
      })
    ])
    expect(open().get(sid('weiter'))?.id).toBe(id)
  })

  it('behält den Stand der Datei, wenn eine neuere Fassung das Feld inzwischen änderte', async () => {
    const { book, file, rows } = setup({ [place.environment]: [future] })
    file.update((current) => ({
      ...asObject(current),
      byEnvironment: { [place.environment]: [{ ...future, mode: { kind: 'bauen' } }] }
    }))
    book.change(sid('neuer'), { title: 'Umbenannt' })
    await settle()
    expect(rows()).toMatchObject([{ title: 'Umbenannt', mode: { kind: 'bauen' } }])
  })
})

/** Je Grund eine Zeile, die diese Fassung nicht lesen kann. */
const UNREAD: [string, Record<string, unknown>][] = [
  ['unbekannter Zustand', line('fremd', { lifecycle: 'paused' })],
  ['unbekannte Art', line('fremd', { kind: 'remote' })],
  ['unbekannte Herkunft', line('fremd', { origin: { source: 'phone' } })],
  ['kaputter Zaun', line('fremd', { fence: -1 })],
  ['Schreiber mit anderem Zaun', line('fremd', { writer: { fence: 3, by: 'x' } })],
  ['Ende ohne Grund', line('fremd', { reason: undefined })],
  ['nur die Kennung', { id: 'fremd' }],
  ['nur die Kennung des Anbieters', { id: 7, backend: { handles: ['fremd'] } }]
]

describe.each(UNREAD)('unlesbare Zeile: %s', (_name, raw) => {
  const id = sid('fremd')

  it('steht nach Änderungen an anderen Zeilen und Ordnern unverändert da', async () => {
    const { book, open, rows } = setup({ [place.environment]: [line('a'), raw], [OTHER]: [raw] })
    book.change(sid('a'), { title: 'Neu' })
    await settle()
    open().start({ ...input, handle: sid('b'), place: { environment: OTHER, cwd: OTHER } })
    await settle()
    expect(rows()).toEqual([expect.objectContaining({ title: 'Neu' }), raw])
    expect(rows(OTHER)).toEqual([expect.objectContaining({ id: 'b' }), raw])
  })

  it('ihre Session gilt als unklar, und niemand bekommt sie, auch nicht nach Meldungen und Bestätigungen', async () => {
    const { book, open, rows } = setup({ [place.environment]: [raw] })
    const check = (next: typeof book) => {
      const ownership = next.ownership
      expect(next.get(id)?.lifecycle).toBe('unclear')
      for (const by of ['native', 'terminal', 'autopilot', 'direct'])
        expect(ownership.reserve(id, by), by).toBeUndefined()
      expect(next.commands.settle(id, confirmedSession())).toBe('storage')
      expect(ownership.request(id, 'owner')).toEqual({ reason: 'session-busy' })
    }
    check(book)
    expect(book.start({ ...input, handle: id }).lifecycle).toBe('unclear')
    book.background(id, place.environment, place.cwd)
    const terminal = book.terminal({
      ...place,
      handle: id,
      provider: 'g',
      kind: 'terminal',
      owner: 'w',
      terminalId: 't'
    })
    terminal.live()
    terminal.end('ended')
    book.finish(id, 'exited')
    for (const status of ['running', 'ended'] as const) {
      const row = { id, cwd: place.cwd, status, archived: false, lastActivity: 9 }
      expect(book.project(place.environment, row)).toEqual({ ...row, status: undefined, unclear: true })
    }
    // Auch der Nachfolger, den der Anbieter nennt, ist dieselbe Session.
    expect(book.moved(id, sid('danach'))).toBe(true)
    expect(book.ownership.reserve(sid('danach'), 'native')).toBeUndefined()
    check(book)
    await settle()
    expect(rows()).toEqual([raw])
    check(open())
  })

  it('geht mit der gelöschten Session, danach ist die Kennung frei', async () => {
    const { book, open, rows } = setup({ [place.environment]: [line('a'), raw] })
    expect(book.forget(id)).toBe(true)
    // Sofort, nicht erst mit der nächsten Sicherung: Danach gilt sie als aufgeräumt.
    expect(rows()).toEqual([line('a')])
    expect(book.forget(sid('a'))).toBe(true)
    await settle()
    expect(rows()).toEqual([])
    expect(book.ownership.reserve(id, 'native')).toBeDefined()
    expect(open().get(id)).toBeUndefined()
  })
})

it('sagt beim Löschen, dass die Zeile noch dasteht, solange die Datei nicht zu lesen ist', () => {
  const { file } = setup({ [place.environment]: [line('a')] })
  const unread = { ...file, read: () => ({ ok: false, reason: 'io' }) as const }
  expect(testSessionRegister(unread, { error: vi.fn() }).forget(sid('a'))).toBe(false)
  expect(testSessionRegister(file, { error: vi.fn() }).forget(sid('a'))).toBe(true)
})

it('eine lesbare Zeile zur selben Session gibt eine unlesbare nicht frei, und beide bleiben stehen', async () => {
  const raw = line('neu', { lifecycle: 'paused', backend: { provider: 'claude', handles: [sid('alt'), sid('neu')] } })
  const { book, rows } = setup({ [place.environment]: [line('alt'), raw] })
  for (const id of ['alt', 'neu']) expect(book.ownership.reserve(sid(id), 'x'), id).toBeUndefined()
  book.start({ ...input, handle: sid('b') })
  await settle()
  expect(rows()).toEqual([line('alt'), expect.objectContaining({ id: 'b' }), raw])
})

it('mehrere unlesbare Zeilen zu einer Session sperren jede Kennung und gehen zusammen', async () => {
  const chain = (id: string, ...ids: string[]) =>
    line(id, { lifecycle: 'paused', fence: 7, backend: { provider: 'claude', handles: ids.map(sid) } })
  const { book, rows } = setup({
    [place.environment]: [chain('a', 'a', 'b'), chain('c', 'c'), chain('d', 'b', 'c', 'd')]
  })
  const ownership = book.ownership
  for (const id of ['a', 'b', 'c', 'd']) expect(ownership.reserve(sid(id), 'x'), id).toBeUndefined()
  expect(book.snapshot().records).toHaveLength(1)
  book.forget(sid('d'))
  await settle()
  expect(rows()).toEqual([])
  expect(ownership.reserve(sid('c'), 'x')?.fence).toBe(8)
})

it('macht eine andere Fassung die Zeile im Lauf unlesbar, endet erst der eigene Schreiber, dann ist sie gesperrt', async () => {
  const { book, file, rows } = setup({ [place.environment]: [line('a')] })
  const id = sid('a')
  const ownership = book.ownership
  const lease = ownership.reserve(id, 'native')!
  await settle()
  const raw = line('a', { lifecycle: 'paused' })
  file.update((current) => ({ ...asObject(current), byEnvironment: { [place.environment]: [raw] } }))
  book.change(id, { title: 'Eigener Titel' })
  await settle()
  expect(rows()).toEqual([raw])
  expect(lease.current()).toBe(true)
  expect(book.get(id)?.writer?.by).toBe('native')
  lease.release(true)
  await settle()
  expect(book.get(id)?.lifecycle).toBe('unclear')
  expect(ownership.reserve(id, 'native')).toBeUndefined()
  expect(rows()).toEqual([raw])
})

it('überlebt das Aufräumen alter Einträge, und die Datei wächst dabei nicht', async () => {
  const raw = line('fremd', { lifecycle: 'paused', updatedAt: 0 })
  const many = Array.from({ length: 520 }, (_, index) =>
    line(`alt-${index}`, { kind: 'terminal', own: false, updatedAt: index + 1 })
  )
  const { open, rows } = setup({ [place.environment]: [raw, ...many] })
  await settle()
  for (let round = 0; round < 3; round++) {
    const next = open()
    next.start({ ...input, handle: sid('immer') })
    await settle()
  }
  expect(rows()).toHaveLength(502)
  expect(rows().filter((row) => asObject(row)['id'] === 'fremd')).toEqual([raw])
})

it('eine Umgebung in unbekannter Form bleibt stehen, solange hier niemand etwas dazu schreibt', async () => {
  const { book, content } = setup({ [OTHER]: { rows: [1] } })
  book.start({ ...input, handle: sid('b') })
  await settle()
  expect(content()['byEnvironment']).toMatchObject({ [OTHER]: { rows: [1] } })
})

it('turnOwners: Unbekanntes und alles zu unlesbaren Zeilen bleibt, Reste ohne Zeile gehen', async () => {
  const single = (id: string, more: object = {}) =>
    line(id, { origin: { singleTurn: 'inbox' }, lifecycle: 'live', reason: undefined, activity: 'running', ...more })
  const host = { pid: 10, startedAt: 50, exited: () => false }
  const { book, content } = setup(
    { [place.environment]: [single('läuft'), single('form'), line('fremd', { lifecycle: 'paused' })] },
    {
      turnOwners: {
        [place.environment]: {
          läuft: 7,
          form: { pid: 8 },
          fremd: 9,
          rest: 11,
          hosts: { a: 1 },
          starts: { läuft: { startedAt: 1, host: 'a' }, fremd: { startedAt: 2 }, rest: { startedAt: 3 } }
        }
      }
    },
    host
  )
  expect(book.get(sid('form'))?.lifecycle).toBe('live')
  book.start({ ...input, handle: sid('eigen'), origin: { singleTurn: 'inbox' } })
  await settle()
  expect(content()['turnOwners']).toEqual({
    [place.environment]: {
      läuft: 7,
      form: { pid: 8 },
      fremd: 9,
      eigen: 10,
      hosts: { a: 1 },
      starts: {
        läuft: { startedAt: 1, host: 'a' },
        fremd: { startedAt: 2 },
        eigen: { startedAt: 50 }
      }
    }
  })
})

it('ein nativer Chat mit unlesbarer Zeile lässt sich weder fortsetzen noch beauftragen; löschen gibt die Zeile frei', async () => {
  const { file, open, rows, book } = setup({})
  const history = nativeAppData()
  const chatsOver = (register: typeof book) =>
    testSessions(
      history,
      fakeNativeProvider('complete'),
      fakeNativeFolders(),
      undefined,
      undefined,
      register.ownership,
      [],
      {
        sessions: createSessionEvents({ sessionRegister: register, sink: undefined, environments: () => [] }),
        sessionRegister: register
      }
    )
  const first = chatsOver(book)
  const opened = await first.open(place.environment)
  if ('reason' in opened) throw new Error(opened.reason)
  const id = opened.value.snapshot.sessionId
  await first.shutdown()
  first.dispose()
  book.shutdown()
  // Die neuere Fassung kennt einen Zustand mehr; danach startet wieder diese.
  const raw = { ...asObject(rows()[0]), lifecycle: 'paused' }
  file.update((current) => ({ ...asObject(current), byEnvironment: { [place.environment]: [raw] } }))
  const next = open()
  const chats = chatsOver(next)
  const found = chats.find(place.environment, id)
  if ('reason' in found) throw new Error(found.reason)
  expect(chats.overview.list(place.environment).sessions).toMatchObject([{ id, unclear: true }])
  for (const window of [undefined, confirmedSession()])
    expect(await found.value.resume(window)).toHaveProperty('reason')
  const options = { profile: 'read-only', effort: null, model: 'm' } as const
  const command = { commandId: 'eins', sessionId: id, prompt: 'Hallo', references: [], options }
  expect(await found.value.start(command)).toHaveProperty('reason')
  expect(next.get(id)?.writer).toBeNull()
  next.shutdown()
  expect(rows()).toEqual([raw])
  // Löschen geht wie immer nach dem Beenden.
  expect(await found.value.close()).toHaveProperty('value')
  expect(chats.deleteHistory(place.environment, id)).toHaveProperty('value')
  await settle()
  expect(rows()).toEqual([])
  chats.dispose()
})

describe('eine Zeit mit Nachkommastellen, wie sie die Änderungszeit einer Datei hat', () => {
  const session = { id: sid('datei'), title: 'Aus der Datei', cwd: place.cwd, status: 'ended', lastActivity: 1234.567 }

  it('macht eine Session der Liste nicht unklar', async () => {
    const { book, open, rows } = setup({})
    const observe = (more: object) => book.project(place.environment, { ...session, ...more } as never)
    observe({})
    await settle()
    expect(rows()).toMatchObject([{ id: session.id, createdAt: 1234 }])
    // Das nächste Speichern liest die eigene Zeile wieder.
    observe({ status: 'running' })
    await settle()
    expect(book.get(session.id)).toMatchObject({ lifecycle: 'live' })
    expect(open().get(session.id)?.lifecycle).not.toBe('unclear')
  })

  it('macht auch eine schon so gespeicherte Zeile nicht unlesbar', () => {
    const { book } = setup({ [place.environment]: [line('alt', { createdAt: 1.5, updatedAt: 2.25 })] })
    expect(book.get(sid('alt'))).toMatchObject({ lifecycle: 'ended', createdAt: 1, updatedAt: 2 })
  })
})

describe('eine eigene Zeile, die diese Fassung nicht lesen könnte', () => {
  async function broken(patch: object) {
    const { file, rows, open } = setup({})
    const error = vi.fn()
    const book = testSessionRegister(file, { error })
    const { id } = book.start({ ...input, handle: sid('kaputt') })
    const reservation = book.ownership.reserve(id, 'test')!
    // `change` nimmt solche Werte nicht an; hier stehen sie für einen Fehler, den niemand vorhersah.
    book.change(id, { createdAt: Number.NaN, ...patch } as never)
    await settle()
    return { id, book, rows, open, error, reservation }
  }

  it('bleibt nach einem Absturz gesperrt, samt Zaun, und steht im Protokoll', async () => {
    const { id, rows, open, error } = await broken({})
    expect(rows()).toMatchObject([{ id, lifecycle: 'unclear', fence: 1, holder: 'core' }])
    expect(error).toHaveBeenCalledWith('sessions.register', expect.stringContaining(id))
    const next = open()
    expect(next.get(id)).toMatchObject({ lifecycle: 'unclear', fence: 1 })
    expect(next.ownership.reserve(id, 'zweiter')).toBeUndefined()
  })

  it('bleibt auch mit einem Ordner gesperrt, den niemand auflösen kann', async () => {
    const { id, rows } = await broken({ place: { ...place, cwd: 'relativ' as never } })
    expect(rows()).toMatchObject([{ id, lifecycle: 'unclear', place: { cwd: place.environment } }])
  })

  it('steht wieder ganz in der Datei, sobald sie lesbar ist', async () => {
    const { id, book, rows } = await broken({})
    book.change(id, { createdAt: 5, title: 'Wieder gut' } as never)
    await settle()
    expect(rows()).toMatchObject([{ id, title: 'Wieder gut', createdAt: 5, writer: { by: 'test' } }])
  })

  it('bleibt beendet, wenn die Session beendet ist', async () => {
    const { id, rows, open } = await broken({ lifecycle: 'ended', reason: 'closed', writer: null })
    expect(rows()).toMatchObject([{ id, lifecycle: 'ended', reason: 'closed' }])
    expect(open().get(id)?.lifecycle).toBe('ended')
  })
})
