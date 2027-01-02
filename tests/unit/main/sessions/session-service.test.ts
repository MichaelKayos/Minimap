import { attachIdFrom } from '@src/shared/claude/claude-cli'
import { expect, it, vi } from 'vitest'
import { memoryAppData } from '@tests/fakes/app-data'
import { storedFile } from '@src/main/adapters/app-data/call-files'
import { APP_FILES } from '@src/main/ports/app-data'
import { testSessionRegister } from '@tests/fakes/session-service'
import { absolutePath } from '@src/shared/brands'
import { sid } from '@tests/fakes/session-id'

const root = absolutePath('/projekt')
const id = sid('lauf')
const input = {
  handle: id,
  kind: 'native',
  holder: 'core',
  place: { environment: root, cwd: root },
  provider: 'codex'
} as const
const entry = {
  handle: id,
  environment: root,
  cwd: root,
  kind: 'terminal',
  owner: 'window',
  provider: 'codex',
  terminalId: 'pty'
} as const
function setup() {
  const file = storedFile(memoryAppData().appData, APP_FILES.sessionRegister)
  const open = () => testSessionRegister(file, { error: vi.fn() })
  return { file, open, book: open() }
}
const sources = [
  ['user', 'closed'],
  ['provider', 'exited'],
  ['harness', 'failed'],
  ['process', 'stopped']
] as const
for (const [index, weaker] of sources.entries())
  for (const stronger of sources.slice(index + 1)) {
    it(`gewichtet ${stronger[0]} vor ${weaker[0]} in beiden Reihenfolgen`, () => {
      for (const pair of [
        [weaker, stronger],
        [stronger, weaker]
      ]) {
        const { book } = setup()
        const start = book.commands.begin(input)
        if (!('id' in start)) throw new Error(start.reason)
        for (const [source, reason] of pair) start.ended(source, reason)
        expect(book.read.get(id)?.reason).toBe(stronger[1])
      }
    })
  }
it('ignoriert verspätete Prozessmeldungen und eine frühere Abfrage', () => {
  const { book } = setup()
  const first = book.reports.terminal(entry)
  const listed = book.reports.listing()
  first.end('ended')
  first.live()
  expect(book.read.get(id)?.lifecycle).toBe('ended')
  const second = book.reports.terminal({ ...entry, terminalId: 'next' })
  second.live()
  first.end('ended')
  listed(root, { id, cwd: root, lastActivity: 1, archived: false, status: 'ended' })
  expect(book.read.get(id)).toMatchObject({ lifecycle: 'live', backend: { terminalId: 'next' } })
})
it('behält nach Neustart den letzten gesicherten Stand', () => {
  const { book, open } = setup()
  expect(book.commands.begin(input)).toHaveProperty('id')
  book.reports.stopping(id)?.()
  expect(open().read.get(id)?.lifecycle).toBe('unreconciled')
  expect(book.commands.commit()).toEqual({ ok: true })
  expect(open().read.get(id)?.lifecycle).toBe('ended')
})

it('lässt nur einen Start derselben Kennung über zwei Register zu', () => {
  const { book, open } = setup()
  const second = open()
  expect(book.commands.begin(input)).toHaveProperty('id')
  expect(second.commands.begin(input)).toEqual({ reason: 'busy' })
  expect(second.read.get(id)).toBeUndefined()
  expect(open().read.get(id)?.lifecycle).toBe('unreconciled')
})
it('liest nach einem vorübergehenden Lesefehler zuerst die bisherigen Sperren ein', () => {
  const { book, file, open } = setup()
  book.commands.begin(input)
  vi.spyOn(file, 'read').mockReturnValueOnce({ ok: false, reason: 'io' })
  const next = open()
  expect(next.commands.begin({ ...input, handle: sid('neu') })).toHaveProperty('id')
  expect(next.read.get(id)?.lifecycle).toBe('unreconciled')
  expect(next.ownership.reserve(id, 'a')).toBeUndefined()
})
it('verwirft alte Beobachter auch nach dem Löschen', () => {
  const { book } = setup()
  const watch = book.reports.watchNative(id)
  watch.record(input, 'running', false, false)
  const current = book.reports.watchNative(id)
  current.record(input, 'free', false, true)
  watch.record(input, 'ended', false, false)
  expect(book.read.get(id)?.activity).toBe('free')
  book.commands.remove(id)
  current.record(input, 'running', false, false)
  expect(book.read.get(id)).toBeUndefined()
})
it('nimmt nur die Abfrage des aktuellen Starts an', () => {
  const { book } = setup()
  book.reports.background(id, root, root)
  const accept = book.reports.polling()
  book.reports.background(id, root, root)
  expect(accept(id)).toBe(false)
  expect(book.reports.polling()(id)).toBe(true)
})

it('aktualisiert den Titel nach dem Ende ohne einen Neustart vorzutäuschen', () => {
  const { book } = setup()
  book.reports.background(id, root, root)
  book.reports.stopping(id)?.()
  book.reports.listing()(root, { id, cwd: root, lastActivity: 1, archived: false, status: 'running', title: 'Aktuell' })
  expect(book.read.get(id)).toMatchObject({ title: 'Aktuell', lifecycle: 'ended', reason: 'stopped' })
})

const terminal = { place: input.place, provider: 'claude', direct: false, request: 'anfrage' }
function prepare(book: ReturnType<typeof setup>['book'], handle = id, direct = false) {
  const result = book.commands.prepareTerminal({ ...terminal, handle, direct })
  if ('reason' in result) throw Error(result.reason)
  return result
}
it('hält den Start vor dem Aufruf fest und bewahrt die Anfrage ohne Anbieterkennung', () => {
  const { book, open } = setup()
  const start = prepare(book)
  expect(book.get(id)?.lifecycle).toBe('starting')
  const next = open()
  expect(next.get(id)).toMatchObject({ lifecycle: 'unclear', origin: { request: 'anfrage' } })
  expect(next.commands.prepareTerminal({ ...terminal, handle: id })).toEqual({ reason: 'busy' })
  start.accepted()
  start.failed()
  expect(open().get(id)?.lifecycle).toBe('unclear')
})
it('entfernt nur sicher verworfene Befehle', () => {
  const { book, open } = setup()
  prepare(book, id, true).failed()
  expect(open().get(id)).toBeUndefined()
})
it('führt zwei Starts im selben Ordner auch bei früher Liste über ihre Startkennung zusammen', () => {
  const { book, open } = setup()
  const stale = book.reports.polling()
  const first = prepare(book)
  const second = prepare(book, sid('zwei'))
  const handle = sid('anbieter')
  first.accepted('kurz')
  second.accepted('anders')
  const agent = { sessionId: handle, attachId: attachIdFrom('kurz'), cwd: root, pid: 44, startedAt: 111 }
  book.reports.processes([agent], stale)
  expect(book.get(handle)).toBeUndefined()
  book.reports.processes([agent, { ...agent, sessionId: sid('fremd') }])
  expect(book.get(handle)).toBeUndefined()
  book.reports.listed(root, { id: handle, cwd: root, lastActivity: 1, archived: false, status: 'running' })
  book.reports.processes([agent])
  expect(first.confirm(handle)).toBe(true)
  expect(open().get(handle)?.id).toBe(id)
  expect(open().snapshot().records).toHaveLength(2)
  expect(book.get(second.id)?.lifecycle).toBe('starting')
})
it('unterscheidet eine wiedervergebene Prozessnummer vom gestarteten Prozess', () => {
  const { file } = setup()
  const turnProcess = { pid: 12, startedAt: 100, exited: () => false, startOf: vi.fn(() => 'alt') }
  const open = () => testSessionRegister({ ...file, turnProcess }, { error: vi.fn() })
  const book = open()
  prepare(book, id, true)
  book.reports.terminal(entry).live(55)
  expect(file.read()).toMatchObject({
    value: { format: 1, sessionOwners: { [root]: { [id]: 55, starts: { [id]: { stamp: 'alt' } } } } }
  })
  expect(open().get(id)?.lifecycle).toBe('unclear')
  turnProcess.startOf.mockReturnValue('neu')
  expect(open().get(id)?.lifecycle).toBe('ended')
})

it.each(['free', 'needs-you'] as const)('bewahrt den ersten Status %s trotz später Startbestätigung', (activity) => {
  const { book } = setup()
  const start = prepare(book)
  start.accepted('kurz')
  const handle = sid('lang')
  const agent = { sessionId: handle, attachId: attachIdFrom('kurz'), state: activity === 'free' ? 'done' : 'blocked' }
  book.reports.processes([agent], book.reports.polling(), new Map([[handle, { status: activity }]]))
  expect(start.confirm(handle)).toBe(true)
  book.reports.background(handle, root, root)
  expect(book.snapshot().records).toMatchObject([{ id, activity, lifecycle: 'live' }])
})
it('verbindet die direkte PTY mit einer früher gelisteten Anbieterkennung', () => {
  const { book, open } = setup()
  prepare(book, id, true)
  book.reports.terminal(entry).live()
  const handle = sid('direkt')
  book.reports.listed(root, { id: handle, cwd: root, lastActivity: 1, archived: false, status: 'running' })
  book.commands.commit()
  book.reports.discovered(id, handle)
  book.commands.commit()
  expect(open().snapshot().records).toMatchObject([{ id, backend: { handles: [id, handle] } }])
})
it('behandelt eine späte Speicherstörung nicht als sichere Ablehnung', () => {
  const { book, file } = setup()
  const start = prepare(book)
  start.accepted('kurz')
  vi.spyOn(file, 'update').mockReturnValueOnce({ ok: false, reason: 'io' })
  expect(start.confirm(sid('erkannt'))).toBe(true)
  expect(book.get(sid('erkannt'))?.id).toBe(id)
})

it('behält beim parallelen Abgleich und erneutem Stopp den letzten Prozessbeleg', () => {
  const { file } = setup()
  const turnProcess = {
    pid: 12,
    startedAt: 150,
    exited: vi.fn(() => false),
    startOf: vi.fn((): string | undefined => 'eins')
  }
  const saved = { ...file, turnProcess }
  const book = testSessionRegister(saved, { error: vi.fn() })
  book.reports.background(id, root, root)
  book.process(id, 51)
  expect(book.reports.stopping(id)?.()).toBe(false)
  vi.spyOn(saved, 'read').mockReturnValueOnce({ ok: false, reason: 'io' })
  book.reports.unlisted(id)
  expect(book.read.get(id)?.lifecycle).toBe('unclear')
  turnProcess.startOf.mockReturnValue(undefined)
  expect(book.reports.stopping(id)?.()).toBe(false)
  book.reports.unlisted(id)
  expect(book.read.get(id)?.lifecycle).toBe('unclear')
  turnProcess.exited.mockReturnValue(true)
  book.reports.unlisted(id)
  expect(book.read.get(id)?.lifecycle).toBe('ended')
})

it('setzt nur einen unklaren nativen Thread ohne Schreiber nach der Wiederanbindung auf live', () => {
  const { book } = setup()
  const start = book.commands.begin(input)
  if (!('id' in start)) throw Error(start.reason)
  book.reports.recovered(id)
  expect(book.get(id)?.lifecycle).toBe('starting')
  start.uncertain()
  expect(book.get(id)?.reason).toBe('connection-lost')
  book.reports.recovered(id)
  expect(book.get(id)).toMatchObject({ lifecycle: 'live', reason: undefined })
  start.ended('process', 'exited')
  book.reports.recovered(id)
  expect(book.get(id)?.lifecycle).toBe('ended')
})

it('bewahrt bei der Wiederanbindung die Sperre eines aktiven Schreibers', () => {
  const { book } = setup()
  const start = book.commands.begin(input)
  if (!('id' in start)) throw Error(start.reason)
  const lease = book.ownership.reserve(id, 'fenster')
  expect(lease).toBeDefined()
  start.uncertain()
  book.reports.recovered(id)
  expect(book.get(id)?.lifecycle).toBe('unclear')
  lease?.release(true)
  expect(book.get(id)?.lifecycle).toBe('ended')
})

it('ordnet eine mehrdeutige Startkennung auch bei nur einem laufenden Agenten nicht zu', () => {
  const { book } = setup()
  prepare(book).accepted('kurz')
  const agent = { sessionId: sid('anbieter'), attachId: attachIdFrom('kurz'), cwd: root }
  book.reports.processes([agent, { ...agent, sessionId: sid('alt'), state: 'stopped' }])
  expect(book.get(agent.sessionId)).toBeUndefined()
  prepare(book, sid('zwei')).accepted('kurz')
  book.reports.processes([agent])
  expect(book.get(agent.sessionId)).toBeUndefined()
})

it('bindet nur einen gelisteten, nicht beendeten Agenten im passenden Ordner', () => {
  const { book } = setup()
  prepare(book).accepted('kurz')
  const handle = sid('anbieter')
  const agent = { sessionId: handle, attachId: attachIdFrom('kurz'), cwd: root }
  const poll = book.reports.polling()
  book.reports.processes([agent], poll, new Map())
  expect(book.get(handle)).toBeUndefined()
  book.reports.processes([agent], poll, new Map([[handle, { status: 'ended' }]]))
  expect(book.get(handle)).toBeUndefined()
  book.reports.processes([{ ...agent, cwd: absolutePath('/anders') }], poll)
  expect(book.get(handle)).toBeUndefined()
  book.reports.processes([agent], poll)
  expect(book.get(handle)?.id).toBe(id)
})

it('speichert einen späten Prozessbeleg und gibt ihn beim erneuten Prüfen an den Adapter', () => {
  const { file } = setup()
  const startOf = vi.fn(() => 'start:job')
  const turnProcess = { pid: 12, startedAt: 100, exited: () => false, startOf }
  const open = () => testSessionRegister({ ...file, turnProcess }, { error: vi.fn() })
  const book = open()
  prepare(book, id, true)
  const terminal = book.reports.terminal(entry)
  terminal.live()
  terminal.identified(55)
  terminal.identified(56)
  expect(file.read()).toMatchObject({
    value: { format: 1, sessionOwners: { [root]: { [id]: 55, starts: { [id]: { stamp: 'start:job' } } } } }
  })
  expect(open().get(id)?.lifecycle).toBe('unclear')
  expect(startOf).toHaveBeenCalledWith(55, 'start:job')
})
