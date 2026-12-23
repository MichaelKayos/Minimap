/**
 * Kurztyp `report`: Befunde einer Revision mit Beleg oder benannter Lücke (agent-driven-interactions/30, E3,
 * fuehrung.md „Bericht“, specs/mcp/README.md „Prüfen“). Eingabe `title`, `revision` und `findings`; jeder Befund
 * nennt genau eins: eine Quelle (`source`, ein Pfad im Projekt, optional mit `:Zeile`) oder `unverified: true`.
 * Dazu optional Wirkung, Unsicherheit, nächster Schritt, Ausschnitt und die Revision des Belegs, und `checks`:
 * Anforderungen mit dem Test, der sie prüfen soll, und dessen Ergebnis.
 *
 * Ein Bericht ist informativ (purpose `report`, mode `informational`): Er hat keine Antwort, keinen offenen
 * Entscheidungsstatus und erhöht keinen Zähler. Der Baustein im Rahmen zeigt nur; Filter und gewählter Befund sind
 * Ansicht. Eine Quelle ist ein Verweis, keine Leseberechtigung (sicherheit.md): Ob die Datei in der Umgebung liegt,
 * prüft der Hauptprozess erst auf Nachfrage der Ansicht, gelesen wird nichts.
 *
 * Ein Test ohne Ergebnis lief nicht, eine Anforderung ohne Test ist ungeprüft; „bestanden“ geht nur mit genanntem
 * Test (Regel unten), damit ein fehlender Test nie als bestanden erscheint.
 *
 * Für den Vergleich zweier Stände und den Folgeauftrag (agent-driven-interactions/31): `rechecked` nennt Befunde eines
 * früheren Stands, die der Agent erneut geprüft und nicht mehr gefunden hat, optional mit der Prüfung dieses Stands,
 * die die Behebung belegen soll (`report-compare.ts` entscheidet, ob sie es tut). `ticket` ist der Pfad des Tickets,
 * in das ein Folgeauftrag aus gewählten Befunden gehen darf (Art `ticket` aus `document-target.ts`); geschrieben
 * wird erst nach Vorschau und Bestätigung des Nutzers.
 */
import * as v from 'valibot'
import { fitsDocument, lockedTarget } from '../document-target'
import { filledText, localIdSchema } from '../ids'
import { breach, type Refusal } from '../reasons'
import { firstRepeat } from './choice'
import { projectPath } from './compose-data'
import type { QuickType } from './quick-type'

/** Höchstens so viele Befunde und Prüfungen hat ein Bericht (Liste im Kurzformat). */
const REPORT_LIMITS = { findings: 50, checks: 50, rechecked: 50 } as const

/** Die Ergebnisse eines gelaufenen Tests. */
const CHECK_RESULTS = ['passed', 'failed', 'skipped'] as const

export const reportFindingSchema = v.strictObject({
  id: localIdSchema,
  text: filledText(2_000),
  /** Die Quelle: ein Pfad im Projekt, optional mit `:Zeile`; anderes bleibt als nicht prüfbar stehen. */
  source: v.exactOptional(filledText(500)),
  /** Eine Behauptung ohne Beleg; sie bleibt als ungeprüft sichtbar. */
  unverified: v.exactOptional(v.literal(true)),
  /** Die Revision, in der der Beleg gilt; fehlt sie, gilt die des Berichts. */
  revision: v.exactOptional(localIdSchema),
  excerpt: v.exactOptional(filledText(4_000)),
  impact: v.exactOptional(filledText(2_000)),
  uncertainty: v.exactOptional(filledText(2_000)),
  next: v.exactOptional(filledText(2_000))
})

const check = v.strictObject({
  id: localIdSchema,
  requirement: filledText(2_000),
  /** Der Test, der die Anforderung prüfen soll; fehlt er, ist sie ungeprüft. */
  test: v.exactOptional(filledText(500)),
  /** Das Ergebnis des Tests; fehlt es, lief der Test nicht. */
  result: v.exactOptional(v.picklist(CHECK_RESULTS)),
  findingIds: v.exactOptional(v.pipe(v.array(localIdSchema), v.maxLength(REPORT_LIMITS.findings)))
})

/** Ein Befund eines früheren Stands, erneut geprüft und nicht mehr gefunden; `check`: die Prüfung dieses Stands. */
const recheck = v.strictObject({ id: localIdSchema, check: v.exactOptional(localIdSchema) })

/** Die Felder eines Berichts; der Inhalt trägt dazu `type`, der Rahmen zeigt genau diese. */
const reportEntries = {
  title: filledText(300),
  revision: localIdSchema,
  summary: v.exactOptional(filledText(2_000)),
  findings: v.pipe(v.array(reportFindingSchema), v.minLength(1), v.maxLength(REPORT_LIMITS.findings)),
  checks: v.exactOptional(v.pipe(v.array(check), v.maxLength(REPORT_LIMITS.checks))),
  rechecked: v.exactOptional(v.pipe(v.array(recheck), v.maxLength(REPORT_LIMITS.rechecked))),
  ticket: v.exactOptional(projectPath)
}

const reportContent = v.strictObject({ type: v.literal('report'), ...reportEntries })

/** Was der Baustein im Rahmen zeigt: der Bericht ohne `type` (Vertrag des Rahmens). */
export const reportFrameSchema = v.object(reportEntries)
export type ReportFrame = v.InferOutput<typeof reportFrameSchema>
export type ReportFinding = ReportFrame['findings'][number]
export type ReportCheck = NonNullable<ReportFrame['checks']>[number]

type ReportRecheck = NonNullable<ReportFrame['rechecked']>[number]

type ReportContent = v.InferOutput<typeof reportContent>

/** Was ein Befund über mehrere Felder falsch macht: genau eins von Quelle und `unverified`. */
function findingProblem(item: ReportFinding, at: string): Refusal<'invalid_input'> | undefined {
  if (item.source === undefined && item.unverified === undefined) return breach(`${at}/source`, 'required')
  return item.source !== undefined && item.unverified ? breach(`${at}/unverified`, 'invalid_value') : undefined
}

/** Was eine Prüfung falsch macht: ein Ergebnis ohne Test, ein Verweis auf einen unbekannten Befund. */
function checkProblem(
  item: ReportCheck,
  at: string,
  findings: ReadonlySet<string>
): Refusal<'invalid_input'> | undefined {
  if (item.result !== undefined && item.test === undefined) return breach(`${at}/test`, 'required')
  const unknown = (item.findingIds ?? []).findIndex((id) => !findings.has(id))
  return unknown < 0 ? undefined : breach(`${at}/findingIds/${unknown}`, 'known_option')
}

/**
 * Was die erneut geprüften Befunde falsch machen: eine ID zweimal, ein Befund, der in diesem Stand noch steht (er ist
 * dann nicht verschwunden), eine unbekannte Prüfung.
 */
function recheckProblem(
  rechecked: readonly ReportRecheck[],
  findings: ReadonlySet<string>,
  checks: ReadonlySet<string>
): Refusal<'invalid_input'> | undefined {
  const twice = firstRepeat(rechecked.map((item) => item.id))
  if (twice !== undefined) return breach(`/content/rechecked/${twice}/id`, 'unique_ids')
  for (const [index, item] of rechecked.entries()) {
    if (findings.has(item.id)) return breach(`/content/rechecked/${index}/id`, 'invalid_value')
    if (item.check !== undefined && !checks.has(item.check))
      return breach(`/content/rechecked/${index}/check`, 'known_option')
  }
  return undefined
}

/** Ein Ticketpfad, wie die Übernahme ihn annimmt: unter `issues/` mit Nummer und nicht gesperrt. */
const ticketProblem = (ticket: string | undefined): Refusal<'invalid_input'> | undefined =>
  ticket === undefined || (fitsDocument('ticket', ticket) && !lockedTarget(ticket))
    ? undefined
    : breach('/content/ticket', 'invalid_value')

/** Die erste Fachregel, die ein Bericht bricht; Pfad ab `/content`. */
function contentProblem({
  findings,
  checks = [],
  rechecked = [],
  ticket
}: ReportContent): Refusal<'invalid_input'> | undefined {
  const twice = firstRepeat(findings.map((item) => item.id))
  if (twice !== undefined) return breach(`/content/findings/${twice}/id`, 'unique_ids')
  for (const [index, item] of findings.entries()) {
    const problem = findingProblem(item, `/content/findings/${index}`)
    if (problem) return problem
  }
  const repeated = firstRepeat(checks.map((item) => item.id))
  if (repeated !== undefined) return breach(`/content/checks/${repeated}/id`, 'unique_ids')
  const known = new Set(findings.map((item) => item.id))
  for (const [index, item] of checks.entries()) {
    const problem = checkProblem(item, `/content/checks/${index}`, known)
    if (problem) return problem
  }
  const checkIds = new Set(checks.map((item) => item.id))
  return recheckProblem(rechecked, known, checkIds) ?? ticketProblem(ticket)
}

const frameOf = ({ type: _type, ...report }: ReportContent): ReportFrame => report

export const reportType: QuickType<'report', ReportContent> = {
  type: 'report',
  content: reportContent,
  rules: contentProblem,
  title: (content) => content.title.trim().slice(0, 200),
  // Ein Bericht hat keine Antwort: Jede Nutzlast ist fremd.
  checkAnswer: (_content, _payload, base) => breach(base, 'invalid_value'),
  fitsSchema: () => false,
  frame: (content) => ({ question: { id: 'report', options: [] }, report: frameOf(content) }),
  answer: () => undefined
}
