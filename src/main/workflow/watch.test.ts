import { EventEmitter } from 'node:events'
import type { WebContents } from 'electron'
import type { Page } from '../ports/page'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { workflow } from '../../shared/contract/workflow'
import type { WorkflowSnapshot } from '../../shared/workflow/model'
import { endScopeOf } from '../ipc/window-scope'

class FakeWatcher extends EventEmitter {
  closed = false
  constructor(readonly path: string) {
    super()
  }
  close(): Promise<void> {
    this.closed = true
    return Promise.resolve()
  }
}
const watchers: FakeWatcher[] = []
const snapshotOf = (...titles: string[]): WorkflowSnapshot => ({
  root: '.scratch',
  features: [],
  tickets: titles.map((title) => ({ title }) as never),
  unreadable: []
})
let current: WorkflowSnapshot

vi.mock('chokidar', () => ({
  watch: (path: string) => {
    const watcher = new FakeWatcher(path)
    watchers.push(watcher)
    return watcher
  }
}))
vi.mock('./read', () => ({
  resolveRoot: async (_environment: string, root: string) => ({ path: `/env/${root}` }),
  readWorkflow: async () => current
}))
vi.mock('../logger', () => ({ logError: vi.fn() }))

import { onRepoConfigChange, refreshWorkflow, showWorkflow } from './watch'

let sent: { channel: string; value: unknown }[]
let contents: WebContents
const COLLECT = 120

const slashed = (path: string): string => path.replace(/[\\]/g, '/')
const configWatcher = (): FakeWatcher => watchers.find((watcher) => slashed(watcher.path).endsWith('.minimap/workflow.json'))!
const folderWatcher = (): FakeWatcher => watchers.find((watcher) => slashed(watcher.path) === '/env/.scratch')!
const snapshots = (): unknown[] => sent.filter((message) => message.channel === workflow.snapshot.channel).map((message) => message.value)

beforeEach(() => {
  vi.useFakeTimers()
  watchers.length = 0
  sent = []
  current = snapshotOf('eins')
  contents = {
    send: (channel: string, value: unknown) => sent.push({ channel, value }),
    isDestroyed: () => false,
    on: () => contents
  } as unknown as WebContents
})
afterEach(() => {
  endScopeOf(contents)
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
    config.emit('all', 'change', 'x')
    config.emit('all', 'change', 'x')
    await vi.advanceTimersByTimeAsync(COLLECT - 1)
    expect(heard).toEqual([])
    await vi.advanceTimersByTimeAsync(1)
    expect(heard).toEqual([['/env', contents]])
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

    config.emit('all', 'change', 'x')
    endScopeOf(contents)
    await vi.advanceTimersByTimeAsync(COLLECT * 2)
    expect(heard).toEqual([])
    expect(config.closed).toBe(true)
  })

  it('liest nach einer Änderung im Ordner neu und meldet nur einen geänderten Stand', async () => {
    showWorkflow('/env', '.scratch', contents)
    await vi.advanceTimersByTimeAsync(0)
    expect(snapshots()).toHaveLength(1)

    folderWatcher().emit('all', 'change', 'x')
    await vi.advanceTimersByTimeAsync(COLLECT)
    expect(snapshots()).toHaveLength(1)

    current = snapshotOf('eins', 'zwei')
    folderWatcher().emit('all', 'add', 'y')
    await vi.advanceTimersByTimeAsync(COLLECT)
    expect(snapshots()).toEqual([snapshotOf('eins'), snapshotOf('eins', 'zwei')])
  })

  it('liest nach einem eigenen Schreiben gleich neu', async () => {
    showWorkflow('/env', '.scratch', contents)
    await vi.advanceTimersByTimeAsync(0)
    current = snapshotOf('neu')
    refreshWorkflow(contents)
    await vi.advanceTimersByTimeAsync(COLLECT)
    expect(snapshots().at(-1)).toEqual(current)
  })
})
