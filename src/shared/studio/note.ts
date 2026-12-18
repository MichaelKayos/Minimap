/**
 * Rückmeldungen des Studios (design-studio/15, Spike 07 §1, S2, S5, S7):
 * je Rückmeldung eine Datei `.minimap/studio/notes/an-<id>.md`, Frontmatter
 * in Snake-Case und der Kommentar als Text. Hier stehen die Typen und die
 * Regeln ohne YAML; Lesen und Ändern des Textes liegt im Hauptprozess
 * (`src/main/studio/note-file.ts`). Die Anzeigenummer wird abgeleitet und nie
 * gespeichert; „Zugewiesen“, Zustellung, Aufnahme-, Session- und Lauf-IDs
 * stehen nie in der Datei (S5, N14).
 */
import type { PageRect } from '../browser-marking'
import type { StudioFileReason } from './prototype-file'

/** Ein Kommentar ist so lang höchstens (Q20). */
export const MAX_COMMENT = 2000

/** Was in der Datei unter `review` stehen darf (S5); „Zugewiesen“ kommt aus dem Zustelljournal. */
export const NOTE_REVIEWS = ['open', 'in-review', 'resolved'] as const
export type NoteReview = (typeof NOTE_REVIEWS)[number]

/** Ein semantischer Vorfahr des Ziels, wie der Anker ihn kennt (Ticket 19). */
interface NoteAncestor {
  role: string
  name: string
  key?: string | undefined
}

/**
 * Ein Elementziel, wie es in der Datei steht: Rolle und Name sind Pflicht,
 * der Rest sind die Felder des Ankers zum Wiederfinden (Ticket 19, Spike 05).
 * `box` in Dokumentkoordinaten der Seite beim Markieren.
 */
export interface NoteTarget {
  role: string
  name: string
  testId?: string | undefined
  htmlId?: string | undefined
  tag?: string | undefined
  classes?: string[] | undefined
  ancestors?: NoteAncestor[] | undefined
  /** Bis zu drei Vorfahren-Tags und das Ziel, `main > header > button`. */
  path?: string | undefined
  box?: PageRect | undefined
  /** Der Nutzer hat das Ziel ohne Projektschlüssel übernommen oder zugeordnet (Ticket 19, S3); fehlt sonst. */
  confirmed?: true | undefined
}

/** Ein Bereich im Viewport, dazu wie weit die Seite gerollt war (CSS-Pixel). */
export interface NoteArea extends PageRect {
  scrollY?: number | undefined
}

/** Eine Rückmeldung, wie die App sie kennt. */
export interface Note {
  id: string
  prototype: string
  /** ISO-Zeitpunkt des Anlegens; ordnet die Anzeigenummer. */
  createdAt: string
  /** Zählt jede Änderung durch die App; nur Bezeichnung („r3“), nie Grundlage des Vergleichs. */
  revision: number
  route: string
  viewport: { width: number; height: number }
  review: NoteReview
  /** 1–8 Elementziele, oder ein Bereich; eine Datei von Hand darf keins von beiden haben. */
  targets?: NoteTarget[] | undefined
  area?: NoteArea | undefined
  /** Die Schlüssel der Seite (`data-testid`) beim Markieren, für das Wiederfinden (Ticket 19, S11). */
  pageKeys?: string[] | undefined
  comment: string
}

/** Was sich aus einer neueren Fassung zeigen lässt; was nicht passt, fehlt. */
export interface NotePreview {
  schemaVersion: number
  id?: string | undefined
  prototype?: string | undefined
  createdAt?: string | undefined
  revision?: number | undefined
  route?: string | undefined
  comment?: string | undefined
}

/**
 * Eine Rückmeldung in der Liste. `version`: der gelesene Stand (SHA-256), gegen
 * den Ändern und Löschen prüfen. `newer`: mit neuerer Version gespeichert, nur lesen.
 */
export type NoteEntry =
  | ({ kind: 'editable'; file: string; version: string } & Note)
  | ({ kind: 'newer'; file: string; version: string } & NotePreview)

/** Eine Datei unter `notes/`, die ausfällt; die übrigen bleiben lesbar. */
export interface NoteProblem {
  file: string
  reason: StudioFileReason
}

export interface NotesSnapshot {
  /** Zählt je Fenster hoch; ein größerer Wert ist neuer. */
  revision: number
  notes: NoteEntry[]
  problems: NoteProblem[]
}

export const emptyNotes = (revision = 0): NotesSnapshot => ({ revision, notes: [], problems: [] })

/** Der Dateiname einer Rückmeldung, wie die App sie schreibt und der Wächter sie zählt. */
export const NOTE_FILE = /^an-[0-9a-hjkmnp-tv-z]{18}\.md$/

/** Der Kommentar, wie er gespeichert wird: ohne Leerraum an den Enden, 1–2.000 Zeichen; sonst `undefined`. */
export function commentOf(text: string): string | undefined {
  const comment = text.trim()
  return comment.length >= 1 && comment.length <= MAX_COMMENT ? comment : undefined
}

interface Numbered {
  id?: string | undefined
  prototype?: string | undefined
  createdAt?: string | undefined
}

/**
 * Die Anzeigenummern je Prototyp (Spike 07 §1): Rang nach `created_at`, bei
 * Gleichstand nach ID, ab 1, zweistellig. Über alle Rückmeldungen des
 * Prototyps, nie über eine gefilterte Liste; nie gespeichert. Ohne ID,
 * Prototyp oder Zeit keine Nummer.
 */
export function displayNumbers(notes: readonly Numbered[]): ReadonlyMap<string, string> {
  const byPrototype = new Map<string, { id: string; createdAt: string }[]>()
  for (const { id, prototype, createdAt } of notes) {
    if (!id || !prototype || !createdAt) continue
    byPrototype.set(prototype, [...(byPrototype.get(prototype) ?? []), { id, createdAt }])
  }
  const numbers = new Map<string, string>()
  for (const list of byPrototype.values()) {
    list
      .sort((a, b) => compare(time(a.createdAt), time(b.createdAt)) || compare(a.id, b.id))
      .forEach(({ id }, index) => numbers.set(id, String(index + 1).padStart(2, '0')))
  }
  return numbers
}

const compare = <T extends string | number>(a: T, b: T): number => (a < b ? -1 : a > b ? 1 : 0)
/** Mit und ohne Millisekunden gleich geordnet; eine unlesbare Zeit zählt als 0. */
const time = (iso: string): number => Date.parse(iso) || 0
