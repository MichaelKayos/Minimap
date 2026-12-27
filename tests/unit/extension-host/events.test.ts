/**
 * Ereignisse im Erweiterungs-Host mit `where` und `once` (architecture/124): eine Verbindung für alle Haupt-Teile, je
 * Name und Filter eine Anmeldung beim Kern, jeder Handler bekommt nur Passendes und jedes Ereignis einmal.
 */
import { describe, expect, it, vi } from 'vitest'
import { hostEvents } from '@src/extension-host/events'
import { eventIdOf } from '@src/shared/brands'
import { contract } from '@src/shared/contract'
import { createApi } from '@src/shared/contract/client'
import { createFakeTransport } from '@tests/support/fake-transport'

function connected() {
  const fake = createFakeTransport()
  const subscribed = vi.fn((_input: unknown) => ({ refused: [] }))
  fake.answer(contract.events.subscribe, subscribed as never)
  return { fake, subscribed, events: hostEvents(createApi(fake.transport).events) }
}

const moved = (id: number, ticket: string, to: string) => ({
  name: 'ticket.moved',
  id: `b:${id}`,
  at: 1,
  payload: { environment: '/repo', ticket, from: 'build', to }
})

describe('hostEvents mit where', () => {
  it('fragt nach Transportfehler beim nächsten gleichen Filter erneut und löst beide Handler', async () => {
    const { fake, events } = connected()
    const ask = vi.fn(async () => ({ refused: [] }))
    ask.mockRejectedValueOnce(new Error('offline'))
    fake.answer(contract.events.subscribe, ask)
    const receive = vi.fn()
    const filter = { where: { to: 'verify' } }
    const off = events.on('ticket.moved', receive, filter)
    await new Promise((resolve) => setTimeout(resolve, 0))
    const second = events.on('ticket.moved', receive, filter)
    const third = events.on('ticket.moved', receive, filter)
    expect(ask).toHaveBeenCalledTimes(2)
    third()
    fake.emitChannel('ticket.moved', moved(2, 'a.md', 'verify'))
    off()
    second()
    fake.emitChannel('ticket.moved', moved(3, 'a.md', 'verify'))
    expect(receive).toHaveBeenCalledTimes(2)
    events.on('ticket.moved', receive, filter)
    off()
    fake.emitChannel('ticket.moved', moved(4, 'a.md', 'verify'))
    expect(receive).toHaveBeenCalledTimes(3)
  })

  it('hört nach not-running weiter, während ein falscher Filter auch beim Nachlesen nichts liefert', async () => {
    const { fake, events } = connected()
    fake.answer(contract.events.subscribe, () => ({ refused: [{ name: 'ticket.moved', reason: 'not-running' }] }))
    const receive = vi.fn()
    const other = vi.fn()
    events.on('ticket.moved', receive)
    events.on('ticket.moved', other, { where: { to: 'fehlend' } })
    await new Promise((resolve) => setTimeout(resolve, 0))
    fake.emitChannel('ticket.moved', moved(1, 'a.md', 'verify'))
    fake.answerChannel('events.since', () => ({ events: [moved(2, 'a.md', 'verify')], more: false }))
    await events.catchUp(eventIdOf('b', 1))
    expect(receive).toHaveBeenCalledTimes(2)
    expect(other).not.toHaveBeenCalled()
  })

  it('gibt einem unzulässigen Präfix auf einer Auswahl auch über das ungefilterte Abo keinen Treffer', () => {
    const { fake, events } = connected()
    const receive = vi.fn()
    const invalid = vi.fn()
    events.on('session.status-changed', receive)
    // @ts-expect-error Eine JavaScript-Erweiterung kann trotz der Auswahl ein Präfix schicken.
    events.on('session.status-changed', invalid, { where: { status: { prefix: 'r' } } })
    fake.emitChannel('session.status-changed', {
      name: 'session.status-changed',
      id: 'b:1',
      at: 1,
      payload: { sessionId: 's1', kind: 'cli', status: 'running' }
    })
    expect(receive).toHaveBeenCalledTimes(1)
    expect(invalid).not.toHaveBeenCalled()
  })

  it('liefert zwei Journalseiten und den parallelen Eingang einmal in Folge, Abmeldung wirkt sofort', async () => {
    const { fake, events } = connected()
    const seen: string[] = []
    const first: string[] = []
    events.on('ticket.moved', ({ id }) => seen.push(id))
    const stop = events.on('ticket.moved', ({ id }) => {
      first.push(id)
      stop()
    })
    const at = (i: number) => moved(i, 'a.md', 'verify')
    let page = 0
    fake.answerChannel('events.since', () =>
      ++page === 1 ? { events: [at(2)], more: true } : { events: [at(3)], more: false }
    )
    const reading = events.catchUp(eventIdOf('b', 1))
    fake.emitChannel('ticket.moved', at(3))
    fake.emitChannel('ticket.moved', at(4))
    await reading
    fake.emitChannel('ticket.moved', at(5))
    expect(page).toBe(2)
    expect(seen).toEqual(['b:2', 'b:3', 'b:4', 'b:5'])
    expect(first).toEqual(['b:2'])
  })

  it('gibt auch bei leerem Journal das einzige live empfangene Ereignis weiter', async () => {
    const { fake, events } = connected()
    const seen: string[] = []
    events.on('ticket.moved', ({ id }) => seen.push(id))
    fake.answer(contract.events.since, () => ({ events: [], more: false }))
    const pending = events.catchUp(eventIdOf('b', 1))
    fake.emitChannel('ticket.moved', moved(2, 'a.md', 'verify'))
    await pending
    expect(seen).toEqual(['b:2'])
  })

  it('verbindet Nachlesen und Live-Folge je Filter einmal und leert den Puffer auch bei expired', async () => {
    const { fake, events } = connected()
    const all: string[] = []
    const verify: string[] = []
    events.on('ticket.moved', ({ id }) => all.push(id))
    events.on('ticket.moved', ({ id }) => verify.push(id), { where: { to: 'verify' } })
    const send = (i: number) => fake.emitChannel('ticket.moved', moved(i, 'a.md', 'verify'))
    fake.answerChannel('events.since', () => ({ events: [moved(2, 'a.md', 'verify')], more: false }))
    const first = events.catchUp(eventIdOf('b', 1))
    send(2)
    send(3)
    await first
    fake.answer(contract.events.since, () => ({ reason: 'expired' }))
    const second = events.catchUp(eventIdOf('b', 3))
    send(4)
    await expect(second).resolves.toEqual({ reason: 'expired' })
    send(5)
    expect(all).toEqual(['b:2', 'b:3', 'b:4', 'b:5'])
    expect(verify).toEqual(all)
  })

  it('meldet je Filter beim Kern an und gibt jedem Handler nur Passendes, jedes Ereignis einmal', () => {
    const { fake, subscribed, events } = connected()
    const verify = vi.fn()
    const git = vi.fn()
    const all = vi.fn()

    events.on('ticket.moved', verify, { where: { to: 'verify' } })
    events.on('ticket.moved', git, { where: { ticket: { prefix: '.scratch/git/' } } })
    events.on('ticket.moved', all)
    fake.emitChannel('ticket.moved', moved(1, '.scratch/git/1.md', 'verify'))
    fake.emitChannel('ticket.moved', moved(2, '.scratch/inbox/2.md', 'build'))

    expect(subscribed).toHaveBeenCalledTimes(3)
    expect(verify.mock.calls.map(([event]) => event.id)).toEqual(['b:1'])
    expect(git.mock.calls.map(([event]) => event.id)).toEqual(['b:1'])
    expect(all.mock.calls.map(([event]) => event.id)).toEqual(['b:1', 'b:2'])
  })

  it('once ruft einmal und meldet sich ab', () => {
    const { fake, events } = connected()
    const handler = vi.fn()

    events.once('ticket.moved', handler, { where: { to: 'verify' } })
    fake.emitChannel('ticket.moved', moved(1, 'a.md', 'build'))
    fake.emitChannel('ticket.moved', moved(2, 'b.md', 'verify'))
    fake.emitChannel('ticket.moved', moved(3, 'c.md', 'verify'))

    expect(handler.mock.calls.map(([event]) => event.id)).toEqual(['b:2'])
  })

  it('derselbe Handler zweimal angemeldet: zwei Abmeldungen, je eine wirkt für sich', () => {
    const { fake, events } = connected()
    const handler = vi.fn()

    const first = events.on('ticket.moved', handler)
    events.on('ticket.moved', handler)
    first()
    fake.emitChannel('ticket.moved', moved(1, 'a.md', 'build'))

    expect(handler).toHaveBeenCalledTimes(1)
  })
})
