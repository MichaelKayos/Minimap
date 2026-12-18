import { useStudioNotesStore } from './studio-notes'
import { useEnvironmentStore } from './environment'
import { defineStore } from 'pinia'
import { computed, ref, shallowRef, watch } from 'vue'
import type { SessionId } from '../../../shared/brands'
import type { PaneId } from '../../../shared/pane'
import { sessionByAnyId, type Session } from '../../../shared/session'
import type { SidebarDragItem } from '../explorer/file-drag'
import type { Content } from '../frame/layout'
import { followSessionList } from '../frame/sidebar-follow'
import { openable } from '../sessions/session-facts'
import { latest } from '../util/latest'
import { useReviewChatStore } from './review-chat'
import { useDrawerStore } from './drawer'
import { useNewSessionStore } from './new-session'
import { useSessionsStore } from './sessions'
import { useShellsStore } from './shells'
import { useStudioSidebarStore } from './studio-sidebar'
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
  const studioSidebar = useStudioSidebarStore()
  /** Was der Nutzer hineingelegt hat; solange sie dem Tab des Studios folgt, gilt das nicht. */
  const selection = shallowRef<SidebarContent>()
  const starting = ref(false)
  const nextMove = latest()

  /** Was die Leiste zeigt: die Session des aktiven Tabs im Studio (design-studio/16) oder die Wahl des Nutzers. */
  const current = computed<SidebarContent | undefined>(() => {
    const followed = studioSidebar.state
    if (followed.kind === 'off') return selection.value
    if (followed.kind !== 'show') return undefined
    return { kind: 'session', id: followed.session.id, reading: isReadOnly(followed.session) }
  })
  /** Die Leiste folgt gerade dem Tab des Studios, statt von Hand belegt zu sein. */
  const followsTab = computed(() => studioSidebar.state.kind !== 'off')
  const sessionId = computed(() => (current.value?.kind === 'session' ? current.value.id : undefined))
  const shellId = computed(() => (current.value?.kind === 'shell' ? current.value.shell : undefined))
  const terminalId = computed(() => {
    const item = current.value
    return item?.kind === 'session' && !item.reading && terminals.openIds.includes(item.id) ? item.id : undefined
  })

  const sessionPane = (id: Session['id']) =>
    view.retainedPanes.find(({ content }) => content?.kind === 'session' && content.id === id)
  const shellPane = (id: string) =>
    view.retainedPanes.find(({ content }) => content?.kind === 'shell' && content.shell === id)

  const canMoveSession = (session: Session): boolean =>
    openable(session, terminals.openIds) && !sessionPane(session.id)?.locked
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

  /** Von Hand belegt: Die Leiste folgt dem Tab erst beim nächsten Wechsel wieder, mit dem, was sie gerade zeigt. */
  function takeOver(): void {
    useReviewChatStore().selected = undefined
    if (studioSidebar.state.kind === 'off') return
    selection.value = current.value
    studioSidebar.stop()
  }

  function showDocked() {
    drawer.revealRight()
    const notes = useStudioNotesStore()
    if (notes.inSidebar) notes.sidebarTab = 'chat'
  }
  function moveSession(session: Session): void {
    if (!canMoveSession(session)) return
    takeOver()
    const pane = sessionPane(session.id)
    if (pane) void view.navigate({ type: 'move-to-sidebar', pane: pane.id })
    selection.value = terminals.contentFor(session)
    showDocked()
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
    takeOver()
    const pane = shellPane(id)
    if (pane) void view.navigate({ type: 'move-to-sidebar', pane: pane.id })
    selection.value = { kind: 'shell', shell: id }
    showDocked()
  }

  function createChatShell(cwd?: string): void {
    const root = useEnvironmentStore().environment?.path
    if (!root) return
    showShell(shells.create(cwd && cwd !== root ? { worktree: cwd } : undefined))
  }

  function createShell(): void {
    showShell(shells.create(shells.startHere()))
  }

  async function createSession(): Promise<void> {
    if (starting.value) return
    const latestMove = nextMove()
    takeOver()
    starting.value = true
    try {
      await useNewSessionStore().startForSidebar((id: SessionId, confirmed) => {
        if (!latestMove()) return
        selection.value = { kind: 'session', id, reading: false }
        if (confirmed) showDocked()
      })
    } finally {
      starting.value = false
    }
  }

  function placeInWorkspace(
    content: SidebarContent,
    target: WorkspaceDestination | undefined,
    valid: () => boolean
  ): Promise<boolean> {
    if (!target) return view.open(content)
    if ('slot' in target) return view.fillPane(target.slot, content, valid)
    return Promise.resolve(view.splitAt(target, content) !== undefined)
  }

  async function toWorkspace(target?: WorkspaceDestination): Promise<boolean> {
    takeOver()
    const item = selection.value
    if (!item) return false
    const latestMove = nextMove()
    const content = item.kind === 'session' ? { ...item, reading: !terminalId.value } : item
    const moved = await placeInWorkspace(content, target, () => latestMove() && selection.value === item)
    if (moved && latestMove()) drawer.closeRightDrawer()
    return moved
  }

  function returnDragged(item: SidebarDragItem, target?: WorkspaceDestination): void {
    const matches = 'shellId' in item ? item.shellId === shellId.value : item.sessionId === sessionId.value
    if (matches) void toWorkspace(target)
  }

  /** Löst den Inhalt von der Seitenleiste; sein Terminal bleibt in der Umgebung. */
  function clear(): void {
    nextMove()
    takeOver()
    selection.value = undefined
  }

  // Ein Tabwechsel im Studio bricht ein laufendes Verschieben ab. Was der Nutzer
  // hineingelegt hatte, bleibt gemerkt und steht außerhalb des Studios wieder da.
  watch(
    () => studioSidebar.switches,
    () => nextMove()
  )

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
    followsTab,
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
    createChatShell,
    createShell
  }
})
