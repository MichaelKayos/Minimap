import { jsonSettings } from '@src/main/adapters/app-data/settings'
/**
 * `inbox.message-received` und `inbox.message-answered` (architecture/127): aus den Ständen des Lesemodells, über
 * den Schalter der Liste und den Ersatz des Sinks. Der Haupt-Teil der Inbox reicht ihre Stände je offenem Ordner an
 * `createInboxEvents` (`environmentOpened`); hier steht für das Lesemodell ein Ersatz, der Stände von Hand meldet.
 */
import { describe, expect, it, vi } from 'vitest'
import { createPluginContributions } from '@src/main/ipc/plugins/contributions'
import { defineMainPlugin } from '@src/main/ipc/plugins/define'
import { createCapabilities } from '@src/main/ipc/plugins/capabilities'
import { inboxMessageDelivery } from '@src/main/ipc/plugins/inbox'
import { createInboxEvents } from '@src/main/ipc/plugins/inbox/events'
import { switchMainPlugins } from '@src/main/ipc/plugins/switch'
import { createSettings } from '@src/main/settings'
import type { InboxMessage, InboxSnapshot } from '@src/shared/agent-inbox/model'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { inboxPlugin } from '@src/shared/plugins/inbox'
import { fakeAppData } from '@tests/fakes/app-data'
import { expectEvent, expectNoEvent, recordingEvents } from '@tests/fakes/event-sink'
import { message, snapshot, uid } from '@tests/fakes/inbox-snapshot'
import { routeHarness } from '@tests/support/route-harness'

const root = absolutePath('/projekte/demo')

/** Der Haupt-Teil mit dem Ersatz des Lesemodells: Was `show` meldet, geht wie in `provideInbox` an die Ereignisse. */
function setUp() {
  let resolve = () => {}
  const delivered = { promise: new Promise<void>((done) => (resolve = done)), resolve: () => resolve() }
  const listeners = new Set<(root: AbsolutePath, snapshot: InboxSnapshot) => void>()
  // Die Zustellung wie in der Inbox (`inboxMessageDelivery`): Das Gespräch ist erst bekannt, wenn der Test sie beendet.
  const writer = {
    create: vi.fn(async () => {
      await delivered.promise
      return { id: uid(900) }
    })
  }
  const part = defineMainPlugin(inboxPlugin, {
    provides: (context): ReturnType<typeof createInboxEvents> => createInboxEvents(context),
    routes: () => ({
      inbox: { dispose() {} },
      inboxAccess: { dispose() {} },
      inboxArtifacts: { dispose() {} },
      inboxExchange: { dispose() {} },
      inboxJobs: { dispose() {} }
    }),
    contributes: {
      environmentOpened({ provided }, opened) {
        const listener = (at: AbsolutePath, state: InboxSnapshot) => at === opened && provided.receive(at, state)
        listeners.add(listener)
        return { dispose: () => void listeners.delete(listener) }
      }
    },
    capabilities: {
      'message-delivery': ({ provided }) => inboxMessageDelivery(writer as never, provided.workflowDelivery),
      // Die Gespräche der Prüfung und das Handy braucht dieser Test nicht.
      'review-threads': () => ({}) as never,
      'inbox-chats': () => ({}) as never,
      'agent-profiles': () => ({}) as never
    }
  })
  const log = { error: vi.fn(), info: vi.fn() }
  const events = recordingEvents()
  const settings = createSettings({ store: jsonSettings(fakeAppData()), broadcast: vi.fn(), log })
  const contributions = createPluginContributions(log)
  const capabilities = createCapabilities(() => ['inbox'])
  routeHarness((router) =>
    switchMainPlugins([part], router, {}, log, { settings, events, contributions, capabilities })
  )
  contributions.environmentOpened(root)
  const show = (...messages: InboxMessage[]) => {
    for (const listener of listeners) listener(root, snapshot(messages))
  }
  return { events, settings, capabilities, show, delivered }
}

const old = (number: number, patch: Partial<InboxMessage> = {}) => message(number, { isNew: false, ...patch })
const question = message(1, { from: 'agent:architekt', to: ['human:owner'], kind: 'question' })
const answer = (number: number, patch: Partial<InboxMessage> = {}) =>
  message(number, {
    from: 'human:owner',
    to: ['agent:architekt'],
    kind: 'response',
    replyTo: uid(1),
    correlationId: uid(1),
    ...patch
  })

describe('Ereignisse der Inbox (architecture/127)', () => {
  it('eine neue Nachricht kommt einmal, mit Umgebung, Kennung und Absender; was schon da war, nicht', () => {
    const { events, show } = setUp()
    show(old(1), old(2))
    expect(events.events).toEqual([])
    show(old(1), old(2), message(3, { from: 'agent:tester' }))
    show(old(1), old(2), message(3, { from: 'agent:tester' }), message(4))
    expectEvent(events, 'inbox.message-received', { environment: root, message: uid(3), from: 'agent' })
    expectEvent(events, 'inbox.message-received', { message: uid(4), from: 'human' })
    expect(events.names()).toEqual(['inbox.message-received', 'inbox.message-received'])
  })

  it('archivierte Verläufe zählen nicht', () => {
    const { events, show } = setUp()
    show(message(5, { archivedHistory: true }))
    expectNoEvent(events, 'inbox.message-received')
  })

  it('eine Frage ist beantwortet, sobald ihre verknüpfte Antwort an den Fragenden erscheint', () => {
    const { events, show } = setUp()
    show({ ...question, isNew: false })
    show({ ...question, isNew: false }, answer(2))
    expectEvent(events, 'inbox.message-answered', { environment: root, message: uid(1) })
    show({ ...question, isNew: false }, answer(2), answer(3))
    expect(events.names().filter((name) => name === 'inbox.message-answered')).toHaveLength(1)
  })

  it('Weiterleiten, Verwerfen, eine fremde Kette oder eine Antwort an andere sind keine Antwort', () => {
    const { events, show } = setUp()
    show(
      { ...question, isNew: false },
      answer(2, { kind: 'question', questionAction: 'forward', to: ['agent:tester'] }),
      answer(3, { kind: 'status', questionAction: 'dismiss' }),
      answer(4, { correlationId: uid(99) }),
      answer(5, { to: ['agent:tester'] })
    )
    expectNoEvent(events, 'inbox.message-answered')
  })

  it('die erste Nachricht eines Gesprächs aus der Zustellung eines Workflows kommt vom Workflow', async () => {
    const { events, capabilities, show, delivered } = setUp()
    const delivery = capabilities
      .get('message-delivery')
      ?.deliver({ environment: root, text: 'Bitte prüfen', target: 'agent:architekt' })
    // Der Stand mit dem Gespräch kommt, bevor die Zustellung seine Kennung kennt: Die erste Nachricht wartet.
    const opener = message(900, { threadId: uid(900), from: 'human:owner' })
    const reply = message(901, { threadId: uid(900), replyTo: uid(900), correlationId: uid(900) })
    show(opener, reply)
    expect(events.names()).toEqual(['inbox.message-received'])
    expectEvent(events, 'inbox.message-received', { message: uid(901), from: 'human' })
    delivered.resolve()
    await delivery
    expectEvent(events, 'inbox.message-received', { message: uid(900), from: 'workflow' })
    expect(events.names()).toHaveLength(2)
  })

  it('eine Nachricht von dir ohne Zustellung kommt sofort, als human', () => {
    const { events, show } = setUp()
    show(message(910, { threadId: uid(910) }))
    expectEvent(events, 'inbox.message-received', { message: uid(910), from: 'human' })
  })

  it('abgeschaltet meldet sie nichts, wieder eingeschaltet die nächste neue Nachricht', () => {
    const { events, settings, show } = setUp()
    settings.set('pluginSwitches', { inbox: 'off' })
    show(message(6))
    expect(events.events).toEqual([])
    settings.set('pluginSwitches', {})
    show(old(6), message(7))
    expect(events.names()).toEqual(['inbox.message-received'])
    expectEvent(events, 'inbox.message-received', { message: uid(7) })
  })
})
