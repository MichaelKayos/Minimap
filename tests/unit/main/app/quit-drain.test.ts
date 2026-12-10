import { describe, expect, it, vi } from 'vitest'
import { fakePtyPort } from '../../../fakes/pty'
import { terminalDrain } from '../../../../src/main/app/quit-drain'

/** `waitsForExitsOnQuit`: wie bei beiden Adaptern seit terminal/25. */
function setup(exits: Promise<void>[], waitsForExitsOnQuit = true) {
  const pty = fakePtyPort({ waitsForExitsOnQuit })
  const deps = {
    pty: pty.port,
    detachAll: vi.fn(),
    pendingExits: vi.fn(() => exits),
    waitMs: 5_000
  }
  return { deps, drain: terminalDrain(deps) }
}

describe('Ende der App mit hängenden Terminals', () => {
  it('wartet höchstens die Wartezeit ab dem Trennen, auch wenn ein Terminal nie endet', async () => {
    vi.useFakeTimers()
    try {
      const { deps, drain } = setup([new Promise(() => {})])
      drain.detach()
      expect(deps.detachAll).toHaveBeenCalledOnce()
      const settled = drain.settled()
      expect(settled).toBeInstanceOf(Promise)
      let done = false
      void settled!.then(() => (done = true))
      await vi.advanceTimersByTimeAsync(4_999)
      expect(done).toBe(false)
      await vi.advanceTimersByTimeAsync(1)
      expect(done).toBe(true)
    } finally {
      vi.useRealTimers()
    }
  })

  it('wartet nur so lange, bis die Terminals geendet haben', async () => {
    let finish!: () => void
    const { drain } = setup([new Promise<void>((done) => (finish = done))])
    drain.detach()
    finish()
    await expect(drain.settled()).resolves.toBeUndefined()
  })

  it('wartet nicht, wenn kein Terminal mehr endet', () => {
    const { drain } = setup([])
    drain.detach()
    expect(drain.settled()).toBeUndefined()
  })

  it('wartet der Port nicht auf das Ende der Terminals, wird nur getrennt', () => {
    const { deps, drain } = setup([new Promise(() => {})], false)
    drain.detach()
    expect(deps.detachAll).toHaveBeenCalled()
    expect(deps.pendingExits).not.toHaveBeenCalled()
    expect(drain.settled()).toBeUndefined()
  })
})
