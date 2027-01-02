/**
 * Die Einträge der Kern-Erweiterungen für die Liste der Erweiterungen (erweiterungen/07, Q11, Q18, Q22): aus ihren
 * Daten (Name, Einstellungen mit Schema und Beschriftung), ihrem Zustand nach dem Schalter (`switchedOrder`) und den
 * gespeicherten Werten. Code der Erweiterung läuft dafür nicht (Q17). Eine Einstellung, deren Schema keine Auswahl,
 * Zahl, kein Text und kein Häkchen ist, steht nicht in der Liste, auch keine mit eigenem Platz (`settingsElsewhere`).
 */
import * as v from 'valibot'
import type { Language } from '../../../shared/i18n'
import { nameIn, type CatalogPart, type Plugin, type SettingLabel } from '../../../shared/plugins/define'
import type { PluginLifecycle } from '../../../shared/plugins/lifecycle'
import type { FailureReason } from '../../../shared/plugins/failure'
import { messagesOfPlugin } from '../../../shared/plugins/messages'
import type { PluginState } from '../../../shared/plugins/order'
import {
  declaresIntercepts,
  localized,
  switchedState,
  type ExtensionEntry,
  type ExtensionState,
  type Localized,
  type SettingField
} from './extension-view'

/** Was eine Beschriftung je Sprache liefert; ohne Text in beiden Sprachen `undefined`. */
function inBoth(plugin: Plugin, read: (m: CatalogPart) => string | undefined): Localized | undefined {
  const texts = messagesOfPlugin(plugin)
  const en = read(texts.en)
  if (en === undefined) return undefined
  const de = read(texts.de)
  return de === undefined ? { en } : { de, en }
}

const nameOf = (plugin: Plugin): Localized => inBoth(plugin, (m) => plugin.title?.(m)) ?? { en: plugin.id }

/** Die Teile eines Schemas, die die Liste liest: Art, Hülle von `v.optional`, Auswahl und Grenzen aus der Pipe. */
interface Shape {
  type: string
  wrapped?: Shape
  options?: readonly unknown[]
  pipe?: readonly { type: string; requirement?: unknown }[]
}

interface Inner {
  type: string
  options: readonly unknown[]
  checks: NonNullable<Shape['pipe']>
}

/** Die innere Art und alle Prüfungen der Hüllen. */
function shapeOf(schema: v.GenericSchema): Inner {
  let shape = schema as unknown as Shape
  const checks = [...(shape.pipe ?? [])]
  while (shape.wrapped) {
    shape = shape.wrapped
    checks.push(...(shape.pipe ?? []))
  }
  return { type: shape.type, options: shape.options ?? [], checks }
}

const limit = (checks: Inner['checks'], type: string): number | undefined => {
  const found = checks.find((check) => check.type === type)?.requirement
  return typeof found === 'number' ? found : undefined
}

/** Was ein Feld braucht: Schlüssel, Beschriftung, Wert, Schema und die Namen der Werte einer Auswahl. */
interface FieldInput {
  key: string
  label: Localized
  value: unknown
  inner: Inner
  option: (value: string) => Localized
}

/** Je Art des Schemas ihr Feld; passt der Wert nicht, keins. */
const FIELDS: Readonly<Record<string, (input: FieldInput) => SettingField | undefined>> = {
  boolean: ({ key, label, value }) => (typeof value === 'boolean' ? { key, label, kind: 'boolean', value } : undefined),
  string: ({ key, label, value }) => (typeof value === 'string' ? { key, label, kind: 'text', value } : undefined),
  number: ({ key, label, value, inner }) => {
    if (typeof value !== 'number') return undefined
    const [min, max] = [limit(inner.checks, 'min_value'), limit(inner.checks, 'max_value')]
    return { key, label, kind: 'number', value, ...(min !== undefined && { min }), ...(max !== undefined && { max }) }
  },
  picklist: ({ key, label, value, inner, option }) =>
    typeof value === 'string'
      ? {
          key,
          label,
          kind: 'choice',
          value,
          options: inner.options
            .filter((one): one is string => typeof one === 'string')
            .map((one) => ({ value: one, label: option(one) }))
        }
      : undefined
}

/** Die Beschriftung einer Einstellung aus dem Katalog der Erweiterung (`settingLabels`). */
const labelIn =
  (plugin: Plugin, key: string) =>
  (m: CatalogPart): SettingLabel | undefined =>
    plugin.settingLabels?.(m)[key]

function fieldOf(plugin: Plugin, key: string, schema: v.GenericSchema, stored: unknown): SettingField | undefined {
  const label = labelIn(plugin, key)
  const inner = shapeOf(schema)
  return FIELDS[inner.type]?.({
    key,
    label: inBoth(plugin, (m) => {
      const one = label(m)
      return typeof one === 'string' ? one : one?.title
    }) ?? { en: key },
    value: stored ?? v.getDefault(schema as v.OptionalSchema<v.GenericSchema, unknown>),
    inner,
    option: (value) =>
      inBoth(plugin, (m) => {
        const one = label(m)
        return typeof one === 'object' ? one.options[value] : undefined
      }) ?? { en: value }
  })
}

const failedState = (reason: FailureReason | undefined): ExtensionState | undefined =>
  reason ? { kind: 'failed', reason } : undefined

/** Eine feste, die läuft, steht als „fest“ ohne Schalter (architecture/130); sonst nach dem Schalter. */
const stateOf = (plugin: Plugin, switched: PluginState | undefined, name: (id: string) => string): ExtensionState =>
  plugin.switch === 'fixed' && switched?.state === 'ready' ? { kind: 'fixed' } : switchedState(switched, name)

export function coreEntries(
  list: readonly Plugin[],
  states: ReadonlyMap<string, PluginState>,
  values: Readonly<Record<string, unknown>>,
  language: Language,
  /** Deren Start im Hauptprozess fehlschlug, mit Grund (`app.pluginFailures`): „fehlgeschlagen“ statt des Schalters. */
  failures: ReadonlyMap<string, FailureReason> = new Map(),
  lifecycle: ReadonlyMap<string, PluginLifecycle> = new Map()
): ExtensionEntry[] {
  const name = (id: string): string => {
    const plugin = list.find((one) => one.id === id)
    return plugin ? localized(nameOf(plugin), language).text : id
  }
  return list.map((plugin) => {
    const settings = Object.entries(plugin.settings).flatMap(([key, schema]) => {
      if (plugin.settingsElsewhere?.includes(key)) return []
      const field = fieldOf(plugin, key, schema, values[nameIn(plugin, key)])
      return field ? [field] : []
    })
    const state = failedState(failures.get(plugin.id)) ?? stateOf(plugin, states.get(plugin.id), name)
    const mainState = (state.kind === 'on' || state.kind === 'fixed') && lifecycle.get(plugin.id)
    return {
      id: plugin.id,
      name: nameOf(plugin),
      origin: 'core',
      state,
      ...(mainState && { mainState }),
      parts: 'main',
      ...(plugin.switch === 'fixed' && { fixed: true as const }),
      ...(declaresIntercepts(plugin.intercepts) && { intercepts: true as const }),
      ...(settings.length > 0 && { settings })
    }
  })
}
