import { commandForKey, execute, uiCommands, type Handlers, type UiCommandId } from '../../../shared/commands'
import { matchesKeys, type KeySpec } from '../../../shared/command-keys'
import { api } from '../app/api'
import { useWindowKey, type WindowKeyOptions } from './use-window-key'

/** Was ein Handler über die Taste erfährt: wo sie ankam, nicht welche es war. */
export interface KeyContext {
  target: EventTarget | null
}

/**
 * Kürzel am Fenster aus dem Register (app-rahmen/49): Die Taste steht bei
 * jedem Befehl in `uiCommands`, `matchesKeys` vergleicht sie, und der Handler aus
 * der Tabelle führt ihn aus. Er prüft die Taste nicht selbst (Lint); er sagt
 * mit `false`, dass er sie gerade nicht nimmt (dann geht sie weiter). Was ein
 * anderer schon genommen hat (`defaultPrevented`), bleibt bei ihm. Genommen
 * wird sie ohne Vorgabe des Browsers; im Erfassen kommt sie auch nicht mehr
 * bei den Elementen an, etwa nicht im Terminal.
 *
 * Overlays wie bei `useWindowKey`: Ohne `owner` gilt die Taste nur, wenn kein Overlay darüber liegt.
 */
export function useKeys(handlers: Handlers<UiCommandId, KeyContext>, options: WindowKeyOptions = {}): void {
  const ids = Object.keys(handlers) as UiCommandId[]
  useWindowKey((event) => {
    if (event.defaultPrevented) return
    const id = commandForKey(event, uiCommands, ids, api.host.id)
    if (!id || !execute(handlers, id, { target: event.target })) return
    event.preventDefault()
    if (options.capture) event.stopPropagation()
  }, options)
}

/** Ein geltendes Kürzel einer Nutzer-Erweiterung (erweiterungen/28, `userKeyParts`). */
interface UserKeyTrigger {
  readonly keys: KeySpec
}

/**
 * Kürzel der Nutzer-Erweiterungen am Fenster (erweiterungen/28): Ihre Tasten stehen nicht in `uiCommands`, sondern
 * kommen je Taste aus `triggers` (nur die geltenden, der Kern zuerst); `matchesKeys` vergleicht wie oben, `run` führt
 * den Befehl aus. Auch die Befehle im App-Menü nehmen hier ihre Taste (das Menü zeigt sie nur).
 */
export function useUserKeys<T extends UserKeyTrigger>(
  triggers: () => readonly T[],
  run: (trigger: T) => void,
  options: WindowKeyOptions = {}
): void {
  useWindowKey((event) => {
    if (event.defaultPrevented || event.repeat) return
    const found = triggers().find(({ keys }) => matchesKeys(event, keys, api.host.id))
    if (!found) return
    event.preventDefault()
    run(found)
  }, options)
}
