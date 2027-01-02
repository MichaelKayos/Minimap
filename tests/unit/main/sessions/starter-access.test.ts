import { expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { starterIds, type StarterId } from '@src/shared/agent-api/caller'
import { AGENT_OPERATIONS } from '@src/shared/agent-api/catalog'
import { pendingTickets } from '@src/main/sessions'
import { starterEntrance } from '@src/main/agent-api/starter-entrance'
import { storedFile } from '@src/main/adapters/app-data/call-files'
import { APP_FILES } from '@src/main/ports/app-data'
import { memoryAppData } from '@tests/fakes/app-data'
import { testSessionRegister } from '@tests/fakes/session-service'
import { sid } from '@tests/fakes/session-id'
const root = absolutePath('/a')
const other = absolutePath('/b')
const access = starterEntrance(AGENT_OPERATIONS)
const start = (starter: StarterId, starterRef = 'ticket') => ({
  kind: 'terminal' as const,
  holder: 'external' as const,
  own: true,
  provider: 'claude',
  place: { environment: root, cwd: root },
  origin: { starter, starterRef }
})
function profile() {
  const file = storedFile(memoryAppData().appData, APP_FILES.sessionRegister)
  return () => testSessionRegister(file, { error: vi.fn() })
}
for (const starter of starterIds) {
  it('schließt den Katalog für ' + starter + ' bis auf die festen Rechte', () => {
    const book = profile()()
    const row = book.start(start(starter))
    for (const op of AGENT_OPERATIONS) {
      const allowed = ['sessions.start', 'sessions.end'].includes(op.id)
      expect(access(starter, op.id, root, row), op.id).toBe(allowed ? 'allowed' : 'no-access')
    }
    expect(access(starter, 'sessions.send', root, row, true)).toBe(starter === 'workflow' ? 'allowed' : 'no-access')
    expect(access(starter, 'sessions.start', root)).toBe('allowed')
    expect(access(starter, 'sessions.end', root)).toBe('no-access')
    expect(access(starter, 'sessions.end', other, row)).toBe('no-access')
    expect(access(starter, 'sessions.unknown', root, row)).toBe('unknown-operation')
    for (const by of starterIds)
      expect(access(by, 'sessions.end', root, row)).toBe(by === starter ? 'allowed' : 'no-access')
    book.shutdown()
  })
  it('merkt die Übernahme auch nach einem Neustart für ' + starter, () => {
    const open = profile()
    const book = open()
    const prepared = book.commands.prepareTerminal({
      direct: false,
      provider: 'claude',
      place: { environment: root, cwd: root },
      starter: { starter, starterRef: 'bezug' }
    })
    if ('reason' in prepared) throw Error(prepared.reason)
    const id = sid('chat')
    expect(prepared.confirm(id)).toBe(true)
    expect(book.commands.permits(starter, 'sessions.end', id)).toBe(true)
    book.commands.userWritten(id)
    expect(book.commands.permits(starter, 'sessions.end', id)).toBe(false)
    book.shutdown()
    const next = open()
    expect(next.read.get(id)?.origin).toMatchObject({ starter, starterRef: 'bezug', userWritten: true })
    expect(next.commands.permits(starter, 'sessions.start', id)).toBe(false)
    expect(next.commands.permits(starter, 'sessions.end', id)).toBe(false)
    next.shutdown()
  })
}
it('wiederholt nach einem Absturz nur den unklaren Auftrag nicht', () => {
  const open = profile()
  const book = open()
  expect(book.commands.begin(start('autopilot', 'eins'))).toHaveProperty('id')
  const next = open()
  expect(pendingTickets(next.read.snapshot().records, root)).toEqual([{ ticket: 'eins', id: expect.any(String) }])
  expect(pendingTickets(next.read.snapshot().records, other)).toEqual([])
  expect(next.commands.begin(start('autopilot', 'eins'))).toEqual({ reason: 'busy' })
  for (const ticket of ['zwei', 'drei']) expect(next.commands.begin(start('autopilot', ticket))).toHaveProperty('id')
  next.shutdown()
  book.shutdown()
})

it('liest vor dem automatischen Stopp auch Eingaben aus dem zweiten Kern', () => {
  const open = profile()
  const book = open()
  const prepared = book.commands.prepareTerminal({
    direct: false,
    provider: 'claude',
    place: { environment: root, cwd: root },
    starter: { starter: 'autopilot', starterRef: 'auftrag' }
  })
  if ('reason' in prepared) throw Error(prepared.reason)
  const id = sid('chat')
  expect(prepared.confirm(id)).toBe(true)
  expect(book.commands.permits('autopilot', 'sessions.end', id)).toBe(true)
  const window = open()
  window.commands.userWritten(id)
  expect(book.commands.permits('autopilot', 'sessions.end', id)).toBe(false)
  window.shutdown()
  book.shutdown()
})

it('reserviert beim gleichzeitigen Start in zwei Kernen Ticket und Arbeitsordner genau einmal', () => {
  const open = profile()
  const first = open()
  const second = open()
  const input = { ...start('autopilot'), place: { environment: root, cwd: other } }
  expect(first.commands.begin(input)).toHaveProperty('id')
  expect(second.commands.begin(start('autopilot'))).toEqual({ reason: 'busy' })
  expect(second.commands.begin({ ...start('autopilot', 'zwei'), place: input.place })).toEqual({ reason: 'busy' })
  expect(second.commands.begin(start('autopilot', 'drei'))).toHaveProperty('id')
  first.shutdown()
  second.shutdown()
})

it('erteilt dem Autopiloten nach dem Update keine Rechte an einer Session ohne belegten Starter', () => {
  const open = profile()
  const before = open()
  const row = before.start({ ...start('autopilot'), origin: {} })
  before.shutdown()
  const after = open()
  expect(after.read.get(row.id)?.origin.starter).toBeUndefined()
  expect(after.read.get(row.id)).toBeDefined()
  expect(after.commands.permits('autopilot', 'sessions.end', row.id)).toBe(false)
  expect(after.commands.permits('autopilot', 'sessions.start', row.id)).toBe(false)
  after.shutdown()
})

it('lässt die Anbieterliste auch nach einem frühen Inbox-Start den Autopiloten bestätigen', () => {
  const open = profile()
  const book = open()
  const prepared = book.commands.prepareTerminal({
    direct: false,
    provider: 'claude',
    place: { environment: root, cwd: root },
    starter: { starter: 'autopilot', starterRef: 'ticket' }
  })
  if ('reason' in prepared) throw Error(prepared.reason)
  const id = sid('weiter')
  expect(prepared.confirm(id)).toBe(true)
  book.shutdown()
  const next = open()
  expect(next.commands.begin(start('inbox'))).toHaveProperty('id')
  expect(next.commands.permits('autopilot', 'sessions.end', id)).toBe(false)
  expect(next.commands.begin(start('autopilot'))).toEqual({ reason: 'busy' })
  const listed = next.reports.listed(root, { id, cwd: root, status: 'running', lastActivity: 1, archived: false })
  expect(listed.status).toBe('running')
  expect(next.read.get(id)?.lifecycle).toBe('live')
  expect(next.commands.permits('autopilot', 'sessions.end', id)).toBe(true)
  next.shutdown()
})

it('liest für bereits beendete eigene Hintergrund-Sessions das Register nicht erneut', () => {
  const file = storedFile(memoryAppData().appData, APP_FILES.sessionRegister)
  const book = testSessionRegister(file, { error: vi.fn() })
  const rows = Array.from({ length: 50 }, (_, i) => {
    const id = sid('ende-' + i)
    book.background(id, root, root)
    book.finish(id, 'exited')
    return { id, cwd: root, status: 'ended' as const, lastActivity: 1, archived: false }
  })
  book.shutdown()
  const next = testSessionRegister(file, { error: vi.fn() })
  const read = vi.spyOn(file, 'read')
  for (const row of rows) expect(next.reports.listed(root, row).status).toBe('ended')
  expect(read).not.toHaveBeenCalled()
  next.shutdown()
})

it('unterscheidet nach einem frühen Workflow-Start den eigenen Hintergrundlauf vom nie bestätigten Start', () => {
  const open = profile()
  const book = open()
  const id = sid('manuell')
  book.background(id, root, root)
  const pending = book.commands.begin(start('autopilot'))
  if ('reason' in pending) throw Error(pending.reason)
  book.shutdown()
  const next = open()
  expect(next.commands.begin(start('workflow'))).toHaveProperty('id')
  const listing = { cwd: root, status: 'running' as const, lastActivity: 1, archived: false }
  expect(next.reports.listed(root, { ...listing, id }).status).toBe('running')
  expect(next.read.get(id)?.lifecycle).toBe('live')
  expect(next.read.get(id)?.origin.starter).toBeUndefined()
  expect(next.commands.permits('autopilot', 'sessions.end', id)).toBe(false)
  expect(next.commands.permits('autopilot', 'sessions.start', id)).toBe(false)
  expect(next.reports.listed(root, { ...listing, id: pending.id }).unclear).toBe(true)
  expect(next.commands.permits('autopilot', 'sessions.end', pending.id)).toBe(false)
  next.shutdown()
})
