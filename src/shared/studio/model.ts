/**
 * Was das Studio einem Fenster zeigt (Q17): die Prototypen aus der
 * `.minimap/studio/` des Fensterordners (S8), die Dateien, die ausfallen, und
 * die Clickdummies ohne Prototyp. Die Zuordnung Prototyp → Session kommt aus
 * den App-Daten (N14), nie aus der Datei.
 */
import type { SessionId } from '../brands'
import { FILE_REASONS } from '../file-problem'
import type { Clickdummy } from './clickdummy'
import type { Prototype, StudioFileReason } from './prototype-file'

/**
 * Ein Prototyp in der Liste. `editable`: gültige Datei einer Fassung, die die
 * App kennt (1 oder 2), auch die eines Designsystems (`prototypeKind`, D9);
 * `newer`: mit neuerer Version gespeichert, nur lesen (Name kann fehlen).
 * `version`: der gelesene Stand (SHA-256), gegen den Ändern und Löschen prüfen.
 */
export type StudioEntry =
  | ({
      kind: 'editable'
      file: string
      version: string
      openNotes: number
      session?: SessionId | undefined
    } & Prototype)
  | {
      kind: 'newer'
      file: string
      version: string
      id: string
      name?: string | undefined
      schemaVersion: number
      openNotes: number
      session?: SessionId | undefined
    }

/** Eine Datei unter `prototypes/`, die ausfällt; die übrigen bleiben lesbar. */
export interface StudioProblem {
  file: string
  reason: StudioFileReason
}

export interface StudioSnapshot {
  /** Zählt je Fenster hoch; ein größerer Wert ist neuer. */
  revision: number
  prototypes: StudioEntry[]
  problems: StudioProblem[]
  unset: Clickdummy[]
}

export const emptyStudio = (revision = 0): StudioSnapshot => ({ revision, prototypes: [], problems: [], unset: [] })

/**
 * Warum Anlegen, Ändern, Löschen oder Zuordnen nicht ging: ein Grund des
 * Datei-Ports, des Lesens (`conflicted`, `invalid-*`), `newer-version` (neuere
 * Fassung, nur lesen), `invalid-source` (Quelle abgewiesen), `gone`
 * (Prototyp nicht mehr da) oder `no-environment` (Fenster ohne Umgebung).
 */
export const STUDIO_WRITE_REASONS = [
  ...FILE_REASONS,
  'conflicted',
  'invalid-format',
  'invalid-fields',
  'newer-version',
  'invalid-source',
  'unsupported-session',
  'gone',
  'no-environment'
] as const
export type StudioWriteReason = (typeof STUDIO_WRITE_REASONS)[number]
