/**
 * Die Einrichtung eines Ordners (setup-onboarding/01): Minimap legt auf Wunsch die
 * Agenten-Datei, `GLOSSARY.md`, die Anleitungen unter `docs/agents/`, den
 * Ticket-Ordner, `.minimap/workflow.json` und die Startvorlagen für Sessions
 * an, nie über Vorhandenes. Zuletzt entsteht `.minimap/setup.json`; ist sie
 * da, gilt der Ordner als eingerichtet. Pfade sind relativ zum Ordner, mit `/`.
 */
import { childEntry, ROOT_ENTRY } from '../brands'
import type { FileReason } from '../file-problem'
import type { Language } from '../i18n'
// Direkt aus install, nicht aus dem Index: tests/web/ liest dieses Modell, und der Index zöge DOM-Typen in dessen Typprüfung.
import type { SkillWriteReason } from '../workflows/skill/install'

/** Das Kennzeichen der Einrichtung im Ordner. */
export const SETUP_PATH = childEntry(ROOT_ENTRY, '.minimap', 'setup.json')

/** Die Fassung des Formats von `.minimap/setup.json`. */
export const SETUP_VERSION = 1

/** Der vorbelegte Ticket-Ordner. */
export const DEFAULT_TICKET_ROOT = '.scratch'

/** Die eingebauten Vorlagen für Inhalte. */
export const setupTemplateIds = [
  'agents',
  'agents-section',
  'claude-import',
  'glossary',
  'issue-tracker',
  'triage-labels',
  'domain',
  'adr-readme',
  'feature-spec',
  'feature-ticket',
  'init-session'
] as const
export type SetupTemplateId = (typeof setupTemplateIds)[number]

/** Woher der Inhalt kam: eingebaut oder eine Benutzervorlage im Benutzerdatenordner. */
export type SetupSource = 'builtin' | 'user'

/** `file`: angelegt. `section`: Abschnitt eingefügt. `skipped`: war da, unberührt. */
export type SetupMode = 'file' | 'section' | 'skipped'

export interface SetupFileEntry {
  template: SetupTemplateId
  templateVersion: number
  source: SetupSource
  mode: SetupMode
  /** SHA-256 des Geschriebenen (bei `section` nur des Abschnitts), als `sha256:<hex>`. Fehlt bei `skipped`. */
  hash?: string
}

/** Der Inhalt von `.minimap/setup.json`. */
export interface SetupRecord {
  version: number
  /** App-Version der letzten Einrichtung. */
  minimap: string
  /** Sprache der erzeugten Dateien. */
  language: Language
  /** Die Datei mit dem Minimap-Abschnitt. */
  agentFile: 'AGENTS.md' | 'CLAUDE.md'
  files: Record<string, SetupFileEntry>
}

/**
 * Was die Einrichtung mit einem Eintrag tut:
 * - `create`: legt die Datei oder den Ordner an.
 * - `section`: ergänzt die vorhandene Datei um den Minimap-Abschnitt.
 * - `skip`: lässt Vorhandenes unverändert.
 * - `done`: schon von einem früheren, abgebrochenen Lauf angelegt (gleicher Inhalt).
 */
export type SetupAction = 'create' | 'section' | 'skip' | 'done'

/**
 * Welche Art Eintrag: eine Inhaltsdatei, der Ticket-Ordner, die Workflow-Konfiguration, eine Startvorlage,
 * `setup.json` oder ein Ordner des Standard-Skills `minimap-tickets` (setup-onboarding/07, nur mit Haken).
 */
type SetupItemKind = 'content' | 'folder' | 'workflow' | 'template' | 'record' | 'skill'

export interface SetupPlanItem {
  path: string
  kind: SetupItemKind
  action: SetupAction
  /** Bei Inhaltsdateien: aus welcher Vorlage. */
  template?: SetupTemplateId
  source?: SetupSource
}

/** Warum der Ticket-Ordner nicht taugt; wie beim Basisordner des Boards. */
export type SetupRootProblem = 'invalid' | 'outside' | 'unsupported' | 'not-folder' | 'unreadable'

export type SetupPlan =
  | { kind: 'ready'; root: string; rootLocked: boolean; agentFile: SetupRecord['agentFile']; items: SetupPlanItem[] }
  /** Der Ordner ist schon eingerichtet (es gibt `.minimap/setup.json`). */
  | { kind: 'configured'; newer: boolean }
  | { kind: 'invalid'; problem: SetupRootProblem }

/** Warum ein Schritt scheiterte: Verweis nach draußen, inzwischen geändert, inzwischen angelegt, sonst ein Fehler des Systems. */
export type SetupFailure = 'outside' | 'changed' | 'exists' | 'error'

export type SetupResult =
  | {
      kind: 'done'
      created: string[]
      /** Die erste Nachricht der Einrichtungs-Session (Vorlage `init-session`, Platzhalter eingesetzt). */ initPrompt: string
      /** Das Ticket „Einrichtung prüfen“, wenn es zu dieser Einrichtung gehört; die Einrichtungs-Session hängt daran. */ ticket?:
        | string
        | undefined
    }
  | { kind: 'configured'; newer: boolean }
  | { kind: 'invalid'; problem: SetupRootProblem }
  /**
   * Ein Schritt schlug fehl. `created`: was schon angelegt ist. Es gibt keine
   * `setup.json`. Bei `error` entweder `fileReason`, der Grund des Datei-Ports,
   * oder `skill`, der Grund der Skill-Ordner (setup-onboarding/07; beide
   * übersetzt die Oberfläche), oder `message`, der Text eines unerwarteten
   * Fehlers (steht auch im Protokoll).
   */
  | {
      kind: 'failed'
      path: string
      reason: SetupFailure
      fileReason?: FileReason | undefined
      skill?: SkillWriteReason | undefined
      message?: string | undefined
      created: string[]
    }

/** Für den Hinweis: Ist der Ordner eingerichtet, und hat der Nutzer den Hinweis für ihn ausgeblendet? */
export interface SetupStatus {
  configured: boolean
  hintDismissed: boolean
  /** Wurde der Dialog für den Ordner schon einmal von selbst geöffnet (setup-onboarding/02)? */
  offered: boolean
}

/** Die Kennzeichen des Minimap-Abschnitts in einer vorhandenen Agenten-Datei. */
export const SECTION_START = '<!-- minimap:start -->'
export const SECTION_END = '<!-- minimap:end -->'
