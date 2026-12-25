/**
 * Eine Verbindung zur Tür (agenten-zugriff/30): ohne `id` nacheinander wie eine ältere CLI es erwartet, mit `id`
 * nebeneinander, `cancel` und Ende der Verbindung brechen ab.
 */
import { describe, expect, it } from 'vitest'
import { doorAnswerWithin, doorConnection } from '@src/shared/agent-api/door-connection'
import { readDoorRequest } from '@src/shared/agent-api/door-frames'

/** Eine Tür, deren Aufrufe der Test einzeln beendet; `began` nennt sie in der Folge ihres Beginns. */
function manualDoor() {
  const began: string[] = []
  const signals = new Map<string, AbortSignal>()
  const finish = new Map<string, () => void>()
  const connection = doorConnection((frame, signal) => {
    const { name } = frame as { name: string }
    began.push(name)
    signals.set(name, signal)
    return new Promise((done) => {
      const end = () => done({ name, aborted: signal.aborted })
      finish.set(name, end)
      signal.addEventListener('abort', end, { once: true })
    })
  })
  return { connection, began, signals, finish: (name: string) => finish.get(name)?.() }
}
const settled = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('Verbindung zur lokalen Tür', () => {
  it('ohne id beginnt ein Aufruf erst nach der Antwort auf den vorigen', async () => {
    const { connection, began, finish } = manualDoor()
    const first = connection.receive({ name: 'a' })
    const second = connection.receive({ name: 'b' })
    await settled()
    expect(began).toEqual(['a'])
    finish('a')
    expect(await first).toEqual({ name: 'a', aborted: false })
    await settled()
    finish('b')
    expect(await second).toEqual({ name: 'b', aborted: false })
  })

  it('mit id laufen Aufrufe nebeneinander, und jede Antwort trägt ihre id', async () => {
    const { connection, finish } = manualDoor()
    const long = connection.receive({ id: 1, name: 'warten' })
    const short = connection.receive({ id: 2, name: 'kurz' })
    finish('kurz')
    expect(await short).toEqual({ id: 2, name: 'kurz', aborted: false })
    finish('warten')
    expect(await long).toEqual({ id: 1, name: 'warten', aborted: false })
  })

  it('cancel bricht nur den Aufruf mit seiner id ab und bekommt selbst keine Antwort', async () => {
    const { connection, signals } = manualDoor()
    const long = connection.receive({ id: 1, name: 'warten' })
    void connection.receive({ id: 2, name: 'bleibt' })
    expect(await connection.receive({ cancel: 1 })).toBeUndefined()
    expect(await long).toEqual({ id: 1, name: 'warten', aborted: true })
    expect(signals.get('bleibt')?.aborted).toBe(false)
    expect(await connection.receive({ cancel: 99 })).toBeUndefined()
  })

  it('eine schon laufende id wird abgewiesen, ohne den ersten Aufruf zu beantworten', async () => {
    const { connection, began } = manualDoor()
    void connection.receive({ id: 1, name: 'a' })
    const twice = await connection.receive({ id: 1, name: 'b' })
    expect(twice).toMatchObject({ ok: false, reason: 'invalid-input' })
    expect(twice).not.toHaveProperty('id')
    expect(began).toEqual(['a'])
  })

  it('das Ende der Verbindung bricht jeden offenen Aufruf ab, ein wartender beginnt nicht mehr', async () => {
    const { connection, began, signals } = manualDoor()
    void connection.receive({ name: 'a' })
    const waiting = connection.receive({ name: 'b' })
    void connection.receive({ id: 1, name: 'c' })
    await settled()
    connection.closed()
    expect(await waiting).toBeUndefined()
    expect(began.toSorted()).toEqual(['a', 'c'])
    expect([...signals.values()].map((signal) => signal.aborted)).toEqual([true, true])
  })

  it('eine Tür der Fassung 1.1 liest eine Anfrage mit id wie eine ohne', () => {
    const request = { apiVersion: '1.6', operation: 'demo.echo', input: {}, tokens: {} }
    expect(readDoorRequest({ ...request, id: 4 })).toEqual(request)
  })

  it('die Frist des Clients ist immer länger als die längste Wartezeit', () => {
    expect(doorAnswerWithin()).toBeGreaterThan(0)
    expect(doorAnswerWithin(30_000)).toBeGreaterThan(30_000)
  })
})
