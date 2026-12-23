/**
 * Der Checkpoint eines Interaktionsgastes (agent-driven-interactions/09,
 * architektur.md „Speicher und Konflikte“, vertrag.md „SDK im Gast“): Schritt,
 * Formularwerte und Fokusanker, die eine Seite mit `minimap.saveState` meldet.
 * Ein neuer Gast derselben Fassung bekommt ihn mit `minimap.restoreState`
 * zurück, nach Auslagern, Andocken, Fokusmodus, Entladen oder Gastverlust.
 *
 * Nur begrenzte, serialisierbare Daten: kein JS-Heap, keine verschachtelten
 * Objekte, keine Freigaben (sicherheit.md „Lokaler Zustand“). Was nicht passt,
 * fällt ganz weg; nichts wird stillschweigend übernommen.
 */
import * as v from 'valibot'
import { jsonLength } from './canonical-json'
import { counterSchema, localIdSchema } from './ids'

/**
 * Größter JSON-Text eines Checkpoints in UTF-16-Einheiten. Gemessen in
 * agent-driven-interactions/09 (Windows, unter Last): Ein Formular mit 64
 * Feldern zu je 100 Zeichen braucht 6 993. Ein Schreibschritt kostet im Median
 * 30 bis 37 ms, mit 16 wie mit 64 Feldern, bei 1 wie bei 20 Fragen der
 * Umgebung (p90 bis 0,6 s); er schreibt die ganze Datei der Umgebung neu. Die
 * Grenze hält die Datei bei 20 offenen Fragen unter 160 KiB Checkpoints, die
 * Drosselung (`VIEW_WRITE_MS`) die Zahl der Schritte.
 */
const GUEST_CHECKPOINT_MAX = 8 * 1024

/** Höchstens so viele Formularwerte und Einträge je Liste. */
const MAX_VALUES = 64

const primitive = v.union([v.pipe(v.string(), v.maxLength(GUEST_CHECKPOINT_MAX)), v.number(), v.boolean(), v.null()])

const guestStateSchema = v.pipe(
  v.strictObject({
    /** Ein Schritt als ID oder Nummer, wie im Vertrag (`saveState({ step: 2 })`); andere Felder unter `values`. */
    step: v.optional(v.union([localIdSchema, v.pipe(v.number(), v.safeInteger(), v.minValue(0), v.maxValue(10_000))])),
    values: v.optional(
      v.pipe(
        v.record(localIdSchema, v.union([primitive, v.pipe(v.array(primitive), v.maxLength(MAX_VALUES))])),
        v.check((values) => Object.keys(values).length <= MAX_VALUES)
      )
    ),
    focus: v.optional(localIdSchema)
  }),
  v.check((state) => jsonLength(state) <= GUEST_CHECKPOINT_MAX)
)

/** Was der Gast sich merkt: Schritt, Formularwerte nach Feld-ID und das Element mit dem Fokus. */
export type SavedGuestState = v.InferOutput<typeof guestStateSchema>

/** Ein Zustand aus einer Nachricht des Gastes; `undefined`, wenn er nicht passt. */
export function readGuestState(raw: unknown): SavedGuestState | undefined {
  const read = v.safeParse(guestStateSchema, raw)
  return read.success ? read.output : undefined
}

/** Der Checkpoint im gespeicherten Stand der Ansicht: gebunden an die Fassung, die der Gast zeigte. */
export const guestCheckpointSchema = v.strictObject({ version: counterSchema, state: guestStateSchema })

export type GuestCheckpoint = v.InferOutput<typeof guestCheckpointSchema>
