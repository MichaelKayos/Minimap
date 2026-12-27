/**
 * Was das Studio einem Fenster über die Designsysteme zeigt (design-systems/03,
 * D2, D3, D13, D14, D20, D22): die Ordner unter
 * `.minimap/studio/design-systems/` im Ordner des Fensters (S8), den Standard
 * und die `DESIGN.md`-Dateien des Projekts, die noch kein Designsystem sind.
 */
import { DESIGN_REASONS } from './design-system'

/**
 * Warum ein Designsystem keine gültigen Tokens hat („Tokens ungültig“): ein
 * Grund der `DESIGN.md` (`DESIGN_REASONS`), dazu
 * - `missing-design`: weder `DESIGN.md` noch `link.json` im Ordner.
 * - `unreadable`: die Datei liest sich nicht als Text (zu groß, kein Text, Fehler).
 * - `invalid-link`: `link.json` ist kaputt oder zeigt aus dem Projekt.
 * - `link-missing`: die verknüpfte `DESIGN.md` gibt es nicht.
 * - `newer-version`: `link.json` einer neueren Fassung, nur lesen.
 */
export const DESIGN_SYSTEM_REASONS = [
  ...DESIGN_REASONS,
  'missing-design',
  'unreadable',
  'invalid-link',
  'link-missing',
  'newer-version'
] as const
export type DesignSystemReason = (typeof DESIGN_SYSTEM_REASONS)[number]

/** Warum `design-systems.json` sich nicht liest; der Standard gilt dann als nicht gesetzt (außer bei `newer-version`). */
export const DESIGN_SETTINGS_REASONS = ['conflicted', 'invalid-format', 'invalid-fields', 'newer-version'] as const
type DesignSettingsReason = (typeof DESIGN_SETTINGS_REASONS)[number]

/** Ein Designsystem in der Liste. */
export interface DesignSystemEntry {
  /** `ds-<id>`, zugleich der Name seines Ordners. */
  id: string
  /** Der Ordner, relativ zum Projekt. */
  folder: string
  /** Der Name aus dem Frontmatter; fehlt, wenn sich die `DESIGN.md` nicht liest. */
  name?: string | undefined
  /** Verknüpft (D13): der Pfad der `DESIGN.md` an ihrem Ort, relativ zum Projekt. */
  linkedFile?: string | undefined
  /** „Tokens ungültig“: warum; die letzte gute `tokens.css` bleibt (D20). */
  invalid?: DesignSystemReason | undefined
  /** „Im Worktree geändert“ (D22, D33): der Name des Worktrees der Session, solange beide abweichen. */
  worktree?: string | undefined
  /** Liegt die Musterseite `preview.html` im Ordner? */
  hasPreview: boolean
  /** SHA-256 von Leitlinien und Komponenten (D17), nur bei gültigen Tokens. */
  guidanceHash?: string | undefined
  /** Die Größe der `DESIGN.md` in UTF-8-Bytes, wenn sie sich liest; für „Designsystem zu groß“ (D12). */
  designBytes?: number | undefined
}

/** Eine `DESIGN.md` im Projekt, die noch kein Designsystem ist („nicht eingerichtet“, D13). */
export interface UnsetDesignFile {
  /** Relativ zum Projekt. */
  path: string
  /** Der Name aus dem Frontmatter, wenn er sich liest. */
  name?: string | undefined
}

export interface DesignSystemsSnapshot {
  /** Zählt je Fenster hoch; ein größerer Wert ist neuer. */
  revision: number
  /** Der Standard (D3); `null`, solange keiner gesetzt ist. */
  default: string | null
  /** Der gelesene Stand von `design-systems.json`, gegen den „Als Standard setzen“ prüft; `null`, wenn sie fehlt. */
  settingsVersion: string | null
  /** Warum `design-systems.json` sich nicht liest. */
  settingsProblem?: DesignSettingsReason | undefined
  /** Nach ID sortiert; die Oberfläche ordnet (D31). */
  systems: DesignSystemEntry[]
  unset: UnsetDesignFile[]
  /**
   * „Tokens warten“ (design-systems/08, D23): die IDs der verknüpften
   * Prototypen, deren Token-Block nicht den gültigen Tokens gleicht, weil ihre
   * Session nicht *frei* ist oder das Schreiben abgelehnt wurde.
   */
  tokensWaiting: string[]
}

export const emptyDesignSystems = (revision = 0): DesignSystemsSnapshot => ({
  revision,
  default: null,
  settingsVersion: null,
  systems: [],
  unset: [],
  tokensWaiting: []
})
