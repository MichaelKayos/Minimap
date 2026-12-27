/** Zu welcher Seite ein Whiteboard gehört. Rein, ohne `api`: `main.ts` lädt es vor dem Transport. */
import { contentsOf, viewKey, type View } from '@src/renderer/src/frame/view-history'
import type { TabEntry } from '@src/renderer/src/frame/tab-bar'
import type { Board } from './board'

/** Die Seite, zu der ein Whiteboard gehört. */
export interface Page {
  key: string
  title: string
  view: View
}

export interface SavedBoard {
  path: string
  name: string
  board: Board
  /** Fehlt beim leeren Whiteboard. */
  page?: Page | undefined
}

/**
 * Woran eine Seite wiederzuerkennen ist: ein gespeicherter Workspace an seiner ID, eine Anordnung an ihren Inhalten
 * (Session, Datei …), nicht an Teilung oder aktivem Feld, alles andere an seiner Ansicht.
 */
export function pageKey(tab: Pick<TabEntry, 'view' | 'workspaceId'>): string {
  if (tab.workspaceId !== undefined) return `workspace:${tab.workspaceId}`
  return tab.view.kind === 'open' ? JSON.stringify(contentsOf(tab.view)) : viewKey(tab.view)
}
