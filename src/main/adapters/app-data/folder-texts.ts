/**
 * Wie viel Text des Nutzers in einem Eintrag steht, den es sonst nirgends gibt (ADR 0048, Entscheidung 9). Welche Datei
 * wie zählt, steht in `folder-rules.ts`. Im Zweifel zählt ein Eintrag.
 */
import { asObject, isRecord } from '../../../shared/util/as-object'
import { tupleOf } from './folder-match'

export type Count = (entry: unknown, key: string) => number

/** Ob irgendwo darin ein Text steht, der nicht nur aus Leerraum besteht. */
function hasText(value: unknown): boolean {
  if (typeof value === 'string') return value.trim() !== ''
  if (Array.isArray(value)) return value.some(hasText)
  return isRecord(value) && Object.values(value).some(hasText)
}

export const one: Count = () => 1
/** `1`, wenn eines der Felder Text hat oder der Eintrag nicht zu lesen ist. */
export const texts =
  (...fields: string[]): Count =>
  (entry) =>
    !isRecord(entry) || fields.some((field) => hasText(entry[field])) ? 1 : 0
/** Die Einträge der Listen in diesen Feldern; ein Feld, das keine Liste ist, zählt einmal. */
export const rows =
  (...fields: string[]): Count =>
  (entry) =>
    isRecord(entry) ? fields.reduce((sum, field) => sum + lengthOf(entry[field]), 0) : 1
export const lengthOf = (value: unknown): number => (value === undefined ? 0 : Array.isArray(value) ? value.length : 1)

/** Begonnene Antworten auf offene Fragen; eine gesendete oder erledigte hat die Session. */
export const openAnswers: Count = (environment) => {
  if (!isRecord(environment)) return 1
  return Object.values(asObject(environment['interactions'])).filter((record) => {
    const revisions = asObject(record)['revisions']
    if (!Array.isArray(revisions)) return true
    const { interaction, view } = asObject(revisions.at(-1))
    const { state } = asObject(interaction)
    if (typeof state === 'string' && !['pending', 'published'].includes(state)) return false
    const { branches, attempt, report, guest } = asObject(view)
    const answers = Object.values(asObject(branches)).flatMap((side) =>
      Object.values(asObject(side)).map((branch) => asObject(branch)['answers'])
    )
    const guestValues = asObject(asObject(guest)['state'])['values']
    return hasText([answers, asObject(attempt)['answers'], asObject(report)['annotations'], guestValues])
  }).length
}

export const previewComment: Count = (entry) => texts('text')(asObject(entry)['draft'] ?? {}, '')

// Unter `[Umgebung, Ticket, "returns"]` stehen nur Abzüge früherer Rückgaben.
export const openNotes: Count = (entry, key) => (tupleOf(key).length > 2 ? 0 : rows('notes')(entry, key))

export const evidenceTexts: Count = (entry) => {
  const entries = asObject(entry)['entries']
  return Array.isArray(entries) ? entries.filter((item) => texts('text')(item, '') > 0).length : 1
}

export const personaAssessment: Count = (entry) => texts('assessment', 'experiment')(asObject(entry)['evidence'], '')

export const openInterviews: Count = (folder) => {
  const { interviews } = asObject(asObject(folder)['state'])
  if (!Array.isArray(interviews)) return 1
  return interviews.reduce<number>((sum, one) => sum + texts('values', 'turns', 'unsent')(one, ''), 0)
}

/** `1`, wenn darin etwas anderes steht als Leeres; auch eine Zahl oder ein Schalter kann vom Nutzer sein. */
export const anyContent: Count = (value) => {
  if (value === undefined || value === null || value === '') return 0
  return typeof value !== 'object' || Object.values(value).some((inner) => anyContent(inner, '') > 0) ? 1 : 0
}
