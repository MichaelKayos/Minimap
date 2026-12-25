/**
 * Was der Nutzer im Leitstand geklickt hat, aus dem Export der Datenbank des Artefakts: `db_list` mit `as_file` schreibt je
 * Sammlung eine Datei mit einem Dokument je Zeile. Zu welcher Sammlung ein Dokument gehört, zeigen seine Felder.
 */
import * as v from 'valibot'
import { isRecord } from '../../src/shared/util/as-object.ts'
import { maskText } from '../../src/shared/util/mask-secrets.ts'
import { TEXT } from './beschriftung.ts'
import { parseJson } from './json.ts'
import { questionId, sameText } from './fragen.ts'
import type { Overview } from './rechnen.ts'
import { type Pace, PACES, type Question, type Run } from './schema.ts'

const base = { at: v.optional(v.string()), gelesen: v.optional(v.unknown()) }
const document = v.object({
  id: v.pipe(v.string(), v.regex(/^[\w-]{1,200}$/)),
  version: v.optional(v.number()),
  data: v.union([
    v.object({
      question: v.string(),
      text: v.string(),
      choice: v.optional(v.string()),
      recommendation: v.optional(v.string()),
      ...base
    }),
    v.object({ value: v.picklist(PACES), ...base }),
    v.object({ text: v.string(), ...base })
  ])
})
type Document = v.InferOutput<typeof document>
type Answer = Extract<Document['data'], { question: string }>

const parsed = (part: string): unknown => {
  const read = parseJson(part)
  return read.problem === undefined ? read.value : undefined
}

interface Item {
  /** Wo es steht, für die Meldung. */
  place: string
  value: unknown
}

/** Was in der Datei steht: je Zeile ein Teil oder die Einträge einer Liste; leere Zeilen zählen nur für den Platz. */
function itemsOf(text: string): Item[] {
  const whole = parsed(text)
  if (whole === undefined)
    return text
      .split('\n')
      .flatMap((line, at) => (line.trim() ? [{ place: `Zeile ${at + 1}`, value: parsed(line) }] : []))
  const found = isRecord(whole) && 'docs' in whole ? whole['docs'] : whole
  return Array.isArray(found)
    ? found.map((value, at) => ({ place: `Eintrag ${at + 1}`, value }))
    : [{ place: 'Zeile 1', value: found }]
}

/** Alle Dokumente der Datei; was keines ist, nennt `strangeIn`. */
export const readExport = (text: string): Document[] =>
  itemsOf(text).flatMap(({ value }) => {
    const read = v.safeParse(document, value)
    return read.success ? [read.output] : []
  })

/** `db_list` schreibt unter die Dokumente, wie viele es sind. */
const isSummary = (value: unknown): value is Record<string, unknown> =>
  isRecord(value) && typeof value['count'] === 'number' && !('id' in value) && !('data' in value)

/** Der Platz und, wo es eine gibt, die Kennung von allem, was nicht passt: Es sieht sonst aus, als wäre nichts geklickt. */
export const strangeIn = (text: string): string[] =>
  itemsOf(text).flatMap(({ place, value }) => {
    if (isSummary(value) || v.is(document, value)) return []
    const id = isRecord(value) ? value['id'] : undefined
    return [typeof id === 'string' ? `${place} (${maskText(id.slice(0, 80))})` : place]
  })

/** Ob die Datei aus der Datenbank stammt: Dokumente, eine leere Sammlung oder gar nichts. */
export const isExport = (text: string): boolean =>
  !text.trim() ||
  itemsOf(text).some(({ value }) => isRecord(value) && 'id' in value && 'data' in value) ||
  itemsOf(text).every(({ value }) => isSummary(value) && value['count'] === 0)

const collectionOf = ({ data }: Document): string =>
  'question' in data ? 'answers' : 'value' in data ? 'steuerung' : 'nachrichten'

/** Je Dokument die neueste Fassung, auch wenn es in mehreren Exporten steht; eine alte Antwort gewinnt nie. */
function newest(documents: readonly Document[]): Document[] {
  const byPath = new Map<string, Document>()
  // Erst die Fassung, dann die Quittung, dann die Zeit; gleich breit geschrieben, damit der Vergleich als Text stimmt.
  const age = ({ version = 0, data }: Document): string =>
    `${String(version).padStart(16, '0')} ${data.gelesen ? 1 : 0} ${data.at ?? ''}`
  for (const one of documents) {
    const path = `${collectionOf(one)}/${one.id}`
    const held = byPath.get(path)
    if (!held || age(one) > age(held)) byPath.set(path, one)
  }
  return [...byPath.values()]
}

interface Receipt {
  op: 'merge'
  path: string
  ifVersion?: number
  data: { gelesen: string; ergebnis: string }
}

interface Inbox {
  /** Was in `lauf.json` einzutragen ist; die Frage eines Fachbereichs kommt mit ihrem Text dazu. */
  answers: { id: string; text?: string; answer: string }[]
  /** Das neue Tempo, wenn der Nutzer eines gewählt hat. */
  pace?: Pace
  lines: string[]
  receipts: Receipt[]
}

const answerText = ({ choice, recommendation, text }: Answer): string =>
  choice === 'empfehlung' && recommendation ? TEXT.answers.accepted(recommendation) : text

/** Die Frage zur Antwort: unter ihrer Kennung oder, wenn sie seit dem Klick eine andere bekam, die eine mit demselben Text. */
function askedOf(id: string, text: string, all: readonly Question[]): Question | undefined {
  const here = all.find((one) => questionId(one) === id)
  if (here && sameText(text, here.text)) return here
  const same = all.filter((one) => sameText(text, one.text))
  return new Set(same.map(questionId)).size === 1 ? same[0] : here
}

interface Assigned {
  id: string
  asked: Question | undefined
  /** Ob der Nutzer genau diese Frage vor sich hatte. */
  matches: boolean
}

function assign({ id: clicked }: Document, { question }: Answer, all: readonly Question[]): Assigned {
  const asked = askedOf(clicked, question, all)
  return { id: asked ? questionId(asked) : clicked, asked, matches: !!asked && sameText(question, asked.text) }
}

const timeOf = ({ data }: Document): number => Date.parse(data.at ?? '') || 0

/**
 * Je Frage das Dokument mit dem spätesten Klick, auch ein schon quittiertes: Wechselte ihre Kennung zwischen zwei Klicks,
 * liegen zwei Antworten unter verschiedenen Pfaden, und `version` zählt nur innerhalb eines Pfads.
 */
function latestAnswers(documents: readonly Document[], all: readonly Question[]): Set<Document> {
  const latest = new Map<string, Document>()
  // Bei gleicher Zeit entscheidet der Pfad, nicht die Reihenfolge im Export.
  for (const doc of documents.toSorted((a, b) => timeOf(b) - timeOf(a) || (a.id < b.id ? -1 : 1))) {
    if (!('question' in doc.data)) continue
    const { id, matches } = assign(doc, doc.data, all)
    if (matches && !latest.has(id)) latest.set(id, doc)
  }
  return new Set(latest.values())
}

/** Was dem Nutzer und dem Art-Director zu einer Antwort zu sagen ist. */
interface Outcome {
  /** Für die Quittung auf der Seite. */
  result: string
  /** Nur wenn sie einzutragen ist. */
  enter?: Inbox['answers'][number]
  /** Eine zweite Zeile, wo einer etwas entscheiden muss. */
  hint?: string
}

/** Ob die Antwort auf `asked` in `lauf.json` gehört; `own` ist die Frage, wie sie dort steht. */
function entryFor(id: string, answer: string, asked: Question, own: Question | undefined): Outcome {
  const { entered, known, kept, conflict } = TEXT.answers
  if (own?.answer === answer) return { result: known }
  if (own?.answer) {
    const held = maskText(own.answer)
    return { result: kept(held), hint: conflict(id, held) }
  }
  return { result: entered, enter: { id, ...(own ? {} : { text: asked.text }), answer } }
}

/** Ordnet neue Dokumente den offenen Fragen zu. Was schon quittiert ist, kommt nicht noch einmal. */
export function sortInbox(
  documents: readonly Document[],
  run: Run,
  { questions: open, relay }: Pick<Overview, 'questions' | 'relay'>,
  at: string
): Inbox {
  const inbox: Inbox = { answers: [], lines: [], receipts: [] }
  const relays: string[] = []
  const receipt = (doc: Document, ergebnis: string): void => {
    inbox.receipts.push({
      op: 'merge',
      path: `${collectionOf(doc)}/${doc.id}`,
      ...(doc.version ? { ifVersion: doc.version } : {}),
      data: { gelesen: at, ergebnis }
    })
  }
  const { outdated, gone, superseded } = TEXT.answers
  const all = [...open, ...run.questions]
  const newestDocuments = newest(documents)
  const latest = latestAnswers(newestDocuments, all)
  /** Die Fachbereiche, die die Antwort noch brauchen. */
  const waitingFor = (id: string): string[] => [
    ...(open.find((one) => one.id === id)?.askedBy ?? []),
    ...relay.flatMap((one) => (one.id === id ? one.to : []))
  ]
  const outcomeOf = (doc: Document, { id, asked, matches }: Assigned, answer: string): Outcome => {
    if (!asked) return { result: gone }
    if (!matches) return { result: outdated }
    if (!latest.has(doc)) return { result: superseded }
    const to = waitingFor(id)
    if (to.length) relays.push(TEXT.answers.relay(id, to.join(', ')))
    const own = run.questions.find((one) => questionId(one) === id)
    return entryFor(id, answer, asked, own)
  }
  const answered = (doc: Document, data: Answer): void => {
    const answer = answerText(data)
    const assigned = assign(doc, data, all)
    const { result, enter, hint } = outcomeOf(doc, assigned, answer)
    inbox.lines.push(`Antwort „${assigned.id}“: ${maskText(answer)} (${result})`, ...(hint ? [`  ${hint}`] : []))
    receipt(doc, result)
    if (enter) inbox.answers.push(enter)
  }
  for (const doc of newestDocuments.filter(({ data }) => !data.gelesen)) {
    const { data } = doc
    if ('question' in data) answered(doc, data)
    else {
      if ('value' in data) inbox.pace = data.value
      inbox.lines.push(
        'value' in data ? `Tempo: ${TEXT.page.pace[data.value]} (${data.value})` : `Nachricht: ${maskText(data.text)}`
      )
      receipt(doc, TEXT.answers.read)
    }
  }
  inbox.lines.push(...relays)
  return inbox
}
