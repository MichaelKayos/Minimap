/** Die Überwachung der Liste im stdio-Server `minimap` übersteht eine gescheiterte Meldung und eine gescheiterte Frage. */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { toldOperations } from '@src/main/adapters/agent-api-stdio/told-operations'
import { echo } from '@tests/support/agent-api-example'

// Die Fake-Timer von Vitest fassen `node:timers/promises` nicht an; so laufen die Pausen über den Timer, den sie fassen.
vi.mock('node:timers/promises', () => ({
  setTimeout: (ms: number) => new Promise((resolve) => void setTimeout(resolve, ms))
}))

afterEach(() => void vi.useRealTimers())

describe('toldOperations', () => {
  it('meldet die nächste Änderung auch, wenn die vorige Meldung scheiterte', async () => {
    const ended = new AbortController()
    const answers = [['demo.echo'], [], ['demo.echo']]
    const changed = vi.fn(async () => {})
    changed.mockRejectedValueOnce(new Error('Verbindung weg'))
    const list = {
      ended: ended.signal,
      ask: async () => answers.shift() ?? new Promise<never>(() => {})
    }
    await toldOperations([echo], list, changed)()
    await vi.waitFor(() => expect(changed).toHaveBeenCalledTimes(2))
    ended.abort()
  })

  it('fragt nach einer gescheiterten Frage später erneut', async () => {
    vi.useFakeTimers()
    const ended = new AbortController()
    const changed = vi.fn(async () => {})
    const ask = vi
      .fn<() => Promise<readonly string[] | undefined>>()
      .mockResolvedValueOnce(['demo.echo'])
      .mockRejectedValueOnce(new Error('Tür weg'))
      .mockResolvedValueOnce([])
      .mockImplementation(() => new Promise(() => {}))
    await toldOperations([echo], { ended: ended.signal, ask }, changed)()
    await vi.advanceTimersByTimeAsync(30_000)
    expect(changed).toHaveBeenCalledOnce()
    ended.abort()
  })
})
