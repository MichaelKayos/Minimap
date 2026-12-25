/**
 * Was ein Agent dem Nutzer zeigen darf, auf denselben Wegen wie der Nutzer selbst (agenten-zugriff/10): Ziel prüfen,
 * nennen und öffnen. `show` ist der Wechsel ohne den Nutzer: Er fragt nichts, hängt nichts an, geht in kein anderes
 * Fenster und nimmt keine Tastatur; `open` (Klick auf „Öffnen“) ist der volle Weg des Nutzers.
 */
import type { OpeningAction, SteerAnswer } from '../../../shared/agent-api/steering'
import type { SessionId } from '../../../shared/brands'
import { sameWorktree, showsPage, steeredPage, viewLabel, type BoardTitles } from '../agent-access/steering-view'
import { terminalOf } from '../frame/content-queries'
import type { Content } from '../frame/layout'
import { contentsOf, type View } from '../frame/view-history'
import { titleOf } from '../sessions/status'
import { useNativeChatStore } from '../stores/native-chat'
import { usePluginRegisterStore } from '../stores/plugin-register'
import { useSessionsStore } from '../stores/sessions'
import { isReadOnly, useTerminalsStore } from '../stores/terminals'
import { useViewHistoryStore } from '../stores/view-history'
import { useViewOpenStore } from '../stores/view-open'
import { useViewStore, type NavigateHow } from '../stores/view'
import { useWorkflowNavigationStore } from '../stores/workflow-navigation'
import { useWorkflowStateStore } from '../stores/workflow-state'
import { useWorktreesStore } from '../stores/worktrees'
import { pluginPageRuns } from '../frame/pages'
import { useMessages } from './use-i18n'
import { useOpenFile } from './use-open-file'
import { usePageExists } from './use-page-exists'
import { useShowAlone } from './use-show-alone'
import { useTabNames } from './use-tab-names'

type Of<K extends OpeningAction['kind']> = Extract<OpeningAction, { kind: K }>
type Page = NonNullable<ReturnType<typeof steeredPage>>

/** Der Name einer Ansicht, mit den Titeln des Boards. */
function useViewLabel(): (view: View) => string {
  const board = useWorkflowStateStore()
  const names = useTabNames()
  const t = useMessages()
  const titles: BoardTitles = {
    feature: (id) => board.features.find((one) => one.id === id)?.title ?? id,
    epic: (id) => board.config?.epics.find((one) => one.id === id)?.title ?? id
  }
  return (view) => viewLabel(view, t.value, names, titles)
}

/** Je Art der Aktion: ob es das Ziel gibt, ob es schon zu sehen ist, sein Name und der Weg dorthin. */
interface Opener<A extends OpeningAction> {
  exists(action: A): boolean
  shown(action: A): boolean
  label(action: A): string
  /** Der Weg des Nutzers. */
  open(action: A): Promise<unknown>
  /** Der Weg ohne ihn; `true`: Der Wechsel steht. */
  show(action: A, how: NavigateHow): Promise<boolean>
}

function usePageOpener(): Opener<Of<'view'>> {
  const view = useViewStore()
  const navigation = useWorkflowNavigationStore()
  const board = useWorkflowStateStore()
  const worktrees = useWorktreesStore()
  const plugins = usePluginRegisterStore()
  const pages = usePageExists()
  const labelOf = useViewLabel()

  /** Die Seite mit dem Pfad des Worktrees, wie die App ihn schreibt. */
  function pageFor(action: Of<'view'>): Page | undefined {
    const page = steeredPage(action)
    if (page?.kind !== 'worktree' || page.path === null) return page
    const named = page.path
    const known = worktrees.worktrees.find(({ path }) => sameWorktree(path, named))
    return known && { kind: 'worktree', path: known.path }
  }
  type Go = { [K in Page['kind']]?: (page: Extract<Page, { kind: K }>, how?: NavigateHow) => Promise<boolean> }
  const go: Go = {
    board: ({ feature }, how) => navigation.open({ kind: 'board', feature }, how),
    features: ({ epic }, how) => navigation.open({ kind: 'features', epic }, how),
    review: ({ path }, how) => navigation.open({ kind: 'review', path }, how),
    worktree: ({ path }, how) => view.navigate({ type: 'worktree', path }, how),
    grid: (_page, how) => view.navigate({ type: 'grid' }, how),
    costs: (_page, how) => view.navigate({ type: 'costs' }, how),
    workflows: (_page, how) => view.navigate({ type: 'workflows' }, how)
  }
  async function show(action: Of<'view'>, how?: NavigateHow): Promise<boolean> {
    const page = pageFor(action)
    if (!page) return false
    const step = go[page.kind] as ((page: Page, how?: NavigateHow) => Promise<boolean>) | undefined
    if (step) return step(page, how)
    if (action.view === 'page') return view.navigatePluginPage(page.kind, how)
    return view.navigate({ type: 'page', kind: action.view as 'archive' }, how)
  }
  return {
    exists(action) {
      const page = pageFor(action)
      if (!page) return false
      if (action.view === 'page') return pluginPageRuns(page.kind, plugins.running)
      if (page.kind === 'review') return board.tickets.some(({ path }) => path === page.path)
      return pages.exists(page)
    },
    shown(action) {
      const page = pageFor(action)
      return !!page && showsPage(view.view, page)
    },
    label(action) {
      const page = pageFor(action)
      return page ? labelOf(page) : ''
    },
    open: (action) => show(action),
    show
  }
}

function useContentOpeners() {
  const view = useViewStore()
  const viewOpen = useViewOpenStore()
  const board = useWorkflowStateStore()
  const navigation = useWorkflowNavigationStore()
  const sessions = useSessionsStore()
  const openFile = useOpenFile()
  const { openSession } = useShowAlone()
  const t = useMessages()

  const sessionOf = (id: SessionId) => sessions.sessions?.find((one) => one.id === id)

  const file: Opener<Of<'file'>> = {
    // Dass es die Datei gibt, hat der Hauptprozess geprüft.
    exists: () => true,
    shown: ({ file: path, line }) => line === undefined && view.activeFile === path,
    label: ({ file: path }) => `${t.value.sidebar.pageContext.pages.file} · ${path}`,
    open: ({ file: path, line }) => openFile(path, line === undefined ? undefined : { line }),
    show: ({ file: path, line }, how) =>
      viewOpen.showFile(path, line === undefined ? undefined : { line, background: true }, how)
  }
  const session: Opener<Of<'session'>> = {
    exists: ({ session: id }) => sessionOf(id) !== undefined,
    shown: ({ session: id }) => view.activeTerminal === id || view.activeReading === id,
    label({ session: id }) {
      const found = sessionOf(id)
      return `${t.value.sidebar.pageContext.pages.session}${found ? ` · ${titleOf(found)}` : ''}`
    },
    async open({ session: id }) {
      const found = sessionOf(id)
      if (found) await openSession(found)
    },
    async show({ session: id }, how) {
      const found = sessionOf(id)
      return !!found && viewOpen.showAlone({ kind: 'session', id, reading: isReadOnly(found) }, how)
    }
  }
  const ticket: Opener<Of<'ticket'>> = {
    exists: ({ ticket: path }) => board.tickets.some((one) => one.path === path),
    shown: ({ ticket: path }) => view.page === 'board' && board.ticketPath === path,
    label({ ticket: path }) {
      const found = board.tickets.find((one) => one.path === path)
      return `${t.value.agentAccess.suggestion.ticket} · ${found?.title ?? path}`
    },
    open: ({ ticket: path }) => navigation.open({ kind: 'ticket', path }),
    show: ({ ticket: path }, how) => navigation.open({ kind: 'ticket', path }, how)
  }
  return { file, session, ticket }
}

/** Zurück wie der Knopf der Titelzeile; die Einstellungen davor zählen nicht, ein Aufrufer öffnet sie nie. */
function useBackOpener(): Opener<Of<'back'>> {
  const history = useViewHistoryStore()
  const labelOf = useViewLabel()
  const target = (): View | undefined => (history.previous?.kind === 'settings' ? undefined : history.previous)
  return {
    exists: () => target() !== undefined,
    shown: () => false,
    label() {
      const view = target()
      return view ? labelOf(view) : ''
    },
    open: () => history.back(),
    show: (_action, how) => history.back(how)
  }
}

/**
 * Brächte die Ansicht mehr nach vorn, als zu zeigen ist? Ein Terminal, das in diesem Fenster noch nicht hängt, hinge
 * sich an (`terminals.ts`), auch in einem Tab, der nur wieder nach vorn kommt; ein Chat mit wartender Nachricht
 * schickte sie ab.
 */
function useSideEffects(): (view: View) => boolean {
  const terminals = useTerminalsStore()
  const chats = useNativeChatStore()
  function acts(content: Content): boolean {
    if (content.kind !== 'session') return false
    if (chats.sendsOnOpen(content.id)) return true
    const id = terminalOf(content)
    return id !== undefined && !terminals.openIds.includes(id)
  }
  return (view) => contentsOf(view).some(acts)
}

export function useSteeredViews() {
  const openers = { view: usePageOpener(), ...useContentOpeners(), back: useBackOpener() }
  const acts = useSideEffects()
  const opener = (action: OpeningAction) => openers[action.kind] as Opener<OpeningAction>

  /**
   * Zeigt das Ziel ohne den Nutzer; `needs-user`: Dabei fragte oder täte die App etwas, oder er ist nicht mehr `free`,
   * alles blieb. Kam der Wechsel sonst nicht zustande, etwa weil das Ziel gerade verschwand, gilt es als nicht gefunden.
   */
  async function show(action: OpeningAction, free: () => boolean): Promise<SteerAnswer | 'needs-user'> {
    let refused = false
    const quiet = { mayShow: (next: View) => free() && !acts(next), refused: () => void (refused = true) }
    if (await opener(action).show(action, { quiet })) return 'shown'
    return refused ? 'needs-user' : missing(action)
  }
  const missing = (action: OpeningAction): SteerAnswer => (action.kind === 'back' ? 'no-previous-view' : 'not-found')

  return {
    open: (action: OpeningAction) => opener(action).open(action),
    show,
    missing,
    exists: (action: OpeningAction) => opener(action).exists(action),
    shown: (action: OpeningAction) => opener(action).shown(action),
    label: (action: OpeningAction) => opener(action).label(action)
  }
}
