// Ticket 46: Vertragstest über alle registrierten Kurztypen. get_docs `quick/<typ>` nennt Schema, einen kopierbaren
// Aufruf, die Rückgabe und typische Fehler; das Beispiel besteht die echte Prüfung, hat die Form der Fixture des Typs,
// und jeder dokumentierte Fehlerfall hat einen echten abgewiesenen Fall (Inhalt beim Anlegen, Antwort im Ereignis).
// Weicht die Doku vom Server ab, scheitert der Test.
import c4 from '@fixtures/agent-driven-interactions/c4/architecture.json'
import access from '@fixtures/agent-driven-interactions/quick/access.json'
import adr from '@fixtures/agent-driven-interactions/quick/adr.json'
import api from '@fixtures/agent-driven-interactions/quick/api.json'
import batch from '@fixtures/agent-driven-interactions/quick/batch.json'
import budget from '@fixtures/agent-driven-interactions/quick/budget.json'
import bug from '@fixtures/agent-driven-interactions/quick/bug.json'
import choice from '@fixtures/agent-driven-interactions/quick/choice.json'
import compare from '@fixtures/agent-driven-interactions/quick/compare.json'
import compose from '@fixtures/agent-driven-interactions/quick/compose.json'
import component from '@fixtures/agent-driven-interactions/quick/component.json'
import contract from '@fixtures/agent-driven-interactions/quick/contract.json'
import database from '@fixtures/agent-driven-interactions/quick/database.json'
import failure from '@fixtures/agent-driven-interactions/quick/failure.json'
import grilling from '@fixtures/agent-driven-interactions/quick/grilling.json'
import handoff from '@fixtures/agent-driven-interactions/quick/handoff.json'
import impact from '@fixtures/agent-driven-interactions/quick/impact.json'
import matrix from '@fixtures/agent-driven-interactions/quick/matrix.json'
import quiz from '@fixtures/agent-driven-interactions/quick/quiz.json'
import quizPool from '@fixtures/agent-driven-interactions/quick/quiz-pool.json'
import report from '@fixtures/agent-driven-interactions/quick/report.json'
import scope from '@fixtures/agent-driven-interactions/quick/scope.json'
import sources from '@fixtures/agent-driven-interactions/quick/sources.json'
import style from '@fixtures/agent-driven-interactions/quick/style.json'
import { describe, expect, it } from 'vitest'
import { readDoc } from '@src/shared/interactions/docs'
import { COMPOSE_NODES } from '@src/shared/interactions/docs/compose-leaves'
import { QUICK_ERRORS } from '@src/shared/interactions/docs/errors'
import { openInteraction, readCreateRequest } from '@src/shared/interactions/interaction'
import { QUICK_TYPE_NAMES, type QuickTypeName } from '@src/shared/interactions/quick'
import { leavesOf } from '@src/shared/interactions/quick/compose-tree'
import { quickFrameOf } from '@src/shared/interactions/quick/read'
import { submitResponse } from '@src/shared/interactions/responses'
import { isRecord } from '@src/shared/util/as-object'
import { applyChange, invalidCases } from '../c4/c4.testutil'
import { iid, ok, owner, T0 } from '../interactions.testutil'

type Json = Record<string, unknown>

/** Ein abgewiesener Fall: was gesendet wird und welcher Grund an welchem Pfad zurückkommt. */
interface Refused {
  name: string
  sent: unknown
  path: string
  rule: string
}

/** Je Typ: der Aufruf der Fixture (Grundlage der Antworten), die Form fürs Beispiel und die abgewiesenen Inhalte. */
interface Source {
  request: { requestKey: string; content: { type: string } & Json }
  shape?: Json
  answer?: Json
  invalid: readonly unknown[]
  /** Weitere Aufrufe der Fixture, die eine Zeile aus contract.json über `from` wachsen lassen kann. */
  variants?: Readonly<Record<string, Source['request']>>
}

const architecture = { requestKey: 'example-architecture-1', content: { type: 'architecture', ...c4.model } }
const architectureRows = invalidCases
  .filter((row) => row.rule !== 'form' && row.rule !== 'too_large')
  .map((row) => {
    const model: Json = structuredClone(c4.model)
    for (const change of row.change) applyChange(model, change)
    return { name: row.name, content: { type: 'architecture', ...model }, path: `/content${row.path}`, rule: '' }
  })

// Die Form des Beispiels in get_docs folgt diesen Fixtures; architecture ist ein Ausschnitt des C4-Modells (zu groß).
const SOURCES = {
  choice: { request: choice.example, invalid: choice.invalid },
  compose: { request: compose.example, answer: compose.answer, invalid: [...compose.invalid, ...compare.invalid] },
  budget: { request: budget.example, answer: budget.answer, invalid: budget.invalid },
  scope: { request: scope.example, answer: scope.answer, invalid: scope.invalid },
  sources: { request: sources.example, answer: sources.answer, invalid: sources.invalid },
  matrix: { request: matrix.example, answer: matrix.answer, invalid: matrix.invalid },
  batch: { request: batch.example, answer: batch.answer, invalid: batch.invalid },
  bug: { request: bug.example, answer: bug.answer, invalid: bug.invalid },
  handoff: { request: handoff.example, answer: handoff.answer, invalid: handoff.invalid },
  style: { request: style.example, answer: style.answer, invalid: style.invalid },
  architecture: { request: architecture, invalid: architectureRows },
  quiz: { request: quiz.example, invalid: [...quiz.invalid, ...quizPool.invalid] },
  api: { request: api.example, answer: api.answer, invalid: api.invalid },
  grilling: {
    request: grilling.example,
    shape: grilling.minimal.content,
    answer: grilling.answer,
    invalid: grilling.invalid
  },
  report: { request: report.example, shape: report.short.content, invalid: report.invalid },
  database: {
    request: database.example,
    answer: database.answer,
    invalid: database.invalid,
    variants: { declared: database.declared }
  },
  failure: { request: failure.example, answer: failure.answer, invalid: failure.invalid },
  impact: { request: impact.example, answer: impact.answer, invalid: impact.invalid },
  access: { request: access.example, answer: access.answer, invalid: access.invalid },
  adr: { request: adr.example, answer: adr.answer, invalid: adr.invalid },
  // Ticket 60: gespeichert mit der Definition, die der Host dazulegt; das Beispiel hat die Form des Aufrufs.
  component: {
    request: component.example,
    shape: component.shape,
    answer: component.answer,
    invalid: component.invalid
  }
} satisfies Record<QuickTypeName, Source>

const sourceOf = (type: QuickTypeName): Source => SOURCES[type]
const extraOf = (type: QuickTypeName): Json => {
  const extra: unknown = Object.entries(contract).find(([key]) => key === type)?.[1]
  return isRecord(extra) ? extra : {}
}
const rowsOf = (value: unknown): Json[] => (Array.isArray(value) ? value.filter(isRecord) : [])

/** Ein Pfad der Doku als Muster: `<i>` steht für eine Stelle, `<id>` für eine Blatt-ID oder einen Feldnamen. */
const shapeOf = (path: string) => new RegExp(`^${path.replaceAll('<i>', '\\d+').replaceAll('<id>', '[^/]+')}$`)

/** Die Form eines Inhalts ohne Texte: Schlüssel, Listenlängen, Zahlen und Wahrheitswerte. */
function skeleton(value: unknown): unknown {
  if (typeof value === 'string') return ''
  if (Array.isArray(value)) return value.map(skeleton)
  if (isRecord(value)) return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, skeleton(item)]))
  return value
}

/** Füllt jede Liste am Pointer auf `count` Einträge; Kopien des letzten bekommen eine neue ID oder einen neuen Namen. */
function copyOf(entry: unknown, index: number): unknown {
  if (!isRecord(entry)) return `${String(entry)}${index}`
  const key = 'id' in entry ? 'id' : 'name'
  return { ...entry, [key]: `${String(entry[key])}_${index}` }
}

/** Der Wert am Pointer ab `/content`. */
const at = (content: Json, pointer: string): unknown =>
  pointer
    .split('/')
    .slice(2)
    .reduce<unknown>(
      (into, key) => (Array.isArray(into) ? into[Number(key)] : isRecord(into) ? into[key] : undefined),
      content
    )

/** Ein Inhalt aus contract.json: `grow` füllt Listen auf, `put` setzt einen Wert am Pointer. */
function grown(request: Source['request'], grow: Json, put: Json): Json {
  const content: Json = structuredClone(request.content)
  for (const [pointer, count] of Object.entries(grow)) {
    const list = at(content, pointer)
    if (!Array.isArray(list) || typeof count !== 'number') throw new Error(`kein Pointer ${pointer}`)
    const last: unknown = list.at(-1)
    for (let index = list.length; index < count; index++) list.push(copyOf(last, index))
  }
  for (const [pointer, value] of Object.entries(put)) {
    const parent = at(content, pointer.slice(0, pointer.lastIndexOf('/')))
    if (!isRecord(parent)) throw new Error(`kein Pointer ${pointer}`)
    parent[pointer.slice(pointer.lastIndexOf('/') + 1)] = value
  }
  return content
}

/** Die abgewiesenen Inhalte eines Typs: die Zeilen seiner Fixture mit `content` und die aus contract.json. */
function contentRows(type: QuickTypeName): Refused[] {
  const own = rowsOf(sourceOf(type).invalid)
    .filter((row) => isRecord(row['content']))
    .map((row) => ({ name: String(row['name']), sent: row['content'], path: String(row['path']), rule: '' }))
  const extra = rowsOf(extraOf(type)['invalid']).map((row) => ({
    name: String(row['name']),
    sent: grown(
      sourceOf(type).variants?.[String(row['from'])] ?? sourceOf(type).request,
      isRecord(row['grow']) ? row['grow'] : {},
      isRecord(row['put']) ? row['put'] : {}
    ),
    path: String(row['path']),
    rule: ''
  }))
  // Die Regel liest der Test aus der echten Prüfung; die Fixture nennt sie, ihr Test prüft sie schon.
  return [...own, ...extra]
}

/** Die abgewiesenen Antworten eines Typs aus contract.json: die Antwort der Fixture, geändert. */
function answerRows(type: QuickTypeName): Refused[] {
  const answer = sourceOf(type).answer ?? extraOf(type)['answer']
  return rowsOf(extraOf(type)['invalidAnswers']).map((row) => {
    const payload: Json = { ...(isRecord(answer) ? answer : {}), ...(isRecord(row['set']) ? row['set'] : {}) }
    for (const key of Array.isArray(row['omit']) ? row['omit'] : []) delete payload[String(key)]
    return { name: String(row['name']), sent: payload, path: String(row['path']), rule: String(row['rule']) }
  })
}

const docOf = (type: QuickTypeName): Json => {
  const read = readDoc(`quick/${type}`)
  if (!('value' in read)) throw new Error(`kein Abschnitt quick/${type}`)
  return read.value
}
const exampleOf = (type: QuickTypeName) =>
  docOf(type)['example'] as { call: { name: string; arguments: Json }; answer?: Json }
/**
 * Ein Aufruf, wie der Controller ihn sieht: Die Verwendung einer eigenen Komponente (Ticket 60) bekommt vor dem
 * Controller ihre Definition (`component-uses.ts`); hier die der Fixture.
 */
function asStored(type: QuickTypeName, call: Json): Json {
  if (type !== 'component' || !isRecord(call['content'])) return call
  return { ...call, content: { ...call['content'], definition: component.example.content.definition } }
}
const opened = (request: unknown) => openInteraction(iid('i46'), owner, ok(readCreateRequest(request)))
const answered = (request: unknown, payload: unknown) =>
  submitResponse(opened(request), { eventId: 'e1', version: 1, kind: 'answer', payload }, T0)
const refusalOf = (result: object) => ('reason' in result ? result : { reason: 'none' })

describe.each(QUICK_TYPE_NAMES.map((type) => [type] as const))('Kurztyp %s in get_docs', (type) => {
  it('nennt genau ein Schema, einen kopierbaren Aufruf, die Rückgabe und typische Fehler', () => {
    const doc = docOf(type)
    expect(doc).toMatchObject({ schema: { type: 'object' }, returns: expect.any(String) })
    expect(exampleOf(type).call).toMatchObject({
      name: 'create_interaction',
      arguments: { requestKey: `docs-${type}-1` }
    })
    expect(QUICK_ERRORS[type].length, type).toBeGreaterThan(0)
    expect(doc['errors']).toEqual(QUICK_ERRORS[type])
  })

  it('das Beispiel besteht die echte Prüfung und hat die Form der Fixture', () => {
    const { call, answer } = exampleOf(type)
    const stored = asStored(type, call.arguments)
    const read = ok(readCreateRequest(stored))
    expect(read).toMatchObject({ level: type === 'compose' ? 'compose' : 'quick' })
    const source = sourceOf(type)
    if (type !== 'architecture')
      expect(skeleton(call.arguments['content'])).toEqual(skeleton(source.shape ?? source.request.content))
    // Mit Antwort: Die Nutzlast des Beispiels besteht die Antwortprüfung; ohne: Der Typ ist informierend.
    if (answer) expect(answered(stored, answer)).toMatchObject({ event: { kind: 'answer', payload: answer } })
    else expect(opened(stored)).toMatchObject({ mode: 'informational', state: 'published' })
  })

  it('jeder Fehlerfall zum Inhalt hat einen echten abgewiesenen Aufruf', () => {
    const refused = contentRows(type).map((row) => ({
      ...row,
      got: refusalOf(readCreateRequest({ requestKey: 'k1', content: row.sent }))
    }))
    for (const row of refused) expect(row.got, row.name).toMatchObject({ reason: 'invalid_input', path: row.path })
    for (const error of QUICK_ERRORS[type].filter((each) => each.path.startsWith('/content'))) {
      const shape = shapeOf(error.path)
      const hit = refused.some((row) => shape.test(row.path) && 'rule' in row.got && row.got.rule === error.rule)
      expect(hit, `${error.path} ${error.rule}`).toBe(true)
    }
  })

  it('jeder Fehlerfall zur Antwort hat eine echte abgewiesene Antwort, auch bei unpassendem Antworttyp', () => {
    const request = sourceOf(type).request
    for (const row of answerRows(type))
      expect(answered(request, row.sent), row.name).toEqual({ reason: 'invalid_input', path: row.path, rule: row.rule })
    for (const error of QUICK_ERRORS[type].filter((each) => each.path.startsWith('/payload'))) {
      const shape = shapeOf(error.path)
      const hit = answerRows(type).some((row) => shape.test(row.path) && row.rule === error.rule)
      expect(hit, `${error.path} ${error.rule}`).toBe(true)
    }
  })
})

describe('Knoten eines Compose-Baums in get_docs quick/compose', () => {
  const free = (children: unknown[]) => ({ requestKey: 'k1', content: { type: 'compose', children } })
  const other = { kind: 'text', id: 'other', label: 'Other' }

  it.each(Object.entries(COMPOSE_NODES))('%s: Beispiel und Wert bestehen die echte Prüfung', (kind, entry) => {
    if ('onlyIn' in entry) {
      // Ein Blatt eines Kurztyps steht im Baum dieses Typs und nur dort.
      const frame = quickFrameOf(sourceOf(entry.onlyIn).request.content)
      expect(leavesOf(frame?.compose ?? []).map((leaf) => leaf.kind)).toContain(kind)
      return
    }
    const request = free(kind === 'data' ? [entry.node, other] : [entry.node])
    ok(readCreateRequest(request))
    if ('value' in entry) {
      const payload = { [String(entry.node['id'])]: entry.value }
      expect(answered(request, payload)).toMatchObject({ event: { payload } })
    }
  })

  it('nennt jeden Knoten mit Beispiel oder dem Typ, zu dem er gehört', () => {
    const nodes = docOf('compose')['nodes'] as { kind: string; onlyIn?: string; node?: Json }[]
    expect(nodes.map((each) => each.kind)).toEqual(Object.keys(COMPOSE_NODES))
    for (const each of nodes) expect(each.node ?? each.onlyIn, each.kind).toBeDefined()
  })
})
