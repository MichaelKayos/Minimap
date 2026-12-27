/**
 * `ENVIRONMENT.md` beschreibt und konfiguriert die Umgebung eines Projekts (ADR 0038): Frontmatter für das, was
 * Minimap liest, Markdown darunter für Menschen und Agenten. Hier die Felder, ihr Stand und die Gründe.
 */
import { childEntry, ROOT_ENTRY } from '../brands'

/** Die Datei liegt immer im Wurzelordner der Umgebung. */
export const ENVIRONMENT_FILE = childEntry(ROOT_ENTRY, 'ENVIRONMENT.md')

/** Der Ordner der Whiteboards ohne Angabe in der Datei. */
export const DEFAULT_WHITEBOARDS = 'Whiteboards'

/** Die Fassung der Frontmatter, die Minimap liest und schreibt. */
export const ENVIRONMENT_VERSION = 1

/** Die Dokumente, die `docs` nennen kann, in der Folge der Anzeige. */
export const DOC_KEYS = ['product', 'glossary', 'decisions', 'design', 'architecture'] as const
export type DocKey = (typeof DOC_KEYS)[number]

/** Die Felder, die Minimap kennt; was die Datei sonst trägt, bleibt unberührt. */
export const FIELD_KEYS = ['name', 'docs', 'backlog', 'whiteboards', 'setup'] as const
export type FieldKey = (typeof FIELD_KEYS)[number]

/** Grenzen beim Lesen und Schreiben: Was darüber liegt, gilt als ungültig. */
export const LIMITS = { head: 32 * 1024, text: 200, path: 400, setup: 30 } as const

export interface EnvironmentFields {
  name: string | null
  docs: Partial<Record<DocKey, string>>
  backlog: string | null
  /**
   * Der Ordner der gespeicherten Whiteboards, relativ (app-whiteboards/07); `null` heißt `DEFAULT_WHITEBOARDS`. Fehlt die Angabe,
   * bleibt beim Schreiben, was in der Datei steht.
   */
  whiteboards?: string | null
  setup: string[]
}

export const EMPTY_FIELDS: EnvironmentFields = { name: null, docs: {}, backlog: null, whiteboards: null, setup: [] }

/** Warum die Frontmatter als Ganzes nicht taugt. Die Datei bleibt, wie sie ist. */
export const ENVIRONMENT_PROBLEMS = ['no-head', 'unreadable', 'version', 'outside', 'too-large'] as const
export type EnvironmentProblem = (typeof ENVIRONMENT_PROBLEMS)[number]

/**
 * Der Stand der Datei. `version`: das Kennzeichen des gelesenen Stands für das Schreiben (`expect`).
 * - `missing`: keine Datei; Minimap arbeitet mit den Vorgaben.
 * - `valid`: gelesen; `invalid` nennt Felder, die nicht taugten und darum als nicht gesetzt gelten.
 * - `invalid`: die Frontmatter fehlt oder taugt nicht; die Felder gelten als nicht gesetzt.
 */
export type EnvironmentFileState =
  | { state: 'missing' }
  | { state: 'valid'; fields: EnvironmentFields; invalid: FieldKey[]; version: string }
  | { state: 'invalid'; problem: EnvironmentProblem; version: string | null }

/** Warum ein Schreiben nicht geschah. */
export const ENVIRONMENT_WRITE_REASONS = [
  'folder-not-open',
  'changed',
  'exists',
  'invalid-head',
  'invalid-fields',
  'refused',
  'failed'
] as const
export type EnvironmentWriteReason = (typeof ENVIRONMENT_WRITE_REASONS)[number]
