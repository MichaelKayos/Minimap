/**
 * Das Manifest einer Erweiterung, `extension.json` (erweiterungen/09, Q15): Daten, die der Host liest, bevor Code der
 * Erweiterung läuft (Q17). Es nennt id, Namen, Version, `minAppVersion`, die Einstiege `renderer` und `main` (fertig
 * gebaute ESM-Bündel, der Host übersetzt kein TypeScript), die Beiträge, `provides`/`uses` (Q22), die Einstellungen
 * (Q18) und die Texte (Q19: Englisch Pflicht, fehlt eine Sprache, gilt Englisch).
 *
 * Gelesen wird es mit Valibot (`readManifest`); ein ungültiges Manifest liefert `invalid-manifest` mit den Stellen,
 * die nicht passen, als Pfade (`settings.grenze.default`), nie einen Satz. Was der Lader daraus macht (Orte, Vorrang,
 * reservierte IDs, zu alte `minAppVersion`), entscheidet `./discover.ts` (erweiterungen/10).
 *
 * Eigene Ereignisse `ext.<id>.<was-geschah>` (erweiterungen/16, Q32) erklärt sie unter `events`: je Ereignis ein Titel
 * und die Felder der Nutzlast, jedes eine Kennung (`id`) oder ein Wort einer Auswahl (`choice`), nie freier Text
 * (Q31). Daraus macht `ownEventPayloadOf` das Schema, mit dem der Kern beim Senden prüft.
 *
 * Ohne Node und Vue: Der Lader, die MCP-Werkzeuge (`validate_manifest`, erweiterungen/17) und der Client lesen dasselbe.
 */
import * as v from 'valibot'
import { cliName } from '../contract/values'
import { PAYLOAD_FIELDS, PAYLOAD_KEY, payloadWord, type ExtPayload } from '../contract/events/extension'

/** Eine Version wie `1.2.0` oder `0.3.1-beta.2`. */
const SEMVER = /^\d{1,9}\.\d{1,9}\.\d{1,9}(?:-[0-9A-Za-z.-]{1,40})?$/

/** Ein Einstieg: relativ zum Ordner der Erweiterung, mit `/`, ohne `..`, ein ESM-Bündel. */
const ENTRY = /^(?!\/)(?!.*(?:^|\/)\.\.(?:\/|$))[\w./-]{1,200}\.m?js$/

/** Schlüssel einer Einstellung oder eines Textes: wie Bezeichner, mit `-` und `.`. */
const KEY = /^[A-Za-z][\w.-]{0,63}$/

const key = v.pipe(v.string(), v.regex(KEY))
const version = v.pipe(v.string(), v.regex(SEMVER))
const entry = v.pipe(v.string(), v.regex(ENTRY))
const label = v.pipe(v.string(), v.nonEmpty(), v.maxLength(200))
/** Ein Text des eigenen Katalogs, nach seinem Schlüssel. */
const messageKey = key

const names = <S extends v.GenericSchema>(item: S) => v.pipe(v.array(item), v.maxLength(50))

const scope = v.optional(v.picklist(['app', 'folder']), 'app')
const common = { title: messageKey, scope }

/**
 * Eine Einstellung als Daten (Q18): Art, Vorgabe und Grenzen. `scope`: `app` (für alle Ordner, in den Nutzerdaten)
 * oder `folder` (je Ordner unter `.minimap/extension-settings/`); schreiben tut nur der Kern.
 */
const settingSpec = v.variant('type', [
  v.object({ type: v.literal('boolean'), default: v.boolean(), ...common }),
  v.object({
    type: v.literal('number'),
    default: v.number(),
    min: v.optional(v.number()),
    max: v.optional(v.number()),
    ...common
  }),
  v.object({
    type: v.literal('string'),
    default: v.pipe(v.string(), v.maxLength(1000)),
    maxLength: v.optional(v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(1000))),
    ...common
  }),
  v.object({
    type: v.literal('choice'),
    default: v.string(),
    options: v.pipe(v.array(v.pipe(v.string(), v.nonEmpty(), v.maxLength(64))), v.minLength(1), v.maxLength(50)),
    ...common
  })
])

export type SettingSpec = v.InferOutput<typeof settingSpec>

/** Ein Feld der Nutzlast eines eigenen Ereignisses: eine Kennung oder ein Wort einer Auswahl (Q31). */
const payloadField = v.variant('type', [
  v.object({ type: v.literal('id') }),
  v.object({
    type: v.literal('choice'),
    options: v.pipe(v.array(v.pipe(v.string(), v.nonEmpty(), v.maxLength(64))), v.minLength(1), v.maxLength(50))
  })
])

/** Ein eigenes Ereignis (erweiterungen/16): Titel aus dem Katalog, Felder der Nutzlast. */
const ownEventSpec = v.object({
  title: messageKey,
  payload: v.optional(
    v.pipe(v.record(v.pipe(v.string(), v.regex(PAYLOAD_KEY)), payloadField), v.maxEntries(PAYLOAD_FIELDS)),
    {}
  )
})

type OwnEventSpec = v.InferOutput<typeof ownEventSpec>

/** Ein Teil des Katalogs: Schlüssel → Text. */
const catalog = v.pipe(v.record(key, v.pipe(v.string(), v.maxLength(500))), v.maxEntries(500))

const manifestSchema = v.object({
  id: cliName,
  /** Der Name in der Liste der Erweiterungen, wenn der Katalog keinen `name` hat. */
  name: label,
  version,
  minAppVersion: version,
  renderer: v.optional(entry),
  main: v.optional(entry),
  contributes: v.optional(
    v.object({
      commands: v.optional(v.pipe(v.record(cliName, v.object({ title: messageKey })), v.maxEntries(100)), {}),
      pages: v.optional(
        v.pipe(
          v.record(
            cliName,
            v.object({ title: messageKey, filter: v.optional(v.literal(true)), hidden: v.optional(v.literal(true)) })
          ),
          v.maxEntries(100)
        ),
        {}
      ),
      paneKinds: v.optional(
        v.pipe(
          v.record(
            cliName,
            v.object({ files: v.pipe(v.array(v.pipe(v.string(), v.regex(/^\.[a-z0-9]{1,16}$/))), v.minLength(1)) })
          ),
          v.maxEntries(100)
        ),
        {}
      )
    }),
    { commands: {}, pages: {}, paneKinds: {} }
  ),
  provides: v.optional(names(cliName), []),
  uses: v.optional(names(cliName), []),
  settings: v.optional(v.pipe(v.record(key, settingSpec), v.maxEntries(100)), {}),
  /** Eigene Ereignisse, je Name `<was-geschah>`; der volle Name ist `ext.<id>.<was-geschah>`. */
  events: v.optional(v.pipe(v.record(cliName, ownEventSpec), v.maxEntries(50)), {}),
  messages: v.object({ en: catalog, de: v.optional(catalog) })
})

export type ExtensionManifest = v.InferOutput<typeof manifestSchema>

/** Das Ergebnis des Lesens: das Manifest, oder die Stellen, die nicht passen. */
type ManifestRead =
  | { readonly manifest: ExtensionManifest }
  | { readonly reason: 'invalid-manifest'; readonly issues: readonly string[] }

/** Jeder Titel des Manifests mit seiner Stelle: Beiträge, Einstellungen, eigene Ereignisse. */
function titlesOf(manifest: ExtensionManifest): (readonly [string, string])[] {
  const contributed = Object.entries(manifest.contributes).flatMap(([kind, items]) =>
    Object.entries(items as Record<string, { title?: string }>).flatMap(([name, { title }]) =>
      title === undefined ? [] : [[`contributes.${kind}.${name}.title`, title] as const]
    )
  )
  const settings = Object.entries(manifest.settings).map(
    ([name, spec]) => [`settings.${name}.title`, spec.title] as const
  )
  const events = Object.entries(manifest.events).map(([name, spec]) => [`events.${name}.title`, spec.title] as const)
  return [...contributed, ...settings, ...events]
}

/** Was das Schema allein nicht prüft: Bezüge zwischen den Feldern, als Pfade. */
function crossIssues(manifest: ExtensionManifest): string[] {
  const issues = titlesOf(manifest)
    .filter(([, title]) => !(title in manifest.messages.en))
    .map(([path]) => path)
  for (const [name, spec] of Object.entries(manifest.settings))
    if (!v.is(settingSchemaOf(spec, { strict: true }), spec.default)) issues.push(`settings.${name}.default`)
  if (manifest.uses.includes(manifest.id)) issues.push('uses')
  return issues
}

/** Der Name des Manifests im Ordner einer Erweiterung. */
export const MANIFEST_FILE = 'extension.json'

/** So groß darf ein Manifest sein. */
export const MANIFEST_BYTES = 256_000

/** Liest `extension.json` (schon als JSON geparst). */
export function readManifest(json: unknown): ManifestRead {
  const parsed = v.safeParse(manifestSchema, json)
  if (!parsed.success)
    return { reason: 'invalid-manifest', issues: parsed.issues.map((issue) => v.getDotPath(issue) ?? '') }
  const issues = crossIssues(parsed.output)
  return issues.length > 0 ? { reason: 'invalid-manifest', issues } : { manifest: parsed.output }
}

/** Das Schema des Werts einer Einstellung, ohne Vorgabe. */
function valueSchema(spec: SettingSpec): v.GenericSchema {
  switch (spec.type) {
    case 'boolean':
      return v.boolean()
    case 'number':
      return v.pipe(
        v.number(),
        v.check(
          (value) => (spec.min === undefined || value >= spec.min) && (spec.max === undefined || value <= spec.max)
        )
      )
    case 'string':
      return v.pipe(v.string(), v.maxLength(spec.maxLength ?? 1000))
    case 'choice':
      return v.picklist(spec.options)
  }
}

/**
 * Das Valibot-Schema einer Einstellung aus dem Manifest: Ein fehlender oder falscher Wert gilt als Vorgabe (wie bei
 * den Einstellungen des Kerns). `strict`: ohne Rückfall, zum Prüfen.
 */
export function settingSchemaOf(spec: SettingSpec, { strict = false } = {}): v.GenericSchema<unknown, unknown> {
  const schema = valueSchema(spec)
  return strict ? schema : v.fallback(v.optional(schema, spec.default), spec.default)
}

/**
 * Das Schema der Nutzlast eines eigenen Ereignisses aus dem Manifest: jedes Feld da, keins dazu, Kennungen als eine
 * Zeile ohne Steuerzeichen, Wörter nur aus der Auswahl. Ein Feld zu viel scheitert hier, anders als im Vertrag: Es
 * könnte Inhalt ins Journal tragen.
 */
export function ownEventPayloadOf(spec: OwnEventSpec): v.GenericSchema<unknown, ExtPayload> {
  const entries = Object.fromEntries(
    Object.entries(spec.payload).map(([field, kind]) => [
      field,
      kind.type === 'id' ? payloadWord : v.picklist(kind.options)
    ])
  )
  return v.strictObject(entries) as v.GenericSchema<unknown, ExtPayload>
}
