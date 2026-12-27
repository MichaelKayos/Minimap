/**
 * Abschnitte und Vorlagen eines Arbeitsstands (M15, Ticket 54; D16, D34, Spec „Struktur und
 * Vorlagen“). Elf fachliche Abschnittsarten und sechs Vorlagen als reine Daten. Eine Vorlage
 * setzt nur Anfangswerte: Beim Anlegen kopiert der Bestand Reihenfolge, Sichtbarkeit,
 * Grundkontext und Rechte in den Stand. Spätere Änderungen hier lassen bestehende Stände
 * unverändert, und eine Vorlage erteilt keine Sessionfreigabe.
 *
 * Der Schlüssel eines Vorlagenabschnitts ist seine Art; Einträge und Rechte hängen an ihm.
 * Name, Reihenfolge und Ausblenden sind Darstellung (`structure.ts`) und ändern ihn nie.
 */
import * as v from 'valibot'
import type { SectionRight } from './access'

/** Die elf fachlichen Abschnittsarten in der Folge der Spezifikation. */
export const SECTION_KINDS = [
  'goal',
  'requirements',
  'decisions',
  'architecture',
  'done-tasks',
  'open-tasks',
  'blockers',
  'discarded',
  'files',
  'tests',
  'next-steps'
] as const
export type SectionKind = (typeof SECTION_KINDS)[number]

/** Sechs Vorlagen zur Wahl beim Anlegen. */
export const TEMPLATES = ['feature', 'bugfix', 'architecture', 'research', 'release', 'free'] as const
export type TemplateId = (typeof TEMPLATES)[number]
export const templateSchema = v.picklist(TEMPLATES)

/** Die Reihenfolge der Abschnittsarten je Vorlage, als Stellen in `SECTION_KINDS` (Clickdummy, Weg 01). */
const ORDERS: Record<TemplateId, readonly number[]> = {
  feature: [0, 5, 2, 1, 3, 4, 6, 7, 8, 9, 10],
  bugfix: [0, 6, 9, 1, 5, 2, 3, 4, 7, 8, 10],
  architecture: [0, 3, 2, 7, 1, 4, 5, 6, 8, 9, 10],
  research: [0, 1, 8, 7, 2, 3, 4, 5, 6, 9, 10],
  release: [0, 9, 6, 5, 4, 1, 2, 3, 7, 8, 10],
  free: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
}

/**
 * Was Agenten nach Freigabe selbst übernehmen dürfen (Spec „Schreibrechte und Änderungshistorie“):
 * Fortschritt, betroffene Dateien, Testergebnisse und erledigte Aufgaben. Alles andere schlagen sie
 * nur vor, mit ausdrücklicher Bestätigung.
 */
const AUTOMATIC: ReadonlySet<SectionKind> = new Set(['done-tasks', 'files', 'tests'])
/** Was die Markdown-Vorschau anfangs aufnehmen darf. */
const EXPORTED: ReadonlySet<SectionKind> = new Set(['goal', 'requirements', 'decisions'])
/** Was anfangs zum Grundkontext gehört. */
const BASE: ReadonlySet<SectionKind> = new Set(['goal', 'decisions', 'done-tasks', 'open-tasks'])

/** Ein Abschnitt, wie eine Vorlage ihn anlegt: Darstellung und Rechte. */
export interface TemplateSection {
  section: SectionKind
  hidden: boolean
  base: boolean
  right: SectionRight
}

/** Die Abschnitte einer Vorlage in ihrer Reihenfolge; ein freies Vorhaben zeigt anfangs nur das Ziel. */
export function templateSections(template: TemplateId): TemplateSection[] {
  return ORDERS[template]
    .flatMap((index) => SECTION_KINDS[index] ?? [])
    .map((kind) => {
      const automatic = AUTOMATIC.has(kind)
      return {
        section: kind,
        hidden: template === 'free' && kind !== 'goal',
        base: BASE.has(kind),
        right: { section: kind, role: automatic ? 'edit' : 'suggest', confirm: !automatic, export: EXPORTED.has(kind) }
      }
    })
}

/** Ist der Schlüssel eine der elf Abschnittsarten. */
export const isSectionKind = (key: string): key is SectionKind => (SECTION_KINDS as readonly string[]).includes(key)
