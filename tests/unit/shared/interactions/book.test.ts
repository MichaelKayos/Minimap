// Idempotenz der Schreibaufrufe und Besitz (vertrag.md, Einleitung und Prüffälle).
import { describe, expect, it } from 'vitest'
import {
  closeInBook,
  createInBook,
  EMPTY_BOOK,
  ownInteraction,
  reviseInBook,
  type InteractionBook
} from '@src/shared/interactions/book'
import type { InteractionId } from '@src/shared/interactions/ids'
import { requestFingerprint } from '@src/shared/interactions/request-keys'
import { sid } from '../../../fakes/session-id'
import { choiceArgs, eid, iid, ok, otherSession, owner, T0 } from './interactions.testutil'

/** Eine ID-Quelle, die mitzählt, wie oft sie gefragt wurde. */
function idSource(...ids: string[]) {
  const source = { calls: 0, next: (): InteractionId => iid(ids[source.calls++] ?? 'spare') }
  return source
}

const create = (book: InteractionBook, args: unknown, ids = idSource('i1'), caller = owner) =>
  createInBook(book, caller, args, { now: T0, newId: ids.next })

describe('requestKey', () => {
  it('liefert bei Wiederholung mit gleichen Nutzdaten dieselbe ID und den aktuellen Stand', () => {
    const ids = idSource('i1', 'i2')
    const first = ok(create(EMPTY_BOOK, choiceArgs, ids))
    const again = ok(create(first.book, { ...choiceArgs, waitMs: 15_000 }, ids))
    expect(again).toMatchObject({ repeated: true, waitMs: 15_000, interaction: { id: 'i1' } })
    expect(again.book).toBe(first.book)
    expect(ids.calls).toBe(1)
  })

  it('zählt waitMs und die Reihenfolge der Schlüssel nicht zur fachlichen Identität', () => {
    const { requestKey, content, schema } = choiceArgs
    expect(requestFingerprint({ schema, content, requestKey, waitMs: 1 })).toBe(
      requestFingerprint({ requestKey, content, schema })
    )
  })

  it('liefert die Wiederholung auch nach dem Ablaufdatum mit derselben ID statt einer Abweisung', () => {
    const expiring = { ...choiceArgs, expiresAt: '2026-12-17T11:00:00Z' }
    const first = ok(create(EMPTY_BOOK, expiring))
    const later = createInBook(first.book, owner, expiring, { now: T0 + 2 * 3_600_000, newId: idSource('i2').next })
    expect(ok(later)).toMatchObject({ repeated: true, interaction: { id: 'i1' } })
  })

  it('weist ein Ablaufdatum in der Vergangenheit bei einer neuen Anlage ab, ohne eine ID zu verbrauchen', () => {
    const ids = idSource('i1')
    const late = { ...choiceArgs, expiresAt: '2026-12-17T10:00:00Z' }
    expect(create(EMPTY_BOOK, late, ids)).toEqual({ reason: 'invalid_input', path: '/expiresAt', rule: 'out_of_range' })
    expect(ids.calls).toBe(0)
  })

  it('weist denselben Schlüssel mit anderen Nutzdaten als conflict ab', () => {
    const first = ok(create(EMPTY_BOOK, choiceArgs))
    const changed = { ...choiceArgs, title: 'Anders' }
    expect(create(first.book, changed, idSource('i2'))).toEqual({ reason: 'conflict', path: '/requestKey' })
  })

  it('reserviert bei abgewiesener Eingabe keinen Schlüssel', () => {
    const refused = create(EMPTY_BOOK, { ...choiceArgs, purpose: 'poll' })
    expect(refused).toEqual({ reason: 'unsupported', path: '/purpose' })
    expect(ok(create(EMPTY_BOOK, choiceArgs)).repeated).toBe(false)
  })

  it('gilt je Session: Eine andere Session legt mit demselben Schlüssel eine eigene Interaktion an', () => {
    const first = ok(create(EMPTY_BOOK, choiceArgs))
    const other = ok(create(first.book, choiceArgs, idSource('i2'), otherSession))
    expect(other).toMatchObject({ repeated: false, interaction: { id: 'i2' } })
  })

  it('gilt je Umgebung und Principal', () => {
    const first = ok(create(EMPTY_BOOK, choiceArgs))
    const environment = ok(create(first.book, choiceArgs, idSource('i2'), { ...owner, environmentId: 'env-2' }))
    const principal = ok(create(environment.book, choiceArgs, idSource('i3'), { ...owner, principal: 'codex:run-1' }))
    expect([environment.interaction.id, principal.interaction.id]).toEqual(['i2', 'i3'])
  })

  it('vergibt keine schon benutzte ID ein zweites Mal', () => {
    const first = ok(create(EMPTY_BOOK, choiceArgs))
    expect(create(first.book, { ...choiceArgs, requestKey: 'release-2' })).toEqual({
      reason: 'conflict',
      path: '/interactionId'
    })
  })
})

describe('Besitz', () => {
  it('gibt einer fremden Session und einer unbekannten ID nur unauthorized', () => {
    const { book } = ok(create(EMPTY_BOOK, choiceArgs))
    expect(ownInteraction(book, otherSession, iid('i1'))).toEqual({ reason: 'unauthorized', path: '/interactionId' })
    expect(ownInteraction(book, owner, iid('i9'))).toEqual({ reason: 'unauthorized', path: '/interactionId' })
    expect(ownInteraction(book, { ...owner, sessionId: sid('session-a2') }, iid('i1'))).toMatchObject({
      reason: 'unauthorized'
    })
  })

  it('lässt eine fremde Session weder ändern noch schließen', () => {
    const { book } = ok(create(EMPTY_BOOK, choiceArgs))
    const update = { requestKey: 'u1', interactionId: 'i1', baseVersion: 1, content: choiceArgs.content }
    expect(reviseInBook(book, otherSession, update, T0)).toEqual({ reason: 'unauthorized', path: '/interactionId' })
    const close = { requestKey: 'c1', interactionId: 'i1', revision: 1, reason: 'cancelled' }
    expect(closeInBook(book, otherSession, close, eid('c1'))).toEqual({
      reason: 'unauthorized',
      path: '/interactionId'
    })
  })
})

describe('update_interaction und close_interaction', () => {
  const update = { requestKey: 'u1', interactionId: 'i1', baseVersion: 1, content: choiceArgs.content }

  it('legt bei Wiederholung keine zweite Fassung an', () => {
    const { book } = ok(create(EMPTY_BOOK, choiceArgs))
    const revised = ok(reviseInBook(book, owner, update, T0))
    expect(revised.interaction).toMatchObject({ version: 2, revision: 2 })
    const again = ok(reviseInBook(revised.book, owner, update, T0))
    expect(again).toMatchObject({ repeated: true, interaction: { version: 2 } })
  })

  it('weist ungültigen Inhalt ab, ohne den Schlüssel zu merken', () => {
    const { book } = ok(create(EMPTY_BOOK, choiceArgs))
    expect(reviseInBook(book, owner, { ...update, content: { type: 'choice', options: [] } }, T0)).toMatchObject({
      reason: 'invalid_input'
    })
    expect(reviseInBook(book, owner, { ...update, baseVersion: 2 }, T0)).toEqual({
      reason: 'conflict',
      path: '/baseVersion'
    })
    expect(ok(reviseInBook(book, owner, update, T0)).repeated).toBe(false)
  })

  it('übernimmt Titel, Hauptaktion und Nutzschema der neuen Fassung; ohne Angabe bleiben die bisherigen', () => {
    const created = ok(create(EMPTY_BOOK, { ...choiceArgs, title: 'Erst', mainAction: 'Übernehmen' }))
    const { book } = created
    const kept = ok(reviseInBook(book, owner, update, T0)).interaction
    expect(kept).toMatchObject({ title: 'Erst', mainAction: 'Übernehmen' })
    expect(kept.schema).toEqual(created.interaction.schema)
    const schema = { type: 'object', properties: { optionId: { enum: ['pilot'] } } }
    const renamed = ok(reviseInBook(book, owner, { ...update, requestKey: 'u2', title: 'Dann', schema }, T0))
    expect(renamed.interaction).toMatchObject({ title: 'Dann', schema })
  })

  it('schließt mit festem Grund und gibt bei Wiederholung den geschlossenen Stand zurück', () => {
    const { book } = ok(create(EMPTY_BOOK, choiceArgs))
    const close = { requestKey: 'c1', interactionId: 'i1', revision: 1, reason: 'answered_elsewhere' }
    const closed = ok(closeInBook(book, owner, close, eid('c1')))
    expect(closed.interaction.state).toBe('closed')
    expect(closed.interaction.events).toEqual([
      expect.objectContaining({ kind: 'closed', payload: { reason: 'answered_elsewhere' } })
    ])
    const again = ok(closeInBook(closed.book, owner, close, eid('c2')))
    expect(again).toMatchObject({ repeated: true, interaction: { state: 'closed' } })
    expect(again.interaction.events).toHaveLength(1)
  })

  it('weist einen Grund außerhalb des Katalogs und ein zweites Schließen ab', () => {
    const { book } = ok(create(EMPTY_BOOK, choiceArgs))
    const close = { requestKey: 'c1', interactionId: 'i1', revision: 1, reason: 'done' }
    expect(closeInBook(book, owner, close, eid('c1'))).toEqual({
      reason: 'invalid_input',
      path: '/reason',
      rule: 'allowed_value'
    })
    const closed = ok(closeInBook(book, owner, { ...close, reason: 'cancelled' }, eid('c1')))
    const second = { requestKey: 'c2', interactionId: 'i1', revision: 2, reason: 'cancelled' }
    expect(closeInBook(closed.book, owner, second, eid('c2'))).toEqual({ reason: 'closed' })
    expect(reviseInBook(closed.book, owner, update, T0)).toEqual({ reason: 'closed' })
  })
})
