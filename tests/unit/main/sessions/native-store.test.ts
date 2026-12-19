import { describe, expect, it } from 'vitest'
import { nativeStore, saveNative } from '@src/main/sessions/native-store'

describe('Lokaler nativer Verlauf', () => {
  it('beginnt nur bei fehlender Datei leer', () => {
    expect(nativeStore({ readChecked: () => ({ ok: true, value: undefined }) })).toEqual({ value: [] })
  })
  it.each(['unsupported-version', 'corrupt'] as const)('schützt die Datei bei %s', (reason) => {
    expect(nativeStore({ readChecked: () => ({ ok: false, reason }) })).toEqual({ reason })
  })
  it('weist spätere Verlaufsversionen und beschädigte Inhalte getrennt ab', () => {
    const read = (value: Record<string, unknown>) => nativeStore({ readChecked: () => ({ ok: true, value }) })
    expect(read({ format: 2 })).toEqual({ reason: 'unsupported-version' })
    expect(read({ format: 1, entries: [{}] })).toEqual({ reason: 'corrupt' })
    expect(read({ format: 1, entries: [] })).toEqual({ value: [] })
  })
  it('meldet nicht lesbare oder nicht beschreibbare Dateien', () => {
    expect(nativeStore({ readChecked: () => ({ ok: false, reason: 'io' }) })).toEqual({ reason: 'storage' })
    const fail = () => {
      throw Error('EACCES')
    }
    expect(nativeStore({ readChecked: fail })).toEqual({ reason: 'storage' })
    expect(saveNative({ update: fail }, [])).toEqual({ reason: 'storage' })
    expect(saveNative({ update: () => {} }, [])).toEqual({ reason: 'unsupported-version' })
  })
})
it.each([1, 2])('verwirft über mehrere Aufträge eine rückläufige oder doppelte Sequenz %s', (sequence) => {
  const sessionId = 'b26ed63f-8ae6-4daa-9320-9e234eacb754'
  const snapshot = {
    sessionId,
    phase: 'free',
    accountId: 'one',
    providerId: 'codex',
    threadId: sessionId,
    sequence: 2,
    lastRun: null
  }
  const turn = (commandId: string, sequence: number) => ({
    commandId,
    prompt: 'Text',
    events: [{ sessionId, runId: commandId, kind: 'completed', sequence }]
  })
  const value = {
    format: 1,
    entries: [
      {
        environment: '/repo',
        cwd: '/repo',
        kind: 'native',
        conversation: { snapshot, history: [turn('one', 2), turn('two', sequence)] }
      }
    ]
  }
  expect(nativeStore({ readChecked: () => ({ ok: true, value }) })).toEqual({ reason: 'corrupt' })
})
it('liest gespeicherte Messungen alter und neuer Form nach dem Neustart nur als zuletzt bekannt', () => {
  const sessionId = 'b26ed63f-8ae6-4daa-9320-9e234eacb754'
  const otherId = '0b2bcfa8-161a-4896-ae95-df56a14b722f'
  const snapshot = (id: string, contextUsage: object) => ({
    sessionId: id,
    phase: 'free',
    accountId: 'one',
    providerId: 'codex',
    threadId: id,
    sequence: 0,
    lastRun: null,
    contextUsage
  })
  const entry = (id: string, contextUsage: object) => ({
    environment: '/repo',
    cwd: '/repo',
    kind: 'native',
    conversation: { snapshot: snapshot(id, contextUsage), history: [] }
  })
  const current = { used: 5, limit: 10, origin: 'reported', model: 'm', current: true }
  const value = { format: 1, entries: [entry(sessionId, { used: 5, limit: 10 }), entry(otherId, current)] }
  const read = nativeStore({ readChecked: () => ({ ok: true, value }) })
  if (!('value' in read)) throw Error(read.reason)
  expect(read.value.map((item) => item.conversation.snapshot.contextUsage)).toEqual([
    { used: 5, limit: 10, current: false },
    { ...current, current: false }
  ])
})
