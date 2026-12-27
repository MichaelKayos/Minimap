/**
 * Der Stapel eines Rechners, wie die Ansicht ihn vom Hauptprozess bekommt (workflows/90): woran seine Autopiloten in allen
 * offenen Ordnern arbeiten und was wartet. Ansprüche und Titel kennt nur die Erweiterung Pull Requests; die Ansicht fügt
 * beides über `key` zusammen.
 */
import * as v from 'valibot'

const subject = {
  /** Gleich für denselben Pull Request in jedem Ordner, der sein Repository zeigt. */
  key: v.string(),
  /** Der Name des Ordners. */
  folder: v.string(),
  /** Der Ordner dieses Fensters; nur dort lässt sich etwas ändern. */
  own: v.boolean(),
  pull: v.optional(v.number()),
  /** Der Ordner des Features, wenn die Arbeit an keinem Pull Request hängt. */
  feature: v.optional(v.string())
}
const subjectSchema = v.object(subject)
/** Woran gearbeitet wird: ein Pull Request oder ein Feature. */
export type StackSubject = v.InferOutput<typeof subjectSchema>

const work = v.object({
  ...subject,
  state: v.picklist(['needs-you', 'running', 'halted', 'waiting', 'finished', 'stopped']),
  /** Der Name des Autopiloten; beim Ticket-Autopiloten steht stattdessen `ticket`. */
  autopilot: v.optional(v.string()),
  ticket: v.optional(v.string()),
  /** Der Schritt, an dem der Lauf auf einen Menschen wartet. */
  step: v.optional(v.string()),
  fastlane: v.boolean(),
  /** Der Beginn, bei einem beendeten Lauf sein Ende, sonst seit wann es wartet. */
  at: v.number()
})
export type StackWork = v.InferOutput<typeof work>

export const stackViewSchema = v.object({
  /** Die Fastlane, auf die Angehaltenes wartet. */
  lane: v.optional(subjectSchema),
  /** Erst alles Begonnene, dann das Wartende in seiner Reihenfolge, zuletzt je Pull Request der letzte beendete Lauf. */
  works: v.array(work),
  /** Die angehaltenen Tickets des eigenen Ordners, als Pfade (workflows/89). */
  haltedTickets: v.array(v.string())
})
export type StackView = v.InferOutput<typeof stackViewSchema>
