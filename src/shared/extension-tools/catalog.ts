/**
 * Die API v1 und der Ereigniskatalog als Daten (erweiterungen/17, Q35): Antworten der MCP-Werkzeuge `describe_api`
 * und `list_events`. Die API v1 ist die Fläche `ExtensionApi`, die eine Erweiterung nutzt (`./api-surface.ts`). Die
 * Ereignisse entstehen aus der Laufzeitbeschreibung des Vertrags (`../contract/manifest.ts`), nie als Freitext von
 * Hand: die des Kerns (`coreEvents`) und die eigenen, die Manifeste unter `events` erklären (erweiterungen/16).
 */
import type { JsonSchema } from '@valibot/to-json-schema'
import * as v from 'valibot'
import { coreEvents } from '../contract/events'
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

/** Ein Ereignis: Name, was geschah (Satz des Kerns oder Titel aus dem Katalog der Erweiterung) und die Nutzlast. */
export interface EventDescription {
  readonly name: string
  readonly description: string
  readonly payload: JsonSchema
  /** Ein eigenes Ereignis nennt die Erweiterung, die es erklärt. */
  readonly extension?: string | undefined
}

/** Die Ereignisse, wie das Gateway sie über die Pipe schickt: von außen gelesen. */
export const eventDescriptions = v.pipe(
  v.array(
    v.object({
      name: v.pipe(v.string(), v.maxLength(200)),
      description: v.pipe(v.string(), v.maxLength(1000)),
      payload: v.custom<JsonSchema>(isRecord),
      extension: v.optional(v.pipe(v.string(), v.maxLength(64)))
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

/** Die Ereignisse des Kerns: Name, Satz und Nutzlast aus dem Manifest des Vertrags. */
export function coreEventCatalog(): EventDescription[] {
  const manifest = contractManifest()
  return coreEvents.map(({ name }) => {
    const output = manifest[name]?.output
    const payload = output?.properties?.['payload']
    return { name, description: output?.description ?? '', payload: typeof payload === 'object' ? payload : {} }
  })
}

/** Die eigenen Ereignisse aus Manifesten: `ext.<id>.<was-geschah>`, Titel auf Englisch, Nutzlast als JSON Schema. */
export function ownEventCatalog(manifests: readonly ExtensionManifest[]): EventDescription[] {
  return manifests.flatMap((manifest) =>
    Object.entries(manifest.events).map(([event, spec]) => ({
      name: `ext.${manifest.id}.${event}`,
      description: manifest.messages.en[spec.title] ?? spec.title,
      payload: toJson(ownEventPayloadOf(spec)),
      extension: manifest.id
    }))
  )
}
