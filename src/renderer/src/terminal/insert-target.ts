/**
 * In welche Session „In Session einfügen“ einfügt. Reine Logik ohne Vue.
 */
import { paneById, type Layout } from '../frame/layout'
import { terminalOf } from '../frame/main-view'

/**
 * Die Session des aktiven Feldes, wenn ihr Terminal Eingaben annimmt, sonst
 * `undefined`. Ein Feld mit Datei oder Leseansicht hat keine; ohne Anordnung
 * (Raster, neue Session beim Start) auch nicht.
 *
 * @param ready die Sessions, deren Terminal in einem Feld steht und dessen
 *   `claude attach` läuft.
 */
export function insertTarget(layout: Layout | undefined, ready: ReadonlySet<string>): string | undefined {
  const id = layout && terminalOf(paneById(layout, layout.active)?.content)
  return id !== undefined && ready.has(id) ? id : undefined
}
