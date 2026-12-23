/**
 * Befehle der Oberfläche von Kern-Erweiterungen mit `opens: { settings: true }` (erweiterungen/32, Form aus 19): je
 * Befehl ein Handler, der die eigene Zeile in Einstellungen › Erweiterungen aufklappt und ihren Abschnitt fokussiert
 * (`open`). Ein Befehl einer Erweiterung, die nicht läuft (`stopped`), fehlt. Rein, ohne Vue.
 */
import { nameIn, type Plugin } from '../../../shared/plugins/define'

export function settingsOpeners(
  list: readonly Plugin[],
  stopped: ReadonlySet<string>,
  open: (id: string) => void
): Readonly<Record<string, () => void>> {
  return Object.fromEntries(
    list.flatMap((plugin) =>
      Object.entries(plugin.uiCommands ?? {}).flatMap(([own, { opens }]) => {
        const id = nameIn(plugin, own)
        const settings = typeof opens === 'object' && opens.settings
        return settings && !stopped.has(id) ? [[id, () => open(plugin.id)] as const] : []
      })
    )
  )
}
