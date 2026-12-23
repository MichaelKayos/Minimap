/**
 * Geschlossene Fehlergründe des Interaktionsvertrags v1 (vertrag.md, Prüffälle).
 * Jede Funktion dieses Ordners gibt bei einem Fehler `{ reason }` zurück, nie
 * einen Wurf und nie einen freien Text. `path` zeigt als JSON-Pointer auf das
 * Feld der Eingabe, ohne deren Inhalt zu spiegeln (Kurzformat, Toolfehler).
 */
import * as v from 'valibot'
import type { Refused } from '../file-problem'
import type { PublicationReport } from './publication-report'

export const INTERACTION_REASONS = [
  /** Die Eingabe passt nicht zum Vertrag: Form, Muster, Grenzen oder Nutzschema. */
  'invalid_input',
  /** Wohlgeformt, aber nicht unterstützt: unbekannter Zweck, Modus, Typ, Schlüsselwort oder Vertragsstand. */
  'unsupported',
  /** Die Verbindung darf diese Interaktion nicht lesen oder ändern. */
  'unauthorized',
  /** Gerade nicht verfügbar, etwa Speicher oder Gast. */
  'unavailable',
  /** Veraltete Version oder Revision, abweichende Nutzdaten zum selben Schlüssel oder schon beantwortet. */
  'conflict',
  /** Das optionale Ablaufdatum ist erreicht. */
  'expired',
  /** Die Interaktion ist geschlossen oder abgelehnt. */
  'closed',
  /** Größe, Tiefe oder Anzahl über der veröffentlichten Grenze. */
  'limit_exceeded',
  /** Die Prüfung einer Fassung ist gescheitert. */
  'check_failed'
] as const

type InteractionReason = (typeof INTERACTION_REASONS)[number]

/**
 * Korrekturregeln zu `invalid_input` (Kurzformat, Toolfehler): geschlossen,
 * damit ein Agent seinen Aufruf ohne Freitext berichtigen kann. Eine Regel
 * nennt, was am Feld unter `path` fehlt, nie den gesendeten Wert.
 */
export const INPUT_RULES = [
  /** Das Pflichtfeld fehlt. */
  'required',
  /** Dieses Feld kennt der Vertrag nicht. */
  'unknown_field',
  /** Falsche Art: Text, Zahl, Liste oder Objekt erwartet. */
  'wrong_type',
  /** Nur einer der veröffentlichten Werte ist erlaubt. */
  'allowed_value',
  /** Text ohne sichtbares Zeichen. */
  'not_empty',
  /** Text zu kurz oder zu lang. */
  'too_short',
  'too_long',
  /** Zu wenige oder zu viele Einträge. */
  'too_few',
  'too_many',
  /** Das Muster der Kennung ist verletzt. */
  'pattern',
  /** Zahl außerhalb der Grenzen oder nicht ganzzahlig. */
  'out_of_range',
  'whole_number',
  /** Zeitpunkt nach ISO 8601 mit Zeitzone erwartet. */
  'timestamp',
  /** Zwei Einträge derselben Liste tragen dieselbe ID. */
  'unique_ids',
  /** Der Verweis nennt keine angebotene Option. */
  'known_option',
  /** Das eigene Nutzschema lehnt eine Antwort ab, die der Baustein geben kann. */
  'schema_mismatch',
  /** Der Wert ist unzulässig, ohne genauere Regel. */
  'invalid_value',
  /** Eine Variante der Matrix braucht genau einen Wert je Kriterium (Ticket 44). */
  'one_score_per_criterion',
  /** Mindestens ein Gewicht der Matrix muss positiv sein (Ticket 44). */
  'positive_weight',
  /** Eine Bedingung der Fragerunde nennt keinen früheren Schritt (Ticket 15). */
  'earlier_step',
  /** Die Bedingung einer Quizaufgabe im Pool zeigt auf keine erreichbare Aufgabe desselben Pools (Ticket 32). */
  'in_pool',
  /** Die Teilersetzung nennt keinen eindeutigen Abschnitt der gezeigten Fassung (Ticket 17). */
  'known_section'
] as const

export type InputRule = (typeof INPUT_RULES)[number]

/** Ein abgewiesener Aufruf: einer der Gründe `R`, optional der JSON-Pointer auf das Feld und die Korrekturregel. */
export interface Refusal<R extends InteractionReason = InteractionReason> extends Refused<R> {
  path?: string
  rule?: InputRule
  /** Bei `check_failed` der Bericht der Veröffentlichungsprüfung (Ticket 12): was sperrt und was nur Hinweis ist. */
  check?: PublicationReport
}

export function refuse<R extends InteractionReason>(reason: R, path?: string): Refusal<R> {
  return path === undefined ? { reason } : { reason, path }
}

/**
 * Fester Katalog für close_interaction (vertrag.md, Kernwerkzeuge). Schließen
 * ist nie eine Zustimmung; der Grund sagt nur, warum die Frage nicht mehr gilt.
 */
export const CLOSE_REASONS = [
  /** Der Agent braucht die Antwort nicht mehr (Abbruch ohne Nutzerentscheidung). */
  'cancelled',
  /** Eine neue Interaktion ersetzt diese. */
  'superseded',
  /** Die Frage wurde auf anderem Weg geklärt, etwa im Gespräch. */
  'answered_elsewhere',
  /** Die zugehörige Session ist beendet, ohne Übergabe. */
  'session_ended'
] as const

export const closeReasonSchema = v.picklist(CLOSE_REASONS)

/** JSON-Pointer eines Valibot-Befunds, relativ zu `base`. */
function pointerOf(issues: readonly v.BaseIssue<unknown>[], base = ''): string {
  const keys = (issues[0]?.path ?? []).map((item) => String(item.key))
  return base + keys.map((key) => '/' + key.replaceAll('~', '~0').replaceAll('/', '~1')).join('')
}

/** Ein gescheiterter Valibot-Lauf als `invalid_input` mit Feldpfad. */
export const invalidInput = (issues: readonly v.BaseIssue<unknown>[], base = ''): Refusal<'invalid_input'> =>
  refuse('invalid_input', pointerOf(issues, base))

/** Ein Feld mit Korrekturregel als `invalid_input`. */
export const breach = (path: string, rule: InputRule): Refusal<'invalid_input'> => ({
  reason: 'invalid_input',
  path,
  rule
})

/** Regeln je Valibot-Prüfung, deren Bedeutung nicht von der Art des Werts abhängt. */
const VALIDATION_RULES: Readonly<Record<string, InputRule>> = {
  non_empty: 'not_empty',
  regex: 'pattern',
  min_value: 'out_of_range',
  max_value: 'out_of_range',
  safe_integer: 'whole_number',
  integer: 'whole_number',
  iso_timestamp: 'timestamp',
  picklist: 'allowed_value',
  literal: 'allowed_value',
  variant: 'allowed_value',
  union: 'allowed_value'
}

/** Die Korrekturregel eines Valibot-Befunds; liest vom Wert nur seine Art, nie seinen Inhalt. */
function ruleOf(issue: v.BaseIssue<unknown> | undefined): InputRule {
  if (!issue) return 'invalid_value'
  // `filledText` verlangt ein sichtbares Zeichen über das Muster `\S`.
  if (issue.type === 'regex' && issue.requirement instanceof RegExp && issue.requirement.source === '\\S')
    return 'not_empty'
  const known = VALIDATION_RULES[issue.type]
  if (known) return known
  const list = Array.isArray(issue.input)
  if (issue.type === 'min_length') return list ? 'too_few' : 'too_short'
  if (issue.type === 'max_length') return list ? 'too_many' : 'too_long'
  if (issue.kind !== 'schema') return 'invalid_value'
  if (issue.input === undefined) return 'required'
  // `strictObject` meldet ein fremdes Feld an dessen Schlüssel.
  return issue.type === 'strict_object' && issue.expected === 'never' ? 'unknown_field' : 'wrong_type'
}

/** Ein gescheiterter Valibot-Lauf als `invalid_input` mit Feldpfad und Korrekturregel. */
export const inputBreach = (issues: readonly v.BaseIssue<unknown>[], base = ''): Refusal<'invalid_input'> =>
  breach(pointerOf(issues, base), ruleOf(issues[0]))
