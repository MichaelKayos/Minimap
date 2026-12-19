/**
 * Ansichten, die nichts von der bisherigen mitnehmen (user-interface/02): Raster, Seite ohne
 * Angaben, Worktree und Arbeitsstand (M15, Ticket 53). `next` in `main-view.ts` reicht diese
 * Ereignisse hierher weiter.
 */
import type { SimplePage } from './pages'
import type { View } from './view-history'

export type PlaceEvent =
  | { type: 'grid' }
  /** Die Ansicht eines Worktrees; `null` der Hauptordner (worktree-management/09). */
  | { type: 'worktree'; path: string | null }
  /** Ein Arbeitsstand im Editor; ohne `id` die Übersicht (M15, Ticket 53). */
  | { type: 'workContext'; id?: string | undefined }
  /** Eine Seite ohne Angaben statt des Rasters (`pages.ts`). */
  | { type: 'page'; kind: SimplePage }

const PLACE_EVENTS: ReadonlySet<string> = new Set<PlaceEvent['type']>(['grid', 'page', 'worktree', 'workContext'])

export const isPlaceEvent = (event: { type: string }): event is PlaceEvent => PLACE_EVENTS.has(event.type)

export function placeView(event: PlaceEvent): View {
  if (event.type === 'page') return { kind: event.kind }
  if (event.type === 'worktree') return { kind: 'worktree', path: event.path }
  if (event.type === 'workContext') return event.id ? { kind: 'workContext', id: event.id } : { kind: 'workContext' }
  return { kind: 'grid' }
}
