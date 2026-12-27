/**
 * Projektinhalte als ausgewählte Kopie in einer Custom-Seite (agent-driven-interactions/19, Q66, sicherheit.md):
 * Eine Datei der Seite (`content.files`) nennt optional ihre Art: Dokument, Ticket, CSV, JSON, Diff, Bild,
 * Recherche oder Agentenantwort. Die Art legt fest, welche Dateien sie meint (Endung, beim Ticket die Lage unter
 * `issues/` mit Nummer) und wie die Kopie im Gast ankommt: Text über `minimap.file(id)`, ein Bild auch als Adresse
 * `minimap-interaction://files/<id>`. Kopiert wird weiter erst nach Freigabe im Rahmen (Ticket 10), über denselben
 * geprüften Weg; die Datei im Projekt bleibt, wie sie ist.
 *
 * Diff, Recherche und Agentenantwort sind Dateien im Arbeitsordner des Laufs, etwa ein gespeicherter `git diff`
 * oder eine Antwort unter `research/`. Die App erzeugt sie nicht selbst: Was in die Seite kommt, liegt als Datei
 * vor, und der Nutzer gibt genau diese frei.
 *
 * Mit Art darf der Pfad wie jeder Projektpfad mit `.` beginnen (`.scratch/…`); `.`, `..`, `.git`, ein Laufwerk,
 * ein Rückstrich und Steuerzeichen bleiben draußen. Ohne Art gelten die Regeln aus Ticket 10 unverändert.
 */
import { grantedFileType } from './guest-package'

export const PROJECT_CONTENT_KINDS = [
  'document',
  'ticket',
  'csv',
  'json',
  'diff',
  'image',
  'research',
  'answer'
] as const
export type ProjectContentKind = (typeof PROJECT_CONTENT_KINDS)[number]

const TEXT = 'text/plain; charset=utf-8'
const MARKDOWN = 'text/markdown; charset=utf-8'

/** Je Art die Endungen und ihr Typ; keine Endung, die der Gast als Seite oder Skript läse. */
const KIND_TYPES: Readonly<Record<ProjectContentKind, Readonly<Record<string, string>>>> = {
  document: { md: MARKDOWN, txt: TEXT },
  ticket: { md: MARKDOWN },
  csv: { csv: 'text/csv; charset=utf-8' },
  json: { json: 'application/json; charset=utf-8' },
  diff: { diff: 'text/x-diff; charset=utf-8', patch: 'text/x-diff; charset=utf-8' },
  image: { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp' },
  research: { md: MARKDOWN, txt: TEXT },
  answer: { md: MARKDOWN, txt: TEXT }
}

/** Höchstens so viele Namen hat ein Projektpfad. */
const MAX_SEGMENTS = 16

/** Ein Ticket liegt unter `issues/` und beginnt mit seiner Nummer (`docs/agents/issue-tracker.md`). */
const TICKET_FILE = /(?:^|\/)issues\/\d{2,}-[^/]+\.md$/

const extensionOf = (path: string): string => (path.split('/').at(-1)?.split('.').at(-1) ?? '').toLowerCase()

/** Ein Name im Projekt: nicht leer, nicht `.` oder `..`, nicht `.git`, ohne Rückstrich, Doppelpunkt, Steuerzeichen. */
const plainSegment = (segment: string): boolean =>
  segment !== '' &&
  segment !== '.' &&
  segment !== '..' &&
  segment.toLowerCase() !== '.git' &&
  !/[\\:]/.test(segment) &&
  Array.from(segment).every((char) => char >= ' ')

/** Passt der Pfad zur Art? Relativ, aus einfachen Namen und mit einer Endung der Art. */
export function fitsKind(kind: ProjectContentKind, path: string): boolean {
  const segments = path.split('/')
  if (segments.length > MAX_SEGMENTS || !segments.every(plainSegment)) return false
  const name = segments.at(-1) ?? ''
  if (!name.includes('.') || KIND_TYPES[kind][extensionOf(path)] === undefined) return false
  return kind !== 'ticket' || TICKET_FILE.test(path)
}

interface CopyOf {
  kind?: ProjectContentKind | undefined
  path: string
}

/** Der Typ, unter dem die Kopie ausgeliefert wird; ohne Art der aus Ticket 10. */
export const copyTypeOf = ({ kind, path }: CopyOf): string | undefined =>
  kind ? KIND_TYPES[kind][extensionOf(path)] : grantedFileType(path)

/** Kommt die Kopie als Text in die Seite (`minimap.file`)? Alles mit Art außer Bildern. */
export const isTextCopy = ({ kind }: CopyOf): boolean => kind !== undefined && kind !== 'image'

/** Höchstens so groß ist eine Kopie, die als Text in die Seite kommt; sie steht im HTML jeder Seite des Gastes. */
export const TEXT_COPY_BYTES = 1024 * 1024

/**
 * Eine freigegebene Kopie, wie die Seite sie über `minimap.file(id)` bekommt: Text mit Art und Pfad, ein Bild mit
 * seiner Adresse im Schema der Gäste. Mehr nicht: kein Pfad außerhalb des Projekts, keine Identität der Datei.
 */
export type SharedCopy =
  | { kind: Exclude<ProjectContentKind, 'image'>; path: string; text: string }
  | { kind: 'image'; path: string; url: string }
  /** Freigegeben, aber nicht als Text in der Seite: größer als `TEXT_COPY_BYTES` oder nicht als UTF-8 lesbar. */
  | { kind: Exclude<ProjectContentKind, 'image'>; path: string; unavailable: CopyUnavailable }

/** Warum eine freigegebene Kopie nicht als Text in die Seite kommt; die Seite bekommt ihn als `reason`. */
export type CopyUnavailable = 'too-large' | 'not-text'
