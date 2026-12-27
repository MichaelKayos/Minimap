import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { fakeApi } from '../../../api-module'
import { shell as shellContract } from '@src/shared/contract/shell'
import { single, split, type Content } from '@src/renderer/src/frame/layout'
import { useShellsStore } from '@src/renderer/src/stores/shells'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useRightSidebarStore } from '@src/renderer/src/stores/right-sidebar'
import { tid } from '@tests/fakes/terminal-id'

// Shells im Ordner eines Worktrees (worktree-management/22); die übrigen Fälle in shells.node.test.ts.

const shell = (id: string): Content => ({ kind: 'shell', shell: id })

let view: ReturnType<typeof useViewStore>
let viewOpen: ReturnType<typeof useViewOpenStore>
let shells: ReturnType<typeof useShellsStore>
beforeEach(() => {
  setActivePinia(createPinia())
  view = useViewStore()
  viewOpen = useViewOpenStore()
  shells = useShellsStore()
})

const contents = (): (Content | undefined)[] => view.panes.map(({ content }) => content)

describe('Im Worktree (worktree-management/22)', () => {
  const exit = (code: number) => ({ kind: 'exited' as const, code, beforeOutput: false, killed: false })
  const worktree = 'D:\\nordlicht.worktrees\\board-12'

  it('„Im Terminal öffnen“ merkt sich den Ordner des Worktrees für `shell.open`, nicht als Ordner der Umgebung', () => {
    shells.openNew({ worktree })
    expect(shells.shells).toEqual([{ id: '1', state: 'open', connected: false, worktree }])
    expect(contents()).toEqual([shell('1')])
  })

  it('Titel und Ordner nennen den Worktree, nicht die Umgebung', () => {
    useEnvironmentStore().environment = { name: 'Nordlicht', path: 'D:\\nordlicht' }
    shells.openNew({ worktree })
    shells.openNew()
    expect(shells.titleOf('1')).toBe('Terminal · board-12')
    expect(shells.folderOf('1')).toBe('board-12')
    expect(shells.titleOf('2')).toBe('Terminal · Nordlicht')
  })

  it('„Neu öffnen“ startet wieder im Worktree', () => {
    fakeApi()
    shells.openNew({ worktree })
    shells.exited('1', exit(1))
    shells.reopen('1')
    expect(shells.shells).toEqual([{ id: '2', state: 'open', connected: false, worktree }])
  })

  it('nach dem Neuladen: eine Shell neben dem Ordner der Umgebung gilt wieder als Shell im Worktree', async () => {
    useEnvironmentStore().environment = { name: 'Nordlicht', path: 'D:\\nordlicht' }
    fakeApi().answer(shellContract.kept, () => [
      { shellId: '1', terminalId: tid(1), shell: 'pwsh', folder: 'D:\\nordlicht', ended: false },
      { shellId: '2', terminalId: tid(2), shell: 'pwsh', folder: worktree, ended: true }
    ])
    await shells.restore()
    expect(shells.byId('1')?.worktree).toBeUndefined()
    expect(shells.byId('2')).toMatchObject({ worktree, folder: worktree })
    expect(shells.titleOf('2')).toBe('Terminal · board-12')
  })
})

describe('„Neues Terminal“ für die gezeigte Ansicht (worktree-management/22)', () => {
  const worktree = 'D:\\nordlicht.worktrees\\board-12'
  const starts = () => shells.shells.map((one) => one.worktree)

  it('in der Ansicht eines Worktrees im Worktree, sonst im Hauptordner', async () => {
    shells.openHere()
    await view.navigate({ type: 'worktree', path: worktree })
    shells.openHere()
    await view.navigate({ type: 'worktree', path: null })
    shells.openHere()
    expect(starts()).toEqual([undefined, worktree, undefined])
  })

  it('über dem Diff aus der Ansicht im selben Worktree, über dem der Git-Leiste im Hauptordner', async () => {
    await view.navigate({ type: 'worktree', path: worktree })
    const target = { worktree, comparison: { kind: 'uncommitted' as const }, path: 'x.md' }
    await viewOpen.showOverlay({ kind: 'worktreeDiff', target })
    shells.openHere()
    await view.navigate({ type: 'worktree', path: worktree })
    await viewOpen.showOverlay({ kind: 'gitDiff', target: { kind: 'unstaged', path: 'x.md', from: null } })
    shells.openHere()
    expect(starts()).toEqual([worktree, undefined])
  })

  it('der Befehl im App-Menü startet ebenso im gezeigten Worktree', async () => {
    shells.follow()
    await view.navigate({ type: 'worktree', path: worktree })
    fakeApi().emit('app.commandRequested', 'new-terminal')
    expect(starts()).toEqual([worktree])
  })

  it('leeres Feld und Auswahl „Daneben“ nehmen dieselbe Regel', async () => {
    fakeApi()
    await view.switchWorkspace({ ...split(single('p1', shell('x')), 'p1', 'right', 'p2'), durable: true })
    const empty = view.panes[1]!.id
    await view.navigate({ type: 'worktree', path: worktree })
    // In der Ansicht eines Worktrees steht keine Anordnung vorn (der Workspace-Tab wartet dahinter, app-rahmen/92):
    // weder daneben noch ins leere Feld eine Shell.
    expect(view.panes).toEqual([])
    shells.openAt({ pane: 'root', edge: 'left' })
    shells.openInto(empty)
    expect(starts()).toEqual([])
    // Das leere Feld gibt es nur im Hauptordner: Die Shell startet dort.
    await view.navigate({ type: 'worktree', path: null })
    await view.switchWorkspace({ ...split(single('p1', shell('x')), 'p1', 'right', 'p2'), durable: true })
    shells.openInto(view.panes[1]!.id)
    expect(starts()).toEqual([undefined])
  })

  it('„Neues Terminal“ in der rechten Seitenleiste startet im gezeigten Worktree', async () => {
    fakeApi()
    await view.navigate({ type: 'worktree', path: worktree })
    useRightSidebarStore().createShell()
    expect(starts()).toEqual([worktree])
  })
})

it('öffnet neben dem Chat das Terminal in genau der gewählten Arbeitskopie', () => {
  const side = useRightSidebarStore()
  side.createChatShell('/unknown')
  expect(shells.shells).toHaveLength(0)
  useEnvironmentStore().environment = { name: 'Projekt', path: '/repo' }
  side.createChatShell('/repo')
  expect(shells.byId(side.shellId!)?.worktree).toBeUndefined()
  const first = side.shellId
  side.createChatShell('/worktrees/task')
  expect(side.shellId).not.toBe(first)
  expect(shells.byId(side.shellId!)?.worktree).toBe('/worktrees/task')
  expect(shells.shells).toHaveLength(2)
})
