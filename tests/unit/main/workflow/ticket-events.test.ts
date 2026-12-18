/**
 * `ticket.created`, `ticket.moved` und `ticket.changed` entstehen aus den Ständen des Boards (erweiterungen/20):
 * gleich, wer die Datei schrieb, die App, ein Agent oder ein Editor.
 */
import { absolutePath } from '@src/shared/brands'
import { defaultConfig } from '@src/shared/workflow/config'
import type { Ticket, WorkflowSnapshot } from '@src/shared/workflow/model'
import { describe, expect, it, vi } from 'vitest'
import { createTicketEventSource } from '@src/main/workflow/ticket-events'
import { recordingEvents } from '@tests/fakes/event-sink'
import { ticket } from '../../builders'

const environment = absolutePath('/env')
const other = absolutePath('/anderes')
const titles = { inbox: 'E', clarify: 'K', ready: 'B', build: 'Ba', verify: 'N', closed: 'G' }
const config = defaultConfig(titles, 'P', 'F', 'B')

const snapshotOf = (...tickets: Ticket[]): WorkflowSnapshot => ({
  root: '.scratch',
  features: [],
  tickets,
  unreadable: []
})
const one = (fields: Parameters<typeof ticket>[0] = {}) => ticket({ hash: 'h1', ...fields })

function source(configOf = vi.fn(async () => config)) {
  const events = recordingEvents()
  const log = { error: vi.fn() }
  const tickets = createTicketEventSource({ events, configOf, log })
  const seen = () => events.events.map(({ name, payload }) => [name, payload])
  return { events, tickets, seen, log, configOf }
}

describe('Ereignisse der Tickets aus dem Stand des Boards', () => {
  it('der erste Stand einer Umgebung meldet nichts', async () => {
    const { tickets, seen } = source()
    await tickets.observe(environment, snapshotOf(one()))
    expect(seen()).toEqual([])
  })

  it('ein neuer Pfad meldet ticket.created, auch wenn ein anderer die Datei schrieb', async () => {
    const { tickets, seen } = source()
    await tickets.observe(environment, snapshotOf(one()))
    const neu = one({ path: '.scratch/alpha/issues/02-neu.md' })

    await tickets.observe(environment, snapshotOf(one(), neu))

    expect(seen()).toEqual([['ticket.created', { environment, ticket: neu.path }]])
  })

  it('eine andere Spalte meldet ticket.moved mit beiden Spalten, nicht zusätzlich ticket.changed', async () => {
    const { tickets, seen } = source()
    const before = one({ status: 'ready-for-agent' })
    await tickets.observe(environment, snapshotOf(before))

    await tickets.observe(environment, snapshotOf(one({ status: 'ready-for-agent', stage: 'build', hash: 'h2' })))

    expect(seen()).toEqual([['ticket.moved', { environment, ticket: before.path, from: 'ready', to: 'build' }]])
  })

  it('anderer Inhalt in derselben Spalte meldet ticket.changed', async () => {
    const { tickets, seen } = source()
    const before = one()
    await tickets.observe(environment, snapshotOf(before))

    await tickets.observe(environment, snapshotOf(one({ hash: 'h2', comments: 'Kriterium abgehakt' })))

    expect(seen()).toEqual([['ticket.changed', { environment, ticket: before.path }]])
  })

  it('ein unveränderter Stand, ein entferntes Ticket und ein unlesbarer Stand melden nichts', async () => {
    const { tickets, seen } = source()
    await tickets.observe(environment, snapshotOf(one()))

    await tickets.observe(environment, snapshotOf(one()))
    await tickets.observe(environment, { ...snapshotOf(), problem: 'unreadable' })
    await tickets.observe(environment, snapshotOf())

    expect(seen()).toEqual([])
  })

  it('ein anderer Basisordner beginnt neu, ohne Meldung', async () => {
    const { tickets, seen } = source()
    await tickets.observe(environment, snapshotOf(one()))

    await tickets.observe(environment, {
      ...snapshotOf(one(), one({ path: 'tickets/x/issues/09-x.md' })),
      root: 'tickets'
    })

    expect(seen()).toEqual([])
  })

  it('Umgebungen zählen getrennt; vergessen beginnt neu', async () => {
    const { tickets, seen } = source()
    await tickets.observe(environment, snapshotOf())
    await tickets.observe(other, snapshotOf(one()))
    tickets.forget(environment)

    await tickets.observe(environment, snapshotOf(one()))

    expect(seen()).toEqual([])
  })

  it('zwei Fenster mit demselben Stand melden jede Änderung nur einmal', async () => {
    const { tickets, seen } = source()
    await tickets.observe(environment, snapshotOf())
    const neu = snapshotOf(one())

    await Promise.all([tickets.observe(environment, neu), tickets.observe(environment, neu)])

    expect(seen()).toEqual([['ticket.created', { environment, ticket: one().path }]])
  })

  it('kommen die Stände schneller, als die Konfiguration gelesen ist, bleibt die Reihenfolge', async () => {
    let release: () => void = () => {}
    const slow = vi.fn(
      () =>
        new Promise<typeof config>((resolve) => {
          release = () => resolve(config)
        })
    )
    const { tickets, seen } = source(slow)
    const first = tickets.observe(environment, snapshotOf())
    const second = tickets.observe(environment, snapshotOf(one()))
    const third = tickets.observe(environment, snapshotOf(one({ hash: 'h2' })))
    // Der erste Stand ist nur der Vergleich: Er liest keine Konfiguration.
    for (let round = 0; round < 2; round++) {
      await vi.waitFor(() => expect(slow).toHaveBeenCalledTimes(round + 1))
      release()
    }
    await Promise.all([first, second, third])

    expect(seen().map(([name]) => name)).toEqual(['ticket.created', 'ticket.changed'])
  })

  it('scheitert das Lesen der Konfiguration, steht es im Protokoll, und der Stand gilt als gesehen', async () => {
    const failing = vi.fn(async () => config)
    const { tickets, seen, log } = source(failing)
    await tickets.observe(environment, snapshotOf())
    failing.mockRejectedValueOnce(new Error('kaputt'))

    await tickets.observe(environment, snapshotOf(one()))
    await tickets.observe(environment, snapshotOf(one()))

    expect(seen()).toEqual([])
    expect(log.error).toHaveBeenCalledOnce()
  })
})
