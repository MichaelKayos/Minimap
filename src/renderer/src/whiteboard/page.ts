/**
 * Zu welcher Seite der App ein Whiteboard gehört (app-whiteboards/02, 06, Festlegungen im Plan). Der Schlüssel übersteht
 * einen Neustart: ohne den Unterschied zwischen Terminal und Leseansicht, mit der ID, die eine Session heute hat, und mit
 * Worktrees relativ zur Umgebung.
 */
import type { SessionId } from '../../../shared/brands'
import { canonicalJson } from '../../../shared/interactions/canonical-json'
import { paneIdOf } from '../../../shared/pane'
import { parsedOr } from '../../../shared/util/lenient'
import { whiteboardView, type WhiteboardContent, type WhiteboardView } from '../../../shared/whiteboard/view'
import { split, single, type Content, type Layout } from '../frame/layout'
import { fromStored, storable, toStored } from '../frame/layout-memory'
import { restoredPage, storedPage } from '../frame/tab-memory'
import { contentsOf, type View } from '../frame/view-history'

/** Die Ansicht eines Tabs; ein gespeicherter Workspace zählt nach seiner ID. */
export interface Page {
  view: View
  workspaceId?: string | undefined
}

/** Wie heute heißt, was sich zwischen zwei Starts ändert. */
export interface PageNames {
  /** Nach `/bg` hat eine Session eine neue ID. */
  session(id: SessionId): SessionId
  /** Der Ordner eines Worktrees relativ zur Umgebung; `undefined`, wenn er nicht darin liegt oder schon relativ ist. */
  worktree(path: string): string | undefined
}

type Rename = (worktree: string) => string | undefined

/** Der Inhalt mit einem anderen Pfad seines Worktrees; `undefined`, wenn `rename` keinen kennt. */
function withWorktree(content: Content, rename: Rename): Content | undefined {
  const from =
    content.kind === 'ticketCopy' || content.kind === 'worktreeFile'
      ? content.worktree
      : content.kind === 'worktreeDiff'
        ? content.target.worktree
        : null
  if (from === null) return content
  const worktree = rename(from)
  if (worktree === undefined) return undefined
  if (content.kind === 'worktreeDiff') return { ...content, target: { ...content.target, worktree } }
  return { ...content, worktree } as Content
}

/** Woran ein Inhalt wiederzuerkennen ist, ohne was nur seinen Titel oder seine Darstellung ausmacht. */
function identityOf(content: Content, names: PageNames): unknown {
  if (content.kind === 'session') return { kind: content.kind, id: names.session(content.id) }
  if (content.kind === 'workflowRun') return { kind: content.kind, runId: content.runId }
  // Die Nummer eines Stashs ändert sich mit jedem neuen, sein Commit nicht.
  if (content.kind === 'gitDiff') return { ...content, target: { ...content.target, index: undefined } }
  return withWorktree(content, (path) => names.worktree(path) ?? path)
}

const AS_THEY_ARE: PageNames = { session: (id) => id, worktree: () => undefined }

/**
 * Woran eine Seite wiederzuerkennen ist: ein gespeicherter Workspace an seiner ID, eine Anordnung an ihren Inhalten
 * (Session, Datei …), nicht an Teilung oder aktivem Feld, ein Board an seinem Feature, alles andere an seiner Ansicht.
 */
export function pageKey({ view, workspaceId }: Page, names: PageNames = AS_THEY_ARE): string {
  if (workspaceId !== undefined) return `workspace:${workspaceId}`
  if (view.kind === 'open')
    return canonicalJson(
      contentsOf(view)
        .map((content) => canonicalJson(identityOf(content, names)))
        .sort()
    )
  if (view.kind === 'worktree' && view.path !== null)
    return canonicalJson({ ...view, path: names.worktree(view.path) ?? view.path })
  // Das Epic und der Weg zurück sind nicht die Seite.
  if (view.kind === 'board') return canonicalJson({ kind: view.kind, feature: view.feature })
  return canonicalJson(view.kind === 'starting' ? { kind: view.kind } : view)
}

function contentToStored(content: Content, names: PageNames): WhiteboardContent | undefined {
  if (content.kind === 'shell') return undefined
  if (content.kind === 'session') return { kind: content.kind, id: content.id }
  return withWorktree(content, names.worktree) as WhiteboardContent | undefined
}

/** Eine Anordnung: ganz wie im Fenster, sonst nur ihre Inhalte, wenn alle einen Neustart überstehen. */
function layoutToStored(view: Extract<View, { kind: 'open' }>, names: PageNames): WhiteboardView | undefined {
  const shown = contentsOf(view)
  if (!shown.length) return undefined
  if (shown.every((content) => storable(content) && content.kind !== 'shell')) {
    const layout = toStored(view.layout, false)
    return layout && { kind: 'kept', view: { kind: 'layout', layout } }
  }
  const contents = shown.flatMap((content) => contentToStored(content, names) ?? [])
  return contents.length === shown.length ? { kind: 'contents', contents } : undefined
}

function viewToStored({ view, workspaceId }: Page, names: PageNames): WhiteboardView | undefined {
  if (workspaceId !== undefined) return { kind: 'saved', workspace: workspaceId }
  if (view.kind === 'open') return layoutToStored(view, names)
  const path = view.kind === 'worktree' && view.path !== null ? names.worktree(view.path) : undefined
  const page = storedPage(view)
  return page && { kind: 'kept', view: { kind: 'page', page: path === undefined ? page : { ...page, path } } }
}

/**
 * Die Seite, wie die Datei sie nennt. `undefined`, wenn sie einen Neustart nicht übersteht (ein Terminal, dessen Nummer
 * die nächste App neu vergibt, ein leerer Workspace, der Start einer Session) oder außerhalb der Umgebung liegt: Ein
 * absoluter Pfad kommt nie in die Datei.
 */
export function pageToStored(page: Page, names: PageNames = AS_THEY_ARE): WhiteboardView | undefined {
  return parsedOr(whiteboardView, viewToStored(page, names))
}

/** Die Inhalte nebeneinander. */
function layoutOf(contents: readonly WhiteboardContent[]): Layout | undefined {
  return contents.reduce<Layout | undefined>((layout, stored, at) => {
    const content: Content = stored.kind === 'session' ? { ...stored, reading: false } : (stored as Content)
    const id = paneIdOf(at + 1)
    return layout ? split(layout, paneIdOf(at), 'right', id, content) : single(id, content)
  }, undefined)
}

/** Die Seite aus der Datei, ohne zu prüfen, ob es sie noch gibt; Worktrees bleiben relativ (`locatedContent`). */
export function pageFromStored(stored: WhiteboardView): Page | undefined {
  // Der Workspace allein bestimmt den Schlüssel; seine Anordnung kennt die Bibliothek.
  if (stored.kind === 'saved') return { view: { kind: 'grid' }, workspaceId: stored.workspace }
  if (stored.kind === 'workspace') return undefined
  if (stored.kind === 'contents') {
    const layout = layoutOf(stored.contents)
    return layout && { view: { kind: 'open', layout } }
  }
  if (stored.view.kind === 'page') {
    const view = restoredPage(stored.view.page)
    return view && { view }
  }
  const layout = fromStored(stored.view.layout, 1, (content) => content)
  return layout && { view: { kind: 'open', layout } }
}

/** Ein Inhalt mit dem Ordner seines Worktrees, wie Git ihn heute nennt. */
export const locatedContent = (content: Content, worktreeAt: Rename): Content | undefined =>
  withWorktree(content, worktreeAt)
