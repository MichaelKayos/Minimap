/**
 * Kennzahlen aus einer Datei, dem Transkript einer Session oder eines ihrer
 * Subagenten (kosten/12): Werkzeugaufrufe und ihre Fehler, geänderte Dateien,
 * Prompts, Turns, Verdichtungen, Skills, Pull Requests, Worktree und was
 * `cost-state` dazu meldet. Reine Daten wie `FileUsage`, damit das Kostenbuch
 * (kosten/05) sie speichern und weiterlesen kann. Gelesen werden nur Namen,
 * Zahlen, `file_path` und Links zu Pull Requests, nie Prompts, Befehle,
 * Werkzeug-Eingaben sonst oder Ergebnisse.
 */
import * as v from 'valibot'
import { orUndefined } from '../util/lenient'
import { parseLine } from './transcript-lines'
import { UNKNOWN } from './usage-sums'

/** Zahl je Name, etwa je Werkzeug, Skill oder Auslöser einer Verdichtung. */
export type Counts = Record<string, number>

/** Ein verknüpfter Pull Request aus einer Zeile `pr-link`. */
export interface PrLink {
  number: number
  url: string
  /** `prRepository`, etwa `owner/name`. */
  repository?: string
}

/** Was `cost-state` zu Zeilen und Zeiten meldet; ein Feld fehlt, wenn die Zeile es nicht hat. Dauern in ms. */
export interface ReportedMetrics {
  linesAdded?: number
  linesRemoved?: number
  /** `totalToolDuration`. */
  toolMs?: number
  /** `totalAPIDurationWithoutRetries`. */
  apiMsWithoutRetries?: number
}

/** Ein Werkzeugaufruf, dessen Ergebnis noch aussteht. */
interface PendingTool {
  name: string
  /** `file_path` eines Werkzeugs, das Dateien ändert; zählt erst, wenn das Ergebnis kein Fehler ist. */
  path?: string
}

export interface FileMetrics {
  /** Werkzeugaufrufe je Name, jeder Aufruf einmal; MCP-Werkzeuge als `mcp__<Server>__<Werkzeug>`. */
  tools: Counts
  /** Fehlgeschlagene Aufrufe (`is_error`) je Name, `UNKNOWN` ohne bekannten Aufruf. */
  failedTools: Counts
  /** Die absoluten Pfade erfolgreicher Änderungen durch Edit, Write, MultiEdit und NotebookEdit, jeder einmal. Nur lokal. */
  changedPaths: string[]
  prompts: number
  /** Zeilen `system` mit `turn_duration`. */
  turns: number
  /** Summe ihrer `durationMs`. */
  turnMs: number
  /** Verdichtungen (`compact_boundary`) je `trigger`, etwa `auto` und `manual`. */
  compactions: Counts
  /** Aufrufe des Werkzeugs `Skill` je Name des Skills. */
  skills: Counts
  /** Jeder Pull Request einmal, nach URL. */
  prs: PrLink[]
  /** Die Session lief zeitweise in einem Worktree (`worktree-state` mit `worktreeSession`). */
  worktree: boolean
  /** `worktreeSession.worktreePath`, jeder einmal: Wurzeln für geänderte Pfade, auch wenn der Worktree weg ist. */
  worktreePaths: string[]
  /** Aus der letzten `cost-state`. */
  reported?: ReportedMetrics
  /** Aufrufe ohne Ergebnis nach `tool_use`-ID; ein Ergebnis nimmt seinen Aufruf heraus. */
  pending: Record<string, PendingTool>
  /**
   * Die zuletzt gelesene Antwort und ihre schon gezählten `tool_use`-IDs: Die
   * Zeilen einer Antwort stehen hintereinander und können Blöcke wiederholen.
   */
  current?: { messageId: string; toolUseIds: string[] }
}

export function emptyMetrics(): FileMetrics {
  return {
    tools: {},
    failedTools: {},
    changedPaths: [],
    prompts: 0,
    turns: 0,
    turnMs: 0,
    compactions: {},
    skills: {},
    prs: [],
    worktree: false,
    worktreePaths: [],
    pending: {}
  }
}

/** Zählt `count` unter `name` zu `counts`. */
export function addCount(counts: Counts, name: string, count = 1): void {
  counts[name] = (counts[name] ?? 0) + count
}

/** Alle Zahlen zusammen. */
export function mergeCounts(...all: Counts[]): Counts {
  const merged: Counts = {}
  for (const counts of all) for (const [name, count] of Object.entries(counts)) addCount(merged, name, count)
  return merged
}

/** Die Summe aller Zahlen, etwa alle Werkzeugaufrufe. */
export function countsTotal(counts: Counts): number {
  return Object.values(counts).reduce((sum, count) => sum + count, 0)
}

/** Der Server eines MCP-Werkzeugs (`mcp__<Server>__<Werkzeug>`), sonst `undefined`. */
export function mcpServerOf(tool: string): string | undefined {
  const [prefix, server, ...rest] = tool.split('__')
  return prefix === 'mcp' && server && rest.length ? server : undefined
}

/** Was `agent-<ID>.meta.json` über einen Subagenten sagt. */
export interface SubagentMeta {
  /** `agentType`, sonst `UNKNOWN`. */
  agentType: string
  /** Der Worktree, in dem der Subagent lief. */
  worktreePath?: string
}

const metaSchema = v.object({ agentType: orUndefined(v.string()), worktreePath: orUndefined(v.string()) })

/** Liest `agent-<ID>.meta.json`; `undefined`, wenn der Text (noch) kein Objekt ist. */
export function subagentMetaOf(text: string): SubagentMeta | undefined {
  const json = parseLine(text)
  if (!json) return undefined
  const read = v.safeParse(metaSchema, json)
  if (!read.success) return undefined
  const { agentType, worktreePath } = read.output
  return { agentType: agentType || UNKNOWN, ...(worktreePath ? { worktreePath } : {}) }
}
