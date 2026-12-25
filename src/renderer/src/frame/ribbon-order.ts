/**
 * Reihenfolge und Sichtbarkeit der Ribbon-Bereiche (app-rahmen/77): reine Regeln ohne Vue
 * über die gemerkten Listen `ribbonOrder` und `ribbonHidden` (`src/shared/settings.ts`).
 */
import type { PluginAreaInfo } from '../../../shared/plugins/registry'
import {
  ribbonOrderWith,
  storedRibbonAreas,
  type ListedRibbonArea,
  type RibbonArea,
  type UserRibbonArea
} from '../../../shared/ribbon-areas'

/**
 * Alle Bereiche in der gemerkten Reihenfolge, jeder einmal; was dort fehlt, steht an seinem Platz der Vorgabe. Ein
 * gemerktes `worktrees` steht als Arbeitsstände an seiner Stelle (M15, Ticket 74). Mit den Bereichen der
 * Nutzer-Erweiterungen (`users`, erweiterungen/29); ein gemerkter Bereich einer entfernten fällt still weg.
 */
export function orderedAreas(
  stored: readonly (ListedRibbonArea | UserRibbonArea)[],
  users: readonly PluginAreaInfo[] = []
): RibbonArea[] {
  const known = ribbonOrderWith(users)
  const areas = storedRibbonAreas(stored).filter((area) => known.includes(area))
  // Frühere vollständige Vorgaben übernehmen den neuen Platz. Eigene Reihenfolgen bleiben unverändert.
  const withoutWhiteboards = known.filter((id: string) => id !== 'whiteboards')
  const beforeAzure = known.filter((id: string) => id !== 'azure-devops')
  const beforeWhiteboards = withoutWhiteboards.filter((id: string) => id !== 'azure-devops')
  const previous = beforeWhiteboards.filter((id) => id !== 'projectMap')
  const legacy = previous.filter((id: string) => id !== 'pull-requests')
  const defaults = [withoutWhiteboards, beforeAzure, beforeWhiteboards, previous, legacy, legacy.slice(0, -1)]
  if (defaults.some((order) => areas.length === order.length && areas.every((id, i) => order[i] === id)))
    return [...known]
  return [...new Set([...areas, ...known])]
}

/** Weicht die Reihenfolge oder die Sichtbarkeit von der Vorgabe ab? `known` ist die Vorgabe der laufenden. */
export function isCustomised(
  order: readonly RibbonArea[],
  hidden: readonly RibbonArea[],
  known: readonly RibbonArea[] = ribbonOrderWith([])
): boolean {
  return hidden.length > 0 || order.some((area, index) => area !== known[index])
}

/**
 * Setzt einen sichtbaren Bereich an die Lücke `slot` der sichtbaren: 0 vor dem ersten,
 * `visible.length` hinter dem letzten. Ausgeblendete behalten ihre Stelle zwischen den
 * übrigen. Gibt die ganze Reihenfolge oder `undefined`, wenn sich nichts ändert.
 */
export function placeArea(
  order: readonly RibbonArea[],
  visible: readonly RibbonArea[],
  area: RibbonArea,
  slot: number
): RibbonArea[] | undefined {
  const from = visible.indexOf(area)
  if (from < 0 || slot < 0 || slot > visible.length || slot === from || slot === from + 1) return undefined
  const rest = order.filter((id) => id !== area)
  const next = visible[slot]
  const at = next ? rest.indexOf(next) : rest.indexOf(visible[slot - 1]!) + 1
  return rest.toSpliced(at, 0, area)
}

/** Die Lücke unter dem Zeiger: so viele Knöpfe, wie mit ihrer Mitte über ihm liegen. */
export function slotAt(y: number, boxes: readonly { top: number; height: number }[]): number {
  return boxes.filter(({ top, height }) => top + height / 2 < y).length
}
