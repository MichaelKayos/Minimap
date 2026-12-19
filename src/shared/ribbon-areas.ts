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
 *
 * Arbeitsstände (`workContexts`, M15 Ticket 53) haben den Bereich Worktrees abgelöst (Ticket 74,
 * D46, ADR 0032): Ein Eintrag im Ribbon, die Worktrees stehen als Gruppe in seiner Seitenleiste.
 * Alle anderen behalten ihre Plätze. Ein gemerktes `worktrees` liest sich weiter und gilt als
 * Arbeitsstände, in `sidebarTabs` wie in Reihenfolge und Ausblenden des Ribbons. Die Kern-Erweiterung
 * Worktrees (erweiterungen/08) bringt darum keinen eigenen Ribbon-Bereich mehr mit.
 *
 * Kern-Erweiterungen bringen eigene Bereiche in ihren Daten mit (`ribbonAreas`, erweiterungen/18); sie stehen in
 * derselben Folge und werden gleich gemerkt. Fehlt die Erweiterung, fällt ein gemerkter Wert beim Lesen still weg.
 */

import type { GoCommandId } from './app-menu-commands'
import { corePlugins, type CorePlugins } from './plugins'
import { ribbonAreasOf, type PluginAreaInfo, type RibbonAreasOf } from './plugins/registry'

/** Die Ribbon-Bereiche des Kerns in der Reihenfolge des Ribbons. */
const CORE_RIBBON_AREAS = ['workspace', 'features', 'workflows', 'explorer', 'workContexts', 'studio'] as const
export type CoreRibbonArea = (typeof CORE_RIBBON_AREAS)[number]
/** Die Ribbon-Bereiche der Kern-Erweiterungen (erweiterungen/18). */
export type PluginRibbonArea = RibbonAreasOf<CorePlugins>
export type RibbonArea = CoreRibbonArea | PluginRibbonArea

/**
 * Die Bereiche des Kerns und der Erweiterungen in der Folge des Ribbons: ein Bereich einer Erweiterung mit
 * `before` vor seinem Bereich des Kerns, die übrigen am Ende. Ein unbekannter Platz lässt den Start scheitern.
 */
export function inRibbonOrder(core: readonly string[], added: readonly Pick<PluginAreaInfo, 'id' | 'before'>[]) {
  for (const { id, before } of added)
    if (before !== undefined && !core.includes(before)) throw new Error(`plugin-unknown-before:${id}:${before}`)
  const before = (area: string) => added.filter((one) => one.before === area).map(({ id }) => id)
  const rest = added.filter((one) => one.before === undefined).map(({ id }) => id)
  return [...core.flatMap((area) => [...before(area), area]), ...rest]
}

/** Die Ribbon-Bereiche der Kern-Erweiterungen mit Name, Symbol, Seite und Platz. */
export const pluginRibbonAreas: readonly PluginAreaInfo[] = ribbonAreasOf(corePlugins)

/** Die Ribbon-Bereiche in der Reihenfolge des Ribbons, mit denen der Kern-Erweiterungen. */
export const RIBBON_AREAS = inRibbonOrder(CORE_RIBBON_AREAS, pluginRibbonAreas) as readonly RibbonArea[]

/** Was Reihenfolge und Ausblenden des Ribbons annehmen: die Bereiche und der frühere Bereich Worktrees. */
export const LISTED_RIBBON_AREAS = [...RIBBON_AREAS, 'worktrees'] as const
export type ListedRibbonArea = (typeof LISTED_RIBBON_AREAS)[number]

/** Was `sidebarTabs` annimmt: die Bereiche und die früheren Bereiche Worktrees und Sessions. */
export const STORED_RIBBON_AREAS = [...LISTED_RIBBON_AREAS, 'sessions'] as const
type StoredRibbonArea = (typeof STORED_RIBBON_AREAS)[number]

/** Was ein früherer Bereich heute ist: Sessions steht im Workspace, Worktrees unter Arbeitsstände. */
const FORMER: Record<Exclude<StoredRibbonArea, RibbonArea>, RibbonArea> = {
  sessions: 'workspace',
  worktrees: 'workContexts'
}

/** Der Bereich zu einem gemerkten Wert; ein früherer gilt als der, in dem er aufgegangen ist. */
export const ribbonAreaOf = (stored: StoredRibbonArea): RibbonArea => (isRibbonArea(stored) ? stored : FORMER[stored])

/** Eine gemerkte Liste des Ribbons als Bereiche: frühere übersetzt, jeder einmal, an seiner ersten Stelle. */
export const storedRibbonAreas = (stored: readonly ListedRibbonArea[]): RibbonArea[] => [
  ...new Set(stored.map(ribbonAreaOf))
]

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

/** Bereiche des Kerns mit Übersichtsseite: alle außer Dateien. */
const WITH_OVERVIEW: ReadonlySet<string> = new Set(['workspace', 'features', 'workflows', 'workContexts', 'studio'])

/** Ein Bereich des Kerns; die übrigen bringt eine Erweiterung mit (`pluginRibbonArea`). */
export const isCoreRibbonArea = (id: string): id is CoreRibbonArea =>
  (CORE_RIBBON_AREAS as readonly string[]).includes(id)

/** Der Ribbon-Bereich einer Kern-Erweiterung, oder `undefined` für einen des Kerns. */
export const pluginRibbonArea = (id: string): PluginAreaInfo | undefined =>
  pluginRibbonAreas.find((area) => area.id === id)

/**
 * Läuft, wozu der Bereich gehört? Ein Bereich des Kerns immer, einer einer Erweiterung nur, solange sie läuft
 * (`running`, Schalter der Liste, erweiterungen/08); sonst zeigt ihn das Ribbon nicht.
 */
export const areaRuns = (id: string, running: ReadonlySet<string>): boolean => {
  const plugin = pluginRibbonArea(id)?.plugin
  return plugin === undefined || running.has(plugin)
}

/** Die Ribbon-Bereiche mit Übersichtsseite und Befehl, in der Reihenfolge des Ribbons. */
export const ribbonAreas: readonly RibbonAreaInfo[] = RIBBON_AREAS.map((id) => ({
  id,
  overview: WITH_OVERVIEW.has(id) || pluginRibbonArea(id)?.overview === true,
  // Fehlt ein Bereich des Kerns unter `menu.go`, scheitert diese Zeile beim Übersetzen.
  command: `go-${id}` as const
}))

export const isRibbonArea = (id: string): id is RibbonArea => (RIBBON_AREAS as readonly string[]).includes(id)
