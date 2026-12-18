// Flusskontrolle für jede Art (terminal/78, ADR 0026 Q38): Jedes Terminal zählt seine unbestätigte Ausgabe
// für sich. Ein Fenster, das langsam bestätigt, hält nur die PTY seines eigenen Terminals an.
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { TerminalId } from '@src/shared/brands'
import { OUTPUT_FLOW } from '@src/shared/terminal/output-flow'
import { fakePtyPort, type FakePty } from '@tests/fakes/pty'
import { aid, sid } from '@tests/fakes/session-id'
import type { FakePage } from '@tests/fakes/connection'
import { disposeTerminals, log, platform, terminalsFor, window, type Current } from './terminals.testutil'

const CHUNK = 10_000
const EVERY_MS = 10
/** So lange braucht das Fenster, bis es ein Stück bestätigt. */
const FAST_ACK_MS = 1
const SLOW_ACK_MS = 5_000

let built: ReturnType<typeof terminalsFor> | undefined

afterEach(() => {
  if (built) disposeTerminals(built.scopes)
  built = undefined
  vi.useRealTimers()
})

/** Ein Fenster, das jede Ausgabe nach `ackAfterMs` bestätigt, und was bei ihm ankam. */
function confirming(page: FakePage, ackAfterMs: number, ack: (terminalId: TerminalId, chars: number) => void) {
  let received = 0
  page.send.mockImplementation((channel, value) => {
    if (channel !== 'terminal.data') return
    const { terminalId, data } = value as { terminalId: TerminalId; data: string }
    received += data.length
    setTimeout(() => ack(terminalId, data.length), ackAfterMs)
  })
  return { received: () => received }
}

describe('Flusskontrolle je Terminal (terminal/78)', () => {
  it('ein langsames Fenster bremst nur sein eigenes Terminal', async () => {
    vi.useFakeTimers()
    const fake = fakePtyPort()
    const current: Current = { platform, port: fake.port, log }
    const own = terminalsFor(() => current)
    built = own
    const slowPage = window()
    const fastPage = window()
    const slow = confirming(slowPage, SLOW_ACK_MS, (terminalId, chars) =>
      own.terminals.ack({ terminalId }, chars, slowPage)
    )
    const fast = confirming(fastPage, FAST_ACK_MS, (terminalId, chars) =>
      own.terminals.ack({ terminalId }, chars, fastPage)
    )
    const attach = async (name: string, page: FakePage): Promise<FakePty> => {
      const target = { id: sid(name), attachId: aid(name), cwd: '/projekt' }
      await own.terminals.attachSession(target.id, { cols: 80, rows: 24 }, page, {
        lookUp: async () => target.attachId,
        check: async () => target
      })
      const pty = fake.last()
      pty.start()
      return pty
    }
    const slowPty = await attach('langsam', slowPage)
    const fastPty = await attach('schnell', fastPage)

    // Eine Sekunde lang schreiben beide Programme alle 10 ms 10 000 Zeichen, zusammen je 1 Million.
    const total = (1_000 / EVERY_MS) * CHUNK
    for (let at = 0; at < 1_000; at += EVERY_MS) {
      slowPty.output('a'.repeat(CHUNK))
      fastPty.output('b'.repeat(CHUNK))
      await vi.advanceTimersByTimeAsync(EVERY_MS)
    }

    // Das schnelle Fenster bekam alles, seine PTY hielt nie an.
    expect(fastPty.flow).toEqual([])
    expect(fast.received()).toBe(total)
    // Die PTY des langsamen hält an, sobald mehr als `highChars` unbestätigt unterwegs sind.
    expect(slowPty.paused).toBe(true)
    expect(slow.received()).toBeLessThanOrEqual(OUTPUT_FLOW.highChars + CHUNK)

    // Bestätigt es endlich, liest seine PTY weiter, und nach und nach kommt alles an.
    await vi.advanceTimersByTimeAsync(20 * SLOW_ACK_MS)
    expect(slowPty.flow.slice(0, 2)).toEqual(['pause', 'resume'])
    expect(slow.received()).toBe(total)
    expect(fastPty.flow).toEqual([])
  })
})
