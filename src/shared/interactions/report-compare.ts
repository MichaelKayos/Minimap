/**
 * Der Vergleich zweier Stände eines Berichts (agent-driven-interactions/31, E3, fuehrung.md „Bericht“: „Vergleichsregeln
 * unterscheiden neu, unverändert, nachweislich behoben, nicht erneut geprüft und nicht mehr nachweisbar. Ein fehlender
 * Befund beweist keine Behebung.“). Rein; die Stände sind zwei gemerkte Fassungen derselben Frage (Ticket 17).
 *
 * Je Befund, nach seiner ID:
 * - `new`: nur im neuen Stand.
 * - `unchanged`: in beiden Ständen; `revised`, wenn Text, Beleg oder Revision des Befunds sich geändert haben.
 * - `fixed`: nur im früheren Stand, der neue nennt ihn unter `rechecked` mit einer Prüfung, deren genannter Test
 *   bestanden hat. Nur das belegt eine Behebung.
 * - `not_reproducible`: nur im früheren Stand, der neue nennt ihn unter `rechecked`, aber ohne bestandene Prüfung: Der
 *   Agent hat ihn nicht mehr gefunden, belegt ist nichts.
 * - `not_rechecked`: nur im früheren Stand, und der neue sagt nichts darüber. Fehlen allein heißt nie behoben.
 *
 * Der Prüfumfang (`scope`) nennt die Prüfungen, die nur ein Stand hat, und die, deren Test nur in einem Stand lief:
 * Zwei Stände mit verschiedenem Umfang sind nicht ohne Weiteres vergleichbar, das steht dann daneben.
 */
import { sameJson } from './canonical-json'
import type { ReportCheck, ReportFinding, ReportFrame } from './quick/report'

export const COMPARED_STATES = ['new', 'unchanged', 'fixed', 'not_reproducible', 'not_rechecked'] as const
type ComparedState = (typeof COMPARED_STATES)[number]

/** Ein Befund im Vergleich: im neuen Stand, wenn er dort steht, sonst wie im früheren. */
interface ComparedFinding {
  id: string
  state: ComparedState
  finding: ReportFinding
  /** Bei `unchanged`: Text, Beleg oder Revision des Befunds sind anders als im früheren Stand. */
  revised?: true
  /** Bei `fixed`: die bestandene Prüfung des neuen Stands. */
  check?: string
}

/** Eine Prüfung mit ihrer Anforderung, damit der Umfang sie benennen kann. */
interface NamedCheck {
  id: string
  requirement: string
}

/** Wie sich der Prüfumfang der Stände unterscheidet; alles leer heißt gleicher Umfang. */
interface ScopeDifference {
  /** Prüfungen nur im früheren Stand. */
  earlierOnly: NamedCheck[]
  /** Prüfungen nur im neuen Stand. */
  laterOnly: NamedCheck[]
  /** In beiden Ständen, aber der Test lief nur im früheren (im neuen ohne Test oder ohne Ergebnis). */
  ranEarlierOnly: NamedCheck[]
  /** In beiden Ständen, aber der Test lief nur im neuen. */
  ranLaterOnly: NamedCheck[]
}

/** Ein Stand: die Fassung der Frage und ihr Bericht. */
interface ReportState {
  version: number
  report: ReportFrame
}

export interface ReportComparison {
  earlier: { version: number; revision: string }
  later: { version: number; revision: string }
  findings: ComparedFinding[]
  scope: ScopeDifference
  sameScope: boolean
}

/** Ob der Test einer Prüfung lief: genannt und mit Ergebnis. */
const ran = (check: ReportCheck): boolean => check.test !== undefined && check.result !== undefined

/** Ob eine Prüfung eine Behebung belegt: genannter Test, bestanden. */
const proves = (check: ReportCheck | undefined): boolean => check?.test !== undefined && check.result === 'passed'

const named = ({ id, requirement }: ReportCheck): NamedCheck => ({ id, requirement })

/** Was ein früherer Befund im neuen Stand ist, der ihn nicht mehr führt. */
function goneState(id: string, later: ReportFrame): Pick<ComparedFinding, 'state' | 'check'> {
  const recheck = later.rechecked?.find((item) => item.id === id)
  if (!recheck) return { state: 'not_rechecked' }
  const check = later.checks?.find((item) => item.id === recheck.check)
  return check && proves(check) ? { state: 'fixed', check: check.id } : { state: 'not_reproducible' }
}

/** Was ein Befund ausmacht, ohne die Ansichtsfelder: Text, Quelle, Lücke, Revision und Ausschnitt. */
const evidenceOf = ({ text, source, unverified, revision, excerpt }: ReportFinding, report: ReportFrame) => ({
  text,
  source,
  unverified,
  revision: revision ?? report.revision,
  excerpt
})

function scopeOf(earlier: ReportFrame, later: ReportFrame): ScopeDifference {
  const before = new Map((earlier.checks ?? []).map((check) => [check.id, check]))
  const after = new Map((later.checks ?? []).map((check) => [check.id, check]))
  const both = [...after.values()].flatMap((check) => {
    const old = before.get(check.id)
    return old ? [{ old, check }] : []
  })
  return {
    earlierOnly: [...before.values()].filter((check) => !after.has(check.id)).map(named),
    laterOnly: [...after.values()].filter((check) => !before.has(check.id)).map(named),
    ranEarlierOnly: both.filter(({ old, check }) => ran(old) && !ran(check)).map(({ check }) => named(check)),
    ranLaterOnly: both.filter(({ old, check }) => !ran(old) && ran(check)).map(({ check }) => named(check))
  }
}

/** Vergleicht einen früheren mit einem neueren Stand: erst die Befunde des neuen, dann die verschwundenen. */
export function compareReports(earlier: ReportState, later: ReportState): ReportComparison {
  const before = new Map(earlier.report.findings.map((finding) => [finding.id, finding]))
  const current = new Set(later.report.findings.map((finding) => finding.id))
  const present = later.report.findings.map((finding): ComparedFinding => {
    const old = before.get(finding.id)
    if (!old) return { id: finding.id, state: 'new', finding }
    const same = sameJson(evidenceOf(old, earlier.report), evidenceOf(finding, later.report))
    return { id: finding.id, state: 'unchanged', finding, ...(!same && { revised: true as const }) }
  })
  const gone = earlier.report.findings
    .filter((finding) => !current.has(finding.id))
    .map((finding): ComparedFinding => ({ id: finding.id, finding, ...goneState(finding.id, later.report) }))
  const scope = scopeOf(earlier.report, later.report)
  return {
    earlier: { version: earlier.version, revision: earlier.report.revision },
    later: { version: later.version, revision: later.report.revision },
    findings: [...present, ...gone],
    scope,
    sameScope: Object.values<readonly unknown[]>({ ...scope }).every((list) => list.length === 0)
  }
}
