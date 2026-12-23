import { describe, expect, it } from 'vitest'
import journal from '@fixtures/native-agent-sessions/journal-thinking-delta.json'
import { nativeStore, saveNative } from '@src/main/adapters/app-data/native-history'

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
it('liest das Archiv: ohne Angabe nicht archiviert, eine ungültige Angabe fällt auf die Vorgabe zurück', () => {
  const sessionId = 'b26ed63f-8ae6-4daa-9320-9e234eacb754'
  const snapshot = { sessionId, phase: 'ended', accountId: 'one', providerId: 'codex', threadId: sessionId }
  const item = (extra: Record<string, unknown>) => ({
    environment: '/repo',
    cwd: '/repo',
    kind: 'native',
    conversation: { snapshot: { ...snapshot, sequence: 0, lastRun: null }, history: [] },
    ...extra
  })
  const read = (extra: Record<string, unknown>) =>
    nativeStore({ readChecked: () => ({ ok: true, value: { format: 1, entries: [item(extra)] } }) })
  expect(read({})).toMatchObject({ value: [{ kind: 'native' }] })
  expect(read({})).not.toHaveProperty('value.0.archived')
  expect(read({ archived: true })).toHaveProperty('value.0.archived', true)
  expect(read({ archived: 'ja' })).toHaveProperty('value.0.archived', undefined)
})
it('liest einen gespeicherten Chat mit dem alten Profilnamen `bypass` als `full` (cli-aufrufe/28, Q10)', () => {
  const sessionId = 'b26ed63f-8ae6-4daa-9320-9e234eacb754'
  const config = { model: 'default', effort: null, profile: 'bypass', cwd: '/repo' }
  const snapshot = {
    sessionId,
    phase: 'free',
    accountId: 'one',
    providerId: 'claude',
    threadId: sessionId,
    sequence: 2,
    lastRun: { runId: 'lauf', config, result: { kind: 'completed' } }
  }
  const events = [
    { sessionId, runId: 'lauf', kind: 'started', sequence: 1, config },
    { sessionId, runId: 'lauf', kind: 'completed', sequence: 2 }
  ]
  const value = {
    format: 1,
    entries: [
      {
        environment: '/repo',
        cwd: '/repo',
        kind: 'native',
        conversation: { snapshot, history: [{ commandId: 'lauf', prompt: 'Text', events }] }
      }
    ]
  }
  const read = nativeStore({ readChecked: () => ({ ok: true, value }) })
  if (!('value' in read)) throw Error(read.reason)
  const { conversation } = read.value[0]!
  expect(conversation.snapshot.lastRun?.config.profile).toBe('full')
  expect(conversation.history[0]?.events[0]).toMatchObject({ kind: 'started', config: { profile: 'full' } })
})

it('liest einen alten Verlauf mit Denkschritten von Ollama (`thinking-delta`) als Überlegung, ohne Verlust', () => {
  const read = nativeStore({ readChecked: () => ({ ok: true, value: structuredClone(journal) }) })
  if (!('value' in read)) throw Error(read.reason)
  const events = read.value[0]!.conversation.history[0]!.events
  expect(events.map((event) => [event.kind, event.sequence])).toEqual([
    ['reasoning', 1],
    ['reasoning', 2],
    ['text-delta', 3],
    ['completed', 4]
  ])
  expect(events[0]).toMatchObject({ kind: 'reasoning', text: 'Hm, ', observedAt: 0 })
  expect(events[1]).toMatchObject({ kind: 'reasoning', text: 'zwei plus zwei.' })
})
