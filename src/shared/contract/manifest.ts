/**
 * Der Vertrag als Manifest in JSON Schema (architecture/66): je Kanal seine Art,
 * die Eingabe und das Ergebnis oder der Wert. Die Laufzeitbeschreibung des
 * Vertrags: Daraus entstehen der Ereigniskatalog der Doku und die Antworten der
 * MCP-Werkzeuge `describe_api` und `list_events` (erweiterungen/17); kein Codegen.
 * `tests/unit/main/ipc/contract-manifest.test.ts` baut es und schreibt es mit
 * `MINIMAP_MANIFEST=<datei>` in eine Datei.
 *
 * Was JSON Schema nicht kennt, steht als Beschreibung darin: kein Wert
 * (`undefined`, `void`) als `null`, Bytes als `Uint8Array`, eine eigene
 * Prüfung (`v.check`) gar nicht. Jedes andere Unbekannte wirft.
 */
import { toJsonSchema, type ConversionConfig, type JsonSchema } from '@valibot/to-json-schema'
import type * as v from 'valibot'
import type { Entry } from './define'
import { contractEntries } from './index'

interface ManifestEntry {
  kind: Entry['kind']
  /** Was die Oberfläche schickt; fehlt bei einem Ereignis. */
  input?: JsonSchema
  /** Das Ergebnis einer Anfrage oder der Wert eines Ereignisses; fehlt bei einer Nachricht. */
  output?: JsonSchema
}

const config: ConversionConfig = {
  errorMode: 'throw',
  // Der Baum wird vor dem rekursiven Schema geprüft. Für beide Richtungen beschreibt das letzte Schema seinen Aufbau.
  typeMode: 'output',
  // Eine eigene Prüfung lässt sich nicht beschreiben; der Typ davor gilt.
  // Eine Marke (architecture/101) gibt es nur für den Übersetzer, im JSON ist sie der Typ davor; ebenso `readonly`.
  ignoreActions: ['brand', 'check', 'readonly', 'trim'],
  overrideSchema: ({ valibotSchema }) => {
    switch (valibotSchema.type) {
      case 'undefined':
      case 'void':
        return { type: 'null', description: 'Kein Wert' }
      case 'custom':
      case 'instance':
        return { description: 'Uint8Array' }
      default:
        return undefined
    }
  }
}

/** Ein Schema als JSON Schema, nach denselben Regeln wie das Manifest. Wirft, wenn es sich nicht beschreiben lässt. */
export const toJson = (schema: v.GenericSchema): JsonSchema => toJsonSchema(schema, config)

/** Das Manifest nach Kanal. Wirft, wenn sich ein Schema nicht beschreiben lässt. */
export function contractManifest(): Record<string, ManifestEntry> {
  const manifest: Record<string, ManifestEntry> = {}
  for (const entry of contractEntries) {
    try {
      manifest[entry.channel] =
        entry.kind === 'request'
          ? { kind: entry.kind, input: toJson(entry.input), output: toJson(entry.output) }
          : entry.kind === 'message'
            ? { kind: entry.kind, input: toJson(entry.input) }
            : { kind: entry.kind, output: toJson(entry.value) }
    } catch (error) {
      throw new Error(`Manifest für ${entry.channel}: ${error instanceof Error ? error.message : String(error)}`, {
        cause: error
      })
    }
  }
  return manifest
}
