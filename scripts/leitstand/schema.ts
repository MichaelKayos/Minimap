/**
 * Der Aufbau der Laufdateien des Leitstands: `lauf.json` (das Vorhaben) und je Fachbereich eine eigene Datei. Unbekannte
 * Felder bleiben erlaubt, damit eine neuere Datei lesbar bleibt. Die Meldung jedes Schemas ist das Erwartete als Wort;
 * `problems` macht daraus Datei, Feld und Erwartung.
 */
import * as v from 'valibot'
import { isRecord } from '../../src/shared/util/as-object.ts'

const TIME = 'Zeitpunkt wie 2026-01-05T10:30:00Z'
const COUNT = 'ganze Zahl ab 0'
const FREE = '„frei“ oder „nicht frei“'
const COMMIT = 'Commit mit mindestens sieben Hexzeichen'

const text = v.string('Text')
const name = v.pipe(v.string('Text'), v.minLength(1, 'Text, nicht leer'))
const time = v.pipe(
  v.string(TIME),
  v.check((value) => !Number.isNaN(Date.parse(value)), TIME)
)
const count = v.pipe(v.number(COUNT), v.integer(COUNT), v.minValue(0, COUNT))
const object = <const T extends v.ObjectEntries>(entries: T) => v.looseObject(entries, 'Objekt')
const list = <const T extends v.GenericSchema>(item: T) => v.nullish(v.array(item, 'Liste'), [])
/** Kürzer passte ein Commit auf viele; die Meldung kommt beim Lesen, nicht erst beim Vergleich. */
const commit = v.pipe(v.string(COMMIT), v.regex(/^[0-9a-f]{7,64}$/, COMMIT))
const released = v.nullish(v.picklist(['frei', 'nicht frei'], FREE))

const question = object({
  id: v.nullish(name),
  short: v.nullish(text),
  text: name,
  /** In `lauf.json`: der Wortlaut des Fachbereichs, wenn der Art-Director die Frage umformuliert hat. */
  asks: v.nullish(text),
  recommendation: v.nullish(text),
  why: v.nullish(text),
  blocks: v.nullish(text),
  /** Nur Leerraum ist keine Antwort: Die Frage bleibt offen. */
  answer: v.nullish(
    v.pipe(
      text,
      v.transform((said) => (said.trim() ? said : ''))
    )
  )
})

const ticket = v.union([name, object({ id: name, merges: list(text) })], 'Ticket als „bereich/07“ oder Objekt mit id')

const pack = object({
  id: name,
  title: v.nullish(text),
  benefit: v.nullish(text),
  started: v.nullish(v.boolean('true oder false')),
  commit: v.nullish(commit),
  tickets: v.nullish(v.array(ticket, 'Liste')),
  review: v.nullish(object({ verdict: v.nullish(v.picklist(['frei', 'hält'], '„frei“ oder „hält“')), commit })),
  release: v.nullish(object({ commit, product: released, ux: released, architecture: released })),
  delivered: v.nullish(commit)
})

/** Schwere und Zustand prüft `rechnen.ts`: Ein unbekanntes Wort hält sicherheitshalber auf und wird gemeldet. */
export const SEVERITIES = ['P0', 'P1', 'P2', 'P3'] as const
export const FINDING_STATES = ['offen', 'in Arbeit', 'geliefert', 'erledigt'] as const

const finding = object({
  id: name,
  package: v.nullish(text),
  severity: v.nullish(text),
  title: v.nullish(text),
  owner: v.nullish(text),
  state: v.nullish(text)
})

const counts = { built: v.nullish(count), proven: v.nullish(count), delivered: v.nullish(count) }

/** Was ein Fachbereich über sich schreibt, in seiner Datei oder direkt in `lauf.json`. */
const own = {
  state: v.nullish(text),
  doing: v.nullish(text),
  session: v.nullish(text),
  packages: list(pack),
  findings: list(finding),
  questions: list(question),
  progress: v.nullish(v.record(v.string(), object(counts), 'Objekt'))
}

/** Zahlen in Tickets; mit `tickets` rechnet sie `zaehlen` von `stand` oder dem Stand-Branch darüber. */
const counted = {
  total: v.nullish(count),
  ...counts,
  tickets: v.nullish(v.array(name, 'Liste')),
  stand: v.nullish(name)
}

const milestone = object({ id: v.nullish(name), title: name, ...counted })

/** Wie groß ein Strang ist, über die Meilensteine hinaus; was fehlt, steht nicht auf der Seite. */
const metrics = object({
  ready: v.nullish(count),
  next: v.nullish(text),
  yours: v.nullish(count),
  criteria: v.nullish(object({ done: count, total: count })),
  areas: list(object({ id: v.nullish(name), title: name, total: count, built: count }))
})

const strand = object({
  id: v.nullish(name),
  title: name,
  benefit: v.nullish(text),
  ...counted,
  metrics: v.nullish(metrics),
  milestones: list(milestone)
})

const entry = object({
  id: name,
  title: v.nullish(name),
  branch: v.nullish(name),
  file: v.nullish(name),
  updated: v.nullish(time),
  ...own
})

export const departmentSchema = object({ updated: time, ...own })
/** Dieselbe Datei ohne lesbaren Zeitpunkt; was sie sonst sagt, zählt weiter. */
export const undatedSchema = object({ updated: v.nullish(time), ...own })

/** Die drei Schritte, die der Nutzer im Leitstand wählt. */
export const PACES = ['weiter', 'abschliessen', 'anhalten'] as const
export type Pace = (typeof PACES)[number]

export const runSchema = object({
  title: name,
  goal: v.nullish(text),
  page: v.nullish(text),
  summary: v.nullish(
    object({ updated: v.nullish(time), headline: v.nullish(text), where: list(text), stuck: list(text) })
  ),
  strands: list(strand),
  cost: v.nullish(object({ usd: v.pipe(v.number('Zahl ab 0'), v.minValue(0, 'Zahl ab 0')), note: v.nullish(text) })),
  recent: list(text),
  stand: v.nullish(name),
  main: v.nullish(name),
  pace: v.nullish(v.picklist(PACES, PACES.map((one) => `„${one}“`).join(' oder '))),
  staleHours: v.nullish(v.pipe(v.number('Zahl ab 0'), v.minValue(0, 'Zahl ab 0'))),
  maxUnreviewed: v.nullish(count),
  departments: list(entry),
  packages: list(pack),
  findings: list(finding),
  questions: list(question)
})

export type Run = v.InferOutput<typeof runSchema>
export type Question = v.InferOutput<typeof question>
export type Pack = v.InferOutput<typeof pack>
export type Finding = v.InferOutput<typeof finding>
export type Strand = v.InferOutput<typeof strand>
export type Entry = v.InferOutput<typeof entry>
export type DepartmentFile = v.InferOutput<typeof undatedSchema>

/** Ein Fachbereich, wie der Leitstand ihn zeigt: seine Datei oder das, was sie unlesbar macht. */
export type Department = { id: string; title: string; warnings?: string[] } & (
  | ({ problem?: undefined } & DepartmentFile)
  | { problem: string }
)

const kindOf = (value: unknown): string => {
  if (value === undefined || value === null) return 'nichts'
  if (Array.isArray(value)) return 'eine Liste'
  const words: Record<string, string> = { string: 'ein anderer Text', number: 'eine Zahl', boolean: 'true oder false' }
  return words[typeof value] ?? 'ein Objekt'
}

type Issue = v.BaseIssue<unknown>
const keysOf = (issue: Issue): (string | number)[] => (issue.path ?? []).map(({ key }) => key as string | number)
const missing = (issue: Issue): boolean => !!issue.path?.length && issue.path.at(-1)?.value === undefined

const fieldOf = (keys: readonly (string | number)[]): string =>
  keys.map((key, at) => (typeof key === 'number' ? `[${key}]` : `${at ? '.' : ''}${key}`)).join('')

/** Datei, Feld und was dort stehen soll; der Wert selbst kommt nie in die Meldung. */
function problem(file: string, issue: Issue): string {
  const field = fieldOf(keysOf(issue))
  const what = missing(issue) ? 'fehlt, ist aber nötig' : `erwartet ${issue.message}, da steht ${kindOf(issue.input)}`
  return `${file}: ${field ? `${field}: ` : ''}${what}`
}

/** Liest streng: der Wert oder jeder Fehler als Satz. */
export function readStrict<T>(
  schema: v.GenericSchema<unknown, T>,
  value: unknown,
  file: string
): { ok: T } | { problems: string[] } {
  const read = v.safeParse(schema, value)
  return read.success ? { ok: read.output } : { problems: read.issues.map((issue) => problem(file, issue)) }
}

/** Nimmt das Teil an `keys` heraus; `false`, wenn es das Ganze ist. */
function drop(root: unknown, keys: readonly (string | number)[]): boolean {
  const last = keys.at(-1)
  if (last === undefined) return false
  let holder = root
  for (const key of keys.slice(0, -1)) holder = (holder as Record<string | number, unknown> | undefined)?.[key]
  // Listen behalten ihren Platz, bis der Durchgang fertig ist, sonst träfe der nächste Fehler das falsche Teil.
  if (Array.isArray(holder)) holder[Number(last)] = GONE
  else if (isRecord(holder)) delete holder[last]
  return true
}

const GONE = Symbol('entfernt')
function compact(value: unknown): void {
  if (Array.isArray(value)) {
    const kept = value.filter((one) => one !== GONE)
    // Nicht als Argumente von `splice`: Sehr viele Einträge sprengten den Stapel.
    for (const [at, one] of kept.entries()) value[at] = one
    value.length = kept.length
  }
  if (typeof value === 'object' && value !== null) for (const part of Object.values(value)) compact(part)
}

/**
 * Liest nachsichtig: Ein kaputtes Teil fällt heraus und wird zur Warnung, der Rest bleibt. Fehlt einem Teil etwas
 * Nötiges, fällt das Teil selbst. `undefined`, wenn das Ganze nicht zu lesen ist; die letzte Warnung sagt, warum.
 */
export function readLenient<T>(
  schema: v.GenericSchema<unknown, T>,
  value: unknown,
  file: string
): { value: T | undefined; warnings: string[] } {
  const rest = structuredClone(value)
  const said = new Map<string, string>()
  for (;;) {
    const read = v.safeParse(schema, rest)
    if (read.success) return { value: read.output, warnings: [...said.values()] }
    for (const issue of read.issues) {
      const keys = keysOf(issue)
      const field = fieldOf(keys)
      if (!said.has(field)) said.set(field, problem(file, issue))
      if (drop(rest, missing(issue) ? keys.slice(0, -1) : keys)) continue
      const why = said.get(field) ?? ''
      said.delete(field)
      return { value: undefined, warnings: [...said.values(), why] }
    }
    compact(rest)
  }
}
