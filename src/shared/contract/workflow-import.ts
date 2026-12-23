/**
 * Vertrag für „Anforderungen importieren“ (workflow-board/60, Spec
 * `.scratch/workflow-board/specs/anforderungen-importieren.md`). Die Quelle
 * wählt der Nutzer im Ordnerdialog des Systems (`choose`); sie bleibt im
 * Hauptprozess, die Oberfläche bekommt nur ein Token und den Namen des Ordners,
 * nie einen Pfad, und schickt nie einen. Übersicht, Vorschau und Plan rechnet
 * der Hauptprozess (die Oberfläche lädt kein YAML). `run` plant mit Token und
 * Zuordnung neu und schreibt; den Fortschritt meldet `progress` dem Fenster, das
 * `run` rief.
 */
import * as v from 'valibot'
import { boundedImportFieldsSchema, boundedImportMappingSchema, type ImportMapping } from '../workflow/import/mapping'
import type { ImportPreview } from '../workflow/import/preview'
import type { ImportSurvey } from '../workflow/import/survey-model'
import { event, none, nothing, request, schemaOf } from './define'
import { fileProblemFields } from './values'

const token = v.pipe(v.string(), v.minLength(1), v.maxLength(64))
const fields = boundedImportFieldsSchema

/** Die Zuordnung mit Grenzen und ohne Umformung, wie in den Einstellungen; `planImport` prüft noch einmal. */
const mapping = schemaOf<ImportMapping>()(boundedImportMappingSchema)

const counted = v.object({ value: v.string(), count: v.number() })
const survey = schemaOf<ImportSurvey>()(
  v.object({
    fields,
    files: v.number(),
    withoutType: v.number(),
    types: v.array(v.object({ value: v.string(), count: v.number(), statuses: v.array(counted) }))
  })
)

const paths = v.array(v.string())
const preview = schemaOf<ImportPreview>()(
  v.object({
    epics: v.object({ fresh: v.number(), reused: v.number() }),
    features: v.number(),
    tickets: v.number(),
    counts: v.object({
      epic: v.number(),
      feature: v.number(),
      ticket: v.number(),
      'without-feature': v.number(),
      'parent-not-found': v.number(),
      'duplicate-name': v.number(),
      skipped: v.number(),
      'invalid-frontmatter': v.number(),
      'already-imported': v.number()
    }),
    lists: v.object({
      'without-feature': paths,
      'parent-not-found': paths,
      'duplicate-name': paths,
      skipped: paths,
      'invalid-frontmatter': paths,
      'already-imported': paths
    })
  })
)

/** Warum eine Datei der Quelle nicht gelesen wurde (`MarkdownSource`): zu groß, kein Text, ein Verweis, nicht lesbar. */
export const IMPORT_SKIP_REASONS = ['too-large', 'not-text', 'link', 'failed'] as const

/**
 * Warum keine Quelle zustande kam: abgebrochen, der Ordner fehlt oder ist
 * keiner, zu viele oder zu große Dateien, keine Markdown-Datei, mehr Typ- oder
 * Statuswerte, als eine Zuordnung nimmt (`too-many-values`), der Basisordner
 * liegt in der Quelle oder sie in ihm (`overlaps`: sonst schriebe der Import in
 * die Quelle), das Fenster zeigt keinen Ordner (`no-environment`), sonst `failed`.
 */
export const IMPORT_CHOOSE_REASONS = [
  'cancelled',
  'missing',
  'not-a-folder',
  'too-many',
  'too-large',
  'no-files',
  'too-many-values',
  'overlaps',
  'no-environment',
  'failed'
] as const

/** Warum `survey` nicht neu zählte: Token unbekannt, der Planer scheiterte, zu viele Werte. */
export const IMPORT_SURVEY_REASONS = ['unknown-token', 'failed', 'too-many-values'] as const

/**
 * Warum kein Plan zustande kam: Das Token ist unbekannt (abgelaufen, anderer
 * Ordner im Fenster), die Zuordnung taugt nicht, der Planer scheiterte
 * (`failed`), oder der Bestand im Basisordner ist zu groß (`too-many-existing`)
 * bzw. nicht ganz lesbar (`existing-unreadable`): Ohne ihn vollständig legte ein
 * Import doppelt an.
 */
export const IMPORT_PLAN_REASONS = [
  'unknown-token',
  'invalid-mapping',
  'no-files',
  'failed',
  'too-many-existing',
  'existing-unreadable'
] as const

/**
 * Warum `run` nicht schrieb: wie beim Plan, dazu `busy` (in diese Umgebung
 * schreibt schon ein Import, auch aus einem anderen Fenster) und `overlaps`
 * (Basisordner und Quelle überschneiden sich inzwischen; ließ sich eine Seite
 * nicht auflösen: `failed`).
 */
export const IMPORT_RUN_REASONS = [...IMPORT_PLAN_REASONS, 'busy', 'overlaps'] as const

export const workflowImport = {
  /**
   * Öffnet den Ordnerdialog und liest die gewählte Quelle: Token, Name des
   * Ordners, Zahl der Dateien, nicht lesbare Dateien mit Grund, Übersicht und
   * Vorbelegung der Zuordnung. Eine neue Wahl ersetzt die vorige des Fensters.
   */
  choose: request('workflow-import.choose', {
    in: none,
    out: v.union([
      v.object({
        token,
        name: v.string(),
        files: v.number(),
        skipped: v.array(v.object({ path: v.string(), reason: v.picklist(IMPORT_SKIP_REASONS) })),
        survey,
        mapping
      }),
      v.object({ reason: v.picklist(IMPORT_CHOOSE_REASONS) })
    ]),
    reads: true
  }),
  /** Zählt Typen und Status neu, wenn der Nutzer andere Felder wählt; mit Vorbelegung dazu. */
  survey: request('workflow-import.survey', {
    in: v.object({ token, fields }),
    out: v.union([v.object({ survey, mapping }), v.object({ reason: v.picklist(IMPORT_SURVEY_REASONS) })]),
    reads: true
  }),
  /** Rechnet den Plan ohne zu schreiben und gibt seine Zahlen und die ersten Pfade je Liste. */
  preview: request('workflow-import.preview', {
    in: v.object({ token, mapping }),
    out: v.union([preview, v.object({ reason: v.picklist(IMPORT_PLAN_REASONS) })]),
    reads: true
  }),
  /**
   * Plant neu und schreibt: neue Epics, Features und Tickets, nur neue Dateien
   * (Gründe `IMPORT_RUN_REASONS`).
   */
  run: request('workflow-import.run', {
    in: v.object({ token, mapping }),
    out: v.union([
      v.object({
        epics: v.array(v.string()),
        created: v.array(v.string()),
        failed: v.array(
          v.union([v.object(fileProblemFields), v.object({ reason: v.literal('too-many-epics'), entry: v.string() })])
        )
      }),
      v.object({ reason: v.picklist(IMPORT_RUN_REASONS) })
    ])
  }),
  /**
   * Gibt die Quelle zum Token frei: Ihre Texte liegen nicht länger im
   * Hauptprozess. Der Dialog ruft das beim Schließen; ein fremdes Token ändert nichts.
   */
  release: request('workflow-import.release', { in: v.object({ token }), out: nothing }),
  /** Fortschritt eines Laufs: `done` von `total` Dateien (`spec.md` und Tickets) erledigt. */
  progress: event('workflow-import.progress', v.object({ token: v.string(), done: v.number(), total: v.number() }), {
    role: 'stream'
  })
}
