/**
 * In welche Session „In Session einfügen“ einfügt. Reine Logik ohne Vue.
 */
import { paneById, panes, type Layout } from '../frame/layout'
import { terminalOf } from '../frame/content-queries'
import type { SessionId } from '../../../shared/brands'

/**
 * Die aktive Session der Anordnung, wenn ihr Terminal Eingaben annimmt, sonst
 * `undefined`. Das ist die Session des aktiven Feldes. Zeigt es eine Datei
 * oder eine Leseansicht, ist es die zuletzt aktive Session, die noch in der
 * Anordnung steht, und ohne eine solche die einzige bedienbare. Ohne Anordnung
 * (Raster, neue Session beim Start) gibt es keine.
 *
 * @param ready - die Sessions, deren Terminal in einem Feld steht und dessen
 *   `claude attach` läuft.
 * @param recent - die Session, deren Feld zuletzt aktiv war.
 */
export function insertTarget(
  layout: Layout | undefined,
  ready: ReadonlySet<string>,
  recent?: string | undefined
): SessionId | undefined {
  if (!layout) return undefined
  const active = terminalOf(paneById(layout, layout.active)?.content)
  if (active !== undefined) return ready.has(active) ? active : undefined
  const shown = panes(layout)
    .map((pane) => terminalOf(pane.content))
    .filter((id): id is SessionId => id !== undefined && ready.has(id))
  const again = shown.find((id) => id === recent)
  if (again !== undefined) return again
  return shown.length === 1 ? shown[0] : undefined
}
