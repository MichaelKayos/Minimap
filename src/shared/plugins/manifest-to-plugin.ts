/**
 * Ein Manifest als Beschreiber (erweiterungen/25, Q1, Q8): `manifestToPlugin` macht aus `extension.json` dasselbe
 * `Plugin` wie `definePlugin` für den Kern, mit `origin: 'user'`. So gehen Kern- und Nutzer-Erweiterungen durch
 * dasselbe Register (`./register.ts`), dieselben Ableitungen (`./registry.ts`) und denselben Schalter.
 *
 * Abgebildet werden Befehle (mit `menu` als Befehle des App-Menüs, `menuCommands`, sonst als Befehle der
 * Oberfläche, `uiCommands`; je mit Kürzel und Platz in der Übersicht, erweiterungen/28), Seiten, Einstellungen
 * (als Schemas, `settingSchemaOf`), `uses`, die angebotenen Fähigkeiten (`capabilities`, erweiterungen/26) und der
 * Katalog, dazu die Ribbon-Bereiche (`contributes.ribbonAreas`, erweiterungen/29). Den Vertrag `ext.<id>.*` bringt das
 * Bündel (`ExtensionModule.contract`), darum hier keiner. Die Inhaltsarten (`contributes.paneKinds`, erweiterungen/24)
 * tragen ihre Endungen; die Ansicht bringt das Bündel. Nicht abgebildet: eigene Ereignisse (bleiben beim Manifest,
 * Q32), die Einstiege und die Versionen (Sache des Laders).
 *
 * Der Katalog: Jeder Text trägt seine Sprache (`LocalText`). `de` fällt Text für Text auf `en` zurück (Q19);
 * Schlüssel kommen nur aus `en`. Kataloge von Nutzer-Erweiterungen gehen nie in `messagesOf`.
 *
 * Ohne Node und Vue.
 */
import * as v from 'valibot'
import { settingSchemaOf, type ExtensionManifest } from '../extension-api/manifest'
import type { Language } from '../i18n'
import type { CatalogPart, Plugin, PluginCatalog, PluginPage, SettingLabel } from './define'

type CommandSpec = ExtensionManifest['contributes']['commands'][string]

/** Ein Text des Katalogs einer Nutzer-Erweiterung, mit der Sprache, in der er steht (für `lang`). */
interface LocalText {
  readonly text: string
  readonly lang: Language
}

/** Eine Nutzer-Erweiterung im Register: Ihre Namen bekommen `<id>.` (`nameIn`). */
export type UserPlugin = Plugin & { readonly origin: 'user'; readonly messages: PluginCatalog<CatalogPart> }

const localText = v.object({ text: v.string(), lang: v.picklist(['de', 'en']) })

/** Ein Text des eigenen Katalogs nach seinem Schlüssel; ohne ihn `undefined`. */
export function textIn(m: CatalogPart, key: string): LocalText | undefined {
  const found = Object.hasOwn(m, key) ? m[key] : undefined
  return v.is(localText, found) ? found : undefined
}

/** Der Katalog je Sprache: `en` wie gegeben, `de` mit Rückfall auf `en` je Text. */
function catalogOf({ messages }: ExtensionManifest): PluginCatalog<CatalogPart> {
  const en = Object.entries(messages.en)
  const de = messages.de ?? {}
  const german = (key: string, text: string): LocalText => {
    const own = Object.hasOwn(de, key) ? de[key] : undefined
    return own === undefined ? { text, lang: 'en' } : { text: own, lang: 'de' }
  }
  return {
    en: Object.fromEntries(en.map(([key, text]) => [key, { text, lang: 'en' }])),
    de: Object.fromEntries(en.map(([key, text]) => [key, german(key, text)]))
  }
}

/** Eine Endung, wie das Schema sie prüft (`^\.[a-z0-9]{1,16}$`): klein, mit Punkt. */
const isEnding = (file: string): file is `.${string}` => file.startsWith('.')

/** Die Inhaltsarten mit ihren Endungen (erweiterungen/24). */
const paneKindsOf = ({ contributes }: ExtensionManifest): NonNullable<Plugin['paneKinds']> =>
  Object.fromEntries(
    Object.entries(contributes.paneKinds).map(([name, { files }]) => [name, { files: files.filter(isEnding) }])
  )

/** Der Titel aus dem eigenen Katalog; fehlt der Text, steht `fallback`. */
const titled =
  (key: string, fallback: string) =>
  (m: CatalogPart): string =>
    textIn(m, key)?.text ?? fallback

/** Nur die gesetzten Angaben einer Seite. */
const pageOf = ({ filter, hidden }: { filter?: true | undefined; hidden?: true | undefined }): PluginPage => ({
  ...(filter && { filter }),
  ...(hidden && { hidden })
})

/** Die Beschriftungen der Einstellungen, wie die Liste sie zeigt: bei einer Auswahl je Wert sein Name. */
const settingLabelsOf =
  (manifest: ExtensionManifest) =>
  (m: CatalogPart): Readonly<Record<string, SettingLabel>> =>
    Object.fromEntries(
      Object.entries(manifest.settings).map(([key, spec]) => {
        const title = titled(spec.title, spec.title)(m)
        const label: SettingLabel =
          spec.type === 'choice'
            ? { title, options: Object.fromEntries(spec.options.map((option) => [option, option])) }
            : title
        return [key, label]
      })
    )

/** Gilt nur im Fenster einer Umgebung: Auf der Startseite sind Befehle von Nutzern im Menü aus. */
const inEnvironment = (state: { inEnvironment: boolean }): boolean => state.inEnvironment

/** Taste und Platz in der Übersicht, nur wenn gesetzt. */
const keysOf = ({ keys, overview }: CommandSpec) => ({
  ...(keys !== undefined && { keys }),
  ...(overview && {
    overview: { area: overview.area, ...(overview.before !== undefined && { before: overview.before }) }
  })
})

/**
 * Die Befehle (erweiterungen/28): einer mit `menu` steht im App-Menü (geht ans Fenster, Abschnitt ab Werk
 * `ext-<id>`), einer ohne ist ein Befehl der Oberfläche mit `scope: 'window'`. Jeder steht in genau einem.
 */
function commandsOf({ id, contributes }: ExtensionManifest): Pick<Plugin, 'menuCommands' | 'uiCommands'> {
  const all = Object.entries(contributes.commands)
  const menuCommands = all.flatMap(([name, spec]) => {
    const { menu, section, before, title } = spec
    if (menu === undefined) return []
    const command = {
      title: titled(title, name),
      ...keysOf(spec),
      menu,
      section: section ?? `ext-${id}`,
      ...(before !== undefined && { before }),
      window: true as const,
      enabled: inEnvironment
    }
    return [[name, command] as const]
  })
  const uiCommands = all.flatMap(([name, spec]) =>
    spec.menu === undefined
      ? [[name, { title: titled(spec.title, name), ...keysOf(spec), scope: 'window' }] as const]
      : []
  )
  return { menuCommands: Object.fromEntries(menuCommands), uiCommands: Object.fromEntries(uiCommands) }
}

/** Die Ribbon-Bereiche (erweiterungen/29): Name aus dem eigenen Katalog, Übersicht eine eigene Seite. */
function ribbonAreasOf({ contributes }: ExtensionManifest): NonNullable<Plugin['ribbonAreas']> {
  return Object.fromEntries(
    Object.entries(contributes.ribbonAreas).map(([name, area]) => {
      const common = {
        title: titled(area.title, name),
        titleKey: area.title,
        icon: area.icon,
        ...(area.before !== undefined && { before: area.before }),
        ...(area.focus && { focus: area.focus })
      }
      return [name, area.overview ? { ...common, overview: true, page: area.page } : { ...common, overview: false }]
    })
  )
}

export function manifestToPlugin(manifest: ExtensionManifest): UserPlugin {
  const { contributes } = manifest
  return {
    id: manifest.id,
    origin: 'user',
    title: titled('name', manifest.name),
    contract: {},
    messages: catalogOf(manifest),
    settings: Object.fromEntries(Object.entries(manifest.settings).map(([key, spec]) => [key, settingSchemaOf(spec)])),
    settingLabels: settingLabelsOf(manifest),
    ...commandsOf(manifest),
    pages: Object.fromEntries(Object.entries(contributes.pages).map(([name, page]) => [name, pageOf(page)])),
    paneKinds: paneKindsOf(manifest),
    uses: manifest.uses,
    ribbonAreas: ribbonAreasOf(manifest),
    capabilities: manifest.capabilities,
    // Eingriffe in Workflows (architecture/136), wie bei Kern-Erweiterungen in den Daten.
    intercepts: {
      ...(manifest.intercepts.run && { run: manifest.intercepts.run }),
      ...(manifest.intercepts.task && { task: manifest.intercepts.task })
    }
  }
}
