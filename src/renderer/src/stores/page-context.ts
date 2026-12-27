import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import { MAX_VIEW_PANES, viewPath, viewTitle, type ViewReport, type ViewSubject } from '../../../shared/agent-api/view'
import { api } from '../app/api'
import { useDomEvent } from '../composables/use-dom-event'
import { followOnce } from '../composables/use-followers'
import { m } from '../composables/use-i18n'
import type { Content } from '../frame/layout'
import { pageOf } from '../frame/pages'
import type { View } from '../frame/view-history'
import { withCursor } from '../preview/file-cursor'
import { entryOf, pageContext, type PageContext } from '../sessions/page-context'
import { gitDiffBase, statusCounts, throttledSender, worktreeDiffBase } from '../sessions/view-report'
import { useEnvironmentStore } from './environment'
import { useFileCursorStore } from './file-cursor'
import { useSessionsStore } from './sessions'
import { useShellsStore } from './shells'
import { useViewStore } from './view'
import { useViewPanesStore } from './view-panes'
import { useWorkflowNavigationStore } from './workflow-navigation'
import { useWorkflowStateStore } from './workflow-state'

type ContentKind = Content['kind']
type ContentSubjects = { [K in ContentKind]: (content: Extract<Content, { kind: K }>) => ViewSubject }

/** Eine Seite ohne gültigen Pfad: nur ihre Art, damit die Meldung nie am Schema scheitert. */
const unnamed: ViewSubject = { kind: 'page', page: '' }

/**
 * Was der Nutzer im Hauptbereich sieht, für den Composer der rechten Seitenleiste und für die
 * Agenten-API (agenten-zugriff/05): die Seite und ihr Inhalt aus der Ansicht, typisiert mit Kennungen
 * und kurzen Angaben, im Feld der aktive Inhalt, dazu die weiteren Felder. `follow` meldet sie dem
 * Hauptprozess (`view.changed`), höchstens alle 250 ms, mit dem Schalter „Seite mitsenden“.
 */
export const usePageContextStore = defineStore('pageContext', () => {
  const view = useViewStore()
  const viewPanes = useViewPanesStore()
  const sessions = useSessionsStore()
  const shells = useShellsStore()
  const environment = useEnvironmentStore()
  const board = useWorkflowStateStore()
  const navigation = useWorkflowNavigationStore()
  const cursors = useFileCursorStore()
  /** Ob der Composer die Seite mitsendet; der Nutzer kann es je Fenster abschalten. */
  const included = ref(true)

  const root = (): string | undefined => environment.environment?.path
  const file = (path: string, inside = true): ViewSubject => {
    const entry = viewPath((inside ? entryOf(path, root()) : undefined) ?? path.replaceAll('\\', '/'))
    // Zeile und Auswahl nur, wenn die Vorschau sie für genau diese Datei gemeldet hat.
    return entry ? withCursor({ kind: 'file', entry }, cursors.of(path)) : unnamed
  }
  const diff = (path: string, base: ReturnType<typeof gitDiffBase>): ViewSubject => {
    const entry = viewPath(path.replaceAll('\\', '/'))
    return entry ? { kind: 'diff', entry, base } : unnamed
  }
  const subjects: ContentSubjects = {
    file: ({ path }) => file(path),
    ticketCopy: ({ path }) => file(path, false),
    worktreeFile: ({ path }) => file(path, false),
    session: ({ id }) => {
      const session = sessions.sessions?.find((item) => item.id === id)
      return {
        kind: 'session',
        sessionId: id,
        // Nur der Titel, nie die ersten Worte des Chats: Die Ansicht nennt keine Inhalte.
        title: viewTitle(session?.title?.trim() || m().environment.common.untitled),
        status: session?.status ?? 'unknown'
      }
    },
    shell: ({ shell }) => ({ kind: 'shell', terminalId: shell, title: viewTitle(shells.titleOf(shell)) }),
    workflowRun: ({ title }) => ({ kind: 'run', title: viewTitle(title) }),
    gitDiff: ({ target }) => diff(target.path, gitDiffBase(target)),
    worktreeDiff: ({ target }) => diff(target.path, worktreeDiffBase(target)),
    gitRemoteBranches: () => ({ kind: 'page', page: 'gitRemoteBranches' })
  }
  function contentSubject(content: Content | undefined): ViewSubject {
    if (!content) return { kind: 'grid', counts: statusCounts(sessions.sessions ?? []) }
    return (subjects[content.kind] as (item: Content) => ViewSubject)(content)
  }

  function boardSubject(feature: string): ViewSubject {
    const ticket = board.ticketPath === undefined ? undefined : viewPath(entryOf(board.ticketPath, root()) ?? '')
    const filter = navigation.query.trim()
    return {
      kind: 'board',
      feature: viewTitle(feature),
      ...(ticket ? { ticket } : {}),
      ...(filter ? { filter: viewTitle(filter) } : {})
    }
  }

  const pathSubject = (path: string | null): string | null => (path === null ? null : (viewPath(path) ?? null))
  const epicOf = (epic: string | undefined) => (epic ? { epic: viewTitle(epic) } : {})

  /** Eine Seite ohne Feld: Board, Features, Review, Worktree oder eine einfache Seite. */
  function placeSubject(current: Exclude<View, { kind: 'open' | 'grid' }>): ViewSubject {
    if (current.kind === 'board') return boardSubject(current.feature)
    if (current.kind === 'features') return { kind: 'features', ...epicOf(current.epic) }
    if (current.kind === 'review' || current.kind === 'worktree')
      return { kind: current.kind, path: pathSubject(current.path) }
    return { kind: 'page', page: viewTitle(pageOf(current) ?? current.kind) }
  }

  function viewSubject(current: View): ViewSubject {
    if (current.kind === 'open') return contentSubject(view.contentOf(view.activePane))
    if (current.kind === 'grid') return contentSubject(undefined)
    return placeSubject(current)
  }

  /** Die Datei, die als Verweis mitgeht: eine Datei der Umgebung oder der relative Pfad eines Diffs. */
  function referenceOf(content: Content | undefined): string | undefined {
    if (content?.kind === 'file') return entryOf(content.path, root())
    return content?.kind === 'gitDiff' ? entryOf(content.target.path, undefined) : undefined
  }

  /** Die weiteren Felder einer geteilten Ansicht, ohne das aktive; im Vollbild eines Feldes keine. */
  const panes = computed<ViewSubject[]>(() => {
    if (view.view.kind !== 'open' || viewPanes.maximized !== undefined) return []
    return view.panes
      .filter((pane) => pane.id !== view.activePane && pane.content)
      .map((pane) => contentSubject(pane.content))
      .slice(0, MAX_VIEW_PANES)
  })

  const context = computed<PageContext>(() => {
    const current = view.view
    const content = current.kind === 'open' ? view.contentOf(view.activePane) : undefined
    return pageContext(viewSubject(current), { panes: panes.value, file: referenceOf(content) })
  })

  /** Was das Fenster dem Hauptprozess meldet; ohne `panes`, wenn es keine weiteren gibt. */
  const report = computed<ViewReport>(() => {
    const { subject, panes: others } = context.value
    return { subject, ...(others.length > 0 ? { panes: others } : {}), included: included.value }
  })

  /** Meldet die Ansicht bei jeder Änderung und beim Fokus des Fensters; beim Einhängen sofort (Neuladen). */
  function reportView(): () => void {
    const sender = throttledSender<ViewReport>((value) => api.view.changed(value))
    const stop = watch(report, (value) => sender.push(value), { immediate: true })
    const focused = (): void => sender.push(report.value, true)
    useDomEvent('window', 'focus', focused)
    return () => {
      stop()
      sender.stop()
    }
  }

  return { context, included, follow: followOnce(() => [reportView()]) }
})
