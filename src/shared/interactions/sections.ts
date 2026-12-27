/**
 * Teilersetzungen über Abschnitts-IDs (agent-driven-interactions/17, Q19, Q91): `update_interaction` nimmt statt
 * eines ganzen `content` eine Liste `sections` an. Ein Abschnitt ist jedes Objekt im Inhalt mit einer eindeutigen
 * `id` (ein Blatt, ein Schritt, eine Option, ein Datenknoten); er wird als Ganzes ersetzt und behält seine ID.
 * Das Ergebnis ist eine vollständige neue Fassung und durchläuft dieselbe Prüfung wie ein ganzer Inhalt.
 *
 * Abgewiesen mit `invalid_input` an `/sections/<n>/sectionId` und Regel `known_section`: eine ID, die im Inhalt
 * fehlt oder mehrfach vorkommt; an `/sections/<n>/content/id` (`invalid_value`), wenn der Ersatz eine andere ID
 * nennt; `unique_ids`, wenn eine Liste denselben Abschnitt zweimal ersetzt.
 */
import * as v from 'valibot'
import { localIdSchema } from './ids'
import { breach, type Refusal } from './reasons'
import { isRecord } from '../util/as-object'

/** So viele Abschnitte ersetzt ein Aufruf höchstens. */
const MAX_SECTIONS = 20

export const sectionsSchema = v.pipe(
  v.array(v.strictObject({ sectionId: localIdSchema, content: v.record(v.string(), v.unknown()) })),
  v.minLength(1),
  v.maxLength(MAX_SECTIONS)
)

export type SectionReplacement = v.InferOutput<typeof sectionsSchema>[number]

/** Wie oft jede ID als Abschnitt im Wert vorkommt. */
function countSections(value: unknown, counts = new Map<string, number>()): Map<string, number> {
  if (Array.isArray(value)) for (const item of value) countSections(item, counts)
  else if (isRecord(value)) {
    const id = value['id']
    if (typeof id === 'string') counts.set(id, (counts.get(id) ?? 0) + 1)
    for (const item of Object.values(value)) countSections(item, counts)
  }
  return counts
}

/** Ob `id` genau einen Abschnitt im Inhalt nennt (Markierungen, Ticket 18): dieselbe Adressierung wie beim Ersetzen. */
export const hasSection = (content: unknown, id: string): boolean => countSections(content).get(id) === 1

/** Der Wert mit dem Abschnitt `id` durch `next` ersetzt. */
function replaced(value: unknown, id: string, next: Record<string, unknown>): unknown {
  if (Array.isArray(value)) return value.map((item) => replaced(item, id, next))
  if (!isRecord(value)) return value
  if (value['id'] === id) return next
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, replaced(item, id, next)]))
}

/**
 * Wendet die Ersetzungen der Reihe nach auf den Inhalt der gezeigten Fassung an. Geprüft wird hier nur die
 * Adressierung; Form und Fachregeln des Ergebnisses prüft danach `readContent` wie bei einem ganzen Inhalt.
 */
export function applySections(
  content: Record<string, unknown>,
  sections: readonly SectionReplacement[]
): { content: Record<string, unknown> } | Refusal<'invalid_input'> {
  let next: Record<string, unknown> = content
  for (const [index, { sectionId, content: section }] of sections.entries()) {
    const at = `/sections/${index}`
    if (countSections(next).get(sectionId) !== 1) return breach(`${at}/sectionId`, 'known_section')
    if (sections.findIndex((item) => item.sectionId === sectionId) !== index)
      return breach(`${at}/sectionId`, 'unique_ids')
    if (section['id'] !== undefined && section['id'] !== sectionId) return breach(`${at}/content/id`, 'invalid_value')
    const merged = replaced(next, sectionId, { ...section, id: sectionId })
    if (!isRecord(merged)) return breach(at, 'invalid_value')
    next = merged
  }
  return { content: next }
}
