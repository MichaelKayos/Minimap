/**
 * Die Ziele des Steuerns als Ansicht (agenten-zugriff/10), rein: welche Seite `open.view` meint, ob sie schon zu sehen
 * ist und wie der Vorschlag sie nennt.
 */
import type { Messages } from '../../../shared/i18n'
import type { OpeningAction } from '../../../shared/agent-api/steering'
import { tabTitle, type TabNames } from '../frame/tab-bar'
import { isUserPage, type SimplePage } from '../frame/pages'
import type { View } from '../frame/view-history'

type ViewAction = Extract<OpeningAction, { kind: 'view' }>
type Page = Exclude<View, { kind: 'open' }>

const slashed = (path: string): string => path.replaceAll('\\', '/')
/** Derselbe Ordner in beiden Schreibweisen der Trenner; ein Aufrufer nennt ihn oft mit `/`. */
export const sameWorktree = (a: string, b: string): boolean => slashed(a) === slashed(b)

/**
 * Die Seite hinter `open.view`. `undefined`: Angaben fehlen, oder `page` nennt eine Seite, die kein Aufrufer öffnet:
 * die Einstellungen (dort steht „Vorab erteilt“) oder die einer Nutzer-Erweiterung.
 */
export function steeredPage(action: ViewAction): Page | undefined {
  const { view, feature, epic, ticket, worktree, page } = action
  if (view === 'board') return feature === undefined ? undefined : { kind: 'board', feature }
  if (view === 'features') return epic === undefined ? { kind: 'features' } : { kind: 'features', epic }
  if (view === 'review') return ticket === undefined ? undefined : { kind: 'review', path: ticket }
  if (view === 'worktree') return { kind: 'worktree', path: worktree ?? null }
  // Übrig sind die Seiten ohne Angaben; `kind` trägt genau einen ihrer Namen.
  if (view !== 'page') return { kind: view } as Page
  return page === undefined || page === 'settings' || isUserPage(page) ? undefined : { kind: page as SimplePage }
}

/** Zeigt der Hauptbereich genau diese Seite? Der Rückweg eines Boards ins Epic zählt nicht. */
export function showsPage(now: View, page: Page): boolean {
  if (now.kind !== page.kind) return false
  if (now.kind === 'board' && page.kind === 'board') return now.feature === page.feature
  if (now.kind === 'features' && page.kind === 'features') return now.epic === page.epic
  if (now.kind === 'review' && page.kind === 'review') return now.path === page.path
  if (now.kind === 'worktree' && page.kind === 'worktree') return now.path === page.path
  // Kosten und Workflows ohne Angaben: ihre Übersicht.
  return Object.keys(now).length === 1
}

/** Wie der Nutzer Feature und Epic kennt; ohne Titel ihre ID. */
export interface BoardTitles {
  feature(id: string): string
  epic(id: string): string
}

/** Der Name einer Ansicht für den Vorschlag: Board, Epic und Worktree mit ihrer Art, sonst wie im Tab. */
export function viewLabel(view: View, m: Messages, names: TabNames, titles: BoardTitles): string {
  const kinds = m.sidebar.pageContext.pages
  if (view.kind === 'board') return `${kinds.board} · ${titles.feature(view.feature)}`
  const title = tabTitle({ kind: 'loose', view }, m, names)
  if (view.kind === 'features' && view.epic !== undefined) return `${title} · ${titles.epic(view.epic)}`
  if (view.kind === 'worktree' && view.path !== null) return `${kinds.worktree} · ${title}`
  return title
}
