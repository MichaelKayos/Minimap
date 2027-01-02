import { createPluginCommands } from '../plugins/plugin-service'
import { createSwitchOff } from '../plugins/switch-off'
import type { RouteDependencies } from './route-dependencies'
import type { AppRouteDependencies } from './app'

/** Eine Schaltstelle je Profil für alle Fenster und Rückfragen. */
export function pluginControls(parts: RouteDependencies, plugins: AppRouteDependencies['plugins']) {
  const { system, registry, settings, extensionHost } = parts
  // Vor dem Abschalten einer Kern-Erweiterung: Felder aller Fenster, dann ihre laufende Arbeit (erweiterungen/08).
  const switchOff = createSwitchOff({ ...parts, dialog: system.dialog })
  const { switchPlugin } = createPluginCommands({
    settings,
    mayDisable: switchOff.mayDisable,
    selected: (id, sender) => parts.userExtensions.keyOf(id, registry.environmentOf(sender)?.path),
    failed: (id) => plugins.failures().has(id)
  })
  return { switchOff, switchPlugin, coreLifecycle: extensionHost.coreLifecycle ?? (() => []) }
}
