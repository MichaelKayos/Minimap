/** Der Takt des mitgelieferten Agenten an den Fällen aus `fixtures/agents/`, und Nachspielen ohne Wirkungen (E152). */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { readBehavior, type BehaviorNode } from '@src/shared/agents/model'
import { agentStatus } from '@src/shared/agents/overview'
import { shippedAgent } from '@src/shared/agents/shipped'
import { tick } from '@src/shared/agents/tick'
import type { SessionId } from '@src/shared/brands'
import {
  apply,
  emptyWorld,
  knowsMessage,
  pruned,
  replay,
  type AgentInput,
  type JournalEntry,
  type World
} from '@src/shared/agents/world'

interface Step {
  input: AgentInput
  effects: object[]
  status: string
  fault?: string
}
const { cases } = JSON.parse(readFileSync('fixtures/agents/shipped-agent.json', 'utf8')) as {
  cases: { name: string; steps: Step[] }[]
}
const behavior = readBehavior(shippedAgent.tree) as BehaviorNode

/** Friert ein: Ein Takt, der seine Eingabe änderte, würfe. */
function frozen<T>(value: T): T {
  if (typeof value === 'object' && value !== null) {
    Object.freeze(value)
    Object.values(value).forEach(frozen)
  }
  return value
}

function play(steps: readonly Step[]) {
  const journal: JournalEntry[] = []
  let world = frozen(emptyWorld())
  const seen = steps.map(({ input }, at) => {
    const result = tick(behavior, world, frozen(input))
    expect(tick(behavior, world, input)).toEqual(result)
    const entry: JournalEntry = { kind: 'tick', at, input, ...result }
    journal.push(entry)
    world = frozen(apply(world, entry))
    return { ...result, ...agentStatus(world) }
  })
  return { journal, world, seen }
}

describe('Takt des mitgelieferten Agenten', () => {
  it.each(cases)('$name', ({ steps }) => {
    const { journal, world, seen } = play(steps)
    for (const [index, step] of steps.entries()) {
      const now = seen[index]!
      expect(now.effects, `Schritt ${index + 1}`).toHaveLength(step.effects.length)
      expect(now.effects, `Schritt ${index + 1}`).toMatchObject(step.effects)
      expect({ status: now.status, fault: now.fault }, `Schritt ${index + 1}`).toEqual({
        status: step.status,
        fault: step.fault
      })
    }
    expect(replay(journal.map((entry) => JSON.parse(JSON.stringify(entry)) as JournalEntry))).toEqual(world)
  })

  it('nennt für „Warum?“ nur die Schritte des Astes, der entschied, und behält sie beim Warten', () => {
    const { world } = play(cases[0]!.steps)
    expect(world.why).toEqual({
      at: 1,
      steps: [
        { kind: 'fact', predicate: 'message-unanswered', holds: true },
        { kind: 'fact', predicate: 'brain-connected', holds: false },
        { kind: 'action', action: 'read', status: 'success' },
        { kind: 'action', action: 'reply', status: 'success' }
      ]
    })
  })

  it('kennt nach dem Kürzen alte Nachrichten noch und behält Offenes ganz', () => {
    const answered = Array.from({ length: 30 }, (_, index) =>
      cases[0]!.steps.map(({ input }) => ({
        ...(JSON.parse(JSON.stringify(input).replaceAll('m1', `n${index}`)) as AgentInput)
      }))
    ).flat()
    const steps = [...answered, ...cases[2]!.steps.slice(0, 2).map(({ input }) => input)]
    const { world } = play(steps.map((input) => ({ input, effects: [], status: '' })))
    const short = pruned(world)
    expect(short.chats['c1']!.messages).toHaveLength(20)
    expect(short.chats['c1']!.messages.at(-1)).toMatchObject({ id: 'm1', state: 'in-thought' })
    expect(Object.keys(short.chats['c1']!.receipts)).toContain('thought:m1')
    expect(knowsMessage(short, 'c1', 'n0')).toBe(true)
    expect(replay([{ kind: 'world', at: 0, world: short }])).toEqual(short)
  })

  describe('Gesamtgröße nach dem Kürzen', () => {
    const LIMIT = 512 * 1024
    const bytes = (world: World) => new TextEncoder().encode(JSON.stringify(world)).length
    /** Die Eingaben eines Falls aus `fixtures/agents/` für einen anderen Chat. */
    const chatOf = (steps: readonly Step[], name: string) => {
      const { world } = play(
        steps.map(({ input }) => ({
          input: JSON.parse(
            JSON.stringify(input).replaceAll('"c1"', `"${name}"`).replaceAll('m1', `${name}-m`)
          ) as AgentInput,
          effects: [],
          status: ''
        }))
      )
      return world.chats
    }

    it('bleibt bei einigen Tausend Chats begrenzt und lässt zuerst die ältesten erledigten weg', () => {
      const chats = Object.assign(
        {},
        chatOf(cases[2]!.steps.slice(0, 2), 'offen'),
        ...Array.from({ length: 4_000 }, (_, index) => chatOf(cases[0]!.steps, `chat-${index}`))
      ) as World['chats']
      const world = { ...emptyWorld(), chats }
      expect(bytes(world)).toBeGreaterThan(LIMIT)
      const short = pruned(world)
      expect(bytes(short)).toBeLessThan(LIMIT)
      expect(short.chats['offen']).toEqual(chats['offen'])
      expect(short.chats['chat-0']).toBeUndefined()
      expect(knowsMessage(short, 'chat-3999', 'chat-3999-m')).toBe(true)
      const kept = Object.keys(short.chats).filter((name) => name !== 'offen')
      expect(kept).toEqual(Object.keys(chats).slice(-kept.length))
    })

    it('begrenzt auch die Kennungen eines einzigen Chats und behält seine Session', () => {
      const session = { id: '00000000-0000-4000-8000-000000000001' as SessionId, environment: '/projects/demo' }
      const settled = Array.from({ length: 50_000 }, (_, index) => `00000000-0000-4000-8000-${index}`)
      const short = pruned({
        ...emptyWorld(),
        chats: { c1: { messages: [], thoughts: [], receipts: {}, settled, undelivered: [], session } }
      })
      expect(bytes(short)).toBeLessThan(LIMIT)
      expect(short.chats['c1']!.session).toEqual(session)
      expect(knowsMessage(short, 'c1', settled.at(-1)!)).toBe(true)
    })

    it('vergisst eine nicht zugestellte Nachricht erst nach allen beantworteten: Im Chat steht zu ihr keine Antwort', () => {
      const alt = structuredClone(chatOf(cases[0]!.steps, 'alt')['alt']!)
      alt.messages[0]!.state = 'undelivered'
      const chats = Object.assign(
        { alt },
        ...Array.from({ length: 4_000 }, (_, index) => chatOf(cases[0]!.steps, `chat-${index}`))
      ) as World['chats']
      const short = pruned({ ...emptyWorld(), chats })
      expect(knowsMessage(short, 'alt', 'alt-m')).toBe(true)
      expect(short.chats['chat-0']).toBeUndefined()
    })

    it('rechnet Offenes nicht mit: Session und Kennungen anderer Chats bleiben, wie viel auch offen ist', () => {
      const session = { id: '00000000-0000-4000-8000-000000000001' as SessionId, environment: '/projects/demo' }
      const alt = { ...structuredClone(chatOf(cases[0]!.steps, 'alt')['alt']!), session }
      const nz = structuredClone(chatOf(cases[0]!.steps, 'nz')['nz']!)
      nz.messages[0]!.state = 'undelivered'
      const offen = Object.fromEntries(
        Array.from({ length: 30 }, (_, index) => {
          const name = `offen-${index}`
          const chat = structuredClone(chatOf(cases[2]!.steps.slice(0, 2), name)[name]!)
          chat.messages[0]!.text = 'a'.repeat(150_000)
          return [name, chat]
        })
      )
      const short = pruned({ ...emptyWorld(), chats: { alt, nz, ...offen } })
      expect(short.chats['alt']!.session).toEqual(session)
      expect(knowsMessage(short, 'alt', 'alt-m')).toBe(true)
      expect(knowsMessage(short, 'nz', 'nz-m')).toBe(true)
      for (const name of Object.keys(offen)) expect(short.chats[name]).toEqual(offen[name])
    })

    it('begrenzt das Erledigte auch in Chats mit Offenem und lässt Platz bis zum nächsten Kürzen', () => {
      const done = chatOf(cases[0]!.steps, 'x')['x']!.messages[0]!
      const open = chatOf(cases[2]!.steps.slice(0, 2), 'x')['x']!
      const session = { id: '00000000-0000-4000-8000-000000000001' as SessionId, environment: '/projects/demo' }
      const ids = (kind: string) => Array.from({ length: 600 }, (_, index) => `${kind}-0000-4000-8000-${index}`)
      const full = {
        ...open,
        messages: [
          ...Array.from({ length: 20 }, (_, index) => ({ ...done, id: `n${index}`, text: 'a'.repeat(500) })),
          ...open.messages
        ],
        ...{ session, settled: ids('s'), undelivered: ids('u') }
      }
      const names = Array.from({ length: 600 }, (_, index) => `chat-${index}`)
      const short = pruned({ ...emptyWorld(), chats: Object.fromEntries(names.map((name) => [name, full])) })
      const bare = { ...open, session }
      expect(Object.keys(short.chats)).toEqual(names)
      const settled = bytes(short) - names.length * bytes({ ...emptyWorld(), chats: { chat: bare } })
      expect(settled).toBeLessThan(LIMIT * 0.75)
      // Jeder Chat, der zuletzt benutzt wurde, behält seine jüngsten Kennungen; kein einzelner nimmt allen Platz.
      expect(names.slice(-20).every((name) => knowsMessage(short, name, 'n19'))).toBe(true)
      expect(names.slice(-20).every((name) => knowsMessage(short, name, 'u-0000-4000-8000-599'))).toBe(true)
    })

    it('behält in einem Chat mit weniger als zwanzig Nachrichten jede', () => {
      const chat = structuredClone(chatOf(cases[0]!.steps, 'c1')['c1']!)
      const messages = Array.from({ length: 15 }, (_, index) => ({ ...chat.messages[0]!, id: `n${index}` }))
      const short = pruned({ ...emptyWorld(), chats: { c1: { ...chat, messages } } })
      expect(short.chats['c1']!.messages).toEqual(messages)
    })

    it('zählt den zuletzt benutzten Chat als jüngsten', () => {
      const world = { ...emptyWorld(), chats: { ...chatOf(cases[0]!.steps, 'a'), ...chatOf(cases[0]!.steps, 'b') } }
      const input: AgentInput = {
        ...{ type: 'message', chat: 'a', message: 'neu', text: '', environment: '/projects/demo', brain: false }
      }
      expect(Object.keys(apply(world, { kind: 'tick', at: 1, input, effects: [], steps: [] }).chats)).toEqual([
        'b',
        'a'
      ])
    })
  })
})
