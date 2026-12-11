/**
 * Eine Zeile der Tabelle „Alle Sessions“ (`SessionOverviewTable.vue`): was die
 * Zeile zeigt, einmal gerechnet, damit die Vorlage nur noch liest.
 */
import type { Session } from '../../../shared/session'
import type { RasterTile, TileSession } from './raster-tiles'

export interface SessionOverviewRow {
  tile: RasterTile
  session: TileSession
  title: string
  status: string
  statusTitle: string | undefined
  statusClass: string | undefined
  failed: boolean
  /** Der Punkt vor dem Status: mit Klasse des Status oder beim Fehlschlag. */
  dot: boolean
  openable: boolean
  /** Die Session für Menü und Ticket; nur, wenn sie steht (`isSettled`). */
  menu: Session | undefined
  inWorkspace: boolean
  worktree: string
  model: string | undefined
  /** Worktree und Model in einer Zeile, für die schmale Tabelle; leer ohne beides. */
  context: string
  activity: number | undefined
}

/** Worktree und Model mit „ · “ dazwischen; was fehlt, fällt weg. */
export function contextLine(worktree: string, model: string | undefined): string {
  return [worktree, model].filter(Boolean).join(' · ')
}
