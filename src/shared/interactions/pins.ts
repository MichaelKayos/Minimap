/**
 * Angeheftete Interaktionen (agent-driven-interactions/23; Q59, Q69, auswahlseiten.md „Dauerhafte Nutzung“): ein
 * Favorit (`favorite`) oder ein ausdrücklich gespeichertes Werkzeug (`tool`). Beide stehen oben in der Liste
 * „Entscheidungen“, unabhängig vom Status; ein Werkzeug bleibt dazu unter „Komponenten“. Gespeichert wird nur die
 * Art je Interaktion in den App-Daten (`interaction-pins.json`), nie im Projekt und nie Inhalt der Seite.
 */
import * as v from 'valibot'

const PIN_KINDS = ['favorite', 'tool'] as const
export type PinKind = (typeof PIN_KINDS)[number]

/** Höchstens so viele angeheftete Interaktionen hält der Speicher. */
export const MAX_PINS = 200

export const pinKindSchema = v.picklist(PIN_KINDS)

const storedPinSchema = v.object({ kind: pinKindSchema })

/** Die Art eines gespeicherten Eintrags; ein ungültiger gilt als nicht angeheftet. */
export function readPin(raw: unknown): PinKind | undefined {
  const read = v.safeParse(storedPinSchema, raw)
  return read.success ? read.output.kind : undefined
}
