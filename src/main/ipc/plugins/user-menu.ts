/**
 * Die Befehle der Nutzer-Erweiterungen im App-Menü (erweiterungen/28, Offen 1): Das eine Menü der App zeigt die des
 * Fensters vorn, aus den Manifesten (Daten, kein Code, Q17): Nutzerdaten, dann sein vertrauter Ordner. Es fehlen
 * abgeschaltete (`pluginSwitches`), nicht vertraute, nicht eingetragene (`name-conflict` aus dem Register des
 * Hauptprozesses, erweiterungen/19) und die, die der Host abschaltete. Titel aus dem eigenen Katalog in der Sprache der
 * App, Englisch als Rückfall (Q19); die Taste nur, wenn sie gilt (`userKeys`, Entscheidung 5). Dazu „Gehe zu“ ihrer
 * Ribbon-Bereiche (`<id>.go-<bereich>`, erweiterungen/29) an ihrem Platz in der Folge des Ribbons, ohne Taste.
 */
import type { AbsolutePath } from '../../../shared/brands'
import { acceleratorOf } from '../../../shared/command-keys'
import type { ExtensionManifest } from '../../../shared/extension-api/manifest'
import type { HostInfo } from '../../../shared/host'
import type { Language } from '../../../shared/i18n'
import { corePlugins } from '../../../shared/plugins'
import { goPlace } from '../../../shared/app-menu-commands'
import { nameIn, type Plugin } from '../../../shared/plugins/define'
import { messagesOfPlugin } from '../../../shared/plugins/messages'
import { ribbonAreasOf, type PluginAreaInfo } from '../../../shared/plugins/registry'
import { ribbonOrderWith } from '../../../shared/ribbon-areas'
import type { FailureReason } from '../../../shared/plugins/failure'
import { switchedOff, switchedOrder } from '../../../shared/plugins/order'
import { userKeys } from '../../../shared/plugins/user-keys'
import type { UserCommands, UserMenuEntry } from '../../ports/menu-host'
import { createStateSource } from '../../page/state-source'
import type { Settings } from '../../settings'
import { registerUserExtensions } from './user-register'

interface Options {
  extensions: {
    /** Die bereiten Manifeste für ein Fenster mit diesem Ordner: Nutzerdaten, dann der vertraute Ordner. */
    shownManifests(environment?: AbsolutePath): readonly ExtensionManifest[]
    keyOf(id: string, environment?: AbsolutePath): string | undefined
    onChanged(listener: () => void): () => void
  }
  /** Die Instanzen, die der Host abschaltete (`ExtensionHost.failures`). */
  failures(): ReadonlyMap<string, FailureReason>
  settings: Pick<Settings, 'get' | 'onSet'>
  host: HostInfo['id']
}

export interface UserMenu extends UserCommands {
  /** Von außen: Der Host meldete einen Fehlschlag oder ein Neuladen. */
  changed(): void
  dispose(): void
}

/** Die Einträge einer laufenden Erweiterung, mit ihrer geltenden Taste. */
function entriesOf(plugin: Plugin, language: Language, applied: ReadonlyMap<string, unknown>, host: Options['host']) {
  const m = messagesOfPlugin(plugin)[language]
  return Object.entries(plugin.menuCommands).map(([name, command]): UserMenuEntry => {
    const id = nameIn(plugin, name)
    const keys = applied.has(id) ? command.keys : undefined
    return {
      id,
      label: command.title(m),
      ...(keys !== undefined && { accelerator: acceleratorOf(keys, host) }),
      menu: command.menu,
      section: command.section,
      ...(command.before !== undefined && { before: command.before })
    }
  })
}

/** „Gehe zu“ je Ribbon-Bereich der laufenden (erweiterungen/29): Titel aus dem eigenen Katalog. */
function goEntriesOf(running: readonly Plugin[], language: Language): UserMenuEntry[] {
  const areas: readonly PluginAreaInfo[] = ribbonAreasOf(running)
  const order = ribbonOrderWith(areas)
  return areas.map((area) => ({
    id: area.command,
    label: area.title(area.user?.messages[language] ?? {}),
    menu: 'go',
    section: 'areas',
    before: goPlace(area.id, order)
  }))
}

export function createUserMenu(options: Options): UserMenu {
  const { extensions, settings, host } = options
  const changes = createStateSource<[]>()
  const changed = () => changes.emit()
  const unsubscribe = [
    extensions.onChanged(changed),
    settings.onSet((key) => {
      if (key === 'pluginSwitches') changed()
    })
  ]

  function commands(environment: AbsolutePath | undefined, language: Language): readonly UserMenuEntry[] {
    const failures = options.failures()
    const instances = extensions
      .shownManifests(environment)
      .map((manifest) => ({ key: extensions.keyOf(manifest.id, environment) ?? manifest.id, manifest }))
      .filter(({ key }) => !failures.has(key))
    const { plugins } = registerUserExtensions(instances)
    const start = new Set(switchedOrder(plugins, switchedOff(plugins, settings.get('pluginSwitches'))).start)
    const running = plugins.slice(corePlugins.length).filter(({ id }) => start.has(id))
    const { applied } = userKeys(host, running)
    return [
      ...running.flatMap((plugin) => entriesOf(plugin, language, applied, host)),
      ...goEntriesOf(running, language)
    ]
  }

  return {
    commands,
    onChanged(listener) {
      const subscription = changes.on(listener)
      return () => subscription.dispose()
    },
    changed,
    dispose: () => unsubscribe.forEach((stop) => stop())
  }
}
