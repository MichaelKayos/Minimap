/**
 * Der Bericht der Veröffentlichungsprüfung einer Custom-Seite (agent-driven-interactions/12;
 * Q30, Q62–Q64; sicherheit.md „Ressourcen vor Veröffentlichung in unveränderlichen Stand
 * kopieren“; vertrag.md „Beim Veröffentlichen … ablehnen“). Rein und ohne Wurf.
 *
 * Jede Prüfung steht im Bericht, mit `passed`, `failed` oder `skipped` samt Grund: Eine
 * ausgelassene Prüfung ist als solche sichtbar, nie stillschweigend grün. Ein Befund hat
 * eine Art aus einer geschlossenen Liste; die Schwere folgt fest aus der Art. Funktions-
 * und Sicherheitsfehler sperren die Veröffentlichung, Gestaltungshinweise gehen nur an
 * den Agenten (Q64). Ein Befund trägt höchstens den Pfad einer Datei im Paket, die ID
 * einer Frage oder Aufgabe und eine Breite, nie Inhalt der Seite oder Text einer Meldung.
 */
import * as v from 'valibot'

/** Die Prüfungen in fester Reihenfolge. */
export const PUBLICATION_CHECKS = [
  /** Paketordner und Dateien: im Arbeitsordner, ohne Verweis, in den Grenzen. */
  'paths',
  /** Verweise der Seite: nur Dateien des eigenen Pakets, kein Netz, kein Ausbruch. */
  'resources',
  /** Der Antwortweg: Einstieg da, die Seite meldet eine Auswahl über das SDK. */
  'answer',
  /** Pfade und Bewertung der Fachdaten (Regeln aus 26 und 27). */
  'model',
  /** Der Prüflauf im isolierten Gast: Laden, Fehler, Anfragen und mehrere Breiten. */
  'render'
] as const

type PublicationCheck = (typeof PUBLICATION_CHECKS)[number]

/** Warum eine Prüfung ausgelassen wurde. */
const SKIP_REASONS = [
  /** Die Seite hat nichts, was diese Prüfung prüft (etwa keine Fachdaten). */
  'not_applicable',
  /** Die App kann diese Prüfung hier nicht ausführen (kein Prüflauf verfügbar). */
  'unavailable',
  /** Eine vorherige Prüfung sperrt schon; diese lief darum nicht. */
  'prerequisite_failed'
] as const

type SkipReason = (typeof SKIP_REASONS)[number]

const SEVERITIES = ['security', 'function', 'design'] as const
type Severity = (typeof SEVERITIES)[number]

/** Jede Art eines Befunds mit ihrer festen Schwere. */
const KINDS = {
  /** Paket oder Verweis verlässt Arbeitsordner oder Paket. */
  path_escape: 'security',
  /** Ein Verweis, eine Junction oder ein harter Link im Paket. */
  linked_file: 'security',
  /** Eine Ressource aus dem Netz oder einem fremden Schema. */
  foreign_resource: 'security',
  /** Der Paketordner fehlt. */
  missing_package: 'function',
  /** Die HTML-Datei des Einstiegs fehlt. */
  missing_entry: 'function',
  /** Ein Verweis nennt eine Datei, die das Paket nicht ausliefert. */
  missing_resource: 'function',
  /** Mehr Dateien oder Bytes als erlaubt. */
  too_large: 'function',
  /** Keine Stelle der Seite meldet eine Auswahl (`minimap.select`). */
  no_answer_path: 'function',
  /** Die Seite lud im Prüflauf nicht. */
  load_failed: 'function',
  /** Ein Skriptfehler im Prüflauf. */
  runtime_error: 'function',
  /** Bedingungen bilden einen Kreis. */
  cycle: 'function',
  /** Eine Bedingung nennt eine Frage oder Option, die es nicht gibt. */
  invalid_jump: 'function',
  /** Eine Pflichtaufgabe ist auf keinem Weg erreichbar. */
  unreachable_required: 'function',
  /** Lösung, Punkte und Schwelle widersprechen sich. */
  contradictory_scoring: 'function',
  /** Die Fachdaten haben nicht die Form des Vertrags. */
  invalid_model: 'function',
  /** Eine Datei, die das Schema nicht ausliefert (Name oder Endung). */
  unserved_file: 'design',
  /** Der Einstieg hat kein `<meta name="viewport">`. */
  no_viewport: 'design',
  /** Eine feste Breite über der schmalsten geprüften Breite. */
  fixed_width: 'design',
  /** Waagrechter Überlauf bei einer geprüften Breite. */
  overflow: 'design'
} as const satisfies Record<string, Severity>

type FindingKind = keyof typeof KINDS

const FINDING_KINDS = Object.keys(KINDS) as [FindingKind, ...FindingKind[]]

export const severityOf = (kind: FindingKind): Severity => KINDS[kind]

/** Was eine Prüfung über einen Befund weiß; Prüfung und Schwere ergänzt der Bericht. */
export interface FindingInput {
  kind: FindingKind
  /** Die Datei im Paket, in der der Befund steht (mit `/`). */
  file?: string
  /** Die Datei im Paket, die ein Verweis nennt und die fehlt. */
  target?: string
  /** Die ID der Frage oder Aufgabe. */
  at?: string
  /** Die geprüfte Breite in CSS-Pixeln. */
  width?: number
}

/** Was eine Prüfung ergab: ihre Befunde oder warum sie ausgelassen wurde. */
export type CheckOutcome = readonly FindingInput[] | { skipped: SkipReason }

const text = v.pipe(v.string(), v.maxLength(1_024))

const findingSchema = v.strictObject({
  check: v.picklist(PUBLICATION_CHECKS),
  kind: v.picklist(FINDING_KINDS),
  severity: v.picklist(SEVERITIES),
  file: v.exactOptional(text),
  target: v.exactOptional(text),
  at: v.exactOptional(text),
  width: v.exactOptional(v.pipe(v.number(), v.safeInteger(), v.minValue(1), v.maxValue(10_000)))
})

const checkSchema = v.strictObject({
  check: v.picklist(PUBLICATION_CHECKS),
  status: v.picklist(['passed', 'failed', 'skipped']),
  skipped: v.exactOptional(v.picklist(SKIP_REASONS))
})

/** Der Bericht als Daten, für den Weg über die Pipe zum Agenten. */
export const publicationReportSchema = v.strictObject({
  checks: v.pipe(v.array(checkSchema), v.maxLength(PUBLICATION_CHECKS.length)),
  findings: v.pipe(v.array(findingSchema), v.maxLength(200))
})

export type PublicationReport = v.InferOutput<typeof publicationReportSchema>
type Finding = PublicationReport['findings'][number]

/** Höchstens so viele Befunde trägt ein Bericht; die ersten zählen. */
const MAX_FINDINGS = 200

const blocking = (finding: { kind: FindingKind }): boolean => severityOf(finding.kind) !== 'design'

/** Der Bericht aus den Ergebnissen aller Prüfungen. */
export function publicationReport(outcomes: Readonly<Record<PublicationCheck, CheckOutcome>>): PublicationReport {
  const checks: PublicationReport['checks'] = []
  const findings: Finding[] = []
  for (const check of PUBLICATION_CHECKS) {
    const outcome = outcomes[check]
    if ('skipped' in outcome) {
      checks.push({ check, status: 'skipped', skipped: outcome.skipped })
      continue
    }
    checks.push({ check, status: outcome.some(blocking) ? 'failed' : 'passed' })
    for (const finding of outcome) findings.push({ check, ...finding, severity: severityOf(finding.kind) })
  }
  return { checks, findings: findings.slice(0, MAX_FINDINGS) }
}

/** Ob der Bericht die Veröffentlichung sperrt: eine gescheiterte Prüfung oder ein sperrender Befund. */
export const blocksPublication = (report: PublicationReport): boolean =>
  report.checks.some((check) => check.status === 'failed') || report.findings.some(blocking)
