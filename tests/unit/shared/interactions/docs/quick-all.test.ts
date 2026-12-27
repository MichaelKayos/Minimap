// Ticket 46, Kriterium 2: Vertragstest über die elf Basistypen, wie `quick.mjs all` sie heute ausgibt, nicht über eine
// Kopie. Der Test startet das Skript aus dem Fachplan und prüft jedes Beispiel gegen die echte Prüfung des Servers:
// Der Aufruf wird angenommen, nicht eindeutige IDs, ungültige Verzweigungen und Antworten eines anderen Typs werden
// abgewiesen, und die Rückgabefelder des Skripts sind die von get_docs. Ändert sich das Skript oder der Server, ohne
// dass beide zusammenpassen, scheitert der Test. style und architecture folgen in Ticket 52, die Fachkomponenten
// und eigene Komponenten sind keine Basistypen.
import { execFileSync } from 'node:child_process'
import { beforeAll, describe, expect, it } from 'vitest'
import { readDoc } from '@src/shared/interactions/docs'
import { openInteraction, readCreateRequest } from '@src/shared/interactions/interaction'
import { submitResponse } from '@src/shared/interactions/responses'
import { isRecord } from '@src/shared/util/as-object'
import { iid, ok, owner, T0 } from '../interactions.testutil'

type Json = Record<string, unknown>

const BASE = ['choice', 'budget', 'scope', 'sources', 'matrix', 'batch', 'bug', 'handoff', 'grilling', 'quiz', 'report']
/** Basistypen ohne Antwort: Quiz und Bericht sind informierend. */
const INFORMATIONAL = new Set(['quiz', 'report'])
const DECIDING = BASE.filter((type) => !INFORMATIONAL.has(type))
/** Basistypen ohne Liste mit IDs im Beispiel. */
const WITHOUT_IDS = new Set(['scope', 'handoff'])

interface Example {
  call: { method: string; params: { name: string; arguments: { requestKey: string; content: Json } } }
  payload: string
}

let examples = new Map<string, Example>()

beforeAll(() => {
  // Ein echter Prozessstart: eigene Frist.
  const out = execFileSync(process.execPath, ['.scratch/agent-driven-interactions/specs/mcp/quick.mjs', 'all'], {
    encoding: 'utf8'
  })
  const parsed: unknown = JSON.parse(out)
  if (!Array.isArray(parsed)) throw new Error('quick.mjs all liefert keine Liste')
  examples = new Map(parsed.map((each: Example) => [String(each.call.params.arguments.content['type']), each]))
}, 30_000)

const argumentsOf = (type: string) => {
  const example = examples.get(type)
  if (!example) throw new Error(`quick.mjs all nennt ${type} nicht`)
  return example.call.params.arguments
}
const opened = (request: unknown) => openInteraction(iid('i46'), owner, ok(readCreateRequest(request)))
const answered = (request: unknown, payload: unknown) =>
  submitResponse(opened(request), { eventId: 'e1', version: 1, kind: 'answer', payload }, T0)
const docOf = (type: string): Json => {
  const read = readDoc(`quick/${type}`)
  if (!('value' in read)) throw new Error(`kein Abschnitt quick/${type}`)
  return read.value
}
const docAnswerOf = (type: string): unknown => {
  const example = docOf(type)['example']
  return isRecord(example) ? example['answer'] : undefined
}

/** Die Feldnamen der obersten Ebene einer Rückgabe, ohne Klammern, Listenzeichen und `?`. */
function topFields(text: string): string[] {
  let depth = 0
  let top = ''
  for (const char of text.replace(/^\{/, '').replace(/\}( .*)?$/, '')) {
    if (char === '[' || char === '{') depth++
    else if (char === ']' || char === '}') depth--
    else if (depth === 0) top += char
  }
  return top
    .split(',')
    .map((field) => field.replace(/:.*$/, '').replace(/\?$/, '').trim())
    .filter((field) => /^[a-zA-Z]+$/.test(field))
    .sort()
}

/** Jede Liste von Einträgen mit `id` und mindestens zwei Einträgen, als Pointer ab `/content`. */
function idLists(value: unknown, pointer = '/content'): string[] {
  if (Array.isArray(value)) {
    const own = value.length > 1 && value.every((entry) => isRecord(entry) && typeof entry['id'] === 'string')
    return [...(own ? [pointer] : []), ...value.flatMap((entry, index) => idLists(entry, `${pointer}/${index}`))]
  }
  if (isRecord(value)) return Object.entries(value).flatMap(([key, entry]) => idLists(entry, `${pointer}/${key}`))
  return []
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

describe('quick.mjs all gegen den echten Handler (agent-driven-interactions/46)', () => {
  it('nennt alle elf Basistypen mit einem kopierbaren interactions_create', () => {
    for (const type of BASE) {
      const example = examples.get(type)
      expect(example, type).toBeDefined()
      expect(example?.call).toMatchObject({ method: 'tools/call', params: { name: 'interactions_create' } })
    }
  })

  it.each(BASE)('%s: das Beispiel besteht die echte Prüfung', (type) => {
    const interaction = opened(argumentsOf(type))
    expect(interaction).toMatchObject({ level: 'quick', content: { type } })
    if (INFORMATIONAL.has(type))
      expect(interaction).toMatchObject({ mode: 'informational', purpose: type, state: 'published' })
    else expect(interaction).toMatchObject({ purpose: 'decision', state: 'pending' })
  })

  it.each(DECIDING)('%s: die Rückgabefelder des Skripts sind die von get_docs', (type) => {
    const fields = topFields(String(docOf(type)['returns']))
    expect(fields.length, type).toBeGreaterThan(0)
    expect(topFields(examples.get(type)?.payload ?? ''), type).toEqual(fields)
  })

  it.each(BASE)('%s: jede nicht eindeutige ID wird abgewiesen', (type) => {
    const request = argumentsOf(type)
    // Nur Auftrag und Übergabe haben keine Liste mit IDs; alle anderen prüfen mindestens eine.
    expect(idLists(request.content).length > 0, type).toBe(!WITHOUT_IDS.has(type))
    for (const pointer of idLists(request.content)) {
      const content: Json = structuredClone(request.content)
      const list = at(content, pointer) as Json[]
      list[1] = { ...list[1], id: list[0]?.['id'] }
      expect(readCreateRequest({ ...request, content }), pointer).toMatchObject({
        reason: 'invalid_input',
        path: expect.stringMatching(new RegExp(`^${pointer}/1`))
      })
    }
  })

  it('grilling: Verzweigungen auf einen unbekannten Schritt oder eine unbekannte Option werden abgewiesen', () => {
    const request = argumentsOf('grilling')
    const steps = request.content['steps'] as Json[]
    const branched = steps.findIndex((step) => isRecord(step['when']))
    expect(branched).toBeGreaterThan(0)
    for (const when of [
      { step: 'missing', equals: 'pilot' },
      { step: String((steps[0] as Json)['id']), equals: 'missing' },
      { step: String((steps[branched] as Json)['id']), equals: 'week' }
    ]) {
      const content: Json = structuredClone(request.content)
      ;(content['steps'] as Json[])[branched] = { ...steps[branched], when }
      expect(readCreateRequest({ ...request, content }), JSON.stringify(when)).toMatchObject({
        reason: 'invalid_input',
        path: expect.stringMatching(new RegExp(`^/content/steps/${branched}/when`))
      })
    }
  })

  it.each(DECIDING)('%s: eine Antwort eines anderen Typs wird abgewiesen', (type) => {
    const request = argumentsOf(type)
    for (const other of DECIDING.filter((each) => each !== type)) {
      expect(answered(request, docAnswerOf(other)), `${other} an ${type}`).toMatchObject({
        reason: 'invalid_input',
        path: expect.stringMatching(/^\/payload/)
      })
    }
  })
})
