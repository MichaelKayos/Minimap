/**
 * Was die Aktionen des Steuerns vom Hauptprozess in ein Fenster tragen (agenten-zugriff/10, Anwendungsfall 2, E5): eine
 * geschlossene Menge von Aktionen, wer sie will, und was daraus wurde. Die Oberfläche geht damit dieselben Wege wie der
 * Nutzer. Hier steht nur Zeigen: Nichts tippt, sendet, hängt an, setzt fort oder beantwortet eine Freigabe. Rein.
 */
import * as v from 'valibot'
import { sessionIdSchema } from '../brands'
import { accessHolderSchema } from './access-overview'

/** Höchstlänge eines Pfads, Features oder Epics in einer Eingabe. */
const text = v.pipe(v.string(), v.nonEmpty(), v.maxLength(1024))
const line = v.pipe(v.number(), v.safeInteger(), v.minValue(1))
/** Der Name der Seite einer Erweiterung, etwa `inbox`; ob es sie gibt und sie läuft, weiß die Oberfläche. */
const pageName = v.pipe(v.string(), v.maxLength(64), v.regex(/^[A-Za-z][A-Za-z0-9-]*$/))

/**
 * Die Ansichten, die `open.view` öffnet. Die Einstellungen fehlen mit Absicht: Dort steht „Vorab erteilt“, und ein
 * Aufrufer soll niemanden zu mehr Zugriff führen. Seiten von Nutzer-Erweiterungen (`<id>.<seite>`) fehlen auch.
 */
export const STEERED_VIEWS = [
  'grid',
  'board',
  'features',
  'workflows',
  'review',
  'worktree',
  'costs',
  'archive',
  'ended',
  'projectMap',
  'imports',
  'page'
] as const

/** Die Felder von `open.view`, flach, weil MCP für die Eingabe ein Objekt verlangt. */
export const steeredViewEntries = {
  view: v.picklist(STEERED_VIEWS),
  feature: v.optional(text),
  epic: v.optional(text),
  ticket: v.optional(text),
  worktree: v.optional(text),
  page: v.optional(pageName)
}

/** Die Stelle einer Markierung: eine Zeile einer Datei, eine Datei, ein Ticket oder eine Session, nie ein Selektor. */
export const steeredPlaceEntries = {
  file: v.optional(text),
  line: v.optional(line),
  ticket: v.optional(text),
  session: v.optional(sessionIdSchema)
}

export const steeredFileEntries = { file: text, line: v.optional(line) }

export const steerActionSchema = v.variant('kind', [
  v.strictObject({ kind: v.literal('view'), ...steeredViewEntries }),
  v.strictObject({ kind: v.literal('file'), ...steeredFileEntries }),
  v.strictObject({ kind: v.literal('session'), session: sessionIdSchema }),
  v.strictObject({ kind: v.literal('ticket'), ticket: text }),
  v.strictObject({ kind: v.literal('back') }),
  v.strictObject({ kind: v.literal('highlight'), ...steeredPlaceEntries })
])
export type SteerAction = v.InferOutput<typeof steerActionSchema>

/** Die Aktion, die eine Ansicht öffnet; nur sie kann ein Vorschlag werden. */
export type OpeningAction = Exclude<SteerAction, { kind: 'highlight' }>
export type SteeredPlace = Omit<Extract<SteerAction, { kind: 'highlight' }>, 'kind'>

/** Höchstlänge des Namens eines Aufrufers in der Oberfläche. */
export const MAX_CALLER_NAME = 200

/** Wer etwas zeigen will: sein Zugriff und der Name, den der Nutzer kennt. */
export const steerCallerSchema = v.strictObject({
  holder: accessHolderSchema,
  name: v.pipe(v.string(), v.maxLength(MAX_CALLER_NAME))
})
export type SteerCaller = v.InferOutput<typeof steerCallerSchema>

/** `shown`: Es ist zu sehen. `suggested`: Der Nutzer war beschäftigt, ein Vorschlag mit „Öffnen“ steht da (E5). */
export const STEER_OUTCOMES = ['shown', 'suggested'] as const

/** Warum das Fenster nichts zeigt: Ziel unbekannt, Stelle nicht im Bild, keine Ansicht davor. */
const STEER_REFUSALS = ['not-found', 'not-visible', 'no-previous-view'] as const
export type SteerRefusal = (typeof STEER_REFUSALS)[number]

/** Was das Fenster antwortet. */
export const steerAnswerSchema = v.picklist([...STEER_OUTCOMES, ...STEER_REFUSALS])
export type SteerAnswer = v.InferOutput<typeof steerAnswerSchema>
