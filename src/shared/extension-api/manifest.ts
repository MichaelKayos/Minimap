/**
 * Das Manifest einer Erweiterung, `extension.json` (erweiterungen/09, Q15): Daten, die der Host liest, bevor Code der
 * Erweiterung läuft (Q17). Es nennt id, Namen, Version, `minAppVersion`, die Einstiege `renderer` und `main` (fertig
 * gebaute ESM-Bündel, der Host übersetzt kein TypeScript), die Beiträge, `uses` (Q22), die angebotenen Fähigkeiten
 * des Kerns (`capabilities`, erweiterungen/26), die Einstellungen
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
import { diagnosticName } from '../diagnostics/extension'
import { cliName } from '../contract/values'
import { PAYLOAD_FIELDS, PAYLOAD_KEY, payloadWord, type ExtPayload } from '../contract/events/extension'
import { coreEventNames } from '../contract/events'
import { isRecord } from '../util/as-object'
import { CAPABILITY_SIDES, isCapabilityName, userMayOffer } from '../capabilities/names'
import { overviewAreas } from '../key-catalog'
import { placeIssues, USER_SUBMENUS, validUserKeys } from './manifest-places'
import { RIBBON_ICONS } from '../search-icon'
import { CORE_PLUGIN_RIBBON_AREAS, CORE_RIBBON_AREAS } from '../core-ribbon-areas'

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

/** Eine Ebene eines Eingriffs: die Gründe einer Ablehnung, je ein Wort wie ein Befehl (architecture/136). */
const interceptSpec = v.object({ reasons: names(cliName) })

/** Ein Kürzel (erweiterungen/28): als Text oder je System; die Schreibweise prüft `validUserKeys`. */
const keySpec = v.pipe(
  v.union([v.string(), v.object({ darwin: v.string(), other: v.string() })]),
  v.check(validUserKeys)
)

/**
 * Ein Befehl (erweiterungen/28, Entscheidung 4): Titel aus dem Katalog, dazu als Daten sein Platz im App-Menü
 * (`menu`, `section`, `before`), sein Kürzel (`keys`) und sein Platz in der Übersicht der Kürzel (`overview`, Pflicht
 * mit `keys`). Die Bezüge prüft `placeIssues`.
 */
const commandSpec = v.object({
  title: messageKey,
  keys: v.optional(keySpec),
  menu: v.optional(v.picklist(USER_SUBMENUS)),
  section: v.optional(cliName),
  before: v.optional(v.pipe(v.string(), v.maxLength(100))),
  overview: v.optional(
    v.object({ area: v.picklist(overviewAreas), before: v.optional(v.pipe(v.string(), v.maxLength(100))) })
  )
})

/** Was jeder Ribbon-Bereich hat: Titel, Symbol aus `RIBBON_ICONS`, Platz vor einem Bereich des Kerns, Fokus. */
const ribbonAreaBase = {
  title: messageKey,
  icon: v.picklist(RIBBON_ICONS),
  before: v.optional(v.picklist([...CORE_RIBBON_AREAS, ...CORE_PLUGIN_RIBBON_AREAS])),
  focus: v.optional(v.literal(true))
}

/**
 * Ein Ribbon-Bereich (erweiterungen/29, Entscheidung 3): die Daten von `PluginRibbonArea`. Mit `overview: true` ist
 * `page` eine eigene Seite (`crossIssues`); `before` ist ein Bereich des Kerns oder einer Kern-Erweiterung.
 */
const ribbonAreaSpec = v.variant('overview', [
  v.object({ ...ribbonAreaBase, overview: v.literal(true), page: cliName }),
  v.object({ ...ribbonAreaBase, overview: v.literal(false) })
])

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
      commands: v.optional(v.pipe(v.record(cliName, commandSpec), v.maxEntries(100)), {}),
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
      ),
      /** Die Statuswörter (erweiterungen/28): Schlüssel aus dem eigenen Katalog, die `status.set` setzen darf. */
      status: v.optional(v.object({ words: names(messageKey) })),
      /** Ribbon-Bereiche mit Liste in der Seitenleiste (erweiterungen/29); Liste und Zähler bringt das Bündel. */
      ribbonAreas: v.optional(v.pipe(v.record(cliName, ribbonAreaSpec), v.maxEntries(10)), {}),
      /**
       * Ein eigener Abschnitt in den Einstellungen (erweiterungen/29, Offen 1): sagt vor dem Laden, dass der Knopf
       * „Einstellungen“ erscheint; die Komponente bringt das Bündel (`settingsSection`).
       */
      settingsSection: v.optional(v.literal(true))
    }),
    { commands: {}, pages: {}, paneKinds: {}, ribbonAreas: {} }
  ),
  uses: v.optional(names(cliName), []),
  /**
   * Die Fähigkeiten des Kerns, die sie anbietet (erweiterungen/26): die Umsetzung bringt das Bündel der Seite unter
   * `capabilities`, im Fenster das Renderer-Bündel, im Erweiterungs-Host das Haupt-Bündel (erweiterungen/35). Ein
   * Name, den nur der Kern anbietet, oder eine Seite ohne ihr Bündel ist ein Befund mit dem Pfad `capabilities`
   * (`crossIssues`).
   */
  capabilities: v.optional(names(v.pipe(v.string(), v.maxLength(200))), []),
  settings: v.optional(v.pipe(v.record(key, settingSpec), v.maxEntries(100)), {}),
  /** Eigene Ereignisse, je Name `<was-geschah>`; der volle Name ist `ext.<id>.<was-geschah>`. */
  events: v.optional(v.pipe(v.record(cliName, ownEventSpec), v.maxEntries(50)), {}),
  /**
   * Wann der Haupt-Teil im Host startet (erweiterungen/19, Q17): beim ersten Aufruf `ext.<id>.*` immer, dazu beim
   * ersten Ereignis aus `events` (Namen aus dem Katalog des Kerns, eigene oder aus `uses`, `crossIssues`).
   */
  activation: v.optional(v.object({ events: v.optional(names(v.pipe(v.string(), v.maxLength(200))), []) }), {
    events: []
  }),
  /** Nur die benannten Vorgänge des Haupt-Teils können Messspannen liefern. */
  diagnostics: v.optional(names(diagnosticName)),
  /**
   * Eingriffe in Workflows (architecture/136): je Ebene (`run` vor dem Lauf, `task` vor jeder Aufgabe) die
   * geschlossene Menge der Gründe einer Ablehnung. Nur erklärte Ebenen nimmt `api.workflows.intercept` an.
   */
  intercepts: v.optional(v.object({ run: v.optional(interceptSpec), task: v.optional(interceptSpec) }), {}),
  messages: v.object({ en: catalog, de: v.optional(catalog) })
})

export type ExtensionManifest = v.InferOutput<typeof manifestSchema>

/** Das Ergebnis des Lesens: das Manifest, oder die Stellen, die nicht passen. */
type ManifestRead =
  | { readonly manifest: ExtensionManifest }
  | { readonly reason: 'invalid-manifest'; readonly issues: readonly string[] }

/** Jeder Titel des Manifests mit seiner Stelle: Beiträge, Einstellungen, eigene Ereignisse. */
function titlesOf(manifest: ExtensionManifest): (readonly [string, string])[] {
  const { status: _status, settingsSection: _section, ...titled } = manifest.contributes
  const contributed = Object.entries(titled).flatMap(([kind, items]) =>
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
  if (!manifest.capabilities.every((name) => offerable(manifest, name))) issues.push('capabilities')
  manifest.activation.events.forEach((name, index) => {
    if (!knownEvent(manifest, name)) issues.push(`activation.events.${index}`)
  })
  issues.push(...placeIssues(manifest.contributes.commands))
  manifest.contributes.status?.words.forEach((word, index) => {
    if (!(word in manifest.messages.en)) issues.push(`contributes.status.words.${index}`)
  })
  issues.push(...ribbonIssues(manifest.contributes))
  return issues
}

/**
 * Die Bezüge der Ribbon-Bereiche (erweiterungen/29): Die Übersicht ist eine eigene Seite, und kein Befehl heißt wie
 * „Gehe zu“ eines eigenen Bereichs (`go-<bereich>`; beide hießen sonst `<id>.go-<bereich>`).
 */
function ribbonIssues({ ribbonAreas, pages, commands }: ExtensionManifest['contributes']): string[] {
  return Object.entries(ribbonAreas).flatMap(([name, area]) => [
    ...(area.overview && !Object.hasOwn(pages, area.page) ? [`contributes.ribbonAreas.${name}.page`] : []),
    ...(Object.hasOwn(commands, `go-${name}`) ? [`contributes.commands.go-${name}`] : [])
  ])
}

/** Für Nutzer offen, und für jede Seite der Fähigkeit steht das Bündel da, das die Umsetzung bringt (erweiterungen/35). */
const offerable = (manifest: ExtensionManifest, name: string): boolean =>
  isCapabilityName(name) && userMayOffer(name) && CAPABILITY_SIDES[name].every((side) => manifest[side] !== undefined)

/** Ein Ereignis, auf das ein Haupt-Teil starten darf: aus dem Katalog des Kerns, ein eigenes oder eines aus `uses`. */
function knownEvent(manifest: ExtensionManifest, name: string): boolean {
  if ((coreEventNames as readonly string[]).includes(name)) return true
  const [prefix, id, event, ...rest] = name.split('.')
  if (prefix !== 'ext' || id === undefined || event === undefined || rest.length > 0) return false
  return id === manifest.id ? Object.hasOwn(manifest.events, event) : manifest.uses.includes(id)
}

/** Der Name des Manifests im Ordner einer Erweiterung. */
export const MANIFEST_FILE = 'extension.json'

/** So groß darf ein Manifest sein. */
export const MANIFEST_BYTES = 256_000

/**
 * Felder, die das Manifest nicht mehr hat (Q27): ungültig statt still übergangen, denn `v.object` verwirft unbekannte
 * Schlüssel. `provides` las niemand; den Dienst nennt die `id` (erweiterungen/23).
 */
const REMOVED_FIELDS = ['provides'] as const

/** Liest `extension.json` (schon als JSON geparst). */
export function readManifest(json: unknown): ManifestRead {
  const removed = isRecord(json) ? REMOVED_FIELDS.filter((field) => Object.hasOwn(json, field)) : []
  const parsed = v.safeParse(manifestSchema, json)
  const issues = [
    ...removed,
    ...(parsed.success ? crossIssues(parsed.output) : parsed.issues.map((issue) => v.getDotPath(issue) ?? ''))
  ]
  return parsed.success && issues.length === 0 ? { manifest: parsed.output } : { reason: 'invalid-manifest', issues }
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
