import { expect, it, vi } from 'vitest'
import { guardStore } from '@src/main/autopilot/guard-store'
import { world, ENV } from './watcher-world'

it('erkennt die Freigabe durch den Prozess ohne Fenster', () => {
  const { deps } = world()
  let locked = true
  const store = guardStore(
    deps.store,
    { busy: () => locked, acquire: () => !locked, release: vi.fn(), dispose: vi.fn() },
    (path) => path
  )
  const changed = vi.fn()
  vi.useFakeTimers()
  try {
    const stop = store.watch(ENV, changed)
    expect(store.busy(ENV)).toBe(true)
    expect(store.take(ENV)).toBe(false)
    locked = false
    vi.advanceTimersByTime(2000)
    expect(changed).toHaveBeenCalledTimes(2)
    expect(store.busy(ENV)).toBe(false)
    expect(store.take(ENV)).toBe(true)
    stop?.()
  } finally {
    vi.useRealTimers()
  }
})

it('hält die Sperre nach dem Ausschalten bis zum letzten Git-Schritt', async () => {
  const { deps } = world()
  const release = vi.fn()
  const store = guardStore(
    deps.store,
    { busy: () => false, acquire: () => true, release, dispose: vi.fn() },
    (path) => path
  )
  expect(store.take(ENV)).toBe(true)
  await store.writing(ENV, async () => {
    store.release(ENV)
    expect(release).not.toHaveBeenCalled()
    expect(store.take(ENV)).toBe(false)
  })
  expect(release).toHaveBeenCalledWith(ENV)
})

it('nimmt die Sperre nach dem Neuladen des Fensters wieder, sobald der laufende Vorgang sie abgegeben hat', async () => {
  const { deps } = world()
  deps.store.saveConfig(ENV, { ...deps.store.config(ENV), on: true })
  const acquire = vi.fn(() => true)
  const store = guardStore(
    deps.store,
    { busy: () => false, acquire, release: vi.fn(), dispose: vi.fn() },
    (path) => path
  )
  vi.useFakeTimers()
  try {
    const before = store.watch(ENV, vi.fn())
    let finish = () => {}
    const stopping = store.writing(ENV, () => new Promise<void>((done) => (finish = done)))
    before?.()
    const changed = vi.fn()
    const after = store.watch(ENV, changed)
    expect(store.config(ENV).on).toBe(false)
    finish()
    await stopping
    vi.advanceTimersByTime(2000)
    expect(store.config(ENV).on).toBe(true)
    vi.advanceTimersByTime(10_000)
    expect(changed).toHaveBeenCalledTimes(1)
    expect(acquire).toHaveBeenCalledTimes(2)
    after?.()
  } finally {
    vi.useRealTimers()
  }
})
