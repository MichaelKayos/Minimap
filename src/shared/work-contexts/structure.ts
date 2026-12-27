/**
 * Die Struktur eines Arbeitsstands (M15, Ticket 54; D16, D17, D34): Reihenfolge, Name,
 * Sichtbarkeit und Teilnahme am Grundkontext je Abschnitt. Sie liegt wie die Rechte außerhalb der
 * Revisionen und hängt am stabilen Abschnittsschlüssel: Umbenennen, Verschieben, Ausblenden und
 * Wiedereinblenden lassen Inhalt, Art und Rechte unverändert. Ausblenden betrifft nur die Darstellung.
 */
import * as v from 'valibot'
import { SECTION_KINDS } from './templates'

export const SECTION_LIMITS = { name: 200, sections: 200 } as const

/** Schlüssel eines Abschnitts, wie bei Einträgen und Rechten. */
export const sectionKeySchema = v.pipe(v.string(), v.regex(/^[a-z][a-z0-9-]{0,63}$/))
/** Ein eigener Name; ohne ihn gilt der Name der Art aus dem Katalog. */
export const sectionNameSchema = v.pipe(
  v.string(),
  v.trim(),
  v.nonEmpty(),
  v.maxLength(SECTION_LIMITS.name),
  v.check((value) => !value.includes('\0'))
)

/** `custom`: ein eigener Abschnitt; er beginnt privat und ohne Automatik (D34). */
const SECTION_LAYOUT_KINDS = [...SECTION_KINDS, 'custom'] as const

export const sectionLayoutSchema = v.object({
  section: sectionKeySchema,
  kind: v.picklist(SECTION_LAYOUT_KINDS),
  name: v.optional(sectionNameSchema),
  hidden: v.boolean(),
  /** Gehört zum Grundkontext, soweit die Rechte es zulassen; getrennt von Zugriff und Export. */
  base: v.boolean()
})
export type SectionLayout = v.InferOutput<typeof sectionLayoutSchema>

/** Die Abschnitte eines Stands in ihrer Reihenfolge. */
export const structureSchema = v.pipe(v.array(sectionLayoutSchema), v.maxLength(SECTION_LIMITS.sections))

/** Was der Nutzer an einem Abschnitt ändert; Art und Schlüssel bleiben. Ohne Namen gilt der der Art. */
export const sectionChangeSchema = v.object({
  section: sectionKeySchema,
  name: v.optional(sectionNameSchema),
  hidden: v.boolean(),
  base: v.boolean()
})
export type SectionChange = v.InferOutput<typeof sectionChangeSchema>
