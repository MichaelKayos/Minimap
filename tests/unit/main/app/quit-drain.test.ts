import { describe, expect, it, vi } from 'vitest'
import { fakePtyPort } from '../../../fakes/pty'
import { quitWaitMs, terminalDrain } from '@src/main/app/quit-drain'
import { unixPty } from '@src/main/adapters/node-pty/unix'

/** `waitsForExitsOnQuit`: wie auf jedem System seit terminal/54; `waitMs` wie unter Windows. */
function setup(exits: Promise<void>[], waitsForExitsOnQuit = true, waitMs = 5_000) {
  const pty = fakePtyPort({ waitsForExitsOnQuit })
  const deps = {
    pty: pty.port,
    detachAll: vi.fn(),
    pendingExits: vi.fn(() => exits),
    waitMs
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

  it('unter macOS und Linux wartet das Beenden höchstens 3 s, unter Windows unverändert 5 s (terminal/54)', async () => {
    expect(quitWaitMs('win32')).toBe(5_000)
    expect(quitWaitMs('darwin')).toBe(3_000)
    vi.useFakeTimers()
    try {
      // Eine Sitzung ohne Prozesse: Der Test ruft weder `ps` noch `process.kill`.
      const session = {
        processes: { list: () => Promise.resolve([]), listNow: () => [], signal: () => {} },
        wait: () => Promise.resolve()
      }
      const unix = unixPty({ error: vi.fn(), info: vi.fn() }, undefined, session)
      const deps = { pty: unix, detachAll: vi.fn(), pendingExits: () => [new Promise<void>(() => {})] }
      const drain = terminalDrain({ ...deps, waitMs: quitWaitMs('linux') })
      drain.detach()
      let done = false
      void drain.settled()!.then(() => (done = true))
      await vi.advanceTimersByTimeAsync(2_999)
      expect(done).toBe(false)
      await vi.advanceTimersByTimeAsync(1)
      expect(done).toBe(true)
    } finally {
      vi.useRealTimers()
    }
  })

  it('ein Port, der nicht warten muss: nur trennen', () => {
    const { deps, drain } = setup([new Promise(() => {})], false)
    drain.detach()
    expect(deps.detachAll).toHaveBeenCalled()
    expect(deps.pendingExits).not.toHaveBeenCalled()
    expect(drain.settled()).toBeUndefined()
  })

  it('der Port erfährt vom Beenden vor dem Trennen (beginQuit, terminal/54), auf jedem System', () => {
    for (const waits of [true, false]) {
      const order: string[] = []
      const pty = { waitsForExitsOnQuit: waits, beginQuit: () => void order.push('beginQuit') }
      const drain = terminalDrain({
        pty,
        detachAll: () => void order.push('detachAll'),
        pendingExits: () => [],
        waitMs: 1
      })
      drain.detach()
      expect(order).toEqual(['beginQuit', 'detachAll'])
    }
  })
})
