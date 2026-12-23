/**
 * Das Urteil über eine einzelne Antwort (fuehrung.md, Bewertung): ein Bruch
 * aus ganzen Zahlen, leer oder offen für die manuelle Bewertung. Gerundet,
 * begrenzt und um Hinweise gekürzt wird erst in quiz-scoring.ts.
 *
 * - Leer ist eine fehlende Antwort, Text nur aus Leerraum, eine leere Auswahl
 *   und jede Antwort in falscher Form (gespeicherte Daten fallen auf leer).
 * - Mehrfachwahl verlangt ohne Teilpunkte die exakte Menge.
 * - Zuordnung, Reihenfolge, Lückentext und Bildmarkierung (Ticket 39) zählen
 *   Treffer und Fehler wie die Mehrfachwahl: ohne Teilpunkte alles oder nichts,
 *   mit Teilpunkten je Treffer und Abzug je Fehler. Eine offene Zuordnung oder
 *   leere Lücke ist kein Fehler; eine Folge, die nicht jeden Eintrag genau einmal
 *   nennt, ist leer (wie jede falsch geformte Antwort).
 * - Kurztext wird nach den Regeln der Aufgabe angeglichen, immer kanonisch (NFC).
 * - Zahlen werden als Dezimaltext mit ganzen Zahlen verglichen, nie als
 *   Gleitkomma; ohne Tausendertrennzeichen und Exponent.
 */
import * as v from 'valibot'
import { parsedOr } from '../util/lenient'
import type { QuizTask, TaskOf } from './quiz-model'

/** Ein Urteil: `num / den` der Punkte (`num` darf negativ sein, `den` ist positiv), leer oder offen. */
export type Judgement = { kind: 'empty' } | { kind: 'pending' } | { kind: 'fraction'; num: number; den: number }

const EMPTY: Judgement = { kind: 'empty' }
const RIGHT: Judgement = { kind: 'fraction', num: 1, den: 1 }
const WRONG: Judgement = { kind: 'fraction', num: 0, den: 1 }

const verdict = (right: boolean): Judgement => (right ? RIGHT : WRONG)

const filledText = v.pipe(v.string(), v.regex(/\S/))
const chosenIds = v.pipe(v.array(v.string()), v.minLength(1))

/** Der gelesene Wert oder `undefined`, wenn die Antwort leer oder falsch geformt ist. */
const filled = parsedOr

type PartialRule = TaskOf<'multiple'>['partial']

/** Treffer und Fehler von `total` möglichen: ohne Teilpunkte alles oder nichts, sonst gewichtet mit Abzug. */
function counted(hits: number, wrong: number, total: number, partial: PartialRule): Judgement {
  if (!partial) return verdict(hits === total && wrong === 0)
  const { perCorrect, perWrong } = partial
  return { kind: 'fraction', num: perCorrect * hits - perWrong * wrong, den: perCorrect * total }
}

/** Mehrfachwahl und Bildmarkierung: die gewählten IDs gegen die richtige Menge. */
function judgeSet(task: { correct: string[]; partial?: PartialRule }, answer: unknown): Judgement {
  const chosen = filled(chosenIds, answer)
  if (!chosen) return EMPTY
  const picked = new Set(chosen)
  const hits = task.correct.filter((id) => picked.has(id)).length
  return counted(hits, picked.size - hits, task.correct.length, task.partial)
}

const textRecord = v.record(v.string(), v.string())

/** Die gefüllten Einträge einer Antwort je bekannter ID (Zuordnung, Lücken); leer ohne einen. */
function filledEntries(ids: readonly string[], answer: unknown): Map<string, string> | undefined {
  const given = filled(textRecord, answer)
  if (!given || Array.isArray(answer)) return undefined
  const entries = ids.flatMap((id) => {
    const value = Object.hasOwn(given, id) ? given[id] : undefined
    return value !== undefined && /\S/u.test(value) ? [[id, value] as const] : []
  })
  return entries.length ? new Map(entries) : undefined
}

function judgeMatching(task: TaskOf<'matching'>, answer: unknown): Judgement {
  const given = filledEntries(
    task.prompts.map((prompt) => prompt.id),
    answer
  )
  if (!given) return EMPTY
  const hits = task.prompts.filter((prompt) => given.get(prompt.id) === prompt.match).length
  return counted(hits, given.size - hits, task.prompts.length, task.partial)
}

function judgeOrdering(task: TaskOf<'ordering'>, answer: unknown): Judgement {
  const order = filled(chosenIds, answer)
  const known = new Set(task.items.map((item) => item.id))
  if (!order || order.length !== known.size || new Set(order).size !== known.size) return EMPTY
  if (!order.every((id) => known.has(id))) return EMPTY
  const hits = order.filter((id, index) => task.correct[index] === id).length
  return counted(hits, order.length - hits, order.length, task.partial)
}

type Normalize = TaskOf<'short_text'>['normalize']

/** Kurztext nach den Regeln der Aufgabe: Leerraum, Schreibung in ihrer Sprache, diakritische Zeichen. */
function normalized(value: string, rules: Normalize): string {
  let result = value.normalize('NFC')
  if (rules.whitespace === 'collapse') result = result.trim().replace(/\s+/gu, ' ')
  if (rules.case === 'ignore') result = result.toLocaleLowerCase(rules.locale)
  if (rules.diacritics === 'ignore') result = result.normalize('NFD').replace(/\p{M}/gu, '').normalize('NFC')
  return result
}

function judgeCloze(task: TaskOf<'cloze'>, answer: unknown): Judgement {
  const given = filledEntries(
    task.gaps.map((gap) => gap.id),
    answer
  )
  if (!given) return EMPTY
  const right = (accepted: readonly string[], value: string | undefined) =>
    value !== undefined &&
    accepted.some((each) => normalized(each, task.normalize) === normalized(value, task.normalize))
  const hits = task.gaps.filter((gap) => right(gap.accepted, given.get(gap.id))).length
  return counted(hits, given.size - hits, task.gaps.length, task.partial)
}

function judgeShortText(task: TaskOf<'short_text'>, answer: unknown): Judgement {
  const given = filled(filledText, answer)
  if (given === undefined) return EMPTY
  const mine = normalized(given, task.normalize)
  return verdict(task.accepted.some((accepted) => normalized(accepted, task.normalize) === mine))
}

/** Eine Dezimalzahl als Vorzeichen, Ganzzahl- und Nachkommaziffern. */
interface Decimal {
  negative: boolean
  whole: string
  fraction: string
}

const NUMBER_PATTERN = /^([+-]?)(\d+)(?:([.,])(\d+))?\s*(.*)$/su
const SEPARATORS = { point: ['.'], comma: [','], either: ['.', ','] } as const

/** Die Zahl einer Antwort, wenn Trennzeichen und Einheit passen; sonst `undefined`. */
function readNumber(task: TaskOf<'number'>, text: string): Decimal | undefined {
  const match = NUMBER_PATTERN.exec(text.trim())
  if (!match) return undefined
  const [, sign = '', whole = '', separator, fraction = '', rest = ''] = match
  const allowed: readonly string[] = SEPARATORS[task.decimalSeparator]
  if (separator !== undefined && !allowed.includes(separator)) return undefined
  const unit = rest.trim()
  if (unit === '' ? task.unitRequired : !task.units.includes(unit)) return undefined
  return { negative: sign === '-', whole, fraction }
}

/** Die Lösung der Aufgabe; ihr Muster prüft schon das Schema. */
function decimalOf(text: string): Decimal {
  const [whole = '', fraction = ''] = text.replace(/^-/, '').split('.')
  return { negative: text.startsWith('-'), whole, fraction }
}

/** Eine Dezimalzahl als ganze Zahl in Einheiten von 10^-scale. */
function scaled(decimal: Decimal, scale: number): bigint {
  const digits = BigInt(decimal.whole + decimal.fraction.padEnd(scale, '0'))
  return decimal.negative ? -digits : digits
}

function judgeNumber(task: TaskOf<'number'>, answer: unknown): Judgement {
  const given = filled(filledText, answer)
  if (given === undefined) return EMPTY
  const mine = readNumber(task, given)
  if (!mine) return WRONG
  const value = decimalOf(task.value)
  const tolerance = decimalOf(task.tolerance)
  const scale = Math.max(mine.fraction.length, value.fraction.length, tolerance.fraction.length)
  const distance = scaled(mine, scale) - scaled(value, scale)
  const limit = scaled(tolerance, scale)
  return verdict(distance <= limit && -distance <= limit)
}

/** Einzelwahl und Wahr/Falsch: genau die Lösung; eine leere ID gilt als keine Antwort. */
function judgeChoice<T extends string | boolean>(chosen: T | undefined, correct: T): Judgement {
  return chosen === undefined || chosen === '' ? EMPTY : verdict(chosen === correct)
}

/** Das Urteil über die Antwort zu einer Aufgabe; manueller Freitext bleibt offen. */
export function judge(task: QuizTask, answer: unknown): Judgement {
  switch (task.kind) {
    case 'single':
      return judgeChoice(filled(v.string(), answer), task.correct)
    case 'true_false':
      return judgeChoice(filled(v.boolean(), answer), task.correct)
    case 'multiple':
    case 'hotspot':
      return judgeSet(task, answer)
    case 'matching':
      return judgeMatching(task, answer)
    case 'ordering':
      return judgeOrdering(task, answer)
    case 'cloze':
      return judgeCloze(task, answer)
    case 'short_text':
      return judgeShortText(task, answer)
    case 'number':
      return judgeNumber(task, answer)
    case 'free_text':
      return filled(filledText, answer) === undefined ? EMPTY : { kind: 'pending' }
  }
}
