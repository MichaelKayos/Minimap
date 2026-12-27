/**
 * Befehle der Nutzer-Erweiterungen im Fenster einer Umgebung (erweiterungen/28): ihre Kürzel (`useUserKeys`) und
 * ihre Einträge im App-Menü (`app.user-command-requested`) führen denselben Befehl aus wie die Suche
 * (`useUserExtensionsStore().run`). Ein Name `<id>.<befehl>` ist nur ihrer, wenn die Erweiterung läuft.
 *
 * „Gehe zu“ eines Ribbon-Bereichs (`<id>.go-<bereich>`, erweiterungen/29) kommt auf demselben Weg; er wählt den
 * Bereich wie „Gehe zu“ des Kerns (`showArea`), ohne dass das Bündel lädt.
 */
import { onScopeDispose } from 'vue'
import type { RibbonArea } from '../../../shared/ribbon-areas'
import { api } from '../app/api'
import { planUserGo } from '../frame/go-commands'
import { currentLanguage } from './use-i18n'
import { useUserKeys } from './use-keys'
import { useOverlaysStore } from '../stores/overlays'
import { usePluginRegisterStore } from '../stores/plugin-register'
import { useUserExtensionsStore } from '../stores/user-extensions'

/** Wählt einen Ribbon-Bereich und zeigt, was „Gehe zu“ mitbringt (`use-ribbon-areas.ts`). */
type ShowArea = (area: RibbonArea, step: { overview: boolean; focus: boolean }) => Promise<unknown>

export function useUserExtensionCommands(showArea?: ShowArea): void {
  const users = useUserExtensionsStore()
  const register = usePluginRegisterStore()
  const overlays = useOverlaysStore()
  const run = (plugin: string, own: string) => void users.run(plugin, own)
  useUserKeys(
    () => users.keyParts(currentLanguage()).triggers,
    ({ plugin, own }) => run(plugin, own)
  )
  const stop = api.app.onUserCommandRequested((id) => {
    const plan = planUserGo(id, register.userAreas, overlays.has('dialog', 'search'))
    if (plan.do === 'area') return void showArea?.(plan.area, { overview: plan.overview, focus: plan.focus })
    const found = users.actions(currentLanguage()).find((one) => one.kind === 'command' && one.id === id)
    if (found) run(found.plugin, found.own)
  })
  onScopeDispose(stop)
}
