// Ticket 44: Sammelreview als Kurztyp batch. Je angebotener ID genau einmal accept, defer oder reject; ein fehlender
// oder doppelter Eintrag verhindert den Versand, die Anzeige-Reihenfolge ändert keine Zuordnung, nichts schreibt Dateien.
import batch from '@fixtures/agent-driven-interactions/quick/batch.json'
import { describe, expect, it } from 'vitest'
import { openInteraction, readCreateRequest } from '@src/shared/interactions/interaction'
import { quickTypeOf } from '@src/shared/interactions/quick'
import { BATCH_FIELD, batchPayloadOf } from '@src/shared/interactions/quick/batch'
import { batchActionsOf, withAction } from '@src/shared/interactions/quick/compose-batch'
import { draftFits, leafOf, valueFits } from '@src/shared/interactions/quick/compose-tree'
import { quickFrameOf, quickSentValuesOf } from '@src/shared/interactions/quick/read'
import { quickSubmissionOf } from '@src/shared/interactions/quick/submission'
import { blockPayloadOf } from '@src/shared/interactions/quick/tree-payload'
import { submitResponse } from '@src/shared/interactions/responses'
import { eid, iid, ok, owner, T0 } from '../interactions.testutil'

const open = () => openInteraction(iid('i44b'), owner, ok(readCreateRequest(batch.example)))
const tree = () => quickFrameOf(batch.example.content)!.compose!
const leaf = () => {
  const found = leafOf(tree(), BATCH_FIELD)
  if (found?.kind !== 'batch') throw new Error('kein Blatt batch')
  return found
}
const answer = (payload: unknown, eventId = 'e1') => ({ eventId, version: 1, kind: 'answer', payload })
const decided = { [BATCH_FIELD]: ['accept', 'defer', 'reject'] }

describe('batch: Form und Fachregeln', () => {
  it('liest das Beispiel als Kurztyp ohne Titel, Zweck decision und blockierend', () => {
    expect(open()).toMatchObject({ level: 'quick', purpose: 'decision', mode: 'blocking' })
    expect(open().title).toBeUndefined()
  })

  it.each(batch.invalid.map((row) => [row.name, row] as const))('weist ab: %s', (_name, row) => {
    const refused = readCreateRequest({ requestKey: 'k1', content: row.content })
    expect(refused).toEqual({ reason: 'invalid_input', path: row.path, rule: row.rule })
  })

  it('nimmt 50 Vorschläge an, 51 nicht', () => {
    const items = (count: number) => Array.from({ length: count }, (_, index) => ({ id: `s${index}`, label: 'x' }))
    expect('content' in ok(readCreateRequest({ requestKey: 'k1', content: { type: 'batch', items: items(50) } }))).toBe(
      true
    )
    expect(readCreateRequest({ requestKey: 'k1', content: { type: 'batch', items: items(51) } })).toMatchObject({
      path: '/content/items',
      rule: 'too_many'
    })
  })

  it('nimmt kein eigenes Nutzschema an', () => {
    expect(quickTypeOf('batch')?.fitsSchema?.(batch.example.content, { type: 'object' })).toBe(false)
  })

  it('zeigt im Rahmen ein Blatt ohne Vorauswahl: Jeder Vorschlag ist offen', () => {
    expect(tree().map((node) => node.id)).toEqual([BATCH_FIELD])
    expect(batchActionsOf(leaf(), undefined)).toEqual(['open', 'open', 'open'])
  })
})

describe('batch: Entscheidungen je Vorschlag', () => {
  it('gibt pro angebotener ID genau einmal accept, defer oder reject zurück, in der Reihenfolge des Agenten', () => {
    expect(batchPayloadOf(tree(), decided)).toEqual(batch.answer)
    expect(blockPayloadOf('batch', tree(), decided)).toEqual(batch.answer)
  })

  it('ordnet nach ID zu: Die Reihenfolge der Klicks ändert keine Zuordnung', () => {
    let value = withAction(leaf(), undefined, 'export', 'reject')
    value = withAction(leaf(), value, 'empty', 'accept')
    value = withAction(leaf(), value, 'dates', 'defer')
    expect(batchPayloadOf(tree(), { [BATCH_FIELD]: value })).toEqual(batch.answer)
  })

  it('sperrt den Versand, solange ein Vorschlag offen ist, nimmt ihn aber als Entwurf an', () => {
    const partial = withAction(leaf(), undefined, 'dates', 'defer')
    expect(partial).toEqual(['open', 'defer', 'open'])
    expect(draftFits(leaf(), partial)).toBe(true)
    expect(valueFits(leaf(), partial)).toBe(false)
    expect(batchPayloadOf(tree(), { [BATCH_FIELD]: partial })).toBeUndefined()
  })

  it('nimmt keine fehlende, überzählige oder unbekannte Entscheidung an', () => {
    expect(draftFits(leaf(), ['accept', 'defer'])).toBe(false)
    expect(draftFits(leaf(), ['accept', 'defer', 'reject', 'accept'])).toBe(false)
    expect(draftFits(leaf(), ['accept', 'defer', 'write'])).toBe(false)
    expect(withAction(leaf(), undefined, 'other', 'accept')).toBeUndefined()
  })

  it('sendet über den Rückweg der Kurztypen und lehnt einen offenen Vorschlag ab', () => {
    const shown = { action: 'send', version: 1, eventId: eid('klick-1') } as const
    const sent = ok(quickSubmissionOf(open(), { ...shown, selection: { values: decided } }))
    expect(sent.submission).toMatchObject({ kind: 'answer', payload: batch.answer })
    const partial = { [BATCH_FIELD]: ['accept', 'open', 'reject'] }
    expect(quickSubmissionOf(open(), { ...shown, selection: { values: partial } })).toEqual({
      reason: 'invalid_input',
      path: '/selection'
    })
  })

  it('liest eine gesendete Antwort als Werte je Blatt zurück', () => {
    expect(quickSentValuesOf(batch.example.content, batch.answer)).toEqual(decided)
  })
})

describe('batch: Prüfung im Host', () => {
  it('nimmt die Beispielantwort an, auch in anderer Reihenfolge', () => {
    expect(submitResponse(open(), answer(batch.answer), T0)).toMatchObject({ event: { payload: batch.answer } })
    const reordered = { decisions: [...batch.answer.decisions].reverse() }
    expect(submitResponse(open(), answer(reordered), T0)).toMatchObject({ event: { payload: reordered } })
  })

  const [first, second, third] = batch.answer.decisions
  it.each([
    ['fehlender Eintrag', { decisions: [first, second] }, '/payload/decisions', 'too_few'],
    ['doppelter Eintrag', { decisions: [first, second, third, first] }, '/payload/decisions/3/id', 'unique_ids'],
    [
      'unbekannte ID',
      { decisions: [first, second, { id: 'other', action: 'accept' }] },
      '/payload/decisions/2/id',
      'known_option'
    ],
    [
      'unbekannte Aktion',
      { decisions: [first, second, { id: 'export', action: 'write' }] },
      '/payload/decisions/2/action',
      'allowed_value'
    ],
    ['ohne decisions', {}, '/payload/decisions', 'required'],
    ['fremdes Feld', { ...batch.answer, files: [] }, '/payload/files', 'unknown_field']
  ])('weist ab: %s', (_name, payload, path, rule) => {
    expect(submitResponse(open(), answer(payload), T0)).toEqual({ reason: 'invalid_input', path, rule })
  })
})
