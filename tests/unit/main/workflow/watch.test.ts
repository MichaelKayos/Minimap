import type { WebContents } from 'electron'
import type { FileWatcher, WatchEvent } from '../../../../src/main/ports/file-watcher'
import type { Page } from '../../../../src/main/ports/page'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { workflow } from '../../../../src/shared/contract/workflow'
import type { PublishedWorkflowSnapshot, WorkflowSnapshot } from '../../../../src/shared/workflow/model'
import { createWindowScopes } from '../../../../src/main/page/window-scope'
import { ticket } from '../../builders'
import { memoryFiles } from '../../../fakes/memory-files'

/** Ein Wächter (Port `FileWatcher`), von Hand bedient. */
class FakeWatcher {
  closed = false
  readonly path: string
  private readonly on: (event: WatchEvent) => void
  constructor(path: string, on: (event: WatchEvent) => void) {
    this.path = path
    this.on = on
  }
  touch(): void {
    this.on({ kind: 'touched', path: `${this.path}/x` })
  }
  rescan(): void {
    this.on({ kind: 'rescan' })
  }
  close(): void {
    this.closed = true
  }
}
const watchers: FakeWatcher[] = []
const snapshotOf = (...titles: string[]): WorkflowSnapshot => ({
  root: '.scratch',
  features: [],
  tickets: titles.map((title) => ticket({ title })),
  unreadable: []
})
let current: WorkflowSnapshot
let rootMissing = false

const files: FileWatcher = {
  watch(path, _rule, on) {
    const watcher = new FakeWatcher(path, on)
    watchers.push(watcher)
    return watcher
  }
}
vi.mock('../../../../src/main/workflow/read', () => ({
  resolveRoot: async (_files: unknown, _environment: string, root: string) =>
    rootMissing ? { problem: 'missing' } : { path: `/env/${root}` },
  readWorkflow: async () => current
}))
/** Das Protokoll, das die Route sonst reicht. */
/** Die Bereiche der Fenster, wie der Zusammenbau sie reicht. */
const scopes = createWindowScopes(vi.fn())
const log = { error: vi.fn(), info: vi.fn() }

import {
  onRepoConfigChange,
  onTemplatesChange,
  refreshWorkflow,
  showWorkflow as show
} from '../../../../src/main/workflow/watch'

/** Das Lesen ist ersetzt: Der Datei-Port wird nur weitergereicht. */
const showWorkflow = (environmentPath: string, root: string, target: WebContents): void =>
  show(memoryFiles({}), environmentPath, root, target, scopes.scopeOf, log, files)

let sent: { channel: string; value: unknown }[]
let contents: WebContents
const COLLECT = 120

const slashed = (path: string): string => path.replace(/[\\]/g, '/')
const configWatcher = (): FakeWatcher =>
  watchers.find((watcher) => slashed(watcher.path).endsWith('.minimap/workflow.json'))!
const folderWatcher = (): FakeWatcher => watchers.find((watcher) => slashed(watcher.path) === '/env/.scratch')!
const published = (): PublishedWorkflowSnapshot[] =>
  sent
    .filter((message) => message.channel === workflow.snapshot.channel)
    .map((message) => message.value as PublishedWorkflowSnapshot)
/** Die Stände ohne ihren Zähler; den prüft ein eigener Test. */
const snapshots = (): WorkflowSnapshot[] => published().map(({ revision: _revision, ...snapshot }) => snapshot)

beforeEach(() => {
  vi.useFakeTimers()
  watchers.length = 0
  sent = []
  current = snapshotOf('eins')
  rootMissing = false
  contents = {
    send: (channel: string, value: unknown) => sent.push({ channel, value }),
    isDestroyed: () => false,
    on: () => contents
  } as unknown as WebContents
})
afterEach(() => {
  scopes.endScopeOf(contents)
  onRepoConfigChange(() => undefined)
  vi.useRealTimers()
})

describe('Wächter des Workflow-Boards', () => {
  it('meldet beim Zeigen den Stand und beobachtet Basisordner und .minimap/workflow.json', async () => {
    showWorkflow('/env', '.scratch', contents)
    await vi.advanceTimersByTimeAsync(0)
    expect(snapshots()).toEqual([current])
    expect(folderWatcher()).toBeDefined()
    expect(configWatcher()).toBeDefined()
  })

  it('meldet eine Änderung an .minimap/workflow.json von außen gesammelt dem Board (workflow-board/41)', async () => {
    const heard: [string, Page][] = []
    onRepoConfigChange((environment, target) => heard.push([environment, target]))
    showWorkflow('/env', '.scratch', contents)
    await vi.advanceTimersByTimeAsync(0)

    const config = configWatcher()
    config.touch()
    config.touch()
    await vi.advanceTimersByTimeAsync(COLLECT - 1)
    expect(heard).toEqual([])
    await vi.advanceTimersByTimeAsync(1)
    expect(heard).toEqual([['/env', contents]])
  })

  it('meldet nach dem Freigeben des Zuhörers nichts mehr (technik/165)', async () => {
    const heard: string[] = []
    const listener = onRepoConfigChange((environment) => heard.push(environment))
    listener.dispose()
    showWorkflow('/env', '.scratch', contents)
    await vi.advanceTimersByTimeAsync(0)
    configWatcher().touch()
    await vi.advanceTimersByTimeAsync(COLLECT)
    expect(heard).toEqual([])
  })

  it('beobachtet die Datei weiter, wenn nur der Basisordner wechselt, und meldet nicht mehr nach dem Schließen', async () => {
    const heard: string[] = []
    onRepoConfigChange((environment) => heard.push(environment))
    showWorkflow('/env', '.scratch', contents)
    await vi.advanceTimersByTimeAsync(0)
    const config = configWatcher()
    showWorkflow('/env', 'tickets', contents)
    await vi.advanceTimersByTimeAsync(0)
    expect(config.closed).toBe(false)

    config.touch()
    scopes.endScopeOf(contents)
    await vi.advanceTimersByTimeAsync(COLLECT * 2)
    expect(heard).toEqual([])
    expect(config.closed).toBe(true)
  })

  it('gibt aufeinanderfolgenden Ständen eines Fensters steigende revision, auch nach einem Wechsel des Basisordners (technik/149)', async () => {
    showWorkflow('/env', '.scratch', contents)
    await vi.advanceTimersByTimeAsync(0)
    current = snapshotOf('eins', 'zwei')
    folderWatcher().touch()
    await vi.advanceTimersByTimeAsync(COLLECT)
    current = snapshotOf('drei')
    showWorkflow('/env', 'tickets', contents)
    await vi.advanceTimersByTimeAsync(0)

    expect(published().map(({ revision }) => revision)).toEqual([1, 2, 3])
  })

  it('liest nach einer Änderung im Ordner neu und meldet nur einen geänderten Stand', async () => {
    showWorkflow('/env', '.scratch', contents)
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
    showWorkflow('/env', '.scratch', contents)
    await vi.advanceTimersByTimeAsync(0)
    current = snapshotOf('neu')
    refreshWorkflow(contents, scopes.scopeOf)
    await vi.advanceTimersByTimeAsync(COLLECT)
    expect(snapshots().at(-1)).toEqual(current)
  })

  it('beobachtet einen fehlenden Basisordner an seiner Stelle und liest neu, sobald der Wächter ihn meldet', async () => {
    rootMissing = true
    current = { ...snapshotOf(), problem: 'missing' }
    showWorkflow('/env', '.scratch', contents)
    await vi.advanceTimersByTimeAsync(0)
    expect(snapshots()).toEqual([current])

    // Keine eigene Wiederholung: Ohne Meldung liest die App nicht neu.
    current = snapshotOf('da')
    await vi.advanceTimersByTimeAsync(5_000)
    expect(snapshots()).toHaveLength(1)

    folderWatcher().rescan()
    await vi.advanceTimersByTimeAsync(COLLECT)
    expect(snapshots().at(-1)).toEqual(current)
  })

  // Zuletzt: Die Anmeldung der Vorlagen gilt danach für die ganze Datei.
  it('beobachtet den lokalen Vorlagenordner einmal je Prozess, für alle Fenster (technik/121)', async () => {
    const heard: [string, Page][] = []
    onTemplatesChange('/lokal/templates', (environmentPath, page) => heard.push([environmentPath, page]))
    const first = { ...contents, id: 1 } as unknown as WebContents
    const other = { ...contents, id: 2 } as unknown as WebContents
    showWorkflow('/env', '.scratch', first)
    showWorkflow('/env2', '.scratch', other)
    await vi.advanceTimersByTimeAsync(0)
    const local = watchers.filter((watcher) => watcher.path === '/lokal/templates')
    expect(local).toHaveLength(1)
    // Die Vorlagen im Repository bleiben je Fenster.
    expect(watchers.filter((watcher) => slashed(watcher.path).endsWith('.minimap/templates'))).toHaveLength(2)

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
})
