/**
 * Leistungsvertrag (sessions/47): wie oft `claude agents --json` läuft. Zählt
 * Aufrufe mit falscher Uhr und misst keine Zeit. Die Zahlen stehen im Ticket.
 */
import { afterEach, expect, it, vi } from 'vitest'
import { claudeCli } from '@src/main/adapters/claude-cli'
import { watchActivity } from '@src/main/sessions/activity'
import { cliCallsOn } from '@tests/fakes/cli-calls'

const log = { error: vi.fn(), info: vi.fn() }
const MINUTE = 60_000

afterEach(() => {
  vi.useRealTimers()
})

/** Die Abfrage antwortet ohne Verzögerung; `answer` ist die Liste, die sie gerade nennt. */
function setup(initiallyFocused: boolean) {
  vi.useFakeTimers()
  vi.setSystemTime(0)
  const state = { focused: initiallyFocused, answer: [] as unknown[] }
  const calledAt: number[] = []
  const runClaude = vi.fn(async () => {
    calledAt.push(Date.now())
    return { exitCode: 0, stdout: JSON.stringify(state.answer), stderr: '' }
  })
  const changed = vi.fn(() => void changedAt.push(Date.now()))
  const changedAt: number[] = []
  const watch = watchActivity(
    { cli: claudeCli(cliCallsOn({ runClaude })), data: { readHostApp: async () => undefined }, log },
    () => true,
    changed,
    () => false,
    () => false,
    () => state.focused
  )
  const run = (ms: number) => vi.advanceTimersByTimeAsync(ms)
  /** Aufrufe in den nächsten `ms`. */
  const callsDuring = async (ms: number) => {
    const before = calledAt.length
    await run(ms)
    return calledAt.length - before
  }
  return { state, watch, calledAt, changedAt, run, callsDuring }
}

it('mit Fokus: 30 Aufrufe je Minute, wie vor der Änderung', async () => {
  const { callsDuring, run, calledAt } = setup(true)
  // Der erste Aufruf geschieht beim Anlegen, bei 0 s.
  await run(MINUTE - 1)
  expect(calledAt.length).toBe(30)
  // Auch nach langer Ruhe.
  await run(10 * MINUTE)
  expect(await callsDuring(MINUTE)).toBe(30)
})

it('ohne Fokus und ohne Änderung: 6 Aufrufe je Minute nach den ersten 30 Sekunden', async () => {
  const { callsDuring, run, calledAt } = setup(false)
  // Die ersten 30 Sekunden gelten noch als jüngste Änderung: 15 Aufrufe (0, 2 … 28 s), dann 30, 40 und 50 s.
  await run(MINUTE - 1)
  expect(calledAt.length).toBe(18)
  await run(1)
  expect(await callsDuring(MINUTE)).toBe(6)
  expect(await callsDuring(10 * MINUTE)).toBe(60)
})

it('nach einem Ereignis ohne Fokus: ein Aufruf höchstens 2 Sekunden nach dem letzten, auch bei 100 Meldungen', async () => {
  const { callsDuring, run, watch, calledAt } = setup(false)
  await run(5 * MINUTE)
  const last = calledAt.at(-1)!
  // Ein Ereignis 3 Sekunden nach dem letzten Aufruf, ein Schwarm Meldungen.
  await run(last + 3_000 - Date.now())
  const eventAt = Date.now()
  const before = calledAt.length
  for (let i = 0; i < 100; i += 1) watch.wake()
  await run(0)
  expect(calledAt.length - before).toBe(1)
  expect(calledAt.at(-1)! - eventAt).toBe(0)
  // Danach, ohne Änderung, zurück bei 10 Sekunden: mit dem Aufruf des Ereignisses 6 in der Minute.
  expect(await callsDuring(MINUTE - 1)).toBe(5)
})

it('ein Ereignis kurz nach einem Aufruf wartet das Intervall mit Fokus ab, nie weniger', async () => {
  const { run, watch, calledAt } = setup(false)
  await run(5 * MINUTE)
  const last = calledAt.at(-1)!
  await run(last + 500 - Date.now())
  const before = calledAt.length
  watch.wake()
  await run(1_499)
  expect(calledAt.length - before).toBe(0)
  await run(1)
  expect(calledAt.length - before).toBe(1)
  expect(calledAt.at(-1)! - last).toBe(2_000)
})

it('ein Ereignis, das etwas ändert, hält die Abfrage 30 Sekunden bei 2 Sekunden: 15 Aufrufe', async () => {
  const { run, watch, state, calledAt, callsDuring } = setup(false)
  await run(5 * MINUTE)
  state.answer = [{ sessionId: 's1', status: 'busy' }]
  await run(calledAt.at(-1)! + 5_000 - Date.now())
  watch.wake()
  const eventAt = Date.now()
  await run(0)
  expect(calledAt.at(-1)).toBe(eventAt)
  // 30 Sekunden ab der Änderung: Aufrufe alle 2 Sekunden, danach wieder alle 10.
  expect(await callsDuring(MINUTE)).toBe(15 + 3)
})

it('der Fokus eines Fensters ist ein Ereignis: Die Abfrage folgt höchstens 2 Sekunden nach der letzten', async () => {
  const { run, watch, state, calledAt } = setup(false)
  await run(5 * MINUTE)
  const last = calledAt.at(-1)!
  await run(last + 6_000 - Date.now())
  state.focused = true
  watch.wake()
  await run(0)
  expect(calledAt.at(-1)).toBe(Date.now())
})

it('Zeit bis zur Anzeige eines Statuswechsels mit Fokus: höchstens 2 Sekunden, wie heute', async () => {
  const { run, state, changedAt } = setup(true)
  await run(10 * MINUTE)
  for (const offset of [1, 700, 1_999]) {
    const before = changedAt.length
    const at = Date.now() + offset
    await run(offset)
    state.answer = [{ sessionId: `s${offset}`, status: 'busy' }]
    await run(2_000)
    expect(changedAt.length).toBe(before + 1)
    expect(changedAt.at(-1)! - at).toBeLessThanOrEqual(2_000)
  }
})

it('Zeit bis zur Anzeige ohne Fokus: ohne Ereignis höchstens 10 Sekunden, mit Ereignis höchstens 2', async () => {
  const quiet = setup(false)
  await quiet.run(5 * MINUTE)
  quiet.state.answer = [{ sessionId: 's1', status: 'busy' }]
  const at = Date.now()
  await quiet.run(10_000)
  expect(quiet.changedAt.at(-1)! - at).toBeLessThanOrEqual(10_000)
  vi.useRealTimers()

  const woken = setup(false)
  await woken.run(5 * MINUTE)
  woken.state.answer = [{ sessionId: 's1', status: 'busy' }]
  const eventAt = Date.now()
  woken.watch.wake()
  await woken.run(2_000)
  expect(woken.changedAt.at(-1)! - eventAt).toBeLessThanOrEqual(2_000)
})
