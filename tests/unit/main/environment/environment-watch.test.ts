/** `files.changed` für den ganzen Ordner einer offenen Umgebung (erweiterungen/20). */
import { join } from 'node:path'
import { absolutePath } from '@src/shared/brands'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  COLLECT_MS,
  createEnvironmentWatch,
  ENVIRONMENT_DEPTH,
  ENVIRONMENT_SKIP,
  FOLDERS_PER_BATCH
} from '@src/main/environment/environment-watch'
import { expectEvent, expectNoEvent, recordingEvents } from '@tests/fakes/event-sink'
import { fakeFileWatcher } from '@tests/fakes/file-watcher'

const environment = absolutePath('/env')

function setup() {
  const watcher = fakeFileWatcher({ ready: false })
  const events = recordingEvents()
  const log = { error: vi.fn() }
  const watch = createEnvironmentWatch({ watcher, events, log })
  /** Die Ordner aller `files.changed`, in der Reihenfolge; vorher: Es kam kein anderes Ereignis. */
  const folders = () => {
    expect(events.names().filter((name) => name !== 'files.changed')).toEqual([])
    return events.events.length === 0 ? [] : expectEvent(events, 'files.changed').map(({ payload }) => payload.folder)
  }
  return { watcher, events, log, watch, folders }
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('Wächter je Umgebung', () => {
  it('meldet eine extern bearbeitete Idee im gemeinsamen Ereignisstrom', async () => {
    const { watcher, watch, folders } = setup()
    watch.open(environment)
    watcher.at(environment)!.touch(join('.scratch', 'ideen', '03-suche.md'))
    await vi.advanceTimersByTimeAsync(COLLECT_MS)
    expect(folders()).toEqual(['.scratch/ideen'])
  })

  it('beobachtet den Ordner der Umgebung tief, ohne .git, node_modules, .claude und .minimap', () => {
    const { watcher, watch } = setup()
    watch.open(environment)

    expect(watcher.watches).toHaveLength(1)
    expect(watcher.at(environment)?.rule).toEqual({ depth: ENVIRONMENT_DEPTH, skip: ENVIRONMENT_SKIP })
    expect(ENVIRONMENT_SKIP).toEqual(['.git', 'node_modules', '.claude', '.minimap'])
    expect(ENVIRONMENT_DEPTH).toBeGreaterThan(3)
  })

  it('meldet nach der Sammelzeit je Ordner einmal, auch tief unten', async () => {
    const { watcher, watch, events, folders } = setup()
    watch.open(environment)
    const watched = watcher.at(environment)!

    watched.touch(join('src', 'main', 'a.ts'))
    watched.touch(join('src', 'main', 'b.ts'))
    watched.touch('README.md')
    expectNoEvent(events, 'files.changed')
    await vi.advanceTimersByTimeAsync(COLLECT_MS)

    expect(folders()).toEqual(['', 'src/main'])
    expect(events.names()).toEqual(['files.changed', 'files.changed'])
    expectEvent(events, 'files.changed', { environment, folder: '' })
  })

  it('ständige Änderungen kommen trotzdem an: die erste Meldung startet die Sammelzeit', async () => {
    const { watcher, watch, folders } = setup()
    watch.open(environment)
    const watched = watcher.at(environment)!

    for (let step = 0; step < 5; step++) {
      watched.touch(join('docs', `${step}.md`))
      await vi.advanceTimersByTimeAsync(COLLECT_MS / 2)
    }

    expect(folders()).toEqual(['docs', 'docs'])
  })

  it('über der Grenze und nach einem Rescan kommt ein Ereignis für die ganze Umgebung', async () => {
    const { watcher, watch, folders } = setup()
    watch.open(environment)
    const watched = watcher.at(environment)!

    for (let index = 0; index <= FOLDERS_PER_BATCH; index++) watched.touch(join(`ordner-${index}`, 'a.txt'))
    await vi.advanceTimersByTimeAsync(COLLECT_MS)
    watched.rescan()
    watched.touch(join('docs', 'a.md'))
    await vi.advanceTimersByTimeAsync(COLLECT_MS)

    expect(folders()).toEqual(['', ''])
  })

  it('ready meldet nichts, ein Fehler steht nur im Protokoll', async () => {
    const { watcher, watch, events, log } = setup()
    watch.open(environment)
    const watched = watcher.at(environment)!

    watched.emit({ kind: 'ready' })
    watched.emit({ kind: 'error', message: 'kaputt' })
    await vi.advanceTimersByTimeAsync(COLLECT_MS)

    expectNoEvent(events, 'files.changed')
    expect(events.names()).toEqual([])
    expect(log.error).toHaveBeenCalledOnce()
  })

  it('ein Wächter je Umgebung, auch für zwei Fenster; er endet mit dem letzten', async () => {
    const { watcher, watch, events } = setup()
    const first = watch.open(environment)
    const second = watch.open(environment)
    expect(watcher.watches).toHaveLength(1)

    first.dispose()
    expect(watcher.watches[0]!.closed).toBe(false)
    watcher.watches[0]!.touch('a.md')
    second.dispose()
    second.dispose()
    await vi.advanceTimersByTimeAsync(COLLECT_MS)

    expect(watcher.watches[0]!.closed).toBe(true)
    expectNoEvent(events, 'files.changed')
    expect(events.names()).toEqual([])
    watch.open(environment)
    expect(watcher.watches).toHaveLength(2)
  })
})
