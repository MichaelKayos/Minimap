/**
 * Die Teile des Lesens für die Kennzahlen (kosten/12). Jeder Teil liest mit
 * eigenem, nachsichtigem Schema nur die Felder, die er zählt; Valibot lässt
 * alle anderen Felder einer Zeile weg. Kopierte Zeilen einer Abzweigung und
 * Antworten anderer Dateien kommen hier nicht an (Regeln aus kosten/02).
 */
import * as v from 'valibot'
import { orUndefined } from '../util/lenient'
import { MARKERS, type Json } from './transcript-lines'
import type { UsageFacts } from './usage-line'
import { addCount, type FileMetrics } from './usage-metrics'
import { UNKNOWN } from './usage-sums'

/** Was ein Teil von einer Zeile bekommt. */
interface MetricLine {
  json: Json
  facts: UsageFacts
}

type MetricPart = (metrics: FileMetrics, line: MetricLine) => void

const text = orUndefined(v.string())
const count = orUndefined(v.pipe(v.number(), v.minValue(0)))
const blocks = orUndefined(v.array(v.unknown()))

/** Werkzeuge, die Dateien ändern; NotebookEdit nennt den Pfad `notebook_path`. */
const EDIT_TOOLS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit'])

const assistantSchema = v.object({ type: v.literal('assistant'), message: v.object({ id: text, content: blocks }) })
const toolUseSchema = v.object({
  type: v.literal('tool_use'),
  id: v.pipe(v.string(), v.nonEmpty()),
  name: v.pipe(v.string(), v.nonEmpty()),
  // Von der Eingabe nur der Pfad und der Name des Skills.
  input: orUndefined(v.object({ file_path: text, notebook_path: text, skill: text }))
})

/** Werkzeugaufrufe je Name und Skills, jeder `tool_use` einer Antwort einmal. */
const toolUsePart: MetricPart = (metrics, { json }) => {
  const line = v.safeParse(assistantSchema, json)
  if (!line.success) return
  const { id: messageId = '', content = [] } = line.output.message
  if (metrics.current?.messageId !== messageId) metrics.current = { messageId, toolUseIds: [] }
  const counted = metrics.current.toolUseIds
  for (const block of content) {
    const use = v.safeParse(toolUseSchema, block)
    if (!use.success || counted.includes(use.output.id)) continue
    const { id, name, input } = use.output
    counted.push(id)
    addCount(metrics.tools, name)
    if (name === 'Skill') addCount(metrics.skills, input?.skill || UNKNOWN)
    const path = EDIT_TOOLS.has(name) ? input?.file_path || input?.notebook_path : undefined
    metrics.pending[id] = path ? { name, path } : { name }
  }
}

const userSchema = v.object({ type: v.literal('user'), message: v.object({ content: orUndefined(v.unknown()) }) })
const toolResultSchema = v.object({
  type: v.literal('tool_result'),
  tool_use_id: v.string(),
  is_error: orUndefined(v.boolean())
})

/** Fehler je Werkzeug, und geänderte Pfade, wenn die Änderung gelang. */
const toolResultPart: MetricPart = (metrics, { json }) => {
  const line = v.safeParse(userSchema, json)
  const content = line.success ? line.output.message.content : undefined
  if (!Array.isArray(content)) return
  for (const block of content) {
    const result = v.safeParse(toolResultSchema, block)
    if (!result.success) continue
    const id = result.output.tool_use_id
    const call = metrics.pending[id]
    delete metrics.pending[id]
    if (result.output.is_error === true) addCount(metrics.failedTools, call?.name ?? UNKNOWN)
    else if (call?.path && !metrics.changedPaths.includes(call.path)) metrics.changedPaths.push(call.path)
  }
}

const promptSchema = v.object({
  type: v.literal('user'),
  isSidechain: orUndefined(v.boolean()),
  isMeta: orUndefined(v.boolean()),
  isCompactSummary: orUndefined(v.boolean()),
  isVisibleInTranscriptOnly: orUndefined(v.boolean()),
  origin: orUndefined(v.object({ kind: text })),
  message: v.object({ content: orUndefined(v.unknown()) })
})

/**
 * Einschübe, die Claude Code als Eingabe einträgt, ohne dass der Nutzer dem
 * Modell etwas schrieb: Ausgaben lokaler Befehle, `!`-Befehle, Meldungen.
 * Ein Befehl mit `/` (`<command-name>`) ist getippt und zählt als Prompt.
 */
const NOT_TYPED = /^<(local-command-[a-z]+|bash-input|bash-stdout|bash-stderr|task-notification|system-reminder)>/

/**
 * Prompts: Eingaben mit Text des Nutzers. Nicht dazu zählen Werkzeug-
 * Ergebnisse, Meta-Zeilen, Zusammenfassungen einer Verdichtung, Zeilen von
 * Subagenten, Meldungen anderer Sessions (`origin.kind` ≠ `human`), Einschübe
 * und die Marke eines Abbruchs. Vom Text wird nur der Anfang geprüft.
 */
const promptPart: MetricPart = (metrics, { json }) => {
  const line = v.safeParse(promptSchema, json)
  if (!line.success) return
  const entry = line.output
  if (entry.isSidechain || entry.isMeta || entry.isCompactSummary || entry.isVisibleInTranscriptOnly) return
  if (entry.origin?.kind !== undefined && entry.origin.kind !== 'human') return
  if (typedTexts(entry.message.content).some(isTyped)) metrics.prompts += 1
}

/** Die Texte einer Eingabe; mit einem Werkzeug-Ergebnis darin keine. */
function typedTexts(content: unknown): string[] {
  if (typeof content === 'string') return [content]
  if (!Array.isArray(content)) return []
  const kinds = content.map((block: unknown) => v.safeParse(blockKindSchema, block))
  if (kinds.some((kind) => kind.success && kind.output.type === 'tool_result')) return []
  return kinds.flatMap((kind) => (kind.success && kind.output.type === 'text' ? [kind.output.text ?? ''] : []))
}

const blockKindSchema = v.object({ type: text, text })

function isTyped(typed: string): boolean {
  const start = typed.trimStart()
  return start !== '' && !NOT_TYPED.test(start) && !MARKERS.test(start.trimEnd())
}

const systemSchema = v.object({
  type: v.literal('system'),
  subtype: text,
  durationMs: count,
  compactMetadata: orUndefined(v.object({ trigger: text }))
})

/** Turns mit ihrer Dauer und Verdichtungen je Auslöser. */
const systemPart: MetricPart = (metrics, { json }) => {
  const line = v.safeParse(systemSchema, json)
  if (!line.success) return
  const { subtype, durationMs, compactMetadata } = line.output
  if (subtype === 'turn_duration') {
    metrics.turns += 1
    metrics.turnMs += durationMs ?? 0
  } else if (subtype === 'compact_boundary') addCount(metrics.compactions, compactMetadata?.trigger || UNKNOWN)
}

const prLinkSchema = v.object({
  type: v.literal('pr-link'),
  prNumber: v.pipe(v.number(), v.integer(), v.minValue(0)),
  prUrl: v.pipe(v.string(), v.nonEmpty()),
  prRepository: text
})

/** Verknüpfte Pull Requests; Claude Code schreibt dieselbe Zeile oft. */
const prLinkPart: MetricPart = (metrics, { json }) => {
  const line = v.safeParse(prLinkSchema, json)
  if (!line.success) return
  const { prNumber, prUrl, prRepository } = line.output
  if (metrics.prs.some((pr) => pr.url === prUrl)) return
  metrics.prs.push({ number: prNumber, url: prUrl, ...(prRepository ? { repository: prRepository } : {}) })
}

const worktreeSchema = v.object({
  type: v.literal('worktree-state'),
  // `null`, wenn die Session den Worktree verlässt.
  worktreeSession: orUndefined(v.object({ worktreePath: text }))
})

/** Ob die Session in einem Worktree lief, und wo. */
const worktreePart: MetricPart = (metrics, { json }) => {
  const line = v.safeParse(worktreeSchema, json)
  const session = line.success ? line.output.worktreeSession : undefined
  if (!session) return
  metrics.worktree = true
  const path = session.worktreePath
  if (path && !metrics.worktreePaths.includes(path)) metrics.worktreePaths.push(path)
}

const costStateSchema = v.object({
  type: v.literal('cost-state'),
  totalLinesAdded: count,
  totalLinesRemoved: count,
  totalToolDuration: count,
  totalAPIDurationWithoutRetries: count
})

/** Zeilen und Zeiten aus der letzten `cost-state`, die auch kosten/02 gilt. */
const reportedPart: MetricPart = (metrics, { json, facts }) => {
  const line = facts.cost ? v.safeParse(costStateSchema, json) : undefined
  if (!line?.success) return
  const { totalLinesAdded, totalLinesRemoved, totalToolDuration, totalAPIDurationWithoutRetries } = line.output
  const reported: FileMetrics['reported'] = {}
  if (totalLinesAdded !== undefined) reported.linesAdded = totalLinesAdded
  if (totalLinesRemoved !== undefined) reported.linesRemoved = totalLinesRemoved
  if (totalToolDuration !== undefined) reported.toolMs = totalToolDuration
  if (totalAPIDurationWithoutRetries !== undefined) reported.apiMsWithoutRetries = totalAPIDurationWithoutRetries
  metrics.reported = reported
}

/** Die Teile von kosten/12. Websuchen und Abrufe zählt schon kosten/02 in den Tokens (`webSearch`, `webFetch`). */
export const METRIC_PARTS: readonly MetricPart[] = [
  toolUsePart,
  toolResultPart,
  promptPart,
  systemPart,
  prLinkPart,
  worktreePart,
  reportedPart
]
