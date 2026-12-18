/**
 * Die Nutzer-Erweiterungen in der Oberfläche (erweiterungen/10, Q16, Q18, Q19, Q22): was der Lader fand, als Einträge
 * der Liste der Erweiterungen („Für alle Ordner“, „Aus diesem Ordner“) und als Menge der laufenden. Reine Logik ohne
 * Vue; Code der Erweiterungen läuft dafür nicht (Q17).
 *
 * Eine bereite läuft, solange sie nicht in `disabledPlugins` steht und alles, was sie nutzt (`uses`), läuft: eine
 * Kern-Erweiterung oder eine andere bereite. Sonst „aus“ bzw. „braucht X“, wie bei den Kern-Erweiterungen.
 */
import * as v from 'valibot'
import type { Language } from '../../../shared/i18n'
import type { LoadState, ExtensionPlace } from '../../../shared/extension-api/discover'
import {
  readManifest,
  settingSchemaOf,
  type ExtensionManifest,
  type SettingSpec
} from '../../../shared/extension-api/manifest'
import { switchedOrder } from '../../../shared/plugins/order'
import {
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
  /** Aus dem Ordner: der Inhalts-Hash, nach dem die Vertrauensfrage fragt (erweiterungen/11). */
  readonly hash?: string
  /** Aus einem vertrauten Ordner: die Umgebung in der Adresse des Bündels (`extensionUrl`). */
  readonly scope?: string
  /** Im Entwicklungsordner bei Entwicklermodus (erweiterungen/13): mit „Neu laden“. */
  readonly development?: true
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
}

type SettingValue = boolean | string | number

/** Liest die Manifeste noch einmal mit dem Schema (fremde Daten); passt eins nicht, ist die Erweiterung ungültig. */
export function readUserExtensions(listed: readonly Listed[]): LoadedExtension[] {
  return listed.map(({ id, place, state, manifest, hash, scope, development }) => {
    const trust = {
      ...(hash !== undefined && { hash }),
      ...(scope !== undefined && { scope }),
      ...(development && { development })
    }
    if (manifest === undefined) return { id, place, state, ...trust }
    const read = readManifest(manifest)
    return 'reason' in read
      ? { id, place, state: { kind: 'failed', reason: 'invalid-manifest' } }
      : { id, place, state, manifest: read.manifest, ...trust }
  })
}

interface Switches {
  /** `disabledPlugins`. */
  readonly disabled: readonly string[]
  /** Die Kern-Erweiterungen, die laufen. */
  readonly core: readonly string[]
}

/** Die Folge der bereiten mit Schalter und `uses`; Kern-Erweiterungen, die laufen, zählen als da. */
function orderOf(list: readonly LoadedExtension[], { disabled, core }: Switches) {
  const ready = list.flatMap(({ id, state, manifest }) =>
    state.kind === 'ready' && manifest ? [{ id, uses: manifest.uses }] : []
  )
  return switchedOrder([...core.map((id) => ({ id })), ...ready], disabled)
}

/** Die Nutzer-Erweiterungen, die laufen dürfen: Ihre Beiträge erscheinen, ihr Code lädt beim ersten Gebrauch. */
export function userRunning(list: readonly LoadedExtension[], switches: Switches): ReadonlySet<string> {
  const users = new Set(list.map(({ id }) => id))
  return new Set(orderOf(list, switches).start.filter((id) => users.has(id)))
}

/** Ein Text des eigenen Katalogs in beiden Sprachen; fehlt er im Englischen, keiner (Q19). */
export function textOf(manifest: ExtensionManifest, key: string): Localized | undefined {
  const en = manifest.messages.en[key]
  if (en === undefined) return undefined
  const de = manifest.messages.de?.[key]
  return de === undefined ? { en } : { en, de }
}

/** Der Name: `name` des Katalogs, sonst der des Manifests. */
export const nameOf = (manifest: ExtensionManifest): Localized => textOf(manifest, 'name') ?? { en: manifest.name }

/**
 * Der gespeicherte Wert, wenn er zum Schema der Einstellung passt (Art, Auswahl, Grenzen, Länge); sonst der
 * Vorgabewert (Q18), mit demselben Schema wie `settings.get` im Client.
 */
const valueOf = (spec: SettingSpec, stored: unknown) => v.parse(settingSchemaOf(spec), stored) as SettingSpec['default']

function fieldOf(manifest: ExtensionManifest, key: string, spec: SettingSpec, stored: unknown): SettingField {
  const label = textOf(manifest, spec.title) ?? { en: spec.title }
  const value = valueOf(spec, stored)
  switch (spec.type) {
    case 'boolean':
      return { key, label, kind: 'boolean', value: value as boolean }
    case 'string':
      return { key, label, kind: 'text', value: value as string }
    case 'number':
      return { key, label, kind: 'number', value: value as number, ...limitsOf(spec) }
    case 'choice':
      return {
        key,
        label,
        kind: 'choice',
        value: value as string,
        options: spec.options.map((option) => ({ value: option, label: { en: option } }))
      }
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
}

const partsOf = (manifest: ExtensionManifest | undefined): ExtensionEntry['parts'] =>
  manifest?.main ? 'main' : manifest?.renderer ? 'renderer' : 'files'

export function userEntries(list: readonly LoadedExtension[], input: EntryInput): ExtensionEntry[] {
  const order = orderOf(list, input)
  const name = (id: string): string => {
    const manifest = list.find((one) => one.id === id)?.manifest
    return manifest ? localized(nameOf(manifest), input.language).text : id
  }
  return list.map((extension) => {
    const { id, place, manifest } = extension
    const state = stateOf(extension, order, name)
    const settings = Object.entries(manifest?.settings ?? {}).map(([key, spec]) =>
      fieldOf(manifest as ExtensionManifest, key, spec, input.values[id]?.[key])
    )
    return {
      id,
      name: manifest ? nameOf(manifest) : { en: id },
      ...(manifest && { version: manifest.version }),
      origin: place,
      state,
      parts: partsOf(manifest),
      ...(extension.state.kind === 'untrusted' && extension.state.change && { change: extension.state.change }),
      ...(extension.development && { development: true as const }),
      ...(settings.length > 0 && { settings })
    }
  })
}
