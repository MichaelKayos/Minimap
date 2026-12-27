/**
 * Das Wort zur Aktivierung der Entscheidungen in „Dieser Ordner“ (agent-driven-interactions/10): nicht unterstützt
 * (dieser Build bereitet keinen Lauf vor, oder die CLI nimmt den Server nicht an), nicht gespeichert, aktiv oder
 * inaktiv. Status steht immer auch als Wort. Gesperrt ist die Wahl nur, wenn dieser Build keinen Lauf vorbereitet;
 * nimmt die CLI den Server nicht an, bleibt „Aus“ wählbar (`limited`), einschalten nicht: Ein einzelner Lauf ohne
 * Server soll niemanden daran hindern, abzuschalten.
 */
import type { InteractionAccessState } from '../../../shared/contract/interaction-access'
import type { NativeCapabilities } from '../../../shared/sessions/native-provider'

type AccessWord = 'active' | 'inactive' | 'unsupported' | 'unsaved'
type Support = NativeCapabilities['features']['interactions']

export function accessStatusOf(
  state: InteractionAccessState,
  support: Support,
  unsaved: boolean
): { word: AccessWord; disabled: boolean; limited: boolean } {
  const unsupported = !state.available || support === 'unsupported'
  const base = { disabled: !state.available, limited: unsupported }
  if (unsupported) return { word: 'unsupported', ...base }
  if (unsaved) return { word: 'unsaved', ...base }
  return { word: state.active ? 'active' : 'inactive', ...base }
}
