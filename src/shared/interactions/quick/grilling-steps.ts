/**
 * Die Schritte einer Fragerunde (agent-driven-interactions/15, fuehrung.md „Grilling“, E1, specs/mcp/quick.mjs):
 * je Schritt eine Frage mit stabiler ID, Optionen mit stabiler ID und optional Beschreibung (Folge und Nachteil),
 * Empfehlung mit Begründung, kurzer Name für Leiste und Übersicht, Hinweis zur Frage, Gruppe eng gekoppelter
 * Schritte und eine Bedingung `when` auf einen früheren Schritt. Das Fragemodell für die Pfade (26) entsteht aus
 * den IDs; Texte zählen dort nicht.
 *
 * Gruppen: Aufeinanderfolgende Schritte mit derselben `group` zeigt die geführte Ansicht zusammen; sonst steht
 * jeder Schritt allein (Standard ist eine Frage).
 */
import * as v from 'valibot'
import { filledText, localIdSchema } from '../ids'
import type { QuestionModel } from '../question-model'
import { documentTargetSchema } from '../document-target'

/** Höchstens so viele Schritte je Runde und Optionen je Schritt. */
const GRILLING_LIMITS = { steps: 20, options: 50 } as const

/**
 * Eine Schritt-ID taugt als Schlüssel der Antwortwerte (`valuesOf`): kein Name, den jedes Objekt schon erbt
 * (`constructor`, `toString` …).
 */
const stepId = v.pipe(
  localIdSchema,
  v.check((id) => !(id in Object.prototype))
)

const optionSchema = v.strictObject({
  id: localIdSchema,
  label: filledText(200),
  description: v.exactOptional(filledText(2_000))
})

const stepSchema = v.strictObject({
  id: stepId,
  label: v.exactOptional(filledText(80)),
  question: filledText(2_000),
  detail: v.exactOptional(filledText(2_000)),
  options: v.pipe(v.array(optionSchema), v.minLength(2), v.maxLength(GRILLING_LIMITS.options)),
  recommendedId: v.exactOptional(localIdSchema),
  why: v.exactOptional(filledText(2_000)),
  optional: v.exactOptional(v.boolean()),
  group: v.exactOptional(localIdSchema),
  when: v.exactOptional(v.strictObject({ step: localIdSchema, equals: localIdSchema }))
})

/** Die Schritte, wie Inhalt und Vertrag des Rahmens sie lesen. */
export const grillingStepsSchema = v.pipe(v.array(stepSchema), v.minLength(1), v.maxLength(GRILLING_LIMITS.steps))

/**
 * Das Dokument, in das der Nutzer die beantwortete Runde übernehmen kann (Ticket 16, 38, Q45): Art und Pfad relativ
 * zum Arbeitsordner der Session (`document-target.ts`), ohne Art die Feature-Spezifikation. Es gibt dem Agenten kein
 * Schreibrecht; geschrieben wird nur nach der Änderungsvorschau im Rahmen.
 */
export const grillingDocumentSchema = documentTargetSchema

/** Was der Baustein zeigt: optionaler Titel der Runde, ihre Schritte und das Dokument der Übernahme (Ticket 16, 38). */
export const grillingFrameSchema = v.object({
  title: v.exactOptional(filledText(200)),
  steps: grillingStepsSchema,
  document: v.exactOptional(grillingDocumentSchema)
})

export type GrillingFrame = v.InferOutput<typeof grillingFrameSchema>
export type GrillingStep = GrillingFrame['steps'][number]

/** Das Fragemodell der Pfade (26): IDs, Pflicht, Empfehlung und Bedingung je Schritt. */
export function modelOf(frame: Pick<GrillingFrame, 'steps'>): QuestionModel {
  return {
    questions: frame.steps.map((step) => ({
      id: step.id,
      options: step.options.map((option) => ({ id: option.id })),
      required: step.optional !== true,
      ...(step.recommendedId !== undefined && { recommendation: step.recommendedId }),
      ...(step.when && { when: { ...step.when } })
    }))
  }
}

/** Der Schritt zu einer ID; `undefined`, wenn die Runde ihn nicht hat. */
export const stepOf = (frame: Pick<GrillingFrame, 'steps'>, id: string): GrillingStep | undefined =>
  frame.steps.find((step) => step.id === id)

/** Ob ein Schritt die Option anbietet. */
export const offersOption = (step: GrillingStep | undefined, optionId: string): boolean =>
  step?.options.some((option) => option.id === optionId) ?? false
