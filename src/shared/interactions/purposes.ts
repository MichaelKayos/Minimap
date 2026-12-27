/**
 * Zweck, Wartemodus und Darstellungsstufe sind drei unabhängige Achsen
 * (vertrag.md, Erweiterung für geführte Entscheidungen; Q10): `purpose`
 * beschreibt die Nutzeraufgabe, `mode` das Warten des Agenten, `level` die
 * Darstellung. Jede Kombination ist gültig.
 *
 * Fehlt `purpose`, folgt er dem Inhaltstyp: Quiz und Bericht (auch die
 * C4-Architektur) haben ihren eigenen Zweck, jede andere Frage, darunter die
 * frühere v1-Auswahlfrage `choice`, gilt als `decision`. Ein unbekannter Wert
 * ist `unsupported`, ein Wert falscher Art `invalid_input`.
 */
import { breach, refuse, type Refusal } from './reasons'

export const PURPOSES = ['decision', 'quiz', 'report'] as const
export type Purpose = (typeof PURPOSES)[number]

/** blocking: der Agent wartet; non-blocking: er arbeitet weiter; informational: keine Antwort nötig. */
export const WAIT_MODES = ['blocking', 'non-blocking', 'informational'] as const
export type WaitMode = (typeof WAIT_MODES)[number]

export const LEVELS = ['quick', 'compose', 'custom'] as const
export type Level = (typeof LEVELS)[number]

interface Framing {
  purpose: Purpose
  mode: WaitMode
  level: Level
}

/** Die drei Achsen, wie sie in der Eingabe stehen; jede darf fehlen. */
interface FramingInput {
  purpose?: unknown
  mode?: unknown
  level?: unknown
}

const OWN_PURPOSE: Readonly<Record<string, Purpose>> = { quiz: 'quiz', report: 'report', architecture: 'report' }

const DEFAULT_MODE: Readonly<Record<Purpose, WaitMode>> = {
  decision: 'blocking',
  quiz: 'informational',
  report: 'informational'
}

const OWN_LEVEL: Readonly<Record<string, Level>> = { compose: 'compose', custom: 'custom' }

/** Der Zweck einer Eingabe ohne `purpose`: aus dem Inhaltstyp, sonst `decision`. */
export const defaultPurpose = (contentType: string): Purpose => OWN_PURPOSE[contentType] ?? 'decision'

/** Ein Wert aus `values`, die Vorgabe, wenn er fehlt, oder der Grund mit Feldpfad. */
function oneOf<T extends string>(
  values: readonly T[],
  raw: unknown,
  fallback: T,
  path: string
): T | Refusal<'invalid_input' | 'unsupported'> {
  if (raw === undefined) return fallback
  if (typeof raw !== 'string') return breach(path, 'wrong_type')
  return values.find((value) => value === raw) ?? refuse('unsupported', path)
}

/** Zweck, Modus und Stufe mit ihren Vorgaben; ein unbekannter Wert wird abgelehnt. */
export function resolveFraming(
  input: FramingInput,
  contentType: string
): Framing | Refusal<'invalid_input' | 'unsupported'> {
  const purpose = oneOf(PURPOSES, input.purpose, defaultPurpose(contentType), '/purpose')
  if (typeof purpose !== 'string') return purpose
  const mode = oneOf(WAIT_MODES, input.mode, DEFAULT_MODE[purpose], '/mode')
  if (typeof mode !== 'string') return mode
  const level = oneOf(LEVELS, input.level, OWN_LEVEL[contentType] ?? 'quick', '/level')
  if (typeof level !== 'string') return level
  return { purpose, mode, level }
}
