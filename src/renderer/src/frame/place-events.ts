/**
 * Ansichten, die nichts von der bisherigen mitnehmen (user-interface/02): Raster, Seite ohne
 * Angaben, Worktree und Arbeitsstand (M15, Ticket 53). Ihre Ansicht bildet `PAGE_VIEWS` in
 * `main-view.ts`.
 */
import type { SimplePage } from './pages'

export type PlaceEvent =
  | { type: 'grid' }
  /** Die Ansicht eines Worktrees; `null` der Hauptordner (worktree-management/09). */
  | { type: 'worktree'; path: string | null }
  /** Ein Arbeitsstand im Editor; ohne `id` die Übersicht (M15, Ticket 53). */
  | { type: 'workContext'; id?: string | undefined }
  /** Eine Seite ohne Angaben statt des Rasters (`pages.ts`). */
  | { type: 'page'; kind: SimplePage }
