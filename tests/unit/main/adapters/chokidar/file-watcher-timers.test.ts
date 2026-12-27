/**
 * Wann der chokidar-Adapter selbst nach der Wurzel sieht (performance/01), mit
 * falschen Zeitgebern: chokidar und `realpath`/`stat` sind nachgebaut, der
 * Test löst ihre Ereignisse von Hand aus. Nichts hängt an echter Zeit.
 */
import { EventEmitter } from 'node:events'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { WatchEvent } from '@src/main/ports/file-watcher'

/** Ein nachgebauter chokidar-Wächter: Der Test sendet `ready`, `raw` und `error`. */
class FakeChokidar extends EventEmitter {
  closed = false
  readonly path: string
  constructor(path: string) {
    super()
    this.path = path
  }
  close(): Promise<void> {
    this.closed = true
    return Promise.resolve()
  }
}

const fake = vi.hoisted(() => ({
  watchers: [] as unknown[],
  /** Ob es die Wurzel gibt. */
  present: true
}))

vi.mock('chokidar', () => ({
  watch: (path: string) => {
    const watcher = new FakeChokidar(path)
    fake.watchers.push(watcher)
    return watcher
  }
}))

vi.mock('node:fs/promises', async (original) => ({
  ...(await original<typeof import('node:fs/promises')>()),
  realpath: vi.fn((path: string) => (fake.present ? Promise.resolve(path) : Promise.reject(new Error('ENOENT')))),
  stat: vi.fn(() => Promise.resolve({ dev: 1, ino: 2, isDirectory: () => true }))
}))

const { realpath, stat } = await import('node:fs/promises')
const { chokidarFileWatcher } = await import('@src/main/adapters/chokidar/file-watcher')

const ROOT = '/umgebung/docs'
const watchers = (): FakeChokidar[] => fake.watchers as FakeChokidar[]
const lastWatcher = (): FakeChokidar => watchers().at(-1)!
/** Nach der Wurzel gesehen: `realpath` und `stat` zusammen. */
const lookups = (): number => vi.mocked(realpath).mock.calls.length + vi.mocked(stat).mock.calls.length

let events: WatchEvent[]

beforeEach(() => {
  vi.useFakeTimers()
  fake.watchers.length = 0
  fake.present = true
  events = []
  vi.mocked(realpath).mockClear()
  vi.mocked(stat).mockClear()
})

afterEach(() => {
  vi.useRealTimers()
})

/** Beobachtet `ROOT` und lässt den ersten Wächter bereit melden. */
async function watchReady(): Promise<{ close(): void }> {
  const watch = chokidarFileWatcher().watch(ROOT, { depth: 0 }, (event) => events.push(event))
  await vi.advanceTimersByTimeAsync(0)
  expect(watchers()).toHaveLength(1)
  lastWatcher().emit('ready')
  expect(events).toEqual([{ kind: 'ready' }])
  return watch
}

describe('chokidar-Adapter: kein Dauer-Polling (performance/01)', () => {
  it('ruft bei einem vorhandenen Ordner im Leerlauf über 10 s weder stat noch realpath', async () => {
    const watch = await watchReady()
    vi.mocked(realpath).mockClear()
    vi.mocked(stat).mockClear()

    await vi.advanceTimersByTimeAsync(10_000)
    expect(lookups()).toBe(0)
    expect(watchers()).toHaveLength(1)
    expect(vi.getTimerCount()).toBe(0)
    watch.close()
  })

  it('sieht nach, solange die Wurzel fehlt, und hört damit auf, sobald sie da ist', async () => {
    fake.present = false
    const watch = await watchReady()
    vi.mocked(realpath).mockClear()

    await vi.advanceTimersByTimeAsync(10_000)
    expect(vi.mocked(realpath).mock.calls.length).toBeGreaterThanOrEqual(4)

    fake.present = true
    await vi.advanceTimersByTimeAsync(2_000)
    expect(watchers()).toHaveLength(2)
    lastWatcher().emit('ready')
    expect(events.at(-1)).toEqual({ kind: 'rescan' })
    vi.mocked(realpath).mockClear()
    vi.mocked(stat).mockClear()
    await vi.advanceTimersByTimeAsync(10_000)
    expect(lookups()).toBe(0)
    watch.close()
  })

  it('ein Fehler führt zu error, einem neuen Anhängen und rescan', async () => {
    const watch = await watchReady()
    const first = lastWatcher()

    first.emit('error', new Error('EMFILE'))
    expect(events.at(-1)).toEqual({ kind: 'error', message: 'EMFILE' })
    // Nicht sofort: Ein bleibender Fehler soll nicht im Kreis laufen.
    expect(watchers()).toHaveLength(1)

    await vi.advanceTimersByTimeAsync(2_000)
    expect(first.closed).toBe(true)
    expect(watchers()).toHaveLength(2)
    expect(lastWatcher().path).toBe(ROOT)
    lastWatcher().emit('ready')
    expect(events.at(-1)).toEqual({ kind: 'rescan' })

    // Danach wieder Ruhe.
    vi.mocked(realpath).mockClear()
    vi.mocked(stat).mockClear()
    await vi.advanceTimersByTimeAsync(10_000)
    expect(lookups()).toBe(0)
    watch.close()
  })

  it('ein rohes Ereignis ohne Dateinamen führt zu rescan', async () => {
    const watch = await watchReady()

    lastWatcher().emit('raw', 'rename', null, { watchedPath: ROOT })
    expect(events.at(-1)).toEqual({ kind: 'rescan' })
    watch.close()
  })

  it('nach close kommt nichts mehr, und kein Zeitgeber bleibt', async () => {
    fake.present = false
    const watch = await watchReady()
    watch.close()
    lastWatcher().emit('error', new Error('spät'))

    await vi.advanceTimersByTimeAsync(10_000)
    expect(events).toEqual([{ kind: 'ready' }])
    expect(vi.getTimerCount()).toBe(0)
  })
})

/** Wie chokidar `lstat` scheitern lässt: ein Fehler von Node mit `code` und `syscall`. */
function lstatError(code: string): Error {
  return Object.assign(new Error(`${code}: operation not permitted, lstat '${ROOT}\\01.md'`), {
    code,
    syscall: 'lstat'
  })
}

describe('chokidar-Adapter: Löschen unter Windows (testarchitektur/89)', () => {
  it('ein EPERM von lstat unter Windows ist kein error; der Wächter hängt neu an und meldet rescan', async () => {
    const watch = chokidarFileWatcher({ platform: 'win32' }).watch(ROOT, { depth: 0 }, (event) => events.push(event))
    await vi.advanceTimersByTimeAsync(0)
    lastWatcher().emit('ready')
    lastWatcher().emit('error', lstatError('EPERM'))
    expect(events).toEqual([{ kind: 'ready' }])
    await vi.advanceTimersByTimeAsync(2_000)
    expect(watchers()).toHaveLength(2)
    lastWatcher().emit('ready')
    expect(events).toEqual([{ kind: 'ready' }, { kind: 'rescan' }])
    watch.close()
  })

  it('außerhalb von Windows und bei anderen Fehlern bleibt es error', async () => {
    const posix = chokidarFileWatcher({ platform: 'linux' }).watch(ROOT, { depth: 0 }, (event) => events.push(event))
    await vi.advanceTimersByTimeAsync(0)
    lastWatcher().emit('ready')
    lastWatcher().emit('error', lstatError('EPERM'))
    expect(events.at(-1)).toMatchObject({ kind: 'error' })
    posix.close()

    events = []
    const windows = chokidarFileWatcher({ platform: 'win32' }).watch(ROOT, { depth: 0 }, (event) => events.push(event))
    await vi.advanceTimersByTimeAsync(0)
    lastWatcher().emit('ready')
    lastWatcher().emit('error', lstatError('EACCES'))
    expect(events.at(-1)).toMatchObject({ kind: 'error' })
    windows.close()
  })
})
