/**
 * Inhalt, Antwort und Auswahl eines Kurztyps über das Verzeichnis (`index.ts`).
 * Ein nicht registrierter Typ geht hier unverändert durch; ob ihn ein
 * Controller umsetzt, entscheidet dessen Umfang (`CapabilityScope`).
 */
import * as v from 'valibot'
import type { AnswerSchema } from '../answer-schema'
import type { ComposeValues } from './compose-tree'
import type { QuickFrame } from './quick-type'
import { breach, inputBreach, type Refusal } from '../reasons'
import { grillingAnswersOf } from './grilling'
import type { GrillingAnswer } from './grilling-round'
import { quickTypeOf } from './index'

/** Ein Inhalt mit Typ, wie `Content` in `interaction.ts` (ohne Import, damit kein Kreis entsteht). */
type Content = { type: string } & Record<string, unknown>

/** Der Inhalt eines Kurztyps, geprüft in Form und Fachregeln; Fehler mit Feldpfad ab `/content` und Regel. */
export function readQuickContent(raw: Content): { content: Content } | Refusal<'invalid_input'> {
  const quick = quickTypeOf(raw.type)
  if (!quick) return { content: raw }
  const read = v.safeParse(quick.content, raw)
  if (!read.success) return inputBreach(read.issues, '/content')
  return quick.rules(read.output) ?? { content: read.output }
}

/** Ein eigenes Nutzschema, das eine mögliche Antwort des Bausteins ablehnt: `invalid_input` an `/schema`. */
export function quickSchemaProblem(content: Content, schema: AnswerSchema): Refusal<'invalid_input'> | undefined {
  const fits = quickTypeOf(content.type)?.fitsSchema?.(content, schema) ?? true
  return fits ? undefined : breach('/schema', 'schema_mismatch')
}

/** Der Titel aus dem Inhalt eines Kurztyps, wenn der Aufruf keinen nennt. */
export const quickTitleOf = (content: Content): string | undefined => quickTypeOf(content.type)?.title(content)

/** Prüft eine Antwort auf einen Kurztyp ohne eigenes Nutzschema; andere Typen prüft hier nichts. */
export const quickAnswerProblem = (
  content: Content,
  payload: Readonly<Record<string, unknown>>,
  base: string
): Refusal<'invalid_input'> | undefined => quickTypeOf(content.type)?.checkAnswer(content, payload, base)

/** Die Nutzlast zur Auswahl im Baustein eines Kurztyps; `undefined` ohne Kurztyp oder bei unpassender Auswahl. */
export const quickAnswerOf = (
  content: Content,
  selection: unknown,
  schema?: AnswerSchema
): Record<string, unknown> | undefined => quickTypeOf(content.type)?.answer(content, selection, schema)

/** Was der Baustein eines Kurztyps im App-Rahmen zeigt; `undefined` ohne Kurztyp, ohne Baustein oder ohne mögliche Antwort. */
export const quickFrameOf = (content: Content, schema?: AnswerSchema): QuickFrame | undefined =>
  quickTypeOf(content.type)?.frame?.(content, schema)

/** Die Werte je Blatt zu einer gesendeten Antwort eines Kurztyps mit eigener Nutzlast (Ticket 44); sonst `undefined`. */
export const quickSentValuesOf = (
  content: Content,
  payload: Readonly<Record<string, unknown>>
): ComposeValues | undefined => quickTypeOf(content.type)?.valuesOf?.(content, payload)

/**
 * Die gesendeten Antworten einer Fragerunde mit Kommentaren (Ticket 16): Die Werte je Blatt verlieren Kommentare und
 * machen einen eigenen Text, der wie eine Options-ID heißt, zur Option. `undefined` bei anderem Typ oder fremder Form.
 */
export const quickSentAnswersOf = (
  content: Content,
  payload: Readonly<Record<string, unknown>>
): GrillingAnswer[] | undefined => (content.type === 'grilling' ? grillingAnswersOf(payload) : undefined)
