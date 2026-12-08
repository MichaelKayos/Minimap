import { describe, expect, it, vi } from 'vitest'
import { fakePtyPort } from '../../../tests/fakes/pty'
import { quitAfterTerminals } from './quit-drain'

/** `waitsForExitsOnQuit`: wie unter Windows mit seinem PTY-Helfer. */
function setup(exits: Promise<void>[], waitsForExitsOnQuit = true) {
  const pty = fakePtyPort({ waitsForExitsOnQuit })
  const deps = {
    pty: pty.port,
    detachAll: vi.fn(),
    pendingExits: () => exits,
    quit: vi.fn(),
    waitMs: 5_000
  }
  const event = () => ({ preventDefault: vi.fn() })
  return { deps, shutdowns: () => pty.calls.shutdown, handle: quitAfterTerminals(deps), event }
}

describe('Ende der App mit hängenden Terminals', () => {
  it('lässt nach abgelaufener Wartezeit das Ende zu, auch wenn ein Terminal nie endet', async () => {
    vi.useFakeTimers()
    const { deps, shutdowns, handle, event } = setup([new Promise(() => {})])
    const first = event()
    handle(first)
    expect(first.preventDefault).toHaveBeenCalled()
    expect(deps.quit).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(5_000)
    expect(shutdowns()).toBe(1)
    expect(deps.quit).toHaveBeenCalledOnce()
    // app.quit() löst will-quit erneut aus: Jetzt darf die App enden.
    const second = event()
    handle(second)
    expect(second.preventDefault).not.toHaveBeenCalled()
    vi.useRealTimers()
  })

  it('wartet nicht, wenn kein Terminal mehr endet', () => {
    const { shutdowns, handle, event } = setup([])
    const only = event()
    handle(only)
    expect(only.preventDefault).not.toHaveBeenCalled()
    expect(shutdowns()).toBe(1)
  })

  it('ein zweites will-quit während des Wartens startet kein zweites Warten', async () => {
    let finish!: () => void
    const { deps, handle, event } = setup([new Promise<void>((done) => (finish = done))])
    handle(event())
    const during = event()
    handle(during)
    expect(during.preventDefault).toHaveBeenCalled()
    finish()
    await vi.waitFor(() => expect(deps.quit).toHaveBeenCalledOnce())
  })

  it('unter macOS und Linux wartet der Port nicht: nichts aufgehalten', () => {
    const { deps, shutdowns, handle, event } = setup([new Promise(() => {})], false)
    const only = event()
    handle(only)
    expect(deps.detachAll).toHaveBeenCalled()
    expect(only.preventDefault).not.toHaveBeenCalled()
    expect(shutdowns()).toBe(0)
  })
})
