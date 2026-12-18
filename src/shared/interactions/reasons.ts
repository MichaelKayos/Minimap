/**
 * Geschlossene Fehlergründe des Interaktionsvertrags v1 (vertrag.md, Prüffälle).
 * Jede Funktion dieses Ordners gibt bei einem Fehler `{ reason }` zurück, nie
 * einen Wurf und nie einen freien Text. `path` zeigt als JSON-Pointer auf das
 * Feld der Eingabe, ohne deren Inhalt zu spiegeln (Kurzformat, Toolfehler).
 */
import * as v from 'valibot'
import type { Refused } from '../file-problem'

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

/** Ein abgewiesener Aufruf: einer der Gründe `R` und optional der JSON-Pointer auf das Feld. */
export interface Refusal<R extends InteractionReason = InteractionReason> extends Refused<R> {
  path?: string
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
