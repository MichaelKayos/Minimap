/**
 * In welche Session „In Session einfügen“ einfügt. Reine Logik ohne Vue.
 */
import type { SplitView } from '../sessions/split-view'

/**
 * Die Session der aktiven Hälfte, wenn ihr Terminal Eingaben annimmt, sonst
 * `undefined`. Ungeteilt ist die erste Hälfte aktiv.
 *
 * @param ids die Sessions, deren Terminal die Hälften zeigen. Eine Hälfte ohne
 *   Eintrag zeigt eine Datei, die Leseansicht oder das Raster.
 * @param ready die Sessions, deren Terminal im Vollbild ist und dessen
 *   `claude attach` läuft.
 */
export function insertTarget(
  view: SplitView,
  ids: { primary?: string | undefined; secondary?: string | undefined },
  ready: ReadonlySet<string>
): string | undefined {
  const half = view.second ? view.active : 'primary'
  const id = ids[half]
  return id !== undefined && ready.has(id) ? id : undefined
}
