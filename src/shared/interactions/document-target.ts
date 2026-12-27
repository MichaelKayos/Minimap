/**
 * Das Ziel einer geprüften Übernahme in ein Projektdokument (agent-driven-interactions/38, Q45, sicherheit.md „Bei
 * einer Übernahme in die Projektdateien prüft die App Quelle, Ziel und Diff erneut“): Art und Pfad relativ zum
 * Arbeitsordner, bei einer Konfiguration dazu die Stelle im JSON. Die Art legt fest, welche Dateien sie meint und wie
 * die App dort schreibt:
 *
 * - `spec` (Feature-Spezifikation, Ticket 16), `decision_log` (Entscheidungsprotokoll): eine Markdown-Datei.
 * - `ticket`: ein Ticket unter `issues/` mit Nummer (`docs/agents/issue-tracker.md`); der Abschnitt kommt ans Ende.
 * - `adr`: eine Markdown-Datei in einem Ordner `adr/` (`docs/adr/` aus `docs/agents/domain.md`).
 * - `config`: eine JSON-Datei; die App setzt genau ein Mitglied (`pointer`), alles andere bleibt.
 *
 * Gesperrt sind bei jeder Art Konfiguration und Anweisungen der Agenten (`.mcp.json`, `.claude/`, `CLAUDE.md` …,
 * ADR 0028), das Git-Verzeichnis und `node_modules` (`lockedTarget`): Diese Ziele weist die Übernahme ab (`unauthorized`), auch wenn ein Agent sie
 * nennt. Rein, ohne Dateisystem; ob der Pfad im Arbeitsordner bleibt, prüft zusätzlich der Datei-Port.
 */
import * as v from 'valibot'
import { projectPath } from './quick/compose-data'

export const DOCUMENT_KINDS = ['spec', 'ticket', 'adr', 'config', 'decision_log'] as const
export type DocumentKind = (typeof DOCUMENT_KINDS)[number]

/** Ein Ticket liegt unter `issues/` und beginnt mit seiner Nummer. */
const TICKET_FILE = /(?:^|\/)issues\/\d{2,}-[^/]+\.md$/
/** Eine Architekturentscheidung liegt in einem Ordner `adr/`. */
const ADR_FILE = /(?:^|\/)adr\/[^/]+\.md$/

const KIND_PATHS: Readonly<Record<DocumentKind, (path: string) => boolean>> = {
  spec: (path) => path.endsWith('.md'),
  decision_log: (path) => path.endsWith('.md'),
  ticket: (path) => TICKET_FILE.test(path),
  adr: (path) => ADR_FILE.test(path),
  config: (path) => path.endsWith('.json')
}

/**
 * Namen, unter denen die App nie schreibt, in jeder Tiefe und ohne Rücksicht auf Groß- und Kleinschreibung: die
 * Konfiguration der Agenten (ADR 0028: `.mcp.json`, `.claude/`, `.codex/`, `.gemini/`), ihre Anweisungsdateien
 * (`CLAUDE.md`, `AGENTS.md`, `GEMINI.md`: Was dort steht, liest jede spätere Session), Git und Abhängigkeiten;
 * dazu `ENVIRONMENT.md` und die Konfiguration und Anweisungen anderer Agenten und Editoren.
 */
const LOCKED_FOLDERS = new Set([
  '.claude',
  '.codex',
  '.gemini',
  '.git',
  'node_modules',
  // Agenten und Editoren anderer Anbieter: Cursor, VS Code (Copilot), OpenCode, Windsurf, Amazon Q, Kiro, Roo,
  // Continue, Junie.
  '.cursor',
  '.vscode',
  '.opencode',
  '.windsurf',
  '.amazonq',
  '.kiro',
  '.roo',
  '.continue',
  '.junie'
])
const LOCKED_FILES = new Set([
  '.mcp.json',
  'claude.md',
  'claude.local.md',
  'agents.md',
  'gemini.md',
  // Beschreibung und Konfiguration der Umgebung (ADR 0038): Jede Session liest sie.
  'environment.md',
  'opencode.json',
  'opencode.jsonc',
  '.cursorrules',
  '.windsurfrules',
  '.clinerules',
  '.aider.conf.yml'
])
/** Unter `.github/` nur, was Copilot liest: seine Anweisungen und Prompts; Workflows und Vorlagen bleiben frei. */
const LOCKED_GITHUB_FILES = new Set(['copilot-instructions.md'])
const LOCKED_GITHUB_FOLDERS = new Set(['instructions', 'prompts', 'chatmodes', 'agents'])
/**
 * Unter `.minimap/` nur, was allein der Kern schreibt (wie `CORE_FOLDERS` in `extension-api/guards.ts`): die
 * Erweiterungen des Ordners (ihr Inhalt trägt den Hash der Vertrauensfrage) und ihre Einstellungen. Die übrige
 * Konfiguration dort (etwa `.minimap/workflow.json`) bleibt ein Ziel der Art `config`.
 */
const LOCKED_MINIMAP_FOLDERS = new Set(['extensions', 'extension-settings'])

/**
 * Ein Name, wie Windows ihn auflöst: ohne Punkte und Leerzeichen am Ende (`.claude.` ist `.claude`). Ein Kurzname
 * (`CLAUDE~1`) könnte auf einen gesperrten Ordner zeigen und gilt selbst als gesperrt.
 */
const resolvedName = (segment: string): string => segment.toLowerCase().replace(/[. ]+$/, '')
const shortName = (segment: string): boolean => /~\d/.test(segment)

/** Ein gesperrtes Ziel: Konfiguration und Anweisungen der Agenten, Git oder Abhängigkeiten. */
export function lockedTarget(path: string): boolean {
  const segments = path.split('/')
  const name = resolvedName(segments.at(-1) ?? '')
  return (
    LOCKED_FILES.has(name) ||
    segments.some(shortName) ||
    segments.slice(0, -1).some((segment) => LOCKED_FOLDERS.has(resolvedName(segment))) ||
    nestedTarget(segments.map(resolvedName))
  )
}

/** Ein Ziel unter `.github/`, das Copilot als Anweisung liest, oder unter `.minimap/`, das nur der Kern schreibt. */
function nestedTarget(names: readonly string[]): boolean {
  return names.some((name, index) => {
    const next = names[index + 1]
    if (next === undefined) return false
    const last = index + 1 === names.length - 1
    if (name === '.minimap') return !last && LOCKED_MINIMAP_FOLDERS.has(next)
    if (name !== '.github') return false
    return last ? LOCKED_GITHUB_FILES.has(next) : LOCKED_GITHUB_FOLDERS.has(next)
  })
}

/** Passt der Pfad zur Art? Die Endung zählt ohne Rücksicht auf Groß- und Kleinschreibung. */
export const fitsDocument = (kind: DocumentKind, path: string): boolean => KIND_PATHS[kind](path.toLowerCase())

/** Höchstens so viele Namen hat die Stelle in einer Konfiguration. */
const MAX_POINTER_DEPTH = 8

/** Ein Name, den jedes Objekt schon erbt, taugt nicht als Mitglied. */
const plainMember = (name: string): boolean => !(name in Object.prototype) && name !== '__proto__'

/**
 * Die Stelle in einer JSON-Konfiguration als JSON-Pointer aus einfachen Namen (`/notifications/digest`): 1 bis 8
 * Namen aus Buchstaben, Ziffern, `_`, `-` und `.`, ohne Escapes.
 */
const configPointerSchema = v.pipe(
  v.string(),
  v.maxLength(400),
  v.regex(/^(?:\/[A-Za-z0-9_.-]+)+$/),
  v.check((pointer) => pointer.split('/').length - 1 <= MAX_POINTER_DEPTH),
  v.check((pointer) => pointer.split('/').slice(1).every(plainMember))
)

/** Die Namen der Stelle, ohne den führenden leeren. */
export const pointerNames = (pointer: string): string[] => pointer.split('/').slice(1)

/** Das Ziel, wie ein Inhalt es nennt; ohne Art die Feature-Spezifikation (Ticket 16). */
export const documentTargetSchema = v.pipe(
  v.strictObject({
    kind: v.exactOptional(v.picklist(DOCUMENT_KINDS)),
    path: projectPath,
    pointer: v.exactOptional(configPointerSchema)
  }),
  v.forward(
    v.check((target) => fitsDocument(target.kind ?? 'spec', target.path)),
    ['path']
  ),
  v.forward(
    v.check((target) => !lockedTarget(target.path)),
    ['path']
  ),
  v.forward(
    v.check((target) => (target.kind === 'config') === (target.pointer !== undefined)),
    ['pointer']
  )
)

export type DocumentTarget = v.InferOutput<typeof documentTargetSchema>

export const kindOf = (target: Pick<DocumentTarget, 'kind'>): DocumentKind => target.kind ?? 'spec'
