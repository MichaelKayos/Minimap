/**
 * Der Verbrauch aus einer Datei, dem Transkript einer Session oder eines ihrer
 * Subagenten (kosten/02). Der Leser gibt die Zeilen stückweise hinein, so wie
 * sie dazukommen; der Stand ist reine Daten, damit das Kostenbuch (kosten/05)
 * ihn speichern und später weiterlesen kann.
 */
import type { SessionId } from '../brands'
import { copyStep, ownOfHeld } from './fork-copies'
import { type CostState, type ParsedLine, parseUsageLine, type Route, type UsageFacts } from './usage-line'
import { emptyMetrics, type FileMetrics, type ReportedMetrics } from './usage-metrics'
import { METRIC_PARTS } from './usage-metrics-parts'
import { addBucket, type UsageBuckets } from './usage-sums'

/**
 * Ein Stand von `cost-state` (kosten/02). Die Zeile hat keinen Zeitstempel; `at` ist der der letzten Antwort
 * davor, auch einer kopierten (fehlt vor der ersten). Mit `reported` die Zeilen und Zeiten aus kosten/12.
 */
interface CostMark {
  at?: string
  cost: CostState
  reported?: ReportedMetrics
}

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
  /** Der späteste Zeitstempel einer Antwort, eigen oder kopiert. */
  answeredAt?: string
  /** Bei einer Abzweigung der späteste Zeitstempel einer kopierten Antwort: bis dahin reicht der Ursprung. */
  copiedUntil?: string
  /** Bei einer Abzweigung: Die kopierten Zeilen am Anfang sind vorbei (`fork-copies.ts`). */
  copiesEnded?: boolean
  /** Jede `cost-state` der Datei, eine je Zeitpunkt: Eine Abzweigung zieht den Stand ihres Ursprungs ab, als sie entstand. */
  costMarks?: CostMark[]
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
 * Felder und Nachrichten ohne `usage` tragen nichts bei. Gibt die Zeilen vom
 * Ende zurück, die es zurückhält, weil noch offen ist, ob eine Abzweigung sie
 * kopiert hat (`fork-copies.ts`); der Aufrufer gibt sie mit den nächsten
 * Zeilen wieder herein.
 */
export function takeUsageLines(
  usage: FileUsage,
  text: string,
  context: UsageContext,
  parts: readonly UsagePart[] = USAGE_PARTS
): string {
  const take = (parsed: ParsedLine | undefined) => takeLine(usage, parsed, context, parts)
  const lines = text.split('\n')
  let heldFrom: number | undefined
  let held: (ParsedLine | undefined)[] = []
  for (const [index, line] of lines.entries()) {
    const parsed = line.trim() ? parseUsageLine(line) : undefined
    const step = copying(usage) ? copyStep(parsed) : undefined
    if (step === 'hold') {
      heldFrom ??= index
      held.push(parsed)
      continue
    }
    if (step) for (const own of settle(usage, held, step)) take(own)
    held = []
    heldFrom = undefined
    take(parsed)
  }
  return heldFrom === undefined ? '' : lines.slice(heldFrom).join('\n')
}

/** Ob die Datei gerade die kopierten Zeilen einer Abzweigung liest. */
function copying(usage: FileUsage): boolean {
  return usage.forkOf !== undefined && usage.copiesEnded !== true
}

/** Die zurückgehaltenen Zeilen, die der Abzweigung gehören; mit `own` ist die Kopie vorbei. */
function settle(usage: FileUsage, held: (ParsedLine | undefined)[], step: 'copied' | 'own'): ParsedLine[] {
  if (step === 'own') usage.copiesEnded = true
  return ownOfHeld(held, step)
}

function takeLine(
  usage: FileUsage,
  parsed: ParsedLine | undefined,
  context: UsageContext,
  parts: readonly UsagePart[]
): void {
  if (parsed?.copied) copiedPart(usage, parsed.facts)
  const taken = parsed && !parsed.copied ? ruled(parsed, context) : undefined
  if (taken) for (const part of parts) part(usage, taken, context)
}

/** Die gemeinsamen Regeln, einmal je Zeile: Doppelung über die Dateien der Umgebung. */
function ruled(parsed: ParsedLine, { seen, file }: UsageContext): UsageLine | undefined {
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
  const { messageId: _id, timestamp, ...bucket } = answer
  addBucket(usage.buckets, { ...bucket, day: dayOf(timestamp) })
}

/** Eine kopierte Antwort zählt nicht, zeigt aber, bis wann der Ursprung reicht. */
function copiedPart(usage: FileUsage, { copiedAt }: UsageFacts): void {
  if (copiedAt === undefined) return
  noteLater(usage, 'copiedUntil', copiedAt)
  noteLater(usage, 'answeredAt', copiedAt)
}

/** Merkt die Zeit jeder Antwort und jeden Stand von `cost-state`; nach den Kennzahlen, die `reported` setzen. */
const markPart: UsagePart = (usage, { facts }) => {
  if (facts.answer?.timestamp) noteLater(usage, 'answeredAt', facts.answer.timestamp)
  if (!facts.cost) return
  const mark: CostMark = { cost: facts.cost }
  if (usage.answeredAt !== undefined) mark.at = usage.answeredAt
  if (usage.metrics.reported) mark.reported = usage.metrics.reported
  const marks = (usage.costMarks ??= [])
  // Beim Fortsetzen schreibt Claude Code denselben Stand noch einmal; einer je Zeitpunkt genügt.
  if (marks.at(-1)?.at === mark.at) marks.pop()
  marks.push(mark)
}

/**
 * Der Stand des Ursprungs, als die Abzweigung entstand: die letzte `cost-state` des Ursprungs bis zur letzten
 * kopierten Antwort. `undefined`, wenn das nicht bekannt ist; dann enthält der Betrag der Abzweigung den Ursprung.
 */
export function originAtFork(fork: FileUsage, origin: FileUsage | undefined): CostMark | undefined {
  const point = fork.copiedUntil === undefined ? Number.NaN : Date.parse(fork.copiedUntil)
  if (Number.isNaN(point)) return undefined
  return origin?.costMarks?.findLast((mark) => mark.at === undefined || Date.parse(mark.at) <= point)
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
  ),
  markPart
]

function stamp(usage: FileUsage, timestamp: string): void {
  const time = Date.parse(timestamp)
  if (Number.isNaN(time)) return
  if (usage.firstAt === undefined || time < Date.parse(usage.firstAt)) usage.firstAt = timestamp
  if (usage.lastAt === undefined || time > Date.parse(usage.lastAt)) usage.lastAt = timestamp
}

/** Setzt `field` auf `timestamp`, wenn er gültig und später ist. */
function noteLater(usage: FileUsage, field: 'answeredAt' | 'copiedUntil', timestamp: string): void {
  const time = Date.parse(timestamp)
  const known = usage[field]
  if (!Number.isNaN(time) && (known === undefined || time > Date.parse(known))) usage[field] = timestamp
}

function addOnce(list: string[], value: string): void {
  if (!list.includes(value)) list.push(value)
}
