/**
 * Die Verwendung im Eventkatalog (agenten-zugriff/79, K3) gegen die echten Prüfungen, über jedes Ereignis: der Strom
 * (`events.subscribe`), das Wecken des eigenen Chats (`chat.subscribe`) und der Vorschlag eines Autopiloten
 * (`autopilots.propose`). Sehen ist nicht abonnieren.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAgentApiGate, type AgentApiGate, type StreamElement } from '@src/main/agent-api'
import { eventHandlers } from '@src/main/agent-api/events/handlers'
import { describeEvent, listEvents, type EventSources } from '@src/shared/contract/events/catalog'
import { AGENT_OPERATIONS } from '@src/shared/agent-api/catalog'
import type { HeldCaller } from '@src/shared/agent-api/caller'
import type { OperationCatalog } from '@src/shared/agent-api/define-operation'
import { autopilotPropose } from '@src/shared/agent-api/operations/propose-an-autopilot'
import { chatSubscribe } from '@src/shared/agent-api/operations/wake-your-own-chat'
import { eventsSubscribe } from '@src/shared/agent-api/operations/follow-what-happens'
import { EVENT_USES, eventsDescribe, eventsList } from '@src/shared/agent-api/operations/look-up-events'
import { sinkWithFeed } from '@tests/fakes/event-feed'
import { sid } from '@tests/fakes/session-id'
import { agentId, codex, U } from '@tests/support/agent-api-example'
import { ownEventsManifest } from '@tests/support/own-events-manifest'
import { wokenChat } from '../remote-control/woken-chat'
import { proposalHarness } from './autopilot-proposals/harness'

const sources: EventSources = { accepts: () => true, manifests: [ownEventsManifest('zaehler')], uses: EVENT_USES }
const names = listEvents(sources).groups.flatMap(({ areas }) =>
  areas.flatMap(({ events }) => events.map(({ name }) => name))
)
const described = (name: string) => describeEvent(sources, name)!
/** Ein Filter aus dem Beispiel: Manche Ereignisse verlangen Branch oder Nummer. */
const filterOf = (name: string) => {
  const { fields, example } = described(name)
  return Object.fromEntries(fields.flatMap(({ name: field }) => (field in example ? [[field, example[field]]] : [])))
}

describe('Verwendung und echte Prüfung stimmen überein', () => {
  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => void vi.useRealTimers())

  it('wake: chat.subscribe nimmt genau diese an', async () => {
    const feed = { every: () => () => {}, since: async () => ({ events: [], more: false }), accepts: () => true }
    const { agent, mine, subscribe, subscribed } = await wokenChat({ events: feed })
    await subscribed({ event: 'ticket.moved' })
    for (const name of names) {
      agent.unsubscribe(mine)
      const { requires, use } = described(name)
      // Ohne Filter geht es genau dann nicht, wenn `requires` einen verlangt; die Absage nennt dieselben Felder.
      const bare = await subscribe({ event: name })
      if (use.includes('wake'))
        expect(bare, name).toEqual(
          requires?.wake ? { reason: `needs-${requires.wake.join('-or-')}` } : { value: expect.anything() }
        )
      agent.unsubscribe(mine)
      const answer = await subscribe({ event: name, where: filterOf(name) })
      if (described(name).use.includes('wake')) expect(answer, name).toHaveProperty('value')
      else expect(answer, name).toEqual({ reason: 'unknown-event' })
    }
  })

  it('autopilot: autopilots.propose nimmt genau diese an', async () => {
    const all = proposalHarness()
    for (const name of names) {
      const { requires, use } = described(name)
      const bare = await all.propose({ name: 'Probe', template: 'pruefen', trigger: { event: name } })
      if (use.includes('autopilot') && requires?.autopilot)
        expect(bare, name).toMatchObject({ reason: 'invalid-filter' })
      else if (use.includes('autopilot')) {
        expect(bare, name).toMatchObject({ ok: true })
        const { value } = bare as unknown as { value: { proposal: string } }
        await all.answer('autopilots.withdraw', { proposal: value.proposal })
      }
      const trigger = { event: name, where: filterOf(name) }
      const answer = await all.propose({ name: 'Probe', template: 'pruefen', trigger })
      if (described(name).use.includes('autopilot')) {
        expect(answer, name).toMatchObject({ ok: true })
        const { value } = answer as unknown as { value: { proposal: string } }
        await all.answer('autopilots.withdraw', { proposal: value.proposal })
      } else expect(answer, name).toMatchObject({ reason: 'unknown-event' })
    }
  })
})

describe('events.* am Tor', () => {
  function world(available: () => OperationCatalog = () => AGENT_OPERATIONS) {
    const counter = ownEventsManifest('zaehler')
    const events = sinkWithFeed({ manifests: (environment) => (environment === U ? [counter] : []) })
    const verdict = () => ({ ok: true, level: 'see' }) as const
    const gate: AgentApiGate = createAgentApiGate({
      operations: [eventsSubscribe, eventsList, eventsDescribe],
      handlers: eventHandlers({ events: events.feed, catalog: { available } }),
      access: { check: verdict, peek: verdict, onChange: () => ({ dispose: () => {} }) }
    })
    const subscribe = (input: object) => gate.subscribe({ operation: 'events.subscribe', caller: codex, input })
    const answer = (operation: string, input: object, environment = U, caller: HeldCaller = codex) =>
      gate.answer({ operation, caller: { ...caller, environment }, input })
    return { ...events, subscribe, answer }
  }

  it('subscribe: events.subscribe nimmt genau diese an', async () => {
    const { subscribe } = world()
    for (const name of names) {
      const stream = await subscribe({ names: [name] })
      const refused = 'reason' in stream ? stream.reason : undefined
      expect(refused, name).toBe(described(name).use.includes('subscribe') ? undefined : 'invalid-input')
    }
  })

  it('`note` steht genau an den Ereignissen, die events.subscribe annimmt und nie liefert', async () => {
    const silent: string[] = []
    for (const name of names.filter((one) => described(one).use.includes('subscribe'))) {
      const { publish, subscribe } = world()
      const stream = await subscribe({})
      if ('reason' in stream) throw new Error(stream.reason)
      const elements = stream[Symbol.asyncIterator]()
      await elements.next()
      // Nur, wo die Nutzlast den Ordner kennt: Sonst trüge das Beispiel ein Feld, das es nicht gibt.
      const { payload, example } = described(name)
      const placed = 'environment' in (payload['properties'] as object)
      publish(name, { ...example, ...(placed && { environment: U }) })
      publish('files.changed', { environment: U, folder: 'danach' })
      const { change } = (await elements.next()).value as StreamElement & { change: { name: string; payload: object } }
      const arrived = change.name === name && !('folder' in change.payload && change.payload.folder === 'danach')
      if (!arrived) silent.push(name)
    }
    expect(silent).toEqual(names.filter((name) => described(name).note !== undefined))
    expect(silent).toEqual(['session.ended'])
  })

  it('ein gesperrtes Ereignis steht im Katalog, abonnieren lässt es sich nicht', async () => {
    const { answer, subscribe } = world()
    expect(await answer('events.describe', { name: 'access.granted' })).toMatchObject({
      ok: true,
      value: { name: 'access.granted', group: 'app', use: ['wake', 'autopilot'] }
    })
    expect(await subscribe({ names: ['access.granted'] })).toMatchObject({ reason: 'invalid-input' })
  })

  it('nennt nur Verwendungen, deren Operation es für den Aufrufer gibt: wake nicht für einen fremden Client', async () => {
    const full = createAgentApiGate({
      operations: [chatSubscribe, autopilotPropose, eventsSubscribe],
      // Hier zählt nur, was es für wen gibt; gerufen wird keine.
      handlers: { 'chat.subscribe': {}, 'autopilots.propose': {}, 'events.subscribe': {} } as never,
      access: { check: () => ({ ok: true, level: 'control' }) }
    })
    const ownRun = {
      kind: 'minimap-agent',
      agentId,
      environment: U,
      run: { provider: 'claude', workdir: U, runId: 'r' }
    }
    for (const [caller, use] of [
      [codex, ['subscribe', 'autopilot']],
      [ownRun as HeldCaller, ['subscribe', 'wake', 'autopilot']]
    ] as const) {
      const { answer } = world(() => full.available(caller))
      expect(await answer('events.describe', { name: 'ticket.moved' }, U, caller)).toMatchObject({ value: { use } })
      const waking = await answer('events.list', { use: 'wake' }, U, caller)
      expect((waking as unknown as { value: { groups: unknown[] } }).value.groups.length > 0).toBe(caller !== codex)
    }
    const { answer } = world(() => full.available(codex))
    expect(await answer('events.describe', { name: 'git.head-moved' })).not.toHaveProperty('value.requires')
  })

  it('ein eigener Lauf ohne Chat bekommt den Grund dort; die Beschreibung nennt die Einschränkung vorher', async () => {
    const { agent, mine } = await wokenChat()
    expect(await agent.subscribe({ ...mine, session: sid('terminal'), event: 'ticket.moved' })).toEqual({
      reason: 'no-own-chat'
    })
    expect(eventsList.description).toContain('wake (chat.subscribe, only from a chat of Minimap itself)')
  })

  it('ein unbekannter Name und einer einer abgeschalteten Erweiterung antworten not-found', async () => {
    const { answer, turnOff } = world()
    expect(await answer('events.describe', { name: 'gibt.es-nicht' })).toMatchObject({ reason: 'not-found' })
    expect(await answer('events.describe', { name: 'canvas.saved' })).toMatchObject({ ok: true })
    turnOff('canvas')
    expect(await answer('events.describe', { name: 'canvas.saved' })).toMatchObject({ reason: 'not-found' })
  })

  it('eigene Ereignisse eines anderen Projekts sieht der Aufrufer nicht', async () => {
    const { answer } = world()
    const own = { name: 'ext.zaehler.gezaehlt' }
    const elsewhere = '/anderes' as typeof U
    expect(await answer('events.describe', own)).toMatchObject({ ok: true })
    expect(await answer('events.describe', own, elsewhere)).toMatchObject({ reason: 'not-found' })
    expect(await answer('events.list', { group: 'extensions' }, elsewhere)).toMatchObject({ value: { groups: [] } })
  })
})
