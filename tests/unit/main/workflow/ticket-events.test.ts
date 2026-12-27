/**
 * `ticket.created`, `ticket.moved` und `ticket.changed` entstehen aus den Ständen des Boards (erweiterungen/20):
 * gleich, wer die Datei schrieb, die App, ein Agent oder ein Editor.
 */
import { absolutePath } from '@src/shared/brands'
import { defaultConfig } from '@src/shared/workflow/config'
import type { Ticket, WorkflowSnapshot } from '@src/shared/workflow/model'
import { describe, expect, it, vi } from 'vitest'
import { createTicketEventSource } from '@src/main/workflow/ticket-events'
import { expectEvent, expectNoEvent, recordingEvents } from '@tests/fakes/event-sink'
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
  return { events, tickets, log, configOf }
}

describe('Ereignisse der Tickets aus dem Stand des Boards', () => {
  it('der erste Stand einer Umgebung meldet nichts', async () => {
    const { tickets, events } = source()
    await tickets.observe(environment, snapshotOf(one()))
    expect(events.names()).toEqual([])
  })

  it('ein neuer Pfad meldet ticket.created, auch wenn ein anderer die Datei schrieb', async () => {
    const { tickets, events } = source()
    await tickets.observe(environment, snapshotOf(one()))
    const neu = one({ path: '.scratch/alpha/issues/02-neu.md' })

    await tickets.observe(environment, snapshotOf(one(), neu))

    expect(events.names()).toEqual(['ticket.created'])
    expectEvent(events, 'ticket.created', { environment, ticket: neu.path })
  })

  it('eine andere Spalte meldet ticket.moved mit beiden Spalten, nicht zusätzlich ticket.changed', async () => {
    const { tickets, events } = source()
    const before = one({ status: 'ready-for-agent' })
    await tickets.observe(environment, snapshotOf(before))

    await tickets.observe(environment, snapshotOf(one({ status: 'ready-for-agent', stage: 'build', hash: 'h2' })))

    expectEvent(events, 'ticket.moved', { environment, ticket: before.path, from: 'ready', to: 'build' })
    expectNoEvent(events, 'ticket.changed')
    expect(events.names()).toEqual(['ticket.moved'])
  })

  it('anderer Inhalt in derselben Spalte meldet ticket.changed', async () => {
    const { tickets, events } = source()
    const before = one()
    await tickets.observe(environment, snapshotOf(before))

    await tickets.observe(environment, snapshotOf(one({ hash: 'h2', comments: 'Kriterium abgehakt' })))

    expect(events.names()).toEqual(['ticket.changed'])
    expectEvent(events, 'ticket.changed', { environment, ticket: before.path })
  })

  it('ein unveränderter Stand, ein entferntes Ticket und ein unlesbarer Stand melden nichts', async () => {
    const { tickets, events } = source()
    await tickets.observe(environment, snapshotOf(one()))

    await tickets.observe(environment, snapshotOf(one()))
    await tickets.observe(environment, { ...snapshotOf(), problem: 'unreadable' })
    await tickets.observe(environment, snapshotOf())

    expect(events.names()).toEqual([])
  })

  it('ein anderer Basisordner beginnt neu, ohne Meldung', async () => {
    const { tickets, events } = source()
    await tickets.observe(environment, snapshotOf(one()))

    await tickets.observe(environment, {
      ...snapshotOf(one(), one({ path: 'tickets/x/issues/09-x.md' })),
      root: 'tickets'
    })

    expect(events.names()).toEqual([])
  })

  it('Umgebungen zählen getrennt; vergessen beginnt neu', async () => {
    const { tickets, events } = source()
    await tickets.observe(environment, snapshotOf())
    await tickets.observe(other, snapshotOf(one()))
    tickets.forget(environment)

    await tickets.observe(environment, snapshotOf(one()))

    expect(events.names()).toEqual([])
  })

  it('zwei Fenster mit demselben Stand melden jede Änderung nur einmal', async () => {
    const { tickets, events } = source()
    await tickets.observe(environment, snapshotOf())
    const neu = snapshotOf(one())

    await Promise.all([tickets.observe(environment, neu), tickets.observe(environment, neu)])

    expect(events.names()).toEqual(['ticket.created'])
    expectEvent(events, 'ticket.created', { environment, ticket: one().path })
  })

  it('kommen die Stände schneller, als die Konfiguration gelesen ist, bleibt die Reihenfolge', async () => {
    let release: () => void = () => {}
    const slow = vi.fn(
      () =>
        new Promise<typeof config>((resolve) => {
          release = () => resolve(config)
        })
    )
    const { tickets, events } = source(slow)
    const first = tickets.observe(environment, snapshotOf())
    const second = tickets.observe(environment, snapshotOf(one()))
    const third = tickets.observe(environment, snapshotOf(one({ hash: 'h2' })))
    // Der erste Stand ist nur der Vergleich: Er liest keine Konfiguration.
    for (let round = 0; round < 2; round++) {
      await vi.waitFor(() => expect(slow).toHaveBeenCalledTimes(round + 1))
      release()
    }
    await Promise.all([first, second, third])

    expect(events.names()).toEqual(['ticket.created', 'ticket.changed'])
  })

  it('scheitert das Lesen der Konfiguration, steht es im Protokoll, und der Stand gilt als gesehen', async () => {
    const failing = vi.fn(async () => config)
    const { tickets, events, log } = source(failing)
    await tickets.observe(environment, snapshotOf())
    failing.mockRejectedValueOnce(new Error('kaputt'))

    await tickets.observe(environment, snapshotOf(one()))
    await tickets.observe(environment, snapshotOf(one()))

    expect(events.names()).toEqual([])
    expect(log.error).toHaveBeenCalledOnce()
  })
})
