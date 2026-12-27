import blocks from '@fixtures/native-agent-sessions/blocks.json'
import { describe, expect, it } from 'vitest'
import { parse } from 'valibot'
import { advanceQueue, type Draft } from '@src/renderer/src/sessions/native-queue'
import { nativeEvent } from '@src/shared/sessions/native-session'

const sessionId = '75cc9116-cc41-48df-a12e-8daf5cd164a1'
const event = (sequence: number, data: object) => parse(nativeEvent, { sessionId, runId: 'one', sequence, ...data })

describe('Warteschlange nach einem Lauf mit Inhaltsblöcken', () => {
  it('wartet über einen Inhaltsblock hinweg weiter auf den Abschluss', () => {
    const queue = { waiting: 'one' } as unknown as Draft['queue']
    expect(advanceQueue(queue, event(2, { kind: 'block', block: blocks.markdown }))).toBeUndefined()
    expect(queue.waiting).toBe('one')
    expect(advanceQueue(queue, event(3, { kind: 'completed' }))).toEqual({ runId: 'one', sequence: 3 })
  })
})

describe('Warteschlange nach einem Lauf mit Überlegung oder Verbrauch', () => {
  it('schickt den Folgeauftrag nach einer Überlegung vor dem Abschluss hinaus', () => {
    const queue = { waiting: 'one' } as unknown as Draft['queue']
    expect(advanceQueue(queue, event(2, { kind: 'reasoning', text: '', observedAt: 1 }))).toBeUndefined()
    expect(advanceQueue(queue, event(3, { kind: 'reasoning', text: 'Erst lesen.', observedAt: 2 }))).toBeUndefined()
    expect(advanceQueue(queue, event(4, { kind: 'completed' }))).toEqual({ runId: 'one', sequence: 4 })
  })

  it('schickt den Folgeauftrag nach dem Verbrauch vor dem Abschluss hinaus', () => {
    const queue = { waiting: 'one' } as unknown as Draft['queue']
    expect(advanceQueue(queue, event(2, { kind: 'usage', inputTokens: 146, outputTokens: 21 }))).toBeUndefined()
    expect(advanceQueue(queue, event(3, { kind: 'completed' }))).toEqual({ runId: 'one', sequence: 3 })
  })
})
