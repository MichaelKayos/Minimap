/**
 * Die API v1 und der Ereigniskatalog als Daten (erweiterungen/17, Q35): Antworten der MCP-Werkzeuge `describe_api`
 * und `list_events`. Die API v1 ist die Fläche `ExtensionApi`, die eine Erweiterung nutzt (`./api-surface.ts`). Die
 * Ereignisse entstehen aus der Laufzeitbeschreibung des Vertrags (`../contract/manifest.ts`), nie als Freitext von
 * Hand: die des Kerns (`coreEvents`) und die eigenen, die Manifeste unter `events` erklären (erweiterungen/16).
 */
import type { JsonSchema } from '@valibot/to-json-schema'
import * as v from 'valibot'
import { coreEvents, eventOwner } from '../contract/events'
import { manifestEvents } from '../extension-api/manifest-events'
import { contractManifest, toJson } from '../contract/manifest'
import { ownEventPayloadOf, type ExtensionManifest } from '../extension-api/manifest'
import { isRecord } from '../util/as-object'
import { API_SURFACE } from './api-surface'

/** Eine Methode der API v1: Name, Signatur mit Ergebnis und die Gründe, aus denen sie nicht geht. */
interface ApiMethod {
  readonly name: string
  readonly signature: string
  readonly reasons: readonly string[]
}

/** Ein Bereich der API v1 (`api.files`, `api.events` …) mit seinen Methoden. */
interface ApiArea {
  readonly area: string
  readonly about: string
  readonly methods: readonly ApiMethod[]
}

/**
 * Ein Ereignis (architecture/126): wem es gehört, Name, was geschah (Satz des Kerns oder Titel aus dem Katalog der
 * Erweiterung), die Nutzlast als JSON Schema und eine Nutzlast als Beispiel.
 */
export interface EventDescription {
  /** `core` für den Kern, sonst die `id` der Kern-Erweiterung oder der Nutzer-Erweiterung, die es erklärt. */
  readonly extension: string
  readonly name: string
  readonly description: string
  readonly payload: JsonSchema
  readonly example: Readonly<Record<string, unknown>>
}

/** Die Ereignisse, wie das Gateway sie über die Pipe schickt: von außen gelesen. */
export const eventDescriptions = v.pipe(
  v.array(
    v.object({
      extension: v.pipe(v.string(), v.maxLength(64)),
      name: v.pipe(v.string(), v.maxLength(200)),
      description: v.pipe(v.string(), v.maxLength(1000)),
      payload: v.custom<JsonSchema>(isRecord),
      example: v.pipe(v.record(v.string(), v.unknown()), v.maxEntries(50))
    })
  ),
  v.maxLength(1000)
)

/**
 * Die Fläche der API v1, wie eine Erweiterung sie nutzt (`ExtensionApi`, Q21): je Bereich seine Methoden mit Signatur
 * und Gründen (`./api-surface.ts`). Die Kanäle, über die der Host sie trägt, gehören nicht dazu; die Ereignisse
 * stehen in `list_events`.
 */
export function describeApi(): { readonly areas: readonly ApiArea[] } {
  const areas = Object.entries(API_SURFACE).map(([area, { about, methods }]) => ({
    area,
    about,
    methods: Object.entries<{ signature: string; reasons: readonly string[] }>(methods).map(([name, method]) => ({
      name,
      signature: method.signature,
      reasons: [...method.reasons]
    }))
  }))
  return { areas }
}

/**
 * Die Ereignisse des Katalogs, Kern und Kern-Erweiterungen in seiner Folge: Besitzer (`eventOwner`), Name, Satz und
 * Nutzlast aus dem Manifest des Vertrags, das Beispiel aus der Definition. Dieselben Daten schreibt
 * `tests/support/event-catalog.ts` in `docs/ereignisse.md`.
 */
export function coreEventCatalog(): EventDescription[] {
  const manifest = contractManifest()
  return coreEvents.map(({ name, example }) => {
    const output = manifest[name]?.output
    const payload = output?.properties?.['payload']
    return {
      extension: eventOwner(name) ?? 'core',
      name,
      description: output?.description ?? '',
      payload: typeof payload === 'object' ? payload : {},
      example
    }
  })
}

/**
 * Die eigenen Ereignisse aus Manifesten: `ext.<id>.<was-geschah>`, Titel auf Englisch (Name und Satz aus
 * `manifestEvents`, wie im Katalog, architecture/124), Nutzlast als JSON Schema in der strengen Form, mit der der
 * Kern beim Senden prüft, und das Beispiel, das `defineEvents` aus den Feldern ableitet (architecture/126).
 */
export function ownEventCatalog(manifests: readonly ExtensionManifest[]): EventDescription[] {
  return manifests.flatMap((manifest) => {
    const specs = Object.values(manifest.events)
    return manifestEvents(manifest).flatMap(({ name, summary, example }, index) => {
      const spec = specs[index]
      return spec
        ? [{ extension: manifest.id, name, description: summary, payload: toJson(ownEventPayloadOf(spec)), example }]
        : []
    })
  })
}
