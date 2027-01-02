/** Der Stand, den das Handy nach dem Senden zeigt (remote-control/504): je Lage ein Wort und, wenn es hängt, der Grund. */
import { describe, expect, it } from 'vitest'
import { ordersOf, type OrderSources } from '@src/main/ipc/plugins/inbox/phone-orders'
import { defaultDeliverySettings, type Delivery } from '@src/shared/agent-inbox/delivery'
import type { AgentWork } from '@src/shared/contract/minimap-agents'
import { message, snapshot, uid } from '@tests/fakes/inbox-snapshot'

const at = Date.parse(message(1).createdAt)
const SHIPPED = 'agent:assistant'

const row = (part: Partial<Delivery>): Delivery => ({
  ...{ id: uid(50), threadId: uid(900), messageId: uid(1), recipient: 'architekt' },
  ...{ status: 'queued', coordinated: true, attempt: 0, updatedAt: at },
  ...part
})

/** Die Unterhaltung, deren letzte Nachricht vom Nutzer an `to` ging. */
function orders(part: Omit<Partial<OrderSources>, 'delivery'> & { delivery?: object } = {}, to = 'agent:architekt') {
  const inbox = snapshot([message(1, { to: ['agent:architekt'] })])
  const { threads } = inbox
  const [thread] = threads
  const sent = { ...thread!, messages: [{ ...thread!.messages[0]!, to: [to] }] }
  const { delivery, ...rest } = part
  return ordersOf(sent, {
    ...{ journal: undefined, shipped: undefined, inbox, nameOf: (address: string) => address, now: at + 1_000 },
    ...rest,
    delivery: {
      ...{ deliveries: [], settings: defaultDeliverySettings, pausedThreads: [], journalAvailable: true },
      ...delivery
    }
  })
}
const paused = { settings: { ...defaultDeliverySettings, paused: true } }

describe('Aufträge am Handy', () => {
  it.each([
    [{ status: 'queued' }, {}, { state: 'queued' }],
    [{ status: 'queued' }, paused, { state: 'queued', why: 'paused' }],
    [{ status: 'queued' }, { pausedThreads: [uid(900)] }, { state: 'queued', why: 'agent-paused' }],
    [{ status: 'queued' }, { pausedAgents: ['architekt'] }, { state: 'queued', why: 'agent-paused' }],
    [{ status: 'awaiting_approval', reason: 'manual' }, {}, { state: 'approval', actions: ['run'] }],
    [{ status: 'awaiting_approval', reason: 'manual' }, paused, { state: 'approval', why: 'paused' }],
    [{ status: 'running' }, {}, { state: 'running', actions: ['stop'] }],
    [{ status: 'blocked', reason: 'unauthorized' }, {}, { state: 'blocked', why: 'rights' }],
    [{ status: 'blocked', reason: 'hour-limit' }, {}, { state: 'blocked', why: 'limit' }],
    [{ status: 'blocked', reason: 'signed-out' }, {}, { state: 'blocked', why: 'account' }],
    [{ status: 'uncertain', reason: 'interrupted' }, {}, { state: 'uncertain', why: 'interrupted' }],
    [{ status: 'canceled', reason: 'unauthorized' }, {}, { state: 'blocked', why: 'rights' }],
    [{ status: 'queued' }, { journalAvailable: false }, { state: 'queued', why: 'journal' }]
  ] as [Partial<Delivery>, object, object][])('Zustellung %o bei %o: %o', (part, state, shown) => {
    expect(orders({ delivery: { deliveries: [row(part)], ...state } })).toMatchObject([shown])
  })

  it('wartet hinter einem Lauf desselben Agenten', () => {
    const other = row({ id: uid(51), threadId: uid(901), status: 'running' })
    expect(orders({ delivery: { deliveries: [row({}), other] } })).toMatchObject([{ state: 'queued', why: 'busy' }])
  })

  it('ein Start am Handy schickt niemanden an den Rechner', () => {
    const waits = row({ status: 'awaiting_approval', reason: 'manual', stuck: true })
    expect(orders({ delivery: { deliveries: [waits] } })[0]).not.toHaveProperty('elsewhere')
  })

  it.each([
    [{}, { state: 'queued' }],
    // Ein Auftrag kann noch folgen: kein Rat, neu zu senden, sonst liefen zwei.
    [{ now: at + 120_000 }, { state: 'queued', why: 'pending' }],
    [{ journal: 'failed' }, { state: 'blocked', why: 'journal' }],
    [{ journal: 'busy' }, { state: 'queued', why: 'locked' }],
    [
      { delivery: paused, now: at + 120_000 },
      { state: 'queued', why: 'paused' }
    ]
  ] as [Parameters<typeof orders>[0], object][])('Nachricht ohne Auftrag bei %o: %o', (part, shown) => {
    expect(orders(part)).toMatchObject([{ id: uid(1), ...shown }])
  })

  it('wartet auf den Start, wenn von selbst kein Auftrag mehr entsteht, außer die Inbox ist angehalten (504)', () => {
    const inbox = snapshot([message(1, { to: ['agent:architekt'], isNew: false })])
    const unheard = [{ messageId: uid(1), recipients: ['architekt'] }]
    expect(orders({ inbox, delivery: { unheard } })).toMatchObject([
      { id: uid(1), state: 'approval', actions: ['run'] }
    ])
    expect(orders({ inbox, delivery: { ...paused, unheard } })).toMatchObject([
      { state: 'queued', why: 'paused', actions: [] }
    ])
    const held = { unheard, pausedAgents: ['architekt'] }
    expect(orders({ inbox, delivery: held })).toMatchObject([{ state: 'queued', why: 'agent-paused', actions: [] }])
    // Was die Zustellung nicht nennt, kann auch niemand starten.
    expect(orders({ inbox })).toMatchObject([{ state: 'queued', actions: [] }])
  })

  it('schweigt über eine Nachricht, die der Nutzer verwarf oder die erledigt ist', () => {
    for (const status of ['canceled', 'completed'] as const)
      expect(orders({ delivery: { deliveries: [row({ status })] } })).toEqual([])
  })

  it.each([
    [{ state: 'running' }, { state: 'running', actions: ['stop'] }],
    [
      { state: 'queued', halted: 'awaiting-start' },
      { state: 'approval', actions: ['run'] }
    ],
    [
      { state: 'queued', halted: 'window-closed' },
      { state: 'queued', why: 'folder-closed', actions: [] }
    ],
    [
      { state: 'queued', halted: 'window-closed', stoppable: true },
      { state: 'queued', why: 'folder-closed', actions: ['cancel'] }
    ],
    [
      { state: 'failed', fault: 'folder-missing' },
      { state: 'failed', why: 'unstarted' }
    ],
    [
      { state: 'queued', halted: 'awaiting-start', stoppable: true },
      { state: 'approval', actions: ['run', 'cancel'] }
    ],
    [
      { state: 'queued', halted: 'inbox-paused' },
      { state: 'queued', why: 'paused' }
    ],
    [
      { state: 'queued', halted: 'delivery-journal-unavailable' },
      { state: 'blocked', why: 'journal' }
    ],
    [
      { state: 'failed', fault: 'timeout' },
      { state: 'failed', why: 'timeout' }
    ]
  ] as [Partial<AgentWork>, object][])('mitgelieferter Agent %o: %o', (work, shown) => {
    const shipped = { status: 'waiting' as const, work: [{ chat: uid(900), message: uid(1), ...work } as AgentWork] }
    expect(orders({ shipped }, SHIPPED)).toMatchObject([{ id: uid(1), ...shown }])
  })
})
