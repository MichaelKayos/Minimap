/**
 * Werte einer Summenzeile (kosten/06, 07) und die Kennzahlen aus kosten/12 bei einer Summe:
 * Werkzeugaufrufe (davon fehlgeschlagen), Subagenten, geänderte Dateien, Zeilen und Prompts;
 * dazu die Aufschlüsselung nach Werkzeug.
 */
import type { MetricsSum } from '../../../shared/claude-data/session-metrics'
import { m } from '../composables/use-i18n'
import { basisLabel, formatAmount, formatCount, formatDuration, type AmountBasis, type CostAmount } from './format'

/**
 * Ein Wert der Summenzeile: die Zahl laut, das Wort danach leise, ein Hinweis dahinter.
 * Mit `amount` zeigt die Zeile den Betrag selbst (Unbekanntes leise), `value` ist dann sein Text.
 */
export interface CostFigure {
  value: string
  label: string
  note?: string
  amount?: CostAmount
}

/** Ein Betrag als Wert der Summenzeile: „12,34 $ geschätzt“; ganz ohne Preis nur „Preis unbekannt“. */
export function amountFigure(amount: CostAmount, basis: AmountBasis): CostFigure {
  return { value: formatAmount(amount), label: amount.kind === 'unknown' ? '' : basisLabel(basis), amount }
}

const total = (counts: Record<string, number>): number => Object.values(counts).reduce((sum, count) => sum + count, 0)

/** Geänderte Dateien und Pull Requests, mit denen aus Momentaufnahmen anderer Rechner, die nur als Zahl kommen (kosten/09). */
export const changedFileCount = (sum: Pick<MetricsSum, 'changedFiles' | 'unlisted'>): number =>
  sum.changedFiles.length + (sum.unlisted?.changedFiles ?? 0)
const prCount = (sum: Pick<MetricsSum, 'prs' | 'unlisted'>): number => sum.prs.length + (sum.unlisted?.prs ?? 0)

const figure = (value: string, label: string, note?: string): CostFigure =>
  note === undefined ? { value, label } : { value, label, note }

export function metricFigures(sum: MetricsSum): CostFigure[] {
  const words = m().costs.metrics
  const failed = total(sum.failedTools)
  return [
    figure(formatCount(total(sum.tools)), words.toolCalls, failed ? words.failed(formatCount(failed)) : undefined),
    figure(formatCount(sum.subagents), words.subagents),
    figure(
      formatCount(changedFileCount(sum)),
      words.changedFiles,
      sum.outsideFiles ? words.outsideFiles(formatCount(sum.outsideFiles)) : undefined
    ),
    ...lineFigures(sum.reported),
    figure(formatCount(sum.prompts), words.prompts)
  ]
}

/** Zeilen aus `cost-state`; meldet keine Session sie, steht „Zeilen unbekannt“ statt einer Null. */
function lineFigures(reported: MetricsSum['reported']): CostFigure[] {
  const words = m().costs
  if (reported.linesAdded === undefined && reported.linesRemoved === undefined) {
    return [figure(words.amount.missing, words.metrics.linesMissing)]
  }
  return [
    figure(`+${formatCount(reported.linesAdded ?? 0)}`, words.metrics.linesAdded),
    figure(`−${formatCount(reported.linesRemoved ?? 0)}`, words.metrics.linesRemoved)
  ]
}

export interface ToolRow {
  name: string
  calls: number
  failed: number
}

/** Je Werkzeug Aufrufe und Fehler, die meisten Aufrufe zuerst, Gleiche nach Name. */
export function toolRows(sum: Pick<MetricsSum, 'tools' | 'failedTools'>): ToolRow[] {
  const names = [...new Set([...Object.keys(sum.tools), ...Object.keys(sum.failedTools)])]
  return names
    .map((name) => ({ name, calls: sum.tools[name] ?? 0, failed: sum.failedTools[name] ?? 0 }))
    .sort((a, b) => b.calls - a.calls || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
}

/**
 * Alle Kennzahlen einer Session aus kosten/12 (Sessionseite): dazu Turns mit ihrer Dauer,
 * Verdichtungen, Skills, Websuchen und Abrufe, Werkzeugzeit, Pull Requests und ob sie im
 * Worktree lief. Die Listen dazu (Werkzeuge, Subagenten-Typen, Dateien) stehen daneben.
 */
export function sessionMetricFigures(sum: MetricsSum): CostFigure[] {
  const words = m().costs.metrics
  return [
    ...metricFigures(sum),
    figure(formatCount(sum.turns), words.turns, sum.turnMs ? formatDuration(sum.turnMs) : undefined),
    figure(formatCount(total(sum.compactions)), words.compactions, countsNote(sum.compactions)),
    figure(formatCount(total(sum.skills)), words.skills),
    figure(formatCount(sum.webSearches), words.webSearches),
    figure(formatCount(sum.webFetches), words.webFetches),
    figure(formatDuration(sum.reported.toolMs), words.toolTime),
    figure(formatCount(prCount(sum)), words.pullRequests),
    figure(sum.worktreeSessions ? words.worktree : words.notWorktree, '')
  ]
}

/** „auto 1, manual 1“: die Zahlen je Schlüssel, ohne sie nichts. */
function countsNote(counts: Record<string, number>): string | undefined {
  const parts = countRows(counts).map(({ name, count }) => `${name} ${formatCount(count)}`)
  return parts.length ? parts.join(', ') : undefined
}

interface CountRow {
  name: string
  count: number
}

/** Zahlen je Name (Subagenten je Typ, Skills), die meisten zuerst, Gleiche nach Name. */
export function countRows(counts: Record<string, number>): CountRow[] {
  return Object.entries(counts)
    .filter(([, count]) => count > 0)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
}
