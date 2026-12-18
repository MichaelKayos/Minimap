/**
 * Die Ribbon-Bereiche (app-rahmen/64, Plan `.scratch/app-rahmen/specs/seitenleiste.md`,
 * Entscheidungen 2, 14 und 16): die Einträge des Ribbons in seiner Reihenfolge, je
 * Bereich, ob er eine Übersichtsseite im Hauptbereich hat, und sein Befehl unter
 * „Gehe zu“. Nicht zu verwechseln mit einem Bereich unter `.scratch/` (`GLOSSARY.md`).
 *
 * Die IDs sind zugleich die gemerkten Werte in `sidebarTabs` (`settings.ts`). Die alten
 * Werte der Reiter behalten ihre Bedeutung: `explorer` ist Dateien, dazu `worktrees` und
 * `studio`. Darum nie umbenennen. Der frühere Bereich Sessions (`sessions`, davor der
 * Reiter „Work“) ist im Workspace aufgegangen: Sein Session-Baum steht dort unter den
 * Workspaces. Ein gemerktes `sessions` liest sich weiter und gilt als Workspace
 * (`STORED_RIBBON_AREAS`, `ribbonAreaOf`).
 */

import type { GoCommandId } from './app-menu-commands'

/** Die Ribbon-Bereiche in der Reihenfolge des Ribbons. */
export const RIBBON_AREAS = ['workspace', 'features', 'inbox', 'workflows', 'explorer', 'worktrees', 'studio'] as const
export type RibbonArea = (typeof RIBBON_AREAS)[number]

/** Was `sidebarTabs` annimmt: die Bereiche und der frühere Bereich Sessions. */
export const STORED_RIBBON_AREAS = [...RIBBON_AREAS, 'sessions'] as const
type StoredRibbonArea = (typeof STORED_RIBBON_AREAS)[number]

/** Der Bereich zu einem gemerkten Wert: Das frühere `sessions` ist jetzt Workspace. */
export const ribbonAreaOf = (stored: StoredRibbonArea): RibbonArea => (stored === 'sessions' ? 'workspace' : stored)

/** Ohne gemerkten Bereich: Workspace (app-rahmen/65). */
export const DEFAULT_RIBBON_AREA: RibbonArea = 'workspace'

/** Was ein Ribbon-Bereich mitbringt. */
interface RibbonAreaInfo {
  id: RibbonArea
  /** Hat eine Übersichtsseite im Hauptbereich (Entscheidung 12). */
  overview: boolean
  /** Sein Befehl unter „Gehe zu“ im Register (`app-menu-commands.ts`); trägt die ID des Bereichs. */
  command: GoCommandId
}

/** Bereiche mit Übersichtsseite: Workspace, Sessions, Feature Backlog, Inbox, Workflows, Studio. */
const WITH_OVERVIEW: ReadonlySet<RibbonArea> = new Set(['workspace', 'features', 'inbox', 'workflows', 'studio'])

/** Die Ribbon-Bereiche mit Übersichtsseite und Befehl, in der Reihenfolge des Ribbons. */
export const ribbonAreas: readonly RibbonAreaInfo[] = RIBBON_AREAS.map((id) => ({
  id,
  overview: WITH_OVERVIEW.has(id),
  // Fehlt ein Bereich unter `menu.go`, scheitert diese Zeile beim Übersetzen.
  command: `go-${id}` as const
}))

export const isRibbonArea = (id: string): id is RibbonArea => (RIBBON_AREAS as readonly string[]).includes(id)
