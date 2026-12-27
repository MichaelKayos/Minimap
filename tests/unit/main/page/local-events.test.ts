/**
 * Abonnenten im Hauptprozess (architecture/124): ein Ausgang des Sinks für die Haupt-Teile der Kern-Erweiterungen, mit
 * `where`, in der Folge des Sinks, auch wenn ein Handler selbst meldet.
 */
import { describe, expect, it, vi } from 'vitest'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { createEventSink, createEvents } from '@src/main/page/event-sink'
import { localEvents } from '@src/main/page/local-events'
import { absolutePath } from '@src/shared/brands'
import type { CoreEvent } from '@src/shared/contract/events'
import { memoryJournal } from '@tests/fakes/event-journal'
import { sid } from '@tests/fakes/session-id'

describe('localEvents', () => {
  it('meldet ein Handler selbst, bekommen alle das laufende zuerst, dann das neue', () => {
    const local = localEvents(vi.fn())
    const sink = createEventSink({ boot: 'l', now: () => 1, outlets: [local] })
    const order: string[] = []
    local.on('environment.opened', () => {
      order.push('first:opened')
      sink.publish('environment.closed', { environment: absolutePath('/repo') })
    })
    local.on('environment.opened', () => order.push('second:opened'))
    local.on('environment.closed', () => order.push('first:closed'))

    sink.publish('environment.opened', { environment: absolutePath('/repo') })

    expect(order).toEqual(['first:opened', 'second:opened', 'first:closed'])
  })

  it('every bekommt jedes Ereignis nach den Handlern von on, bis zum Abmelden (architecture/129)', () => {
    const local = localEvents(vi.fn())
    const sink = createEventSink({ boot: 'l', now: () => 1, outlets: [local] })
    const order: string[] = []
    local.on('environment.closed', () => order.push('on:closed'))
    const off = local.every((event) => order.push('every:' + event.name + ':' + event.id))
    sink.publish('environment.opened', { environment: absolutePath('/repo') })
    sink.publish('environment.closed', { environment: absolutePath('/repo') })
    off()
    sink.publish('environment.opened', { environment: absolutePath('/repo') })
    expect(order).toEqual(['every:environment.opened:l:1', 'on:closed', 'every:environment.closed:l:2'])
  })

  it('wirft ein Handler, bekommen die übrigen es trotzdem; der Fehler steht im Protokoll', () => {
    const log = vi.fn()
    const local = localEvents(log)
    const sink = createEventSink({ boot: 'l', now: () => 1, outlets: [local] })
    const seen = vi.fn()
    local.on('session.ended', () => {
      throw new Error('kaputt')
    })
    local.on('session.ended', seen)

    sink.publish('session.ended', { sessionId: sid('s1'), kind: 'cli' })

    expect(seen).toHaveBeenCalledTimes(1)
    expect(log).toHaveBeenCalledTimes(1)
  })

  it('createEvents gibt jedes Ereignis auch an die Abonnenten im Hauptprozess, nach dem Journal', () => {
    const journal = memoryJournal()
    const { events, localEvents: local } = createEvents(createConnectionScopes(vi.fn()).scopeOf, vi.fn(), journal)
    const seen: CoreEvent[] = []
    local.on('session.ended', (event) => {
      expect(journal.events.map(({ id }) => id)).toContain(event.id)
      seen.push(event)
    })

    events.publish('session.ended', { sessionId: sid('s1'), kind: 'cli' })

    expect(seen.map(({ name }) => name)).toEqual(['session.ended'])
  })
})
