/**
 * Abos mit Filter `where` im Kern (architecture/124): Der Kern filtert vor dem Versand. Eine Verbindung über Rahmen
 * bekommt nur, was zu einem ihrer Filter passt; ohne Filter alles. Quittung und Gegendruck zählen nur, was hinausging.
 */
import { describe, expect, it, vi } from 'vitest'
import { createEventSink, liveEvents } from '@src/main/page/event-sink'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { absolutePath, eventIdOf } from '@src/shared/brands'
import type { CoreEvent } from '@src/shared/contract/events'
import { fakeConnection } from '@tests/fakes/connection'
import * as v from 'valibot'
import { columnId } from '@src/shared/contract/events/ticket'
import { entry } from '@src/shared/contract/values'

function live(limit?: number) {
  const scopes = createConnectionScopes(vi.fn())
  const subscriptions = liveEvents(scopes.scopeOf, limit)
  const sink = createEventSink({ boot: 'w', now: () => 1, outlets: [subscriptions] })
  const move = (ticket: string, to: string) =>
    sink.publish('ticket.moved', {
      environment: absolutePath('/repo'),
      ticket: v.parse(entry, ticket),
      from: v.parse(columnId, 'build'),
      to: v.parse(columnId, to)
    })
  return { subscriptions, move }
}

const sent = (connection: ReturnType<typeof fakeConnection>) =>
  connection.send.mock.calls.map(([, event]) => (event as CoreEvent<string, { ticket: string; to: string }>).payload)

describe('Abo mit Filter über eine Verbindung über Rahmen', () => {
  it('bekommt nur passende Ereignisse; fremde gehen nicht über die Verbindung', () => {
    const { subscriptions, move } = live()
    const host = fakeConnection('extension-host-1', 'extension-host')
    subscriptions.subscribe(host, ['ticket.moved'], { to: 'verify' })

    move('a.md', 'build')
    move('b.md', 'verify')

    expect(sent(host).map(({ ticket }) => ticket)).toEqual(['b.md'])
  })

  it('mehrere Filter derselben Verbindung gelten zusammen; ein Abo ohne Filter nimmt alles', () => {
    const { subscriptions, move } = live()
    const host = fakeConnection('extension-host-1', 'extension-host')
    subscriptions.subscribe(host, ['ticket.moved'], { to: 'verify' })
    subscriptions.subscribe(host, ['ticket.moved'], { ticket: { prefix: '.scratch/git/' } })

    move('.scratch/git/1.md', 'build')
    move('.scratch/inbox/2.md', 'build')
    move('.scratch/inbox/3.md', 'verify')
    expect(sent(host).map(({ ticket }) => ticket)).toEqual(['.scratch/git/1.md', '.scratch/inbox/3.md'])

    subscriptions.subscribe(host, ['ticket.moved'])
    subscriptions.subscribe(host, ['ticket.moved'], { to: 'verify' })
    move('.scratch/inbox/4.md', 'build')
    expect(sent(host)).toHaveLength(3)
  })

  it('ein Filter engt ein früheres Abo ohne Filter nicht ein', () => {
    const { subscriptions, move } = live()
    const host = fakeConnection('extension-host-1', 'extension-host')
    subscriptions.subscribe(host, ['ticket.moved'])
    subscriptions.subscribe(host, ['ticket.moved'], { to: 'verify' })

    move('a.md', 'build')

    expect(sent(host)).toHaveLength(1)
  })

  it('was der Filter auslässt, belegt keinen Platz in der Warteschlange: kein slow-consumer', () => {
    const { subscriptions, move } = live(2)
    const host = fakeConnection('extension-host-1', 'extension-host')
    subscriptions.subscribe(host, ['ticket.moved'], { to: 'verify' })

    for (const n of [1, 2, 3, 4, 5]) move(`${n}.md`, 'build')
    move('6.md', 'verify')

    expect(host.disconnect).not.toHaveBeenCalled()
    expect(sent(host).map(({ ticket }) => ticket)).toEqual(['6.md'])
  })

  it('Quittung und Gegendruck bleiben: ohne Quittung trennt der Kern beim Überlauf der passenden', () => {
    const { subscriptions, move } = live(1)
    const host = fakeConnection('extension-host-1', 'extension-host')
    subscriptions.subscribe(host, ['ticket.moved'], { to: 'verify' })

    move('1.md', 'verify')
    subscriptions.ack(host, eventIdOf('w', 1))
    move('2.md', 'verify')
    move('3.md', 'verify')

    expect(sent(host).map(({ ticket }) => ticket)).toEqual(['1.md', '2.md'])
    expect(host.disconnect).toHaveBeenCalledWith('slow-consumer')
  })

  it('zu viele verschiedene Filter je Name: dann ohne Filter, die Verbindung filtert selbst', () => {
    const { subscriptions, move } = live()
    const host = fakeConnection('extension-host-1', 'extension-host')
    for (let n = 0; n < 60; n++) subscriptions.subscribe(host, ['ticket.moved'], { ticket: `${n}.md` })

    move('other.md', 'build')

    expect(sent(host)).toHaveLength(1)
  })
})
