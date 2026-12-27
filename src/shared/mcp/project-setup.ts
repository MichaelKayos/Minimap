/**
 * Die Einrichtung im Projekt (mcp-server/08, Spec Q11 bis Q13, Q18, Q23; ADR 0028): Minimap schreibt in eine
 * Projektdatei eines Agenten nur seine eigenen Einträge `minimap-extensions` und `minimap-inbox`, nur auf Klick, nach
 * einem Diff. Hier stehen die Dateien, die Zustände der Einträge als geschlossene Menge, die Gründe und die Formen, die
 * Hauptprozess und Oberfläche teilen. Rechnen und Schreiben stehen in `src/main/mcp-endpoint/project/`.
 */
import type { Refused } from '../file-problem'
import type { DiffView } from '../git/diff-lines'
import type { McpServerName } from './endpoint'

/**
 * Die Projektdateien, in die Minimap einrichtet, in der Reihenfolge der Anzeige; je Datei ein Format im Hauptprozess:
 * `.mcp.json` für Claude Code (08), `.codex/config.toml` für Codex (10), `.gemini/settings.json` für Gemini CLI (11).
 */
export const PROJECT_AGENT_FILES = ['.mcp.json', '.codex/config.toml', '.gemini/settings.json'] as const
export type ProjectAgentFile = (typeof PROJECT_AGENT_FILES)[number]

/**
 * Die Server mit einem Eintrag im Projekt (Q2, Q13), in der Reihenfolge der Anzeige. Eine eigene Liste neben
 * `MCP_SERVER_NAMES`: `minimap` (Agenten-API) geht über den Endpunkt hinaus, kommt aber erst mit agenten-zugriff/12 in
 * die Projektdateien (ADR 0028, geschlossene Liste der eigenen Namen).
 */
export const PROJECT_SERVERS = ['extensions', 'inbox'] as const satisfies readonly McpServerName[]
export type ProjectServerName = (typeof PROJECT_SERVERS)[number]

/** Der Name des eigenen Eintrags eines Servers in einer Projektdatei (Q13). */
export const projectEntryName = (server: ProjectServerName): string => `minimap-${server}`

/**
 * Zustand eines eigenen Eintrags (Q13): `missing` *nicht eingerichtet* (kein Eintrag mit dem Namen), `configured`
 * *eingerichtet* (gleich dem erzeugten), `modified` *abweichend* (Name da, Inhalt anders).
 */
export const PROJECT_ENTRY_STATES = ['missing', 'configured', 'modified'] as const
export type ProjectEntryState = (typeof PROJECT_ENTRY_STATES)[number]

export type ProjectEntries = Record<ProjectServerName, ProjectEntryState>

/** Der Zustand je Server aus einer Regel. */
export const projectEntries = (stateOf: (server: ProjectServerName) => ProjectEntryState): ProjectEntries => ({
  extensions: stateOf('extensions'),
  inbox: stateOf('inbox')
})

/**
 * Warum Minimap nicht schreibt, als geschlossene Menge:
 * - `folder-not-open`: Das Fenster zeigt keine Umgebung.
 * - `entry-modified`: Ein eigener Eintrag weicht ab, und der Nutzer hat das Ersetzen nicht bestätigt.
 * - `file-invalid`: Die Datei ist kein gültiges Dokument ihres Formats oder lässt sich nicht als Text lesen.
 * - `file-changed`: Die Datei hat nicht mehr den Stand des gezeigten Diffs.
 * - `write-failed`: Das Schreiben ging nicht (Rechte, Platz, gesperrt); die Datei bleibt, wie sie war.
 */
export const PROJECT_SETUP_REASONS = [
  'folder-not-open',
  'entry-modified',
  'file-invalid',
  'file-changed',
  'write-failed'
] as const
export type ProjectSetupReason = (typeof PROJECT_SETUP_REASONS)[number]

/**
 * Der Stand einer Projektdatei: lesbar mit den Zuständen der Einträge und den Diffs von „Einrichten …“ und
 * „Entfernen …“ (`null`, wenn es nichts zu tun gibt), oder ungültig. `version` ist der Stand, gegen den der Diff
 * gerechnet ist (ein Hash aus Inhalt, auch „keine Datei“, und Port); das Schreiben nennt ihn wieder.
 */
export type ProjectFileStatus =
  | {
      file: ProjectAgentFile
      state: 'ready'
      exists: boolean
      version: string
      entries: ProjectEntries
      setUp: DiffView | null
      remove: DiffView | null
    }
  | { file: ProjectAgentFile; state: 'invalid' }

/** Der Abschnitt *Im Projekt* für das Fenster: je Datei ihr Stand, oder kein Ordner offen (Q23). */
export type ProjectSetupStatus = { files: ProjectFileStatus[] } | { reason: 'folder-not-open' }

export type ProjectSetupAction = 'set-up' | 'remove'

/**
 * „Einrichten“ oder „Entfernen“ nach dem Diff: die Datei, der Stand des gezeigten Diffs und, ob der Nutzer das
 * Ersetzen eines abweichenden Eintrags bestätigt hat.
 */
export interface ProjectSetupCommand {
  file: ProjectAgentFile
  action: ProjectSetupAction
  version: string
  replace: boolean
}

export type ProjectSetupResult = { ok: true } | Refused<ProjectSetupReason>
