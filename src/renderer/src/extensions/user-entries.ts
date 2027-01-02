/**
 * Die Nutzer-Erweiterungen in der Oberfläche (erweiterungen/10, Q16, Q18, Q19, Q22): was der Lader fand, als Einträge
 * der Liste der Erweiterungen („Für alle Ordner“, „Aus diesem Ordner“). Reine Logik ohne Vue; Code der Erweiterungen
 * läuft dafür nicht (Q17).
 *
 * Eine bereite läuft, solange der Schalter sie nicht abschaltet (`pluginSwitches`, `switchedOff`) und alles, was sie nutzt (`uses`), läuft: eine
 * Kern-Erweiterung oder eine andere bereite. Sonst „aus“ bzw. „braucht X“, wie bei den Kern-Erweiterungen. Die Folge
 * rechnet mit denselben Funktionen wie das Register des Fensters (`manifestToPlugin`, `registerPlugins`,
 * `switchedOrder`, erweiterungen/25); Darstellungsdaten (Name, Version, Art und Grenzen der Einstellungen) liest die
 * Liste aus dem Manifest.
 */
import { instanceKeyOf } from '../../../shared/extension-api/discover'
import type { PluginLifecycle } from '../../../shared/plugins/lifecycle'
import type { Language } from '../../../shared/i18n'
import type { LoadState, ExtensionPlace } from '../../../shared/extension-api/discover'
import { readManifest, type ExtensionManifest } from '../../../shared/extension-api/manifest'
import { shownSetting } from '../../../shared/extension-api/manifest-settings'
import { manifestToPlugin } from '../../../shared/plugins/manifest-to-plugin'
import { switchedOrder } from '../../../shared/plugins/order'
import { registerPlugins } from '../../../shared/plugins/register'
import type { SettingDefinition } from '../../../shared/setting-definitions/definition'
import {
  declaresIntercepts,
  localized,
  switchedState,
  type ExtensionEntry,
  type ExtensionState,
  type Localized,
  type SettingField
} from './extension-view'

export interface LoadedExtension {
  readonly id: string
  readonly place: ExtensionPlace
  readonly state: LoadState
  readonly manifest?: ExtensionManifest
  /** Der Inhalts-Hash, nach dem die Vertrauensfrage fragt (erweiterungen/11, 97). */
  readonly hash?: string
  /** Aus einem vertrauten Ordner: die Umgebung in der Adresse des Bündels (`extensionUrl`). */
  readonly scope?: string
  /** Im Entwicklungsordner bei Entwicklermodus (erweiterungen/13): mit „Neu laden“. */
  readonly development?: true
  /** Das Statuswort ihres Haupt-Teils, wenn er eins setzte (erweiterungen/28). */
  readonly status?: string
  readonly lifecycle?: PluginLifecycle
}

/** Was der Vertrag liefert: das Manifest als Daten. */
interface Listed {
  readonly id: string
  readonly place: ExtensionPlace
  readonly state: LoadState
  readonly manifest?: unknown
  readonly hash?: string | undefined
  readonly scope?: string | undefined
  readonly development?: true | undefined
  readonly status?: string | undefined
  readonly lifecycle?: PluginLifecycle | undefined
}

type SettingValue = boolean | string | number

/** Liest die Manifeste noch einmal mit dem Schema (fremde Daten); passt eins nicht, ist die Erweiterung ungültig. */
export function readUserExtensions(listed: readonly Listed[]): LoadedExtension[] {
  return listed.map(({ id, place, state, manifest, hash, scope, development, status, lifecycle }) => {
    const trust = {
      ...(hash !== undefined && { hash }),
      ...(scope !== undefined && { scope }),
      ...(development && { development }),
      ...(lifecycle && { lifecycle }),
      ...(status !== undefined && { status })
    }
    if (manifest === undefined) return { id, place, state, ...trust }
    const read = readManifest(manifest)
    return 'reason' in read
      ? { id, place, state: { kind: 'failed', reason: 'invalid-manifest' } }
      : { id, place, state, manifest: read.manifest, ...trust }
  })
}

interface Switches {
  /** Die abgeschalteten (`switchedOff` über `pluginSwitches`). */
  readonly disabled: readonly string[]
  /** Die Kern-Erweiterungen, die laufen. */
  readonly core: readonly string[]
}

/** Die Folge der bereiten mit Schalter und `uses`; Kern-Erweiterungen, die laufen, zählen als da. */
function orderOf(list: readonly LoadedExtension[], { disabled, core }: Switches) {
  const ready = list.flatMap(({ state, manifest }) =>
    state.kind === 'ready' && manifest ? [manifestToPlugin(manifest)] : []
  )
  // Eine Kern-Erweiterung, die läuft, ist da, auch mit gespeichertem „aus“ (eine feste, architecture/130).
  return switchedOrder(
    [...core.map((id) => ({ id })), ...registerPlugins([], ready).plugins],
    disabled.filter((id) => !core.includes(id))
  )
}

/** Ein Text des eigenen Katalogs in beiden Sprachen; fehlt er im Englischen, keiner (Q19). */
function textOf(manifest: ExtensionManifest, key: string): Localized | undefined {
  const en = manifest.messages.en[key]
  if (en === undefined) return undefined
  const de = manifest.messages.de?.[key]
  return de === undefined ? { en } : { en, de }
}

/** Der Name: `name` des Katalogs, sonst der des Manifests. */
export const nameOf = (manifest: ExtensionManifest): Localized => textOf(manifest, 'name') ?? { en: manifest.name }

/** Die Worte einer Auswahl mit ihrem Titel aus dem eigenen Katalog; ohne Titel steht der Wert da. */
const optionsOf = (manifest: ExtensionManifest, { options }: Extract<SettingDefinition, { kind: 'choice' }>) =>
  options.map(({ value, title }) => ({ value, label: (title && textOf(manifest, title)) || { en: value } }))

/**
 * Das Feld einer Einstellung mit dem Wert, der nach ihrer Definition gilt (Q18). Arten ohne Bedienelement in dieser Liste
 * (Geheimnis, Gruppe, Liste, `nullable`) haben keines, bis die Einstellungsseite aus den Definitionen entsteht
 * (app-rahmen/121); bis dahin setzt sie der eigene Abschnitt der Erweiterung.
 */
function fieldOf(manifest: ExtensionManifest, key: string, one: SettingDefinition, stored: unknown): SettingField[] {
  if (one.kind === 'secret' || one.nullable) return []
  const label = textOf(manifest, one.title) ?? { en: one.title }
  const value = shownSetting(one, stored)
  switch (one.kind) {
    case 'toggle':
      return [{ key, label, kind: 'boolean', value: value as boolean }]
    case 'number':
    case 'slider':
      return [{ key, label, kind: 'number', value: value as number, ...limitsOf(one) }]
    case 'choice':
      return one.other
        ? []
        : [{ key, label, kind: 'choice', value: value as string, options: optionsOf(manifest, one) }]
    case 'group':
    case 'page':
    case 'list':
      return []
    case 'text':
    case 'multiline':
    case 'file':
    case 'folder':
    case 'color':
      return [{ key, label, kind: 'text', value: value as string }]
  }
}

/** Nur die gesetzten Grenzen einer Zahl. */
const limitsOf = ({ min, max }: { min?: number | undefined; max?: number | undefined }) => ({
  ...(min !== undefined && { min }),
  ...(max !== undefined && { max })
})

function stateOf(
  extension: LoadedExtension,
  order: ReturnType<typeof orderOf>,
  name: (id: string) => string
): ExtensionState {
  const { state } = extension
  if (state.kind === 'failed') return state
  if (state.kind === 'untrusted') return { kind: 'untrusted' }
  // Abgesicherter Start (erweiterungen/12, Q23): weder an noch aus, nicht schaltbar.
  if (state.kind === 'safe-mode') return { kind: 'safe-mode' }
  return switchedState(order.states.get(extension.id), name)
}

interface EntryInput extends Switches {
  /** Die gespeicherten Einstellungen je Erweiterung. */
  readonly values: Readonly<Record<string, Readonly<Record<string, SettingValue>>>>
  readonly language: Language
  /** Je Erweiterung die Kürzel, die nicht gelten, beschriftet für dieses System (erweiterungen/28). */
  readonly taken?: ReadonlyMap<string, readonly string[]>
  /** Die Erweiterungen, deren Bündel dieses Fenster geladen hat (erweiterungen/96). */
  readonly loadedCode?: ReadonlySet<string>
  readonly active?: ReadonlySet<string>
}

const partsOf = (manifest: ExtensionManifest | undefined): ExtensionEntry['parts'] =>
  manifest?.main ? 'main' : manifest?.renderer ? 'renderer' : 'files'

/** Die Merkmale aus Vertrauen, Entwicklungsordner, `intercepts` und eigenem Abschnitt, nur wenn gesetzt. */
const marksOf = ({ state, development, manifest }: LoadedExtension) => ({
  ...(state.kind === 'untrusted' && state.change && { change: state.change }),
  ...(development && { development: true as const }),
  ...(declaresIntercepts(manifest?.intercepts) && { intercepts: true as const }),
  ...(manifest?.contributes.settingsSection && { section: true as const })
})

/** Läuft sie nicht, blieb ihr Code aber im Fenster (erweiterungen/96)? */
const codeStaysOf = (id: string, state: ExtensionState, loaded: ReadonlySet<string> | undefined) =>
  state.kind !== 'on' && loaded?.has(id) ? { codeStays: true as const } : {}

/** Eine aktive Oberfläche belegt keinen Start im Hauptprozess. Ausgeschaltete und gescheiterte zeigen nur den Grund. */
function activationOf(one: LoadedExtension, state: ExtensionState, active?: ReadonlySet<string>) {
  if (state.kind !== 'on') return {}
  const rendererState: PluginLifecycle = active?.has(one.id) ? 'active' : 'ready'
  return {
    ...(one.lifecycle && { mainState: one.lifecycle }),
    ...(one.manifest?.renderer && { rendererState })
  }
}

export function userEntries(list: readonly LoadedExtension[], input: EntryInput): ExtensionEntry[] {
  const order = orderOf(list, input)
  const name = (id: string): string => {
    const manifest = list.find((one) => one.id === id)?.manifest
    return manifest ? localized(nameOf(manifest), input.language).text : id
  }
  return list.map((extension) => {
    const { id, place, manifest } = extension
    const state = stateOf(extension, order, name)
    const taken = input.taken?.get(id)
    const settings = Object.entries(manifest?.settings ?? {}).flatMap(([key, spec]) =>
      fieldOf(manifest as ExtensionManifest, key, spec, input.values[id]?.[key])
    )
    return {
      id,
      name: manifest ? nameOf(manifest) : { en: id },
      ...(manifest && { version: manifest.version }),
      origin: place,
      state,
      parts: partsOf(manifest),
      ...(extension.scope && { instance: instanceKeyOf(extension) }),
      ...activationOf(extension, state, input.active),
      ...marksOf(extension),
      ...(taken?.length && { keysTaken: taken }),
      ...codeStaysOf(id, state, input.loadedCode),
      ...(settings.length > 0 && { settings })
    }
  })
}
