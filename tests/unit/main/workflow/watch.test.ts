import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import {
  windowConnectionId,
  type Connection,
  type WindowConnection,
  type WindowConnection as Page
} from '@src/main/ports/connection'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { workflow } from '@src/shared/contract/workflow'
import type { PublishedWorkflowSnapshot, WorkflowSnapshot } from '@src/shared/workflow/model'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { ticket } from '../../builders'
import { memoryFiles } from '../../../fakes/memory-files'
import { fakeFileWatcher, type FakeFileWatcher, type FakeWatch } from '../../../fakes/file-watcher'

/** Der Wächter, von Hand bedient; je Test neu. */
let fake: FakeFileWatcher
const snapshotOf = (...titles: string[]): WorkflowSnapshot => ({
  root: '.scratch',
  features: [],
  tickets: titles.map((title) => ticket({ title })),
  unreadable: []
})
let current: WorkflowSnapshot
let rootMissing = false

vi.mock('@src/main/workflow/read', () => ({
  resolveRoot: async (_files: unknown, environment: string, root: string) =>
    rootMissing ? { problem: 'missing' } : { path: `${environment}/${root}` }
}))
/** Das Protokoll, das die Route sonst reicht. */
/** Die Bereiche der Fenster, wie der Zusammenbau sie reicht. */
const scopes = createConnectionScopes(vi.fn())
const log = { error: vi.fn(), info: vi.fn() }

import { createBoardWatch, type BoardWatch } from '@src/main/workflow/watch'
import type { BoardWorktree } from '@src/shared/workflow/worktree-tickets'

/** Der Wächter des Boards, je Fall neu: Zuhörer und Wächter gehören zu ihm, nicht zum Modul (architecture/94). Das Lesen ist ersetzt. */
let watch: BoardWatch
const onRepoConfigChange: BoardWatch['onRepoConfigChange'] = (listener) => watch.onRepoConfigChange(listener)
const onTemplatesChange: BoardWatch['onTemplatesChange'] = (folder, listener) =>
  watch.onTemplatesChange(folder, listener)
const showWorkflow = (environmentPath: AbsolutePath, root: string, target: WindowConnection): void =>
  watch.showWorkflow(environmentPath, root, target as unknown as Page)
const refreshWorkflow = (target: WindowConnection): void => watch.refreshWorkflow(target as unknown as Page)

let sent: { channel: string; value: unknown }[]
let contents: WindowConnection
const COLLECT = 120

const slashed = (path: string): string => path.replace(/[\\]/g, '/')
const configWatcher = (): FakeWatch =>
  fake.watches.find((watcher) => slashed(watcher.root).endsWith('.minimap/workflow.json'))!
const folderWatcher = (): FakeWatch => fake.watches.find((watcher) => slashed(watcher.root) === '/env/.scratch')!
const published = (): PublishedWorkflowSnapshot[] =>
  sent
    .filter((message) => message.channel === workflow.snapshot.channel)
    .map((message) => message.value as PublishedWorkflowSnapshot)
/** Die Stände ohne ihren Zähler; den prüft ein eigener Test. */
const snapshots = (): WorkflowSnapshot[] => published().map(({ revision: _revision, ...snapshot }) => snapshot)

beforeEach(() => {
  vi.useFakeTimers()
  fake = fakeFileWatcher()
  watch = createBoardWatch({
    files: memoryFiles({}),
    watcher: fake,
    scopeOf: scopes.scopeOf,
    log,
    readWorkflow: async () => current
  })
  sent = []
  current = snapshotOf('eins')
  rootMissing = false
  contents = {
    send: (channel: string, value: unknown) => sent.push({ channel, value }),
    isClosed: () => false,
    on: () => contents
  } as unknown as WindowConnection
})
afterEach(() => {
  scopes.endScopeOf(contents)
  vi.useRealTimers()
})

describe('Wächter des Workflow-Boards', () => {
  it('holt ein Ticket zwischen erster Lesung und Bereitschaft des Wächters genau einmal nach', async () => {
    fake = fakeFileWatcher({ ready: false })
    watch = createBoardWatch({
      files: memoryFiles({}),
      watcher: fake,
      scopeOf: scopes.scopeOf,
      log,
      readWorkflow: async () => current
    })
    showWorkflow(absolutePath('/env'), '.scratch', contents)
    await vi.advanceTimersByTimeAsync(0)
    expect(snapshots()).toEqual([snapshotOf('eins')])
    current = snapshotOf('eins', 'Ziel')
    folderWatcher().emit({ kind: 'ready' })
    await vi.advanceTimersByTimeAsync(COLLECT)
    expect(snapshots()).toEqual([snapshotOf('eins'), current])
    folderWatcher().touch()
    await vi.advanceTimersByTimeAsync(COLLECT)
    expect(snapshots()).toHaveLength(2)
  })
  it('meldet beim Zeigen den Stand und beobachtet Basisordner und .minimap/workflow.json', async () => {
    showWorkflow(absolutePath('/env'), '.scratch', contents)
    await vi.advanceTimersByTimeAsync(0)
    expect(snapshots()).toEqual([current])
    expect(folderWatcher()).toBeDefined()
    expect(configWatcher()).toBeDefined()
  })

  it('meldet eine Änderung an .minimap/workflow.json von außen gesammelt dem Board (workflow-board/41)', async () => {
    const heard: [string, Connection][] = []
    onRepoConfigChange((environment, target) => heard.push([environment, target]))
    showWorkflow(absolutePath('/env'), '.scratch', contents)
    await vi.advanceTimersByTimeAsync(0)

    const config = configWatcher()
    config.touch()
    config.touch()
    await vi.advanceTimersByTimeAsync(COLLECT - 1)
    expect(heard).toEqual([])
    await vi.advanceTimersByTimeAsync(1)
    expect(heard).toEqual([['/env', contents]])
  })

  it('meldet nach dem Freigeben des Zuhörers nichts mehr (reliability/10)', async () => {
    const heard: string[] = []
    const listener = onRepoConfigChange((environment) => heard.push(environment))
    listener.dispose()
    showWorkflow(absolutePath('/env'), '.scratch', contents)
    await vi.advanceTimersByTimeAsync(0)
    configWatcher().touch()
    await vi.advanceTimersByTimeAsync(COLLECT)
    expect(heard).toEqual([])
  })

  it('beobachtet die Datei weiter, wenn nur der Basisordner wechselt, und meldet nicht mehr nach dem Schließen', async () => {
    const heard: string[] = []
    onRepoConfigChange((environment) => heard.push(environment))
    showWorkflow(absolutePath('/env'), '.scratch', contents)
    await vi.advanceTimersByTimeAsync(0)
    const config = configWatcher()
    showWorkflow(absolutePath('/env'), 'tickets', contents)
    await vi.advanceTimersByTimeAsync(0)
    expect(config.closed).toBe(false)

    config.touch()
    scopes.endScopeOf(contents)
    await vi.advanceTimersByTimeAsync(COLLECT * 2)
    expect(heard).toEqual([])
    expect(config.closed).toBe(true)
  })

  it('gibt aufeinanderfolgenden Ständen eines Fensters steigende revision, auch nach einem Wechsel des Basisordners (architecture/82)', async () => {
    showWorkflow(absolutePath('/env'), '.scratch', contents)
    await vi.advanceTimersByTimeAsync(0)
    current = snapshotOf('eins', 'zwei')
    folderWatcher().touch()
    await vi.advanceTimersByTimeAsync(COLLECT)
    current = snapshotOf('drei')
    showWorkflow(absolutePath('/env'), 'tickets', contents)
    await vi.advanceTimersByTimeAsync(0)

    expect(published().map(({ revision }) => revision)).toEqual([1, 2, 3])
  })

  it('liest nach einer Änderung im Ordner neu und meldet nur einen geänderten Stand', async () => {
    showWorkflow(absolutePath('/env'), '.scratch', contents)
    await vi.advanceTimersByTimeAsync(0)
    expect(snapshots()).toHaveLength(1)

    folderWatcher().touch()
    await vi.advanceTimersByTimeAsync(COLLECT)
    expect(snapshots()).toHaveLength(1)

    current = snapshotOf('eins', 'zwei')
    folderWatcher().touch()
    await vi.advanceTimersByTimeAsync(COLLECT)
    expect(snapshots()).toEqual([snapshotOf('eins'), snapshotOf('eins', 'zwei')])
  })

  it('liest nach einem eigenen Schreiben gleich neu', async () => {
    showWorkflow(absolutePath('/env'), '.scratch', contents)
    await vi.advanceTimersByTimeAsync(0)
    current = snapshotOf('neu')
    refreshWorkflow(contents)
    await vi.advanceTimersByTimeAsync(COLLECT)
    expect(snapshots().at(-1)).toEqual(current)
  })

  it('beobachtet einen fehlenden Basisordner an seiner Stelle und liest neu, sobald der Wächter ihn meldet', async () => {
    rootMissing = true
    current = { ...snapshotOf(), problem: 'missing' }
    showWorkflow(absolutePath('/env'), '.scratch', contents)
    // Der Abgleich nach ready gehört noch zum Start, vor der Änderung ohne Meldung.
    await vi.advanceTimersByTimeAsync(COLLECT)
    expect(snapshots()).toEqual([current])

    // Keine eigene Wiederholung: Ohne Meldung liest die App nicht neu.
    current = snapshotOf('da')
    await vi.advanceTimersByTimeAsync(5_000)
    expect(snapshots()).toHaveLength(1)

    folderWatcher().rescan()
    await vi.advanceTimersByTimeAsync(COLLECT)
    expect(snapshots().at(-1)).toEqual(current)
  })

  it('beobachtet den lokalen Vorlagenordner einmal je Prozess, für alle Fenster (performance/01)', async () => {
    const heard: [string, Connection][] = []
    onTemplatesChange('/lokal/templates', (environmentPath, page) => heard.push([environmentPath, page]))
    const first = { ...contents, id: windowConnectionId(1), pageId: 1 } as unknown as WindowConnection
    const other = { ...contents, id: windowConnectionId(2), pageId: 2 } as unknown as WindowConnection
    showWorkflow(absolutePath('/env'), '.scratch', first)
    showWorkflow(absolutePath('/env2'), '.scratch', other)
    await vi.advanceTimersByTimeAsync(0)
    const local = fake.watches.filter((watcher) => watcher.root === '/lokal/templates')
    expect(local).toHaveLength(1)
    // Die Vorlagen im Repository bleiben je Fenster.
    expect(fake.watches.filter((watcher) => slashed(watcher.root).endsWith('.minimap/templates'))).toHaveLength(2)

    local[0]!.touch()
    await vi.advanceTimersByTimeAsync(COLLECT)
    expect(heard).toEqual([
      ['/env', first],
      ['/env2', other]
    ])

    scopes.endScopeOf(first)
    expect(local[0]!.closed).toBe(false)
    scopes.endScopeOf(other)
    expect(local[0]!.closed).toBe(true)
  })

  it('liest und beobachtet den Basisordner jedes aktiven Worktrees und folgt deren Änderung (worktree-management/12)', async () => {
    let active: BoardWorktree[] = [
      { path: '/wt/board-12', owner: { kind: 'ticket', feature: 'alpha', number: '01' }, changed: [], committed: [] }
    ]
    const reads: [string, boolean][] = []
    const copy = { ...current.tickets[0]!, title: 'im Worktree', worktree: '/wt/board-12' }
    watch = createBoardWatch({
      files: memoryFiles({}),
      watcher: fake,
      scopeOf: scopes.scopeOf,
      log,
      readWorkflow: async (_files, environment, _root, options) => {
        reads.push([environment, !!options?.worktree])
        return options?.worktree ? { ...current, tickets: [copy] } : current
      },
      worktreesOf: () => active
    })
    showWorkflow(absolutePath('/env'), '.scratch', contents)
    await vi.advanceTimersByTimeAsync(0)
    expect(reads).toEqual([
      ['/env', false],
      ['/wt/board-12', true]
    ])
    expect(
      snapshots()
        .at(-1)
        ?.tickets.map(({ title }) => title)
    ).toEqual(['im Worktree'])
    const copyWatcher = fake.at('/wt/board-12/.scratch')!
    expect(copyWatcher.rule).toEqual({ depth: 2 })

    // Eine Änderung im Worktree liest neu.
    reads.length = 0
    copyWatcher.touch('alpha')
    await vi.advanceTimersByTimeAsync(COLLECT)
    expect(reads).toEqual([
      ['/env', false],
      ['/wt/board-12', true]
    ])

    // Zusammengeführt oder aufgeräumt: wieder nur der Hauptordner, ohne Wächter im Worktree.
    active = []
    watch.worktreesChanged('/env')
    await vi.advanceTimersByTimeAsync(COLLECT)
    expect(copyWatcher.closed).toBe(true)
    expect(
      snapshots()
        .at(-1)
        ?.tickets.map(({ title }) => title)
    ).toEqual(['eins'])
  })

  it('eine Änderung der Worktrees einer anderen Umgebung lässt das Fenster in Ruhe', async () => {
    showWorkflow(absolutePath('/env'), '.scratch', contents)
    // Der Abgleich nach ready gehört noch zum Start, vor der Änderung ohne Meldung.
    await vi.advanceTimersByTimeAsync(COLLECT)
    const before = published().length
    current = snapshotOf('zwei')
    watch.worktreesChanged('/anders')
    await vi.advanceTimersByTimeAsync(COLLECT)
    expect(published()).toHaveLength(before)
  })
})
