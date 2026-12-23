import { afterEach, describe, expect, it, vi } from 'vitest'
import { checkedAttachId, claudeCli } from '@src/main/adapters/claude-cli'
import { STARTING_HOLD_MS, watchActivity } from '@src/main/sessions/activity'
import { sid } from '@tests/fakes/session-id'
import type { SessionId } from '@src/shared/brands'
import { cliCallsOn } from '@tests/fakes/cli-calls'

/** Das Protokoll, das die Sessions sonst reichen. */
const log = { error: vi.fn(), info: vi.fn() }

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

it.each([
  { duration: 100, next: 2_000 },
  { duration: 6_000, next: 8_000 }
])('starts the next poll at $next ms after a $duration ms query', async ({ duration, next }) => {
  vi.useFakeTimers()
  const runClaude = vi.fn(async () => {
    await new Promise((resolve) => setTimeout(resolve, duration))
    return { exitCode: 0, stdout: '[]', stderr: '' }
  })

  watchActivity(
    { cli: claudeCli(cliCallsOn({ runClaude })), data: { readHostApp: async () => undefined }, log },
    () => true,
    vi.fn(),
    () => false,
    () => false
  )

  await vi.advanceTimersByTimeAsync(next - 1)
  expect(runClaude).toHaveBeenCalledTimes(1)
  await vi.advanceTimersByTimeAsync(1)
  expect(runClaude).toHaveBeenCalledTimes(2)
})

it('plant die nächste Abfrage auch nach einem Wurf außerhalb der Abfrage (A14)', async () => {
  vi.useFakeTimers()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const runClaude = vi.fn(async () => ({ exitCode: 0, stdout: '[{"sessionId":"s1","status":"busy"}]', stderr: '' }))
  const changed = vi.fn(() => {
    throw new Error('Fenster schon zu')
  })
  let wanted: () => boolean = () => true
  watchActivity(
    { cli: claudeCli(cliCallsOn({ runClaude })), data: { readHostApp: async () => undefined }, log },
    () => wanted(),
    changed,
    () => false,
    () => false
  )

  await vi.advanceTimersByTimeAsync(0)
  expect(changed).toHaveBeenCalledTimes(1)
  await vi.advanceTimersByTimeAsync(2_000)
  expect(runClaude).toHaveBeenCalledTimes(2)
  // Auch ein Wurf in `wanted` beendet die Kette nicht.
  wanted = () => {
    throw new Error('kaputt')
  }
  await vi.advanceTimersByTimeAsync(2_000)
  wanted = () => true
  await vi.advanceTimersByTimeAsync(2_000)
  expect(runClaude).toHaveBeenCalledTimes(3)
})

describe('Abbau (architecture/81)', () => {
  it('nach dispose ist kein Zeitgeber mehr offen, und es folgt keine Abfrage', async () => {
    vi.useFakeTimers()
    const runClaude = vi.fn(async () => ({ exitCode: 0, stdout: '[]', stderr: '' }))
    const watch = watchActivity(
      { cli: claudeCli(cliCallsOn({ runClaude })), data: { readHostApp: async () => undefined }, log },
      () => true,
      vi.fn(),
      () => false,
      () => false
    )
    await vi.advanceTimersByTimeAsync(0)
    expect(vi.getTimerCount()).toBe(1)

    watch.dispose()

    expect(vi.getTimerCount()).toBe(0)
    await vi.advanceTimersByTimeAsync(10_000)
    expect(runClaude).toHaveBeenCalledTimes(1)
  })

  it('eine laufende Abfrage plant danach keine neue und meldet nichts', async () => {
    vi.useFakeTimers()
    let answer = (): void => {}
    const runClaude = vi.fn(
      () =>
        new Promise<{ exitCode: number; stdout: string; stderr: string }>((resolve) => {
          answer = () => resolve({ exitCode: 0, stdout: '[{"sessionId":"s1","status":"busy"}]', stderr: '' })
        })
    )
    const changed = vi.fn()
    const watch = watchActivity(
      { cli: claudeCli(cliCallsOn({ runClaude })), data: { readHostApp: async () => undefined }, log },
      () => true,
      changed,
      () => false,
      () => false
    )
    await vi.advanceTimersByTimeAsync(0)

    watch.dispose()
    answer()
    await vi.advanceTimersByTimeAsync(0)

    expect(changed).not.toHaveBeenCalled()
    expect(vi.getTimerCount()).toBe(0)
  })
})

/**
 * Jede Abfrage liefert die nächste Antwort aus `answers`. Eine Zeichenkette ist
 * die Liste als JSON, ein Fehler lässt die Abfrage scheitern. Abfragen laufen
 * ohne Verzögerung, also genau alle 2 Sekunden.
 */
function watchWith(answers: (unknown[] | Error)[], openInApp: (sessionId: SessionId) => boolean = () => false) {
  vi.useFakeTimers()
  vi.setSystemTime(0)
  const changed = vi.fn()
  const cleared = vi.fn()
  const runClaude = vi.fn(async () => {
    const answer = answers.shift() ?? []
    if (answer instanceof Error) throw answer
    return { exitCode: 0, stdout: JSON.stringify(answer), stderr: '' }
  })
  const watch = watchActivity(
    { cli: claudeCli(cliCallsOn({ runClaude })), data: { readHostApp: async () => undefined }, log },
    () => true,
    changed,
    openInApp,
    () => false,
    () => true,
    cleared
  )
  /** Lässt die Abfrage Nummer `n` (ab 1) laufen. */
  const afterPoll = (n: number) => vi.advanceTimersByTimeAsync(n === 1 ? 0 : 2_000)
  return { watch, changed, cleared, runClaude, afterPoll }
}

const session = (fields: Record<string, unknown>) => ({ sessionId: 's1', ...fields })

describe('track: Status, Ort und Angaben aus der Liste', () => {
  it.each([
    ['waiting', 'needs-you'],
    ['busy', 'running'],
    ['etwas', undefined]
  ])('liest %s als %s', async (listed, status) => {
    const { watch, afterPoll } = watchWith([[session({ status: listed })]])
    await afterPoll(1)

    expect(watch.activityOf(sid('s1')).status).toBe(status)
  })

  it.each([
    ['interactive', 'terminal'],
    ['background', 'background'],
    ['etwas', undefined]
  ])('liest die Art %s als Ort %s', async (kind, location) => {
    const { watch, afterPoll } = watchWith([[session({ kind })]])
    await afterPoll(1)

    expect(watch.activityOf(sid('s1')).location).toBe(location)
  })

  it('zeigt bei idle erst nach 5 Sekunden am Stück frei, bis dahin den bisherigen Status', async () => {
    const { watch, afterPoll } = watchWith([
      [session({ status: 'busy' })],
      [session({ status: 'idle' })], // 2 s
      [session({ status: 'idle' })], // 4 s
      [session({ status: 'idle' })], // 6 s
      [session({ status: 'idle' })] // 8 s
    ])
    await afterPoll(1)
    expect(watch.activityOf(sid('s1')).status).toBe('running')
    await afterPoll(2)
    await afterPoll(3)
    await afterPoll(4)
    expect(watch.activityOf(sid('s1')).status).toBe('running')
    await afterPoll(5)
    expect(watch.activityOf(sid('s1')).status).toBe('free')
  })

  it('kennt bei idle ohne bisherigen Status keinen', async () => {
    const { watch, afterPoll } = watchWith([[session({ status: 'idle' })]])
    await afterPoll(1)

    expect(watch.activityOf(sid('s1')).status).toBeUndefined()
  })

  it('beginnt die Zeit für frei neu, wenn idle unterbrochen wird', async () => {
    const { watch, afterPoll } = watchWith([
      [session({ status: 'idle' })], // 0 s
      [session({ status: 'idle' })], // 2 s
      [session({ status: 'busy' })], // 4 s
      [session({ status: 'idle' })], // 6 s
      [session({ status: 'idle' })] // 8 s
    ])
    for (let n = 1; n <= 5; n++) await afterPoll(n)

    expect(watch.activityOf(sid('s1')).status).toBe('running')
  })

  // Hintergrund-Sessions: `state` auch ohne Prozess (E1, aufgezeichnet mit Claude Code 2.1.337).
  it.each([
    [{ status: 'waiting', state: 'blocked', waitingFor: 'permission prompt' }, 'needs-you', 'permission prompt'],
    [{ state: 'blocked', waitingFor: 'input needed' }, 'needs-you', 'input needed'],
    [{ state: 'blocked' }, 'needs-you', undefined],
    [{ status: 'busy', state: 'working' }, 'running', undefined],
    [{ status: 'idle', state: 'working' }, 'running', undefined],
    [{ state: 'working' }, 'running', undefined],
    [{ state: 'done' }, 'free', undefined],
    [{ state: 'stopped' }, undefined, undefined],
    [{ state: 'failed' }, undefined, undefined],
    [{ state: 'etwas' }, undefined, undefined],
    [{ status: 'waiting', waitingFor: '  ' }, 'needs-you', undefined]
  ])('liest %j als %s, wartet auf %s', async (fields, status, waitingFor) => {
    const { watch, afterPoll } = watchWith([[session({ kind: 'background', ...fields })]])
    await afterPoll(1)

    expect(watch.activityOf(sid('s1'))).toMatchObject({ status, waitingFor })
  })

  it('wartet bei idle mit done die 5 Sekunden wie bisher', async () => {
    const { watch, afterPoll } = watchWith([[session({ status: 'idle', state: 'done' })]])
    await afterPoll(1)

    expect(watch.activityOf(sid('s1')).status).toBeUndefined()
  })

  it('meldet einen neuen Grund als Änderung', async () => {
    const { changed, afterPoll } = watchWith([
      [session({ status: 'waiting', waitingFor: 'permission prompt' })],
      [session({ status: 'waiting', waitingFor: 'input needed' })]
    ])
    await afterPoll(1)
    const before = changed.mock.calls.length
    await afterPoll(2)

    expect(changed.mock.calls.length).toBe(before + 1)
  })

  it('übernimmt nur einen vergebenen Namen, nicht die kurze ID als Ersatz', async () => {
    const { watch, afterPoll } = watchWith([
      [
        session({ id: 'kurz', name: 'kurz', cwd: '/projekt', startedAt: 42 }),
        { sessionId: 's2', id: 'k2', name: 'Mein Name', cwd: 7, startedAt: '42' }
      ]
    ])
    await afterPoll(1)

    expect(watch.detailsOf(sid('s1'))).toEqual({ cwd: '/projekt', runningSince: 42, name: undefined })
    expect(watch.detailsOf(sid('s2'))).toEqual({ cwd: undefined, runningSince: undefined, name: 'Mein Name' })
  })
})

describe('Fehlerzählung', () => {
  it('verlängert die Pause nach fortgesetztem Ausfall und wacht beim Fokus wieder auf', async () => {
    const { watch, runClaude } = watchWith(Array.from({ length: 6 }, () => Error('CLI')))
    await vi.advanceTimersByTimeAsync(8000)
    expect(runClaude).toHaveBeenCalledTimes(5)
    await vi.advanceTimersByTimeAsync(2000)
    expect(runClaude).toHaveBeenCalledTimes(5)
    watch.wake()
    await vi.advanceTimersByTimeAsync(0)
    expect(runClaude).toHaveBeenCalledTimes(6)
    watch.dispose()
  })
  it('behält nach einem Fehler den alten Stand', async () => {
    const { watch, afterPoll } = watchWith([[session({ status: 'busy' })], new Error('kaputt')])
    vi.spyOn(console, 'error').mockImplementation(() => {})
    await afterPoll(1)
    await afterPoll(2)

    expect(watch.activityOf(sid('s1')).status).toBe('running')
    expect(watch.activityOf(sid('anders'))).toEqual({ status: 'ended', location: 'nowhere' })
  })

  it('beginnt nach einem Fehler die Zeit für frei neu', async () => {
    const { watch, afterPoll } = watchWith([
      [session({ status: 'busy' })], // 0 s
      [session({ status: 'idle' })], // 2 s
      [session({ status: 'idle' })], // 4 s
      new Error('kaputt'), // 6 s
      [session({ status: 'idle' })], // 8 s
      [session({ status: 'idle' })] // 10 s
    ])
    vi.spyOn(console, 'error').mockImplementation(() => {})
    for (let n = 1; n <= 6; n++) await afterPoll(n)

    // Ohne Fehler wäre seit 2 s idle, also frei. So erst seit 8 s.
    expect(watch.activityOf(sid('s1')).status).toBe('running')
  })

  it('vergisst den Stand nach 5 Fehlern am Stück und meldet das', async () => {
    const failure = new Error('kaputt')
    const { watch, changed, afterPoll } = watchWith([
      [session({ status: 'busy' })],
      failure,
      failure,
      failure,
      failure,
      failure
    ])
    vi.spyOn(console, 'error').mockImplementation(() => {})
    for (let n = 1; n <= 5; n++) await afterPoll(n)
    expect(watch.activityOf(sid('s1')).status).toBe('running')
    changed.mockClear()

    await afterPoll(6)

    expect(watch.activityOf(sid('s1'))).toEqual({ status: undefined, location: undefined, hostApp: undefined })
    expect(changed).toHaveBeenCalledTimes(1)
  })

  it('zählt nach einer gelungenen Abfrage von vorn', async () => {
    const failure = new Error('kaputt')
    const { watch, afterPoll } = watchWith([
      [session({ status: 'busy' })],
      failure,
      failure,
      failure,
      failure,
      [session({ status: 'busy' })],
      failure,
      failure,
      failure,
      failure
    ])
    vi.spyOn(console, 'error').mockImplementation(() => {})
    for (let n = 1; n <= 10; n++) await afterPoll(n)

    expect(watch.activityOf(sid('s1')).status).toBe('running')
  })

  describe('nach /clear im Hintergrund: dieselbe ID für attach unter neuer Session-ID', () => {
    const before = sid('aaaaaaaa-0000-4000-8000-000000000001')
    const after = sid('bbbbbbbb-0000-4000-8000-000000000002')
    const job = (sessionId: SessionId) => ({ sessionId, id: 'aaaaaaaa', kind: 'background', status: 'idle' })

    it('nennt zur neuen ID die alte', async () => {
      const { watch, afterPoll } = watchWith([[job(before)], [job(after)]])
      await afterPoll(1)
      expect(watch.clearedFrom(after)).toBeUndefined()

      await afterPoll(2)
      expect(watch.clearedFrom(after)).toBe(before)
      expect(watch.clearedFrom(before)).toBeUndefined()
    })

    it('zeigt die alte als beendet, auch solange ihr Terminal in der App noch offen ist', async () => {
      const { watch, afterPoll } = watchWith([[job(before)], [job(after)]], () => true)
      await afterPoll(1)
      expect(watch.activityOf(before).location).toBe('app')

      await afterPoll(2)
      expect(watch.activityOf(before)).toEqual({ status: 'ended', location: 'nowhere' })
    })

    it('meldet den Wechsel einmal, in der Abfrage, die ihn sieht (terminal/32)', async () => {
      const { cleared, afterPoll } = watchWith([[job(before)], [job(after)], [job(after)]])
      await afterPoll(1)
      expect(cleared).not.toHaveBeenCalled()

      await afterPoll(2)
      await afterPoll(3)
      expect(cleared.mock.calls).toEqual([[before, after]])
    })

    it('folgt auch einem zweiten /clear', async () => {
      const third = sid('cccccccc-0000-4000-8000-000000000003')
      const { watch, afterPoll } = watchWith([[job(before)], [job(after)], [job(third)]])
      for (let n = 1; n <= 3; n++) await afterPoll(n)

      expect(watch.clearedFrom(third)).toBe(after)
      expect(watch.clearedFrom(after)).toBe(before)
    })

    describe('beim Fortsetzen: die vorläufige ID des startenden Prozesses (holdStarting)', () => {
      const running = (sessionId: SessionId) => ({ ...job(sessionId), pid: 7 })

      it('zählt nicht als eigene Session und nicht als /clear', async () => {
        const { watch, afterPoll, cleared } = watchWith([[job(before)], [running(after)], [running(before)]])
        await afterPoll(1)
        watch.holdStarting(checkedAttachId('aaaaaaaa'), before)

        await afterPoll(2)
        expect(watch.activityOf(after)).toEqual({ status: 'ended', location: 'nowhere' })
        expect(watch.clearedFrom(after)).toBeUndefined()

        await afterPoll(3)
        expect(watch.activityOf(before).location).toBe('background')
        expect(cleared).not.toHaveBeenCalled()
      })

      it('endet, sobald der Prozess unter ihrer ID läuft: danach gilt derselbe Wechsel wieder als /clear', async () => {
        const { watch, afterPoll } = watchWith([[running(before)], [running(after)]])
        watch.holdStarting(checkedAttachId('aaaaaaaa'), before)
        await afterPoll(1)

        await afterPoll(2)
        expect(watch.clearedFrom(after)).toBe(before)
      })

      it('endet nach STARTING_HOLD_MS auch ohne laufenden Prozess', async () => {
        const { watch, afterPoll } = watchWith([[job(before)], [running(after)]])
        await afterPoll(1)
        watch.holdStarting(checkedAttachId('aaaaaaaa'), before)
        vi.setSystemTime(Date.now() + STARTING_HOLD_MS)

        await afterPoll(2)
        expect(watch.clearedFrom(after)).toBe(before)
      })
    })

    it('verbindet zwei Sessions nicht, solange die alte noch gelistet ist', async () => {
      const { watch, afterPoll } = watchWith([[job(before)], [job(before), job(after)]])
      await afterPoll(1)
      await afterPoll(2)

      expect(watch.clearedFrom(after)).toBeUndefined()
    })
  })

  it('protokolliert nur den ersten Fehler einer Reihe', async () => {
    const failure = new Error('kaputt')
    const { afterPoll } = watchWith([[], failure, failure, failure, [], failure])
    const logged = log.error
    logged.mockClear()
    for (let n = 1; n <= 4; n++) await afterPoll(n)
    expect(logged).toHaveBeenCalledTimes(1)

    await afterPoll(5)
    await afterPoll(6)
    expect(logged).toHaveBeenCalledTimes(2)
  })
})
