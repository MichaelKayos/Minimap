/**
 * Naht „Werkzeuge der eigenen Schleife“ (ollama-integration/05, /06, ADR 0029): was die Schleife eines lokalen
 * Modells über ihre Werkzeuge weiß. Umgesetzt in `src/main/local-agent/` (`createToolRegistry`); der Adapter
 * `adapters/ollama/` ruft nur diese Typen. Nur Typen, ohne Dateisystem.
 */
import type { AbsolutePath, EntryPath, SessionId } from '../../shared/brands'
import type { ExtensionToolAnswer, ExtensionToolName } from '../../shared/extension-tools/tools'
import type { Refused } from '../../shared/file-problem'
import type { McpFileImage } from '../../shared/mcp/tool-content'
import type { PromptTextOf } from '../../shared/prompts/text-of'
import type { ToolApproval, ToolReason, ToolSource } from '../../shared/local-agent/tools'
import type { StudioRefusal } from '../../shared/studio/studio-refusal'
import type { MailToolAction, NativeReply } from './native-agent-provider'

/**
 * Was ein Werkzeug ans Modell zurückgibt: Text, oder ein Grund. `failed`: Das Werkzeug lief und meldet einen Fehler
 * als Text (wie `isError` bei MCP), etwa `refused: no-folder` aus dem Werkzeugsatz „extensions“. `images`: Bilder aus
 * `view_image`, nur bei den Ordnerwerkzeugen eines Agenten-Turns.
 */
export type ToolResult = { text: string; failed?: true; images?: readonly McpFileImage[] } | Refused<ToolReason>

/** Was die Freigabe zeigt: die Datei und ihr Diff (G14, Clickdummy: Diff offen im Chat). */
export interface ChangePreview {
  entry: EntryPath
  diff: string
}

/**
 * Ein Aufruf nach dem Prüfen:
 * - `result`: fertig, ohne Freigabe (lesende Werkzeuge, oder ein Grund vor jeder Änderung).
 * - `approval`: wartet auf die Freigabe. `preview` zeigt, was geschieht (bei MCP-Werkzeugen ohne Diff
 *   `undefined`); `apply` führt den Aufruf erst dann aus und prüft dabei, dass die Datei noch den Stand der
 *   Vorschau hat (`changed`). Abgelehnt ruft die Schleife `apply` nie. `serverEntry`: bei einem fremden
 *   MCP-Werkzeug der Fingerabdruck seines Servereintrags; an ihm hängt eine Erlaubnis für die Session (G35).
 */
export type ToolStep =
  | { kind: 'result'; result: ToolResult }
  | { kind: 'approval'; preview: ChangePreview | undefined; serverEntry?: string; apply(): Promise<ToolResult> }

/** Wogegen ein Aufruf läuft: der Arbeitsordner der Session (Umgebung oder Worktree), aufgelöst; und ein Abbruch. */
export interface ToolContext {
  folder: AbsolutePath
  /** Derselbe Ordner, wie ihn der Auftrag nennt, wenn er hinter einem Verweis liegt; volle Pfade gelten in beiden. */
  alias?: AbsolutePath | undefined
  signal?: AbortSignal | undefined
  /** So viele Zeichen darf das Ergebnis haben; ein lokales Modell hat nur ein kleines Fenster (agent-inbox/61). */
  maxChars?: number | undefined
  /** Die Kennung des Aufrufs beim Modell; die Mail-Werkzeuge erkennen damit eine Wiederholung. */
  callId?: string | undefined
  /** Die Prompttexte für Hinweise im Ergebnis (cli-aufrufe/42), in der Sprache des Laufs; ohne die englischen Vorgaben. */
  text?: PromptTextOf | undefined
}

/** Was die Schleife über ein Werkzeug weiß und dem Modell anbietet. */
export interface ToolListing {
  name: string
  description: string
  /** Das Eingabe-Schema als JSON Schema, für die Werkzeugliste an das Modell. */
  inputSchema: object
  source: ToolSource
  approval: ToolApproval
  /** Es ändert Dateien; ohne Angabe liest es nur. */
  writes?: true | undefined
}

export interface ToolRegistry {
  /** Die Werkzeuge in der Folge des Anmeldens. */
  list(): ToolListing[]
  /** Prüft Namen und Eingabe und ruft das Werkzeug; nie eine Ausnahme. */
  call(name: string, input: unknown, context: ToolContext): Promise<ToolStep>
}

/**
 * Ein Lauf, für den die Schleife ihr Register baut (ollama-integration/10): Arbeitsordner und Session, dazu die
 * Mail-Werkzeuge der Session über `bindMail`, wenn ein Handler gebunden ist. Was die Session darf, bestimmt, welche
 * Werkzeuge Minimaps eigener Quellen das Register anbietet (G28).
 */
export interface ToolRun {
  folder: AbsolutePath
  sessionId: SessionId
  /** Das Profil „nur lesen“: Es darf nichts freigeben, also bietet keine Quelle mit Pflicht zur Freigabe an (G28). */
  readOnly?: boolean | undefined
  mail?: ((callId: string, action: MailToolAction) => Promise<NativeReply<string>>) | undefined
}

/**
 * Der Werkzeugsatz „extensions“ im Prozess (G12): dieselben Werkzeuge wie am MCP-Endpunkt, für die eine Erweiterung
 * der Umgebung, in der `folder` liegt. Nur, wenn ihr Ordner im Arbeitsordner der Session liegt (G28); sonst
 * `not-granted`. Wirft nie.
 */
export interface ExtensionToolCalls {
  available(folder: AbsolutePath): Promise<boolean>
  call(folder: AbsolutePath, tool: ExtensionToolName, input: unknown): Promise<ExtensionToolAnswer>
}

/**
 * Das Studio-Werkzeug `report_result` im Prozess (G12): nur für eine Session mit Grant des Studios aus diesem Lauf
 * der App, mit denselben Prüfungen wie am Gateway. Wirft nie.
 */
export interface StudioToolCalls {
  granted(session: SessionId): boolean
  report(session: SessionId, input: unknown): Promise<{ ok: true; result?: unknown } | { reason: StudioRefusal }>
}

/** Minimaps eigene Quellen der Schleife; eine fehlende bietet keine Werkzeuge an. */
export interface LocalToolSources {
  extensions?: ExtensionToolCalls | undefined
  studio?: StudioToolCalls | undefined
}

/**
 * Die Ordner aus `core.hooksPath`, relativ zum Arbeitsordner und mit `/`, wie genannt und am Ziel eines Verweises; leer
 * ohne eigenen Ordner darin.
 */
export type HooksFolders = (folder: AbsolutePath) => Promise<string[]>

/**
 * Was ein Agenten-Turn der eigenen Schleife an Werkzeugen braucht (agent-inbox/61); `handle`: der Beleg der Inbox in V2.
 * `signal` bricht auch den Start ab.
 */
interface TurnToolRun {
  folder: AbsolutePath
  writes: boolean
  handle?: string | undefined
  signal: AbortSignal
}

/** Die Werkzeuge eines Turns; `close` beendet, was dafür läuft. Ohne Rückfrage: Ein Werkzeug wirkt gleich oder gar nicht. */
interface TurnTools {
  registry: ToolRegistry
  close(): Promise<void>
}

/** Baut die Werkzeuge je Turn; `invalid-input` ohne das Programm der Inbox, `failed`, wenn es nicht antwortet. */
export type TurnToolSource = (run: TurnToolRun) => Promise<TurnTools | Refused<'invalid-input' | 'failed' | 'aborted'>>
