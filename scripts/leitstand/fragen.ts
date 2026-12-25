/**
 * Die Fragen an den Nutzer aus allen Laufdateien und ihre Kennungen. Unter der Kennung liegt die Antwort in der Datenbank
 * der Seite: Sie hängt darum nur an Kennung und Wortlaut der Frage, nie an ihrem Platz, und keine Frage bekommt die einer
 * anderen. Ohne Node.
 */
import { maskText } from '../../src/shared/util/mask-secrets.ts'
import { textDigest } from '../../src/shared/util/text-digest.ts'
import { TEXT } from './beschriftung.ts'
import type { Question, Run } from './schema.ts'
import { grouped } from './vereinen.ts'

const SPELLED: Record<string, string> = { ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss' }
const LONGEST = 60
const HASH = 8

/** `base`, gekürzt, mit einem kurzen Hash von `of`: zusammen nie länger, als eine Kennung sein darf. */
const hashed = (base: string, of: string): string =>
  `${base.slice(0, LONGEST - HASH - 1).replace(/-+$/u, '') || 'frage'}-${textDigest(of).slice(0, HASH)}`

/**
 * Die Kennung einer Frage aus ihrer eigenen oder ihrem Text. Ginge dabei mehr verloren als Leerraum und das Fragezeichen am
 * Ende, hängt ein Hash daran, damit zwei Fragen nie dieselbe bekommen („C++“ und „C#“).
 */
export function questionId({ id, text }: { id?: string | null | undefined; text?: string }): string {
  const given = (id ?? text ?? '').toLowerCase().normalize('NFC')
  if (!given) return 'frage'
  const spelled = given
    .replace(/[äöüß]/gu, (char) => SPELLED[char] ?? char)
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
  const plain = spelled.replace(/[^a-z0-9]+/gu, '-')
  const complete = /[a-z0-9]/u.test(plain) && !/[^a-z0-9\s-]/u.test(spelled.replace(/\?$/u, ''))
  return complete && plain.length <= LONGEST ? plain : hashed(plain, given)
}

/** Gleich ist eine Frage auch dann, wenn einer von beiden Zugangsdaten darin ausgeblendet hat. */
export const sameText = (a: string | null | undefined, b: string): boolean =>
  a === b || (!!a && maskText(a) === maskText(b))

export interface QuestionView extends Question {
  id: string
  /** Wer fragt. */
  from: string
  /** Fachbereiche, in deren Datei die Frage noch ohne Antwort steht. */
  askedBy: string[]
  /** Wer die Antwort gab, wenn sie nur einem früheren Wortlaut (`asks`) galt und nicht der Frage, wie sie hier steht. */
  borrowed?: string | undefined
  /** Jemand fragt wörtlich, was hier steht, und hat keine Antwort: Eine geborgte zählt dann nicht. */
  asked?: boolean
}
type Questions = Map<string, QuestionView>

type Same = (held: Question, question: Question) => boolean
const sameWording: Same = (held, { text }) => sameText(held.text, text)
/** `asks` nennt den Wortlaut eines Fachbereichs; eine zweite Frage in `lauf.json` meint es nie. */
const sameQuestion: Same = (held, question) => sameWording(held, question) || sameText(held.asks, question.text)

/** Unter dieser Kennung steht `question` schon, oder sie ist für sie frei; belegte überspringt die Suche. */
function placeOf(question: Question, questions: Questions, first: string, same: Same = sameQuestion): string {
  for (let id = first, round = 0; ; id = hashed(first, `${++round} ${question.text}`)) {
    const held = questions.get(id)
    if (!held || same(held, question)) return id
  }
}

interface Asked {
  question: Question
  /** Der Fachbereich, der fragt; ohne ihn steht die Frage in `lauf.json`. */
  by?: string
}

/** Eine Antwort auf den Wortlaut, der hier steht, geht einer vor, die nur dem früheren galt. */
function takeAnswer(held: QuestionView, { question, by }: Asked): void {
  const fits = sameText(held.text, question.text)
  if (!question.answer || (held.answer && !(held.borrowed && fits))) return
  held.answer = question.answer
  held.borrowed = fits ? undefined : (by ?? TEXT.lead)
}

const FILLED = ['short', 'recommendation', 'why', 'blocks'] as const
/** Nimmt die Frage auf. Steht sie schon da, gilt die erste Fassung; was nur die zweite weiß, kommt dazu. */
function add(questions: Questions, id: string, asked: Asked): void {
  const { question, by } = asked
  const askedBy = by && !question.answer ? [by] : []
  const held = questions.get(id)
  if (!held) questions.set(id, { ...question, id, from: by ?? TEXT.lead, askedBy, borrowed: undefined })
  else {
    takeAnswer(held, asked)
    if (!question.answer && sameText(held.text, question.text)) held.asked = true
    for (const key of FILLED) held[key] ||= question[key]
    held.askedBy.push(...askedBy)
  }
}

/**
 * Die Fragen der Fachbereiche nach Kennung. Eine Frage, die der Art-Director führt, gilt in seiner Fassung und behält seine
 * Kennung; formuliert er um, steht der Wortlaut des Fachbereichs in `asks`. Die Antwort nennt, was doppelt vergeben ist.
 */
function addDepartments(questions: Questions, asked: readonly Asked[]): string[] {
  const fresh: Asked[] = []
  for (const one of asked) {
    const id = questionId(one.question)
    const known = [id, placeOf(one.question, questions, hashed(id, one.question.text))].find((at) => {
      const held = questions.get(at)
      return held && sameQuestion(held, one.question)
    })
    if (known) add(questions, known, one)
    else fresh.push(one)
  }
  return [...grouped(fresh, ({ question }) => questionId(question))].flatMap(([id, group]) => {
    const clash = questions.has(id) || new Set(group.map(({ question }) => maskText(question.text))).size > 1
    // Bei einem Streit trägt jede Fassung ihren Hash, sonst hinge die Kennung daran, wer zuerst gelesen wird.
    for (const one of group) {
      const place = clash ? placeOf(one.question, questions, hashed(id, one.question.text)) : id
      add(questions, place, one)
    }
    return clash && group.some(({ question }) => !question.answer) ? [id] : []
  })
}

/** Eine Antwort gilt nur dem Wortlaut, auf den sie gegeben wurde: Fragt jemand den neuen, bleibt die Frage offen. */
const settled = ({ asked, ...question }: QuestionView): QuestionView =>
  asked && question.borrowed ? { ...question, answer: undefined, borrowed: undefined } : question

/** Die Fragen aller Dateien, jede einmal; eine andere Frage unter derselben Kennung verschwindet nie. */
export function questionsOf(run: Run, files: readonly { title: string; questions: readonly Question[] }[]) {
  const questions: Questions = new Map()
  const twice = run.questions.flatMap((question) => {
    const id = questionId(question)
    const place = placeOf(question, questions, id, sameWording)
    add(questions, place, { question })
    return place === id || question.answer ? [] : [id]
  })
  const asked = files.flatMap(({ title, questions: own }) => own.map((question) => ({ question, by: title })))
  const clashes = [...twice, ...addDepartments(questions, asked)]
  const all = [...questions.values()].map(settled)
  return {
    open: all.filter(({ answer }) => !answer),
    /** Kennungen, unter denen verschiedene Fragen stehen. */
    clashes: [...new Set(clashes)],
    /** Nicht mehr offen, aber die Antwort galt nur dem früheren Wortlaut: ohne Hinweis bliebe die Frage verborgen. */
    borrowed: all.flatMap(({ id, text, borrowed }) => (borrowed ? [{ id, text, from: borrowed }] : [])),
    /** Beantwortet, aber der Fachbereich weiß es noch nicht. */
    relay: all.filter(({ answer, askedBy }) => answer && askedBy.length).map(({ id, askedBy }) => ({ id, to: askedBy }))
  }
}
