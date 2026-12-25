import { useEnvironmentStore } from './environment'
import { defineStore } from 'pinia'
import { computed, ref, shallowRef, watch } from 'vue'
import type { SessionId } from '../../../shared/brands'
import type { StoredSidebarContent } from '../../../shared/contract/stored-layout'
import type { PaneId } from '../../../shared/pane'
import { sessionByAnyId, type Session } from '../../../shared/session'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'
import { useWorkspaceSessionList } from '../composables/use-workspace-restore'
import type { SidebarDragItem } from '../explorer/file-drag'
import type { Content } from '../frame/layout'
import { followSessionList } from '../frame/sidebar-follow'
import { restoredSidebar, toStoredSidebar, type RestoredSidebar } from '../frame/sidebar-memory'
import { openable } from '../sessions/session-facts'
import { latest } from '../util/latest'
import { reportError } from '../errors/report-error'
import { useReviewChatStore } from './review-chat'
import { useDrawerStore } from './drawer'
import { useNewSessionStore } from './new-session'
import { useSessionsStore } from './sessions'
import { useShellsStore } from './shells'
import { usePluginSlotsStore } from './plugin-slots'
import { isReadOnly, useTerminalsStore } from './terminals'
import { useViewStore } from './view'
import type { DropTarget } from './view-panes'
import { useViewTabsStore } from './view-tabs'
import { useViewPanesStore } from './view-panes'
import { useViewOpenStore } from './view-open'
import { useWorkspaceLibraryStore } from './workspace-library'

type SidebarContent = Exclude<Content, { kind: 'file' }>
type WorkspaceDestination = DropTarget | { slot: PaneId }

/** Ein Platz neben dem Arbeitsbereich. Die Terminals selbst behält die Umgebung. */
export const useRightSidebarStore = defineStore('rightSidebar', () => {
  const drawer = useDrawerStore()
  const view = useViewStore()
  const viewTabs = useViewTabsStore()
  const viewOpen = useViewOpenStore()
  const viewPanes = useViewPanesStore()
  const terminals = useTerminalsStore()
  const shells = useShellsStore()
  const sessions = useSessionsStore()
  const slots = usePluginSlotsStore()
  const studioSidebar = computed(() => slots.studioFrame?.sidebar())
  const followsTab = computed(() => (studioSidebar.value?.state.kind ?? 'off') !== 'off')
  /** Was der Nutzer hineingelegt hat; solange sie dem Tab des Studios folgt, gilt das nicht. */
  const selection = shallowRef<SidebarContent>()
  const starting = ref(false)
  const nextMove = latest()

  /** Was die Leiste zeigt: die Session des aktiven Tabs im Studio (design-studio/16) oder die Wahl des Nutzers. */
  const current = computed<SidebarContent | undefined>(() => {
    const followed = studioSidebar.value?.state
    if (!followed || followed.kind === 'off') return selection.value
    if (followed.kind !== 'show') return undefined
    return { kind: 'session', id: followed.session.id, reading: isReadOnly(followed.session) }
  })
  const sessionId = computed(() => (current.value?.kind === 'session' ? current.value.id : undefined))
  const shellId = computed(() => (current.value?.kind === 'shell' ? current.value.shell : undefined))
  const terminalId = computed(() => {
    const item = current.value
    return item?.kind === 'session' && !item.reading && terminals.openIds.includes(item.id) ? item.id : undefined
  })

  // Das Feld in irgendeinem Tab: Zieht der Inhalt in die Seitenleiste, gibt er es frei (ein Zuhause, app-rahmen/94).
  const sessionPane = (id: Session['id']) =>
    viewTabs.tabPanes.find(({ content }) => content?.kind === 'session' && content.id === id)
  const shellPane = (id: string) =>
    viewTabs.tabPanes.find(({ content }) => content?.kind === 'shell' && content.shell === id)

  const canMoveSession = (session: Session): boolean =>
    openable(session, terminals.openIds) && !sessionPane(session.id)?.locked
  const canMoveShell = (id: string): boolean => !!shells.byId(id) && !shellPane(id)?.locked
  const isHere = (session: Session): boolean => isReadOnly(session) || terminals.isHere(session.id)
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
    if (!followsTab.value) return
    selection.value = current.value
    studioSidebar.value?.stop()
  }

  function showDocked() {
    drawer.revealRight()
    slots.studioFrame?.showChat()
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
    shells.withStartHere((start) => showShell(shells.create(start)))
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
    if (!target) return viewOpen.open(content)
    if ('slot' in target) return viewPanes.fillPane(target.slot, content, valid)
    return Promise.resolve(viewPanes.splitAt(target, content) !== undefined)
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
    () => studioSidebar.value?.switches,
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

  /** Steht der gemerkte Inhalt schon in einem Feld des Arbeitsbereichs? */
  const placed = (content: StoredSidebarContent): boolean =>
    !!(content.kind === 'session' ? sessionPane(content.id) : shellPane(content.shell))

  /** Die Shells, die das Fenster nach dem Neuladen noch offen hat; `undefined`, wenn das unklar ist. */
  async function openShells(stored: StoredSidebarContent): Promise<ReadonlySet<string> | undefined> {
    if (stored.kind !== 'shell') return new Set()
    const kept = await shells.restore()
    return kept && new Set([...kept].filter((id) => shells.byId(id)?.state === 'open'))
  }

  /** Erst nach der gemerkten Anordnung: Was dort in einem Feld steht, kommt nicht auch hierher. */
  function arranged(signal: AbortSignal): Promise<void> {
    const workspace = useWorkspaceLibraryStore()
    if (workspace.ready || signal.aborted) return Promise.resolve()
    return new Promise((resolve) => {
      const finish = (): void => {
        stop()
        signal.removeEventListener('abort', finish)
        resolve()
      }
      const stop = watch(
        () => workspace.ready,
        (ready) => {
          if (ready) finish()
        }
      )
      signal.addEventListener('abort', finish, { once: true })
    })
  }

  /** Hat ein anderes Fenster die Session offen, kommt sie hier nicht wieder, und keins springt nach vorn. */
  async function belongsHere(found: RestoredSidebar): Promise<boolean> {
    if (found.kind === 'shell' || isHere(found.session)) return true
    return !(await api.terminal.showElsewhere(found.session.id))
  }

  /**
   * Was der Nutzer in diesem Projekt zuletzt hineinlegte, sofern es noch gilt (D50); eine neue
   * Wahl geht vor. Das Ergebnis ist die gemerkte Wahl; `sure`, wenn Sessions und Shells
   * feststanden und eine verschwundene Wahl darum vergessen werden darf.
   */
  async function restore(signal: AbortSignal): Promise<{ stored: StoredSidebarContent | null; sure: boolean }> {
    const stored = (await api.app.rightSidebar()) ?? null
    if (!stored) return { stored, sure: true }
    const facts = await windowFacts(stored, signal)
    if (!facts) return { stored, sure: false }
    if (!selection.value) await apply(restoredSidebar(stored, facts), signal)
    return { stored, sure: true }
  }

  /** Sessions und Shells des Fensters nach der Anordnung; `undefined`, solange das unklar bleibt. */
  async function windowFacts(stored: StoredSidebarContent, signal: AbortSignal) {
    const [list, open] = await Promise.all([
      useWorkspaceSessionList()(stored.kind === 'session', signal),
      openShells(stored),
      arranged(signal)
    ])
    if (signal.aborted || !list || !open) return undefined
    return { sessions: list, shells: open, openIds: terminals.openIds, readOnly: isReadOnly, inPane: placed }
  }

  async function apply(found: RestoredSidebar | undefined, signal: AbortSignal): Promise<void> {
    if (!found || !(await belongsHere(found)) || signal.aborted || selection.value) return
    selection.value = found.kind === 'shell' ? found : terminals.contentFor(found.session)
  }

  /**
   * Jedes Projekt behält seine Wahl (D50): Sie steht je Umgebung im Hauptprozess und kommt
   * beim Öffnen des Fensters wieder. Gemerkt wird erst nach dem Laden, damit das leere
   * Fenster die Wahl nicht überschreibt.
   */
  const follow = followOnce(() => {
    const scope = new AbortController()
    let loaded = false
    let written = ''
    const remember = (item: SidebarContent | undefined): void => {
      const stored = toStoredSidebar(item)
      if (!loaded || JSON.stringify(stored) === written) return
      written = JSON.stringify(stored)
      void api.app.setRightSidebar(stored)
    }
    const stop = watch(selection, remember)
    restore(scope.signal)
      .then(({ stored, sure }) => {
        if (scope.signal.aborted) return
        loaded = true
        written = JSON.stringify(stored)
        if (sure || selection.value) remember(selection.value)
      })
      .catch((error: unknown) => {
        if (scope.signal.aborted) return
        // Ohne gelesene Wahl merkt erst die nächste Wahl des Nutzers wieder etwas.
        loaded = true
        reportError('Seitenleiste wiederherstellen', error)
      })
    return [() => scope.abort(), stop]
  })

  return {
    follow,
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
