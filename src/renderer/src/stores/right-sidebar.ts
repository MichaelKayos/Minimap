import { defineStore } from 'pinia'
import { computed, ref, shallowRef, watch } from 'vue'
import type { SessionId } from '../../../shared/brands'
import type { PaneId } from '../../../shared/pane'
import { sessionByAnyId, type Session } from '../../../shared/session'
import type { SidebarDragItem } from '../explorer/file-drag'
import type { Content } from '../frame/layout'
import { followSessionList } from '../frame/sidebar-follow'
import { m } from '../composables/use-i18n'
import { canOpen } from '../sessions/session-facts'
import { latest } from '../util/latest'
import { useDrawerStore } from './drawer'
import { useNewSessionStore } from './new-session'
import { useSessionsStore } from './sessions'
import { useShellsStore } from './shells'
import { isReadOnly, useTerminalsStore } from './terminals'
import { useViewStore, type DropTarget } from './view'

type SidebarContent = Exclude<Content, { kind: 'file' }>
type WorkspaceDestination = DropTarget | { slot: PaneId }

/** Ein Platz neben dem Arbeitsbereich. Die Terminals selbst behält die Umgebung. */
export const useRightSidebarStore = defineStore('rightSidebar', () => {
  const drawer = useDrawerStore()
  const view = useViewStore()
  const terminals = useTerminalsStore()
  const shells = useShellsStore()
  const sessions = useSessionsStore()
  const selection = shallowRef<SidebarContent>()
  const starting = ref(false)
  const nextMove = latest()

  const sessionId = computed(() => (selection.value?.kind === 'session' ? selection.value.id : undefined))
  const shellId = computed(() => (selection.value?.kind === 'shell' ? selection.value.shell : undefined))
  const terminalId = computed(() => {
    const item = selection.value
    return item?.kind === 'session' && !item.reading && terminals.openIds.includes(item.id) ? item.id : undefined
  })

  const sessionPane = (id: Session['id']) =>
    view.retainedPanes.find(({ content }) => content?.kind === 'session' && content.id === id)
  const shellPane = (id: string) =>
    view.retainedPanes.find(({ content }) => content?.kind === 'shell' && content.shell === id)

  const canMoveSession = (session: Session): boolean =>
    (canOpen(session) || terminals.openIds.includes(session.id)) && !sessionPane(session.id)?.locked
  const canMoveShell = (id: string): boolean => !!shells.byId(id) && !shellPane(id)?.locked
  const isHere = (session: Session): boolean => isReadOnly(session) || terminals.openIds.includes(session.id)
  const knownSession = (id: SessionId) => sessions.sessions?.find((session) => session.id === id)

  function itemInPane(pane: PaneId): SidebarDragItem | undefined {
    const item = view.contentOf(pane)
    if (item?.kind === 'session') return { sessionId: item.id }
    if (item?.kind === 'shell') return { shellId: item.shell }
    return undefined
  }

  function canDock(item: SidebarDragItem): boolean {
    if ('shellId' in item) return shells.byId(item.shellId)?.state === 'open' && canMoveShell(item.shellId)
    const session = knownSession(item.sessionId)
    return !!session && session.status !== 'ended' && !session.archived && canMoveSession(session)
  }

  function dock(item: SidebarDragItem): void {
    if (!canDock(item)) return
    if ('shellId' in item) return showShell(item.shellId)
    const session = knownSession(item.sessionId)
    if (session) void showSession(session)
  }

  function moveSession(session: Session): void {
    if (!canMoveSession(session)) return
    const pane = sessionPane(session.id)
    if (pane) void view.navigate({ type: 'move-to-sidebar', pane: pane.id })
    selection.value = terminals.contentFor(session)
    drawer.revealRight()
  }

  async function showSession(session: Session): Promise<void> {
    const current = nextMove()
    if (!canMoveSession(session)) return
    if (!isHere(session) && (await terminals.showElsewhere(session.id))) return
    if (!current()) return
    const updated = sessions.sessions ? sessionByAnyId(sessions.sessions, session.id) : session
    if (updated) moveSession(updated)
  }

  function showShell(id: string): void {
    if (!canMoveShell(id)) return
    nextMove()
    const pane = shellPane(id)
    if (pane) void view.navigate({ type: 'move-to-sidebar', pane: pane.id })
    selection.value = { kind: 'shell', shell: id }
    drawer.revealRight()
  }

  /** Wie jedes „Neues Terminal“: in der Ansicht eines Worktrees in ihm (worktree-management/22). */
  function createShell(): void {
    showShell(shells.create(shells.startHere()))
  }

  async function createSession(): Promise<void> {
    if (starting.value) return
    const current = nextMove()
    starting.value = true
    try {
      await useNewSessionStore().startForSidebar((id: SessionId, confirmed) => {
        if (!current()) return
        selection.value = { kind: 'session', id, reading: false }
        if (confirmed) drawer.revealRight()
      })
    } finally {
      starting.value = false
    }
  }

  async function placeInWorkspace(
    content: SidebarContent,
    target: WorkspaceDestination | undefined,
    valid: () => boolean
  ) {
    if (!target) return view.open(content)
    if ('slot' in target) return view.fillPane(target.slot, content, valid)
    if (view.arrangement?.fixed) {
      const pane = await view.placeFixed({ content, target, label: m().sidebar.toWorkspace })
      return pane !== undefined
    }
    return view.splitAt(target, content) !== undefined
  }

  async function toWorkspace(target?: WorkspaceDestination): Promise<boolean> {
    const item = selection.value
    if (!item) return false
    const current = nextMove()
    const content = item.kind === 'session' ? { ...item, reading: !terminalId.value } : item
    const moved = await placeInWorkspace(content, target, () => current() && selection.value === item)
    if (moved && current()) drawer.closeRightDrawer()
    return moved
  }

  function returnDragged(item: SidebarDragItem, target?: WorkspaceDestination): void {
    const matches = 'shellId' in item ? item.shellId === shellId.value : item.sessionId === sessionId.value
    if (matches) void toWorkspace(target)
  }

  /** Löst den Inhalt von der Seitenleiste; sein Terminal bleibt in der Umgebung. */
  function clear(): void {
    nextMove()
    selection.value = undefined
  }

  // Wer den Inhalt im Arbeitsbereich öffnet (auch über den Verlauf), holt ihn aus der Seitenleiste.
  view.onNavigated(() => {
    if (sessionId.value && sessionPane(sessionId.value)) selection.value = undefined
    if (shellId.value && shellPane(shellId.value)) selection.value = undefined
  })
  watch(
    () => sessions.sessions,
    (list, previous) => {
      const item = selection.value
      if (item?.kind !== 'session' || !list) return
      const next = followSessionList(item, list, previous, { inPane: (id) => !!sessionPane(id), readOnly: isReadOnly })
      if (next.kind === 'clear') selection.value = undefined
      else if (next.kind === 'update') selection.value = terminals.contentFor(next.session)
    }
  )
  watch(
    () => shellId.value && shells.byId(shellId.value),
    (shell) => {
      if (shellId.value && !shell) selection.value = undefined
    }
  )

  return {
    sessionId,
    shellId,
    terminalId,
    canMoveSession,
    canMoveShell,
    itemInPane,
    canDock,
    dock,
    showSession,
    showShell,
    toWorkspace,
    returnDragged,
    clear,
    starting,
    createSession,
    createShell
  }
})
