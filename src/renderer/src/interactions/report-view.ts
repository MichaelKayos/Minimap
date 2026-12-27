/**
 * Die reine Sicht eines Berichts (agent-driven-interactions/30, fuehrung.md „Bericht“): Zustand jedes Belegs, Filter,
 * Zählung und Diagramm, Zustand jeder Prüfung. Filter, Tabelle, Diagramm und Belegansicht lesen alle `findingRows`:
 * dieselben IDs, dieselbe Revision, derselbe Zustand. Der Zustand folgt nur aus den Angaben des Berichts und der
 * Antwort des Hauptprozesses, ob die Datei in der Umgebung liegt (`explorer.existingFiles`); nie aus einem Wort des
 * Agenten und nie aus einem gelesenen Dateiinhalt.
 */
import * as v from 'valibot'
import type { EntryPath } from '../../../shared/brands'
import { projectPath } from '../../../shared/interactions/quick/compose-data'
import type { ReportCheck, ReportFinding, ReportFrame } from '../../../shared/interactions/quick/report'
import type { LineTarget } from '../preview/line-target'

/**
 * Der Zustand eines Belegs:
 * - `evidenced`: Die Quelle liegt in der Umgebung, die Revision ist die des Berichts.
 * - `checking`: Die Quelle ist ein Pfad im Projekt, die Antwort des Hauptprozesses steht noch aus.
 * - `stale`: Der Beleg nennt eine andere Revision als der Bericht.
 * - `missing`: Die Datei liegt nicht in der Umgebung.
 * - `unverifiable`: Die Quelle ist kein Pfad im Projekt (Adresse, Laufwerk, `..`) und lässt sich nicht prüfen.
 * - `unchecked`: Eine Behauptung ohne Beleg (`unverified`).
 */
const EVIDENCE_STATES = ['evidenced', 'checking', 'stale', 'missing', 'unverifiable', 'unchecked'] as const
export type EvidenceState = (typeof EVIDENCE_STATES)[number]

/** Die Filter der Ansicht: alle Befunde, nur belegte, nur offene (jeder andere Zustand). */
export const REPORT_FILTERS = ['all', 'evidenced', 'open'] as const
type ReportFilter = (typeof REPORT_FILTERS)[number]

/** Die Stelle einer Quelle im Projekt: Pfad und, falls genannt, die Zeile. */
interface SourceSpot {
  path: EntryPath
  target?: LineTarget
}

/** Ob jede Datei in der Umgebung liegt, je Pfad wie im Bericht: der Eintrag auf der Platte oder `null`. */
export type FoundFiles = ReadonlyMap<string, EntryPath | null>

export interface FindingRow {
  finding: ReportFinding
  state: EvidenceState
  /** Die Revision, in der der Beleg gilt: die des Befunds, sonst die des Berichts. */
  revision: string
  spot?: SourceSpot
}

/** `pfad`, `pfad:12` oder `pfad:12:3`; die Zeile ab 1. */
const LOCATION = /^(.*?)(?::(\d+)(?::\d+)?)?$/

/** Die Stelle einer Quelle, wenn sie ein Pfad im Projekt ist; sonst `undefined` (nicht prüfbar). */
export function sourceSpot(source: string): SourceSpot | undefined {
  const [, file = '', line] = LOCATION.exec(source.trim()) ?? []
  const path = v.safeParse(projectPath, file)
  if (!path.success) return undefined
  const at = line === undefined ? 0 : Number(line)
  return { path: path.output, ...(at >= 1 && { target: { line: at } }) }
}

function stateOf(finding: ReportFinding, revision: string, spot: SourceSpot | undefined, found: FoundFiles) {
  if (finding.unverified || finding.source === undefined) return 'unchecked'
  if (!spot) return 'unverifiable'
  // Erst ob die Datei heute liegt: Eine fehlende Quelle bleibt sichtbar, auch bei einem veralteten Beleg.
  if (!found.has(spot.path)) return 'checking'
  if (!found.get(spot.path)) return 'missing'
  return revision !== finding.revision && finding.revision !== undefined ? 'stale' : 'evidenced'
}

/** Je Befund in der Reihenfolge des Berichts sein Zustand, seine Revision und seine Stelle. */
export function findingRows(report: ReportFrame, found: FoundFiles): FindingRow[] {
  return report.findings.map((finding) => {
    const spot = finding.source === undefined ? undefined : sourceSpot(finding.source)
    return {
      finding,
      state: stateOf(finding, report.revision, spot, found),
      revision: finding.revision ?? report.revision,
      ...(spot && { spot })
    }
  })
}

/** Die Pfade, deren Vorhandensein die Ansicht beim Hauptprozess erfragt, jeder einmal. */
export const askedPaths = (report: ReportFrame): EntryPath[] => [
  ...new Set(
    findingRows(report, new Map()).flatMap((row) => (row.state === 'checking' && row.spot ? [row.spot.path] : []))
  )
]

/** Ob eine Zeile zum Filter passt; „offen“ ist alles, was nicht belegt ist. */
export function matchesFilter(row: FindingRow, filter: ReportFilter): boolean {
  if (filter === 'all') return true
  return filter === 'evidenced' ? row.state === 'evidenced' : row.state !== 'evidenced'
}

/** Die Zahl der Befunde je Zustand, in fester Folge, nur Zustände mit Befunden. */
export function stateCounts(rows: readonly FindingRow[]): { state: EvidenceState; ids: string[] }[] {
  return EVIDENCE_STATES.map((state) => ({
    state,
    ids: rows.filter((row) => row.state === state).map((row) => row.finding.id)
  })).filter((group) => group.ids.length > 0)
}

/**
 * Ob die Stelle sich öffnen lässt: nur eine Datei, die der Hauptprozess in der Umgebung bestätigt hat, auch bei
 * abweichender Revision (dann bleibt „veraltet“ daneben stehen). Beim Öffnen fragt die Ansicht erneut nach.
 */
export const openable = (row: FindingRow): boolean =>
  row.spot !== undefined && (row.state === 'evidenced' || row.state === 'stale')

/**
 * Der Zustand einer Prüfung. Getrennt: ob ein Test lief (`test`) und ob die Anforderung geprüft ist (`checked`). Ohne
 * Test `untested`, ein Test ohne Ergebnis `not_run`; geprüft ist die Anforderung nur mit bestandenem Test.
 */
type CheckState = 'passed' | 'failed' | 'skipped' | 'not_run' | 'untested'

export function checkState(check: ReportCheck): { state: CheckState; checked: boolean } {
  if (check.test === undefined) return { state: 'untested', checked: false }
  const state = check.result ?? 'not_run'
  return { state, checked: state === 'passed' }
}

/** Die Nachbarzeile für Pfeil auf und ab in der Tabelle; am Rand bleibt sie stehen. */
export function neighbour(ids: readonly string[], current: string | undefined, step: 1 | -1): string | undefined {
  const index = current === undefined ? -1 : ids.indexOf(current)
  if (index < 0) return ids[0]
  return ids[Math.min(ids.length - 1, Math.max(0, index + step))]
}
