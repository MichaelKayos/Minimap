// Aus dem Bericht (`Report` in scripts/lib/metriken.d.mts) die Zeilen der Seite: Wert, Zusatz und Balken je Woche.
import type { Metrics, Report } from '../../../../scripts/lib/metriken.mjs'

export interface Cell {
  /** Höhe des Balkens; `null`: kein Wert. */
  amount: number | null
  value: string
  /** Streuung und Anzahl, nur im Verlauf. */
  detail: string
}
export interface Row {
  key: string
  label: string
  cells: Cell[]
}
export interface Group {
  title: string
  rows: Row[]
}

const number = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 })
const percent = new Intl.NumberFormat('de-DE', { style: 'percent', maximumFractionDigits: 1 })
const none: Cell = { amount: null, value: '–', detail: '' }

const spread =
  (key: 'cycleHours' | 'pullHours' | 'reviewHours' | 'buildMinutes' | 'pullBuildMinutes' | 'recoveryHours', unit: string, of: string) =>
  (m: Metrics): Cell => {
    const value = m[key]
    return value
      ? {
          amount: value.median,
          value: `${number.format(value.median)} ${unit}`,
          detail: `85 % bis ${number.format(value.p85)} ${unit} · ${value.count} ${of}`
        }
      : none
  }
const rate =
  (key: 'changeFailures' | 'pullBuildFailures') =>
  (m: Metrics): Cell => {
    const value = m[key]
    return value
      ? { amount: value.rate, value: percent.format(value.rate), detail: `${value.failed} von ${value.total} Läufen` }
      : none
  }
const share = (value: number | null | undefined, detail = ''): Cell =>
  value == null ? none : { amount: value, value: percent.format(value), detail }
const count = (value: number | null): Cell =>
  value === null ? none : { amount: value, value: number.format(value), detail: '' }

type Source = 'github' | 'git' | 'artifact'
const GROUPS: { title: string; rows: { key: string; label: string; source: Source; cell: (m: Metrics) => Cell }[] }[] = [
  {
    title: 'Ablauf',
    rows: [
      { key: 'throughput', label: 'Durchsatz (gemergte PRs)', source: 'github', cell: (m) => count(m.throughput) },
      { key: 'cycle', label: 'Cycle Time', source: 'github', cell: spread('cycleHours', 'h', 'PRs') },
      { key: 'pull', label: 'PR Cycle Time', source: 'github', cell: spread('pullHours', 'h', 'PRs') },
      { key: 'review', label: 'Review-Zeit', source: 'github', cell: spread('reviewHours', 'h', 'PRs') },
      {
        key: 'flow',
        label: 'Arbeitszeit-Anteil',
        source: 'github',
        cell: (m) => share(m.flow?.share, `${m.flow?.count ?? 0} PRs`)
      }
    ]
  },
  {
    title: 'CI',
    rows: [
      { key: 'build', label: 'CI Build Time auf main', source: 'github', cell: spread('buildMinutes', 'min', 'Läufe') },
      { key: 'pull-build', label: 'CI Build Time in PRs', source: 'github', cell: spread('pullBuildMinutes', 'min', 'Läufe') },
      { key: 'pull-failures', label: 'CI-Fehlerrate in PRs', source: 'github', cell: rate('pullBuildFailures') }
    ]
  },
  {
    title: 'Stabilität und Auslieferung',
    rows: [
      { key: 'change-failures', label: 'Change Failure Rate', source: 'github', cell: rate('changeFailures') },
      { key: 'recovery', label: 'Wiederherstellung von main', source: 'github', cell: spread('recoveryHours', 'h', 'Ausfälle') },
      { key: 'green', label: 'main grün', source: 'github', cell: (m) => share(m.greenShare) },
      { key: 'deployments', label: 'Releases', source: 'github', cell: (m) => count(m.deployments) }
    ]
  },
  {
    title: 'Qualität',
    rows: [
      { key: 'defects', label: 'Neue Bug-Tickets', source: 'git', cell: (m) => count(m.defects) },
      { key: 'coverage', label: 'Coverage (Anweisungen)', source: 'artifact', cell: (m) => share(m.coverage?.statements) }
    ]
  }
]

const measured = (key: string, source: Source, github: boolean) => github || source === 'git' || key === 'throughput'

/** Was fehlt, je Grund eine Zeile. */
export const missingOf = (github: boolean): { names: string; reason: string }[] => [
  ...(github
    ? []
    : [
        {
          names: GROUPS.flatMap(({ rows }) => rows)
            .filter(({ key, source }) => !measured(key, source, github))
            .map(({ label }) => label)
            .join(', '),
          reason: 'braucht GitHub'
        }
      ]),
  { names: 'Uptime, Fehlerrate im Betrieb', reason: 'keine Quelle' }
]

/** Ohne GitHub zählt der Durchsatz Merges auf dem Hauptbranch; das kann Git allein. */
export function groupsOf(weeks: Report['weeks'], github: boolean): Group[] {
  return GROUPS.map(({ title, rows }) => ({
    title,
    rows: rows
      .filter(({ key, source }) => measured(key, source, github))
      .map(({ key, label, cell }) => ({
        key,
        label: !github && key === 'throughput' ? 'Durchsatz (Merges auf main)' : label,
        cells: weeks.map(({ metrics }) => cell(metrics))
      }))
  })).filter(({ rows }) => rows.length)
}

const day = (iso: string, shift = 0) => {
  const date = new Date(Date.parse(iso) + shift)
  return `${String(date.getUTCDate()).padStart(2, '0')}.${String(date.getUTCMonth() + 1).padStart(2, '0')}.`
}
export const weekName = ({ from }: { from: string }) => `${day(from)}–${day(from, 6 * 864e5)}`
export const weekStart = ({ from }: { from: string }) => day(from)

/** Erfundene Wochen vor dem echten Bericht, damit 26 volle Wochen dastehen. */
export function stretched(weeks: Report['weeks'], total: number): Report['weeks'] {
  const filled = weeks.filter(({ metrics }) => metrics.buildMinutes)
  const last = weeks.at(-1)
  if (!last) return []
  return Array.from({ length: total }, (_, index) => {
    const back = total - 1 - index
    const source = back < filled.length ? filled[filled.length - 1 - back] : filled[index % filled.length]
    const from = new Date(Date.parse(last.from) - back * 7 * 864e5).toISOString()
    return { ...(source ?? last), from }
  })
}
