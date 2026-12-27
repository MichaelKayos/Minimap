/**
 * Die Summenzeile einer Kostenseite (kosten/06, 07) aus einer Summe: geschätzter
 * und gemeldeter Betrag, Tokens mit Eingabe und Ausgabe, Laufzeit, Modellzeit,
 * Sessions und die Kennzahlen aus kosten/12; dazu die Einordnung darunter
 * (`BasisFlags`) und die ruhigen Hinweise der Seite zum Kostenbuch und zu den Preisen.
 */
import type { MetricsSum } from '../../../shared/claude-data/session-metrics'
import { dayReader } from '../../../shared/claude-data/usage-sums'
import type { CostData } from '../../../shared/costs/cost-data'
import { m } from '../composables/use-i18n'
import type { BasisFlags } from './basis'
import type { CostTotal } from './cost-totals'
import { amountFigure, metricFigures, type CostFigure } from './figures'
import { formatCount, formatDay, formatDuration, formatTokens } from './format'
import { sessionName } from './scope'

/** Sessions mit gemeldetem Betrag: alle außer `missing`. */
function reportedSessions(total: CostTotal): number {
  const { kinds } = total.sum.reported
  return (kinds.own ?? 0) + (kinds['without-origin'] ?? 0) + (kinds['includes-origin'] ?? 0)
}

function timeFigures(total: CostTotal): CostFigure[] {
  const words = m().costs
  const { runtime, modelTime, sessions } = total.sum
  const runtimeFigure: CostFigure = {
    value: formatDuration(runtime.missing >= sessions ? undefined : runtime.ms),
    label: words.figures.runtime
  }
  if (runtime.fromTimestamps) runtimeFigure.note = words.page.fromTimestamps(runtime.fromTimestamps)
  return [
    runtimeFigure,
    { value: formatDuration(modelTime.missing >= sessions ? undefined : modelTime.ms), label: words.figures.modelTime }
  ]
}

/** Die Werte der Summenzeile in ihrer Folge. */
export function sumFigures(total: CostTotal): CostFigure[] {
  const words = m().costs
  const { money, sum } = total
  const reported = reportedSessions(total)
  return [
    amountFigure(total.amount, 'estimated'),
    reported
      ? amountFigure({ kind: 'known', usd: sum.reported.costUSD }, 'reported')
      : { value: words.amount.missing, label: words.amount.reported },
    { value: formatTokens(money.tokens), label: words.figures.tokens },
    { value: formatTokens(money.input), label: words.figures.input },
    { value: formatTokens(money.output), label: words.figures.output },
    ...timeFigures(total),
    { value: formatCount(sum.sessions), label: words.figures.sessions(sum.sessions) },
    ...metricFigures(sum.metrics)
  ]
}

/** Das jüngste Datum der eigenen Preise, sonst der Stand der eingebauten. */
function ownAsOf(data: Pick<CostData, 'prices'>): string {
  const days = data.prices.own.flatMap(({ asOf }) => (asOf ? [asOf] : []))
  return days.sort().at(-1) ?? data.prices.builtInAsOf
}

/** Worauf die Summe beruht, für `CostBasis`. */
export function basisFlags(total: CostTotal, data: Pick<CostData, 'prices' | 'running' | 'names'>): BasisFlags {
  const { money, sum } = total
  const flags: BasisFlags = {}
  if (money.tokens > money.tokensWithoutPrice)
    flags.prices = money.ownPrices
      ? { custom: true, asOf: ownAsOf(data) }
      : { custom: false, asOf: data.prices.builtInAsOf }
  const reported = reportedSessions(total)
  if (reported) flags.reportedSessions = reported
  if (reported && total.ranged) flags.reportedWhole = true
  if (sum.reported.hasUnknownModelCost) flags.unknownModelCost = true
  if (sum.reported.kinds['includes-origin']) flags.includesOrigin = sum.reported.kinds['includes-origin']
  if (money.tokensWithoutPrice > 0)
    flags.unknown = {
      tokens: money.tokensWithoutPrice,
      models: money.unknownModels.map((id) => ({ id, name: id })),
      all: total.amount.kind === 'unknown'
    }
  const counted = new Set<string>(total.ids)
  const running = data.running.filter((id) => counted.has(id))
  const [first] = running
  if (running.length > 1) flags.running = { kind: 'many', count: running.length }
  else if (first) flags.running = { kind: 'one', title: sessionName(data, first) }
  return flags
}

interface CostNotice {
  key: 'bookUnavailable' | 'bookNewer' | 'bookRebuilt' | 'pricesInvalid'
  text: string
}

/** Ruhige Hinweise der Seite: Kostenbuch nicht lesbar, von einer neueren Fassung, neu aufgebaut; Preisdatei mit Fehlern. */
export function costNotices(data: Pick<CostData, 'book' | 'prices' | 'timeZone'>): CostNotice[] {
  const words = m().costs.page.notices
  const notices: CostNotice[] = []
  if (data.book.state === 'unavailable') notices.push({ key: 'bookUnavailable', text: words.bookUnavailable })
  if (data.book.state === 'newer') notices.push({ key: 'bookNewer', text: words.bookNewer })
  if (data.book.rebuiltAt) {
    const day = dayReader(data.timeZone)(data.book.rebuiltAt)
    notices.push({ key: 'bookRebuilt', text: words.bookRebuilt(formatDay(day, 'long')) })
  }
  if (data.prices.invalid) notices.push({ key: 'pricesInvalid', text: words.pricesInvalid })
  return notices
}

/** Die Kennzahlen aus kosten/12 als eine leise Zeile, etwa unter einem Feature: „52 Werkzeugaufrufe · 1 Subagenten …“. */
export function metricsText(metrics: MetricsSum): string {
  return metricFigures(metrics)
    .map(({ value, label, note }) => [value, label, note && `(${note})`].filter(Boolean).join(' '))
    .join(' · ')
}
