/**
 * Der Vertrag als Manifest in JSON Schema (technik/125): je Kanal seine Art,
 * die Eingabe und das Ergebnis oder der Wert. Nur die Prüfung, dass es geht,
 * etwa für ein Backend in Rust; kein Codegen. `tests/unit/main/ipc/contract-manifest.test.ts`
 * baut es und schreibt es mit `MINIMAP_MANIFEST=<datei>` in eine Datei.
 *
 * Was JSON Schema nicht kennt, steht als Beschreibung darin: kein Wert
 * (`undefined`, `void`) als `null`, Bytes als `Uint8Array`, eine eigene
 * Prüfung (`v.check`) gar nicht. Jedes andere Unbekannte wirft.
 */
import { toJsonSchema, type ConversionConfig, type JsonSchema } from '@valibot/to-json-schema'
import type * as v from 'valibot'
import { contract } from '../../src/shared/contract'
import { leaveRequested } from '../../src/shared/contract/app'
import { terminalData, terminalReadScreen } from '../../src/shared/contract/terminal'
import type { EventEntry, MessageEntry, RequestEntry } from '../../src/shared/contract/define'

type Entry = RequestEntry<v.GenericSchema, unknown> | MessageEntry<v.GenericSchema> | EventEntry<unknown>

interface ManifestEntry {
  kind: Entry['kind']
  /** Was die Oberfläche schickt; fehlt bei einem Ereignis. */
  input?: JsonSchema
  /** Das Ergebnis einer Anfrage oder der Wert eines Ereignisses; fehlt bei einer Nachricht. */
  output?: JsonSchema
}

const config: ConversionConfig = {
  errorMode: 'throw',
  // Eine eigene Prüfung lässt sich nicht beschreiben; der Typ davor gilt.
  ignoreActions: ['check', 'trim'],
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

const convert = (schema: v.GenericSchema): JsonSchema => toJsonSchema(schema, config)

/** Jeder Eintrag des Vertrags, dazu die drei, die der Client selbst zuordnet. */
export function contractEntries(): Entry[] {
  const areas: Array<Record<string, Entry>> = Object.values(contract)
  return [...areas.flatMap((area) => Object.values(area)), terminalData, terminalReadScreen, leaveRequested]
}

/** Das Manifest nach Kanal. Wirft, wenn sich ein Schema nicht beschreiben lässt. */
export function contractManifest(): Record<string, ManifestEntry> {
  const manifest: Record<string, ManifestEntry> = {}
  for (const entry of contractEntries()) {
    try {
      manifest[entry.channel] =
        entry.kind === 'request'
          ? { kind: entry.kind, input: convert(entry.input), output: convert(entry.output) }
          : entry.kind === 'message'
            ? { kind: entry.kind, input: convert(entry.input) }
            : { kind: entry.kind, output: convert(entry.value) }
    } catch (error) {
      throw new Error(`Manifest für ${entry.channel}: ${error instanceof Error ? error.message : String(error)}`, { cause: error })
    }
  }
  return manifest
}
