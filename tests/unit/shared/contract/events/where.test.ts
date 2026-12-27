import * as v from 'valibot'
import { describe, expect, expectTypeOf, it } from 'vitest'
import { coreEventEntry, type PayloadOf } from '@src/shared/contract/events'
import type { ExtPayload } from '@src/shared/contract/events/extension'
import { matchesWhere, whereKey, whereProblem, whereSchema, type Where } from '@src/shared/contract/events/where'

const moved = { environment: '/repo', ticket: '.scratch/git/issues/01.md', from: 'build', to: 'verify' }

describe('Filter where (architecture/124)', () => {
  it('ohne Filter passt jede Nutzlast', () => {
    expect(matchesWhere(moved, undefined)).toBe(true)
    expect(matchesWhere(moved, {})).toBe(true)
  })

  it('Gleichheit je Feld: alle Felder müssen passen', () => {
    expect(matchesWhere(moved, { environment: '/repo', to: 'verify' })).toBe(true)
    expect(matchesWhere(moved, { environment: '/repo', to: 'build' })).toBe(false)
    expect(matchesWhere(moved, { environment: '/other' })).toBe(false)
  })

  it('ein Präfix passt auf den Anfang des Felds', () => {
    expect(matchesWhere(moved, { ticket: { prefix: '.scratch/git/' } })).toBe(true)
    expect(matchesWhere(moved, { ticket: { prefix: '.scratch/inbox/' } })).toBe(false)
  })

  it('ein Feld, das die Nutzlast nicht hat, passt nicht', () => {
    expect(matchesWhere(moved, { folder: '' })).toBe(false)
    expect(matchesWhere(moved, { folder: { prefix: '' } })).toBe(false)
    expect(matchesWhere(undefined, { to: 'verify' })).toBe(false)
  })

  it('ein leeres Präfix passt auf jedes Textfeld, auch auf den leeren Ordner von files.changed', () => {
    expect(matchesWhere({ environment: '/repo', folder: '' }, { folder: { prefix: '' } })).toBe(true)
    expect(matchesWhere({ environment: '/repo', folder: '' }, { folder: { prefix: 'src' } })).toBe(false)
  })

  it('das Schema nimmt Wörter und Präfixe, keine Zahlen, kein fremdes Objekt, höchstens 20 Felder', () => {
    expect(v.is(whereSchema, { environment: '/repo', ticket: { prefix: '.scratch/' } })).toBe(true)
    expect(v.is(whereSchema, { to: 3 })).toBe(false)
    expect(v.is(whereSchema, { to: { equals: 'verify' } })).toBe(false)
    expect(v.parse(whereSchema, { to: { prefix: 'a', extra: 1 } })).toEqual({ to: { prefix: 'a' } })
    expect(v.is(whereSchema, { 'Not-A-Key': 'x' })).toBe(false)
    const many = Object.fromEntries(Array.from({ length: 21 }, (_, index) => [`field${index}`, 'x']))
    expect(v.is(whereSchema, many)).toBe(false)
  })

  it('der Schlüssel ist unabhängig von der Folge der Felder', () => {
    expect(whereKey({ a: 'x', b: { prefix: 'y' } })).toBe(whereKey({ b: { prefix: 'y' }, a: 'x' }))
    expect(whereKey(undefined)).toBe(whereKey({}))
    expect(whereKey({ a: 'x' })).not.toBe(whereKey({ a: { prefix: 'x' } }))
  })

  it('gegen die Nutzlast eines Ereignisses: unbekannte Felder, falsche Wörter und Präfixe auf Picklisten sind ein Befund', () => {
    const { payload } = coreEventEntry('ticket.moved')
    expect(whereProblem(payload, { environment: '/repo', to: 'verify' })).toBeUndefined()
    expect(whereProblem(payload, { ticket: { prefix: '.scratch/git/' } })).toBeUndefined()
    expect(whereProblem(payload, { sessionId: 'x' })).toBe('sessionId')
    expect(whereProblem(payload, { to: 'Nicht Spalte' })).toBe('to')
    const status = coreEventEntry('session.status-changed').payload
    expect(whereProblem(status, { status: 'free' })).toBeUndefined()
    expect(whereProblem(status, { status: 'busy' })).toBe('status')
    expect(whereProblem(status, { status: { prefix: 'f' } })).toBe('status')
  })

  it('Typen: Felder der Nutzlast, Marken als Text mit Präfix, Picklisten nur mit ihren Wörtern', () => {
    type Moved = Where<PayloadOf<'ticket.moved'>>
    expectTypeOf<{ environment: string; to: string }>().toExtend<Moved>()
    expectTypeOf<{ ticket: { prefix: string } }>().toExtend<Moved>()
    expectTypeOf<{ sessionId: string }>().not.toExtend<Moved>()
    type Status = Where<PayloadOf<'session.status-changed'>>
    expectTypeOf<{ status: 'free' }>().toExtend<Status>()
    expectTypeOf<{ status: 'busy' }>().not.toExtend<Status>()
    expectTypeOf<{ status: { prefix: 'f' } }>().not.toExtend<Status>()
    expectTypeOf<{ anything: { prefix: string } }>().toExtend<Where<ExtPayload>>()
  })
})
