/** Ein beendeter Chat, den Minimap noch weckt, macht von selbst weiter und hält so lange sein Ticket (remote-control/543). */
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { askingChats, wakingChats } from '@src/main/device-sessions'
import type { ChatWake } from '@src/main/ports/chat-wakes'
import { ticketClaim } from '@src/shared/workflow/ticket-claim'
import { root } from './computer'
import { wokenChat } from './woken-chat'

beforeEach(() => void vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }))
afterEach(() => void vi.useRealTimers())

const HOUR = 60 * 60_000

it('ein beendeter Chat mit Weckzeit startet wieder und gibt sein Ticket bis dahin nicht frei', async () => {
  const { chat, clock, finish, id, item, pass, start, sessions, wakes } = await wokenChat()
  await finish()
  const time = new Date(clock.now() + HOUR).toTimeString().slice(0, 5)
  const on = { time, text: 'Weiter.' }
  expect(await chat().act({ id, sequence: 0, decision: 'daily', on }, () => true)).toEqual({ value: true })
  await item().close()
  const row = sessions.overview.list(root).sessions[0]!
  expect(row).toMatchObject({ status: 'ended', location: 'nowhere' })
  const waking = wakingChats(wakes, (session) => sessions.find(root, session), clock.now())
  expect(waking).toEqual([row.id])
  expect(ticketClaim({ sessions: [row.id] }, () => row, waking)).toMatchObject({ reason: 'live' })
  start.mockClear()
  await pass(HOUR + 2 * 60_000)
  expect(start).toHaveBeenCalledTimes(1)
})

const since = { environment: root, allowed: true, items: [], news: [], woken: [] }
const daily = { daily: { time: '10:00', text: 'Weiter.', since: 0, woken: [] } }
const chatOf = (kind: string) =>
  ({
    value: { entry: { conversation: { history: [] } }, snapshot: { phase: 'ended', lastRun: { result: { kind } } } }
  }) as unknown as ReturnType<Parameters<typeof wakingChats>[1]>

it.each([
  ['ein Abo', { events: { ...since, items: [{ until: 11 }] } }, chatOf('completed'), true],
  ['ein abgelaufenes Abo', { events: { ...since, items: [{ until: 10 }] } }, chatOf('completed'), false],
  ['eine Wiedervorlage', { events: { ...since, again: { id: 'w', at: 99, reason: '' } } }, chatOf('completed'), true],
  ['die Erlaubnis allein', { events: since }, chatOf('completed'), false],
  ['eine Uhrzeit', daily, chatOf('completed'), true],
  ['eine Uhrzeit, nachdem der Nutzer den Lauf abbrach', daily, chatOf('interrupted'), false],
  ['eine Uhrzeit in einem gelöschten oder fremden Chat', daily, { reason: 'missing' as const }, false],
  ['eine Uhrzeit in einem Chat, der sich nicht lesen lässt', daily, { reason: 'corrupt' as const }, true]
])('geweckt: %s', (_, wake, chat, wakes) => {
  const store = { sessions: () => ['chat'], of: () => wake as unknown as ChatWake }
  expect(wakingChats(store, () => chat, 10)).toEqual(wakes ? ['chat'] : [])
})

type Questions = NonNullable<ReturnType<Parameters<typeof askingChats>[0]>>
const questionsOf = (asked: object, pending: object) => () =>
  ({ list: async () => asked, pending: async () => pending }) as unknown as Questions
const states = (...all: string[]) => ({ value: all.map((state) => ({ session: 'chat', state })) })

it.each([
  ['offene Frage', questionsOf(states('open'), states()), ['chat']],
  ['Antwort, die noch nicht beim Agenten ist', questionsOf(states('answered'), states('ready')), ['chat']],
  ['Antwort, die der Agent hat', questionsOf(states('answered'), states('fetched')), []],
  ['abgelaufene Frage', questionsOf(states('expired'), states()), []],
  ['nicht lesbar: jeder könnte warten', questionsOf({ reason: 'unreadable' }, states()), ['chat', 'anderer']],
  ['ohne die Erweiterung', () => undefined, []]
])('wartet auf den Nutzer: %s', async (_, questions, expected) => {
  expect(await askingChats(questions, root, ['chat', 'anderer'])).toEqual(expected)
})
