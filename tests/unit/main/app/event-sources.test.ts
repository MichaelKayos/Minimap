import { jsonBoardConfig } from '@src/main/adapters/app-data/board-config'
/** Die Quellen der Ereignisse je offener Umgebung im Zusammenbau (erweiterungen/20). */
import { absolutePath } from '@src/shared/brands'
import type { WorkflowSnapshot } from '@src/shared/workflow/model'
import { expect, it, vi } from 'vitest'
import { environmentEventSources } from '@src/main/app/event-sources'
import type { Board } from '@src/main/workflow'
import { fakeAppData } from '@tests/fakes/app-data'
import { recordingEvents } from '@tests/fakes/event-sink'
import { fakeFileWatcher } from '@tests/fakes/file-watcher'
import { memoryFiles } from '@tests/fakes/memory-files'
import { ticket } from '../../builders'

const environment = absolutePath('/env')
type SnapshotListener = Parameters<Board['watch']['onSnapshot']>[0]

function setup() {
  const watcher = fakeFileWatcher()
  const events = recordingEvents()
  let listener: SnapshotListener | undefined
  const unsubscribe = vi.fn()
  const board = {
    watch: {
      onSnapshot: (next: SnapshotListener) => {
        listener = next
        return { dispose: unsubscribe }
      }
    }
  } as unknown as Board
  const watchStatus = vi.fn()
  const sources = environmentEventSources(
    {
      watcher,
      files: memoryFiles({}),
      boardConfig: jsonBoardConfig(fakeAppData()),
      events,
      board,
      log: { error: vi.fn() }
    },
    () => ({ watchStatus })
  )
  const snapshot = (...paths: string[]): WorkflowSnapshot => ({
    root: '.scratch',
    features: [],
    tickets: paths.map((path) => ticket({ path, hash: path })),
    unreadable: []
  })
  return { watcher, events, sources, watchStatus, unsubscribe, snapshot, listener: () => listener! }
}

it('ein Fenster einer Umgebung beginnt Wächter und Abfrage des Status; mit ihm enden Wächter und Beiträge', () => {
  const { watcher, sources, watchStatus } = setup()
  const alongside = { dispose: vi.fn() }

  const opened = sources.opened(environment, alongside)
  expect(watcher.at(environment)).toBeDefined()
  expect(watchStatus).toHaveBeenCalledOnce()
  opened.dispose()

  expect(watcher.watches[0]!.closed).toBe(true)
  expect(alongside.dispose).toHaveBeenCalledOnce()
})

it('jeder Stand des Boards geht in den Vergleich: ein neues Ticket meldet ticket.created, nach dem Schließen nicht', async () => {
  const { events, sources, snapshot, listener } = setup()
  const page = {} as never
  const opened = sources.opened(environment, { dispose: vi.fn() })

  listener()(environment, page, snapshot())
  listener()(environment, page, snapshot('.scratch/a/issues/01-a.md'))
  await vi.waitFor(() => expect(events.names()).toEqual(['ticket.created']))
  opened.dispose()
  listener()(environment, page, snapshot('.scratch/a/issues/01-a.md', '.scratch/a/issues/02-b.md'))
  await new Promise((done) => setTimeout(done, 20))

  expect(events.names()).toEqual(['ticket.created'])
})

it('der Abbau meldet den Board-Wächter ab und schließt alle Wächter', () => {
  const { watcher, sources, unsubscribe } = setup()
  sources.opened(environment, { dispose: vi.fn() })
  sources.dispose()
  expect(unsubscribe).toHaveBeenCalledOnce()
  expect(watcher.watches[0]!.closed).toBe(true)
})
