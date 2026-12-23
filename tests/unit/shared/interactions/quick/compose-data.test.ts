// Ticket 37: Der Datenknoten im Compose-Baum zeigt Diagramm, Tabelle und Quellenverweis über denselben Datensatz.
// Er trägt keinen Wert: Die Antwort kennt seine ID nicht. Ein Kommentar nennt den Anker einer Zeile.
import data from '@fixtures/agent-driven-interactions/quick/compose-data.json'
import { describe, expect, it } from 'vitest'
import { openInteraction, readCreateRequest } from '@src/shared/interactions/interaction'
import { frameQuestionOf, selectable } from '@src/shared/interactions/frame-question'
import { anchorKnown, commentSubmission } from '@src/shared/interactions/quick/compose-comment'
import { composePayloadOf, leavesOf } from '@src/shared/interactions/quick/compose-tree'
import { submitResponse } from '@src/shared/interactions/responses'
import { eid, iid, ok, owner, T0 } from '../interactions.testutil'

const open = () => openInteraction(iid('i37'), owner, ok(readCreateRequest(data.example)))
const nodes = () => frameQuestionOf(open())!.compose!
const answer = (payload: unknown, eventId = 'e1') => ({ eventId, version: 1, kind: 'answer', payload })

type Patch = { rows?: unknown; chart?: unknown; sourcePath?: string; withoutLeaf?: boolean }

/** Das Beispiel mit geändertem Datenknoten, auf Wunsch ohne die Auswahl daneben. */
function withData({ rows, chart, sourcePath, withoutLeaf }: Patch) {
  const [node, choice] = data.example.content.children
  const sources = sourcePath ? [{ sourceId: 'bench', label: 'bench', path: sourcePath }] : node!.sources
  const changed = { ...node, ...(rows !== undefined && { rows }), ...(chart !== undefined && { chart }), sources }
  return { type: 'compose', children: withoutLeaf ? [changed] : [changed, choice] }
}

describe('Datenknoten: Form und Fachregeln', () => {
  it('liest das Beispiel; der Datenknoten ist kein Blatt', () => {
    expect(open()).toMatchObject({ level: 'compose', title: 'Langsame Endpunkte' })
    expect(nodes().map((node) => node.kind)).toEqual(['data', 'choice'])
    expect(leavesOf(nodes()).map((leaf) => leaf.id)).toEqual(['next'])
  })

  it.each(data.invalid.map((row) => [row.name, row] as const))('weist ab: %s', (_name, row) => {
    const refused = readCreateRequest({ requestKey: 'k1', content: withData(row) })
    expect(refused).toEqual({ reason: 'invalid_input', path: row.path, rule: row.rule })
  })

  it('weist eine ID ab, die Datenknoten und Blatt teilen', () => {
    const [node, choice] = data.example.content.children
    const content = { type: 'compose', children: [node, { ...choice, id: 'latency' }] }
    expect(readCreateRequest({ requestKey: 'k1', content })).toEqual({
      reason: 'invalid_input',
      path: '/content/children/1',
      rule: 'unique_ids'
    })
  })

  it('nimmt einen Beleg ohne genannte Quelle an: Die Ansicht zeigt ihn als fehlend', () => {
    const rows = [{ rowId: 'a', cells: ['/a', 1], evidence: { sourceId: 'unbekannt' } }]
    expect(readCreateRequest({ requestKey: 'k1', content: withData({ rows }) })).not.toHaveProperty('reason')
  })
})

describe('Datenknoten: Antwort ohne seinen Wert', () => {
  it('sendet mit dem Wert der Auswahl allein', () => {
    expect(composePayloadOf(nodes(), data.answer)).toEqual(data.answer)
    expect(submitResponse(open(), answer(data.answer), T0)).toMatchObject({ event: { payload: data.answer } })
  })

  it('weist einen Wert unter der ID des Datenknotens als unbekanntes Feld ab', () => {
    const payload = { ...data.answer, latency: 'search' }
    expect(submitResponse(open(), answer(payload), T0)).toEqual({
      reason: 'invalid_input',
      path: '/payload/latency',
      rule: 'unknown_field'
    })
    expect(composePayloadOf(nodes(), payload)).toBeUndefined()
  })

  it('setzt im Rahmen keinen Wert für den Datenknoten', () => {
    expect(selectable(open(), { version: 1, leafId: 'latency', value: 'search' }, T0)).toEqual({
      reason: 'invalid_input',
      path: '/leafId'
    })
  })
})

describe('Kommentar mit Anker', () => {
  const comment = (anchor: string, eventId = 'k-1') => ({
    version: 1,
    eventId: eid(eventId),
    anchor,
    comment: 'Warum?'
  })

  it('kennt nur Anker aus Knoten-ID und Zeilen-ID eines Datenknotens', () => {
    expect(anchorKnown(nodes(), 'latency/search')).toBe(true)
    expect(anchorKnown(nodes(), 'latency/gone')).toBe(false)
    expect(anchorKnown(nodes(), 'next/search')).toBe(false)
    expect(anchorKnown(nodes(), 'search')).toBe(false)
  })

  it('ergibt ein Ereignis feedback, das die Frage offen lässt', () => {
    const { submission } = ok(commentSubmission(open(), comment('latency/login')))
    expect(submission).toEqual({
      eventId: 'k-1',
      version: 1,
      kind: 'feedback',
      payload: { anchor: 'latency/login', comment: 'Warum?' }
    })
    const submitted = ok(submitResponse(open(), submission, T0))
    expect(submitted.interaction.state).toBe('pending')
  })

  it('weist einen unbekannten Anker ab', () => {
    expect(commentSubmission(open(), comment('latency/gone'))).toEqual({ reason: 'invalid_input', path: '/anchor' })
  })

  it('gibt für eine bekannte eventId die gespeicherte Übermittlung zurück', () => {
    const first = ok(commentSubmission(open(), comment('latency/login')))
    const after = ok(submitResponse(open(), first.submission, T0)).interaction
    expect(ok(commentSubmission(after, comment('latency/gone'))).submission).toEqual(first.submission)
    expect(ok(submitResponse(after, first.submission, T0)).repeated).toBe(true)
  })
})
