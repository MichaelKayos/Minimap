/** Die Sichtbarkeit eines Fensters für die Agenten-API (agenten-zugriff/05), aus seiner rohen Lage. */
import type { Visibility } from '../../shared/agent-api/view'
import type { WindowPresence } from '../ports/window-registry'

/**
 * | Lage | Sichtbarkeit |
 * | --- | --- |
 * | verborgen (Tray, ADR 0025) oder nicht offen | `tray` |
 * | minimiert | `minimized` |
 * | ohne Fokus | `unfocused` |
 * | sonst | `shown` |
 */
export function visibilityOf(state: WindowPresence | null): Visibility {
  if (!state?.visible) return 'tray'
  if (state.minimized) return 'minimized'
  return state.focused ? 'shown' : 'unfocused'
}
