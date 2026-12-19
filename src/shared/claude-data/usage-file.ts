/**
 * Der Verbrauch aus einer Datei, dem Transkript einer Session oder eines ihrer
 * Subagenten (kosten/02). Der Leser gibt die Zeilen stückweise hinein, so wie
 * sie dazukommen; der Stand ist reine Daten, damit das Kostenbuch (kosten/05)
 * ihn speichern und später weiterlesen kann.
 */
import type { SessionId } from '../brands'
import { type CostState, type ParsedLine, parseUsageLine, type Route } from './usage-line'
import { emptyMetrics, type FileMetrics } from './usage-metrics'
import { METRIC_PARTS } from './usage-metrics-parts'
import { addBucket, type UsageBuckets } from './usage-sums'

export interface FileUsage {
  buckets: UsageBuckets
  /** Die hier gezählten `message.id`s. Eine ID zählt in der ganzen Umgebung einmal. */
  messageIds: string[]
  /** Erster und letzter Zeitstempel einer Nachricht (ISO 8601). */
  firstAt?: string
  lastAt?: string
  /** Die Arbeitsordner aus `cwd`, jeder einmal. */
  cwds: string[]
  /** `worktree-state.worktreeSession.originalCwd`, jeder einmal. */
  originalCwds: string[]
  /** Die letzte Zeile `cost-state`. */
  cost?: CostState
  /** Die letzte Zeile `api-request-route`. */
  route?: Route
  /** Der Ursprung, wenn die Session eine Abzweigung (`--fork-session`) ist. */
  forkOf?: SessionId
  /** Die Kennzahlen (kosten/12). */
  metrics: FileMetrics
}

export function emptyFileUsage(): FileUsage {
  return { buckets: {}, messageIds: [], cwds: [], originalCwds: [], metrics: emptyMetrics() }
}

/** Der Schlüssel einer Datei in `UsageContext.seen`: die Session-ID, bei einem Subagenten `<Session>/<Agent>`. */
export function usageFileKey(sessionId: SessionId, agentId?: string): string {
  return agentId === undefined ? sessionId : `${sessionId}/${agentId}`
}

/** Was das Lesen einer Datei aus der Umgebung braucht. */
export interface UsageContext {
  /** Jede schon gezählte `message.id` der Umgebung mit der Datei, die sie zählt (`file`); neue kommen dazu. */
  seen: Map<string, string>
  /** Der Schlüssel der gelesenen Datei (`usageFileKey`). */
  file: string
  /** Der Kalendertag eines Zeitstempels (`dayReader`). */
  dayOf: (timestamp: string | undefined) => string
}

/**
 * Eine Zeile, nachdem die gemeinsamen Regeln gegriffen haben: Kopierte Zeilen
 * einer Abzweigung und Antworten, die eine andere Datei der Umgebung schon
 * zählt, kommen hier nicht an.
 */
interface UsageLine extends Omit<ParsedLine, 'copied'> {
  /**
   * Die erste Zeile ihrer `message.id` in dieser Datei. Eine Antwort steht als
   * eine Zeile je Inhaltsblock da, alle mit derselben `usage`: Tokens zählen nur
   * bei der ersten, Inhaltsblöcke (etwa Werkzeugaufrufe) in jeder.
   */
  firstOfMessage: boolean
}

/**
 * Ein Teil des Lesens: nimmt jede Zeile auf und schreibt in sein Feld von
 * `FileUsage`. Die Kennzahlen (kosten/12) sind weitere Teile, `METRIC_PARTS`.
 */
export type UsagePart = (usage: FileUsage, line: UsageLine, context: UsageContext) => void

/**
 * Nimmt ganze Zeilen auf und ändert `usage` dabei. Kaputte Zeilen, unbekannte
 * Felder und Nachrichten ohne `usage` tragen nichts bei.
 */
export function takeUsageLines(
  usage: FileUsage,
  text: string,
  context: UsageContext,
  parts: readonly UsagePart[] = USAGE_PARTS
): void {
  for (const line of text.split('\n')) {
    const taken = line.trim() ? ruled(line, context) : undefined
    if (taken) for (const part of parts) part(usage, taken, context)
  }
}

/** Die gemeinsamen Regeln, einmal je Zeile: Abzweigung und Doppelung über die Dateien der Umgebung. */
function ruled(text: string, { seen, file }: UsageContext): UsageLine | undefined {
  const parsed = parseUsageLine(text)
  if (!parsed || parsed.copied) return undefined
  const id = parsed.facts.answer?.messageId
  const owner = id === undefined ? undefined : seen.get(id)
  if (owner !== undefined && owner !== file) return undefined
  if (id !== undefined && owner === undefined) seen.set(id, file)
  return { json: parsed.json, facts: parsed.facts, firstOfMessage: id !== undefined && owner === undefined }
}

/** Beginn, Ende und Arbeitsordner. */
const placePart: UsagePart = (usage, { facts }) => {
  if (facts.timestamp) stamp(usage, facts.timestamp)
  if (facts.cwd) addOnce(usage.cwds, facts.cwd)
  if (facts.originalCwd) addOnce(usage.originalCwds, facts.originalCwd)
}

/** Gemeldete Kosten, Provider und Herkunft. */
const sessionPart: UsagePart = (usage, { facts }) => {
  if (facts.cost) usage.cost = facts.cost
  if (facts.route) usage.route = facts.route
  if (facts.forkOf) usage.forkOf = facts.forkOf
}

/** Die Tokens je Modell, Effort und Tag, jede Antwort einmal. */
const tokenPart: UsagePart = (usage, { facts, firstOfMessage }, { dayOf }) => {
  const answer = facts.answer
  if (!answer || !firstOfMessage) return
  usage.messageIds.push(answer.messageId)
  const { model, requestedModel, effort, tokens } = answer
  addBucket(usage.buckets, {
    model,
    ...(requestedModel === undefined ? {} : { requestedModel }),
    effort,
    day: dayOf(answer.timestamp),
    tokens
  })
}

/** Die Teile von kosten/02 und die Kennzahlen von kosten/12. */
const USAGE_PARTS: readonly UsagePart[] = [
  placePart,
  sessionPart,
  tokenPart,
  ...METRIC_PARTS.map(
    (part): UsagePart =>
      (usage, line) =>
        part(usage.metrics, line)
  )
]

function stamp(usage: FileUsage, timestamp: string): void {
  const time = Date.parse(timestamp)
  if (Number.isNaN(time)) return
  if (usage.firstAt === undefined || time < Date.parse(usage.firstAt)) usage.firstAt = timestamp
  if (usage.lastAt === undefined || time > Date.parse(usage.lastAt)) usage.lastAt = timestamp
}

function addOnce(list: string[], value: string): void {
  if (!list.includes(value)) list.push(value)
}
