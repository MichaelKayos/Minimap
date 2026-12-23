import blocks from '@fixtures/native-agent-sessions/blocks.json'
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { bindBlockAction, nativeBlock, readNativeBlock } from '@src/shared/sessions/native-blocks'
import { applyNativeEvent, nativeEvent, nativeSnapshot } from '@src/shared/sessions/native-session'

const sessionId = '0b2bcfa8-161a-4896-ae95-df56a14b722f'
const read = (raw: unknown) => {
  const output = readNativeBlock(raw)
  return 'reason' in output ? { success: false, output: undefined } : { success: true, output }
}

describe('Inhaltsblöcke im nativen Verlauf', () => {
  it('liest jeden registrierten Typ mit seiner Hülle', () => {
    for (const name of ['markdown', 'code', 'math', 'diagram'] as const) {
      const result = read(blocks[name])
      expect(result.success, name).toBe(true)
      expect(result.output).toMatchObject({ type: name, blockId: blocks[name].blockId, version: 1 })
    }
  })

  it('macht aus einer unbekannten Variante lesbaren Text ohne fremde Felder', () => {
    const result = read(blocks.unknownType)
    expect(result.success).toBe(true)
    expect(result.output).toEqual({
      ...blocks.unknownType,
      frames: undefined,
      type: 'unsupported',
      original: 'hologram'
    })
    expect(Object.keys(result.output ?? {})).not.toContain('frames')
  })

  it('fällt bei ungültigem Inhalt eines bekannten Typs auf die Textalternative zurück', () => {
    expect(read(blocks.invalidContent).output).toMatchObject({
      type: 'unsupported',
      original: 'code',
      alt: 'Codeausschnitt ohne Inhalt'
    })
  })

  it('nimmt keine App-Aktion im Nachrichteninhalt an', () => {
    const output = read(blocks.withAction).output
    expect(output).toMatchObject({ type: 'unsupported', original: 'markdown' })
    expect(output).not.toHaveProperty('action')
  })

  it('verwirft eine ungültige Hülle als Ganzes', () => {
    expect(read(blocks.invalidEnvelope).success).toBe(false)
    expect(read({ ...blocks.markdown, alt: '' }).success).toBe(false)
    expect(read({ ...blocks.markdown, version: 0 }).success).toBe(false)
    expect(read('Text').success).toBe(false)
  })

  it('liest einen schon zurückgefallenen Block beim Wiederöffnen unverändert', () => {
    const once = read(blocks.unknownType).output
    expect(v.parse(nativeBlock, once)).toEqual(once)
  })

  it('transportiert nur geprüfte Blöcke als Ereignis eines Laufs', () => {
    const base = { sessionId, runId: 'run', sequence: 2, kind: 'block' }
    const event = v.parse(nativeEvent, { ...base, block: read(blocks.unknownType).output })
    expect(event).toMatchObject({ kind: 'block', block: { type: 'unsupported' } })
    for (const raw of [blocks.unknownType, blocks.withAction, blocks.invalidEnvelope])
      expect(v.safeParse(nativeEvent, { ...base, block: raw }).success).toBe(false)
  })
})

describe('Blockereignisse im Zustand der Session', () => {
  const active = v.parse(nativeSnapshot, {
    sessionId,
    providerId: 'codex',
    accountId: 'local',
    threadId: 'thread',
    sequence: 1,
    lastRun: null,
    phase: 'active',
    runId: 'run',
    pending: [],
    config: { cwd: '/repo', model: 'm', profile: 'read-only', effort: null }
  })
  const event = (runId: string) =>
    v.parse(nativeEvent, { sessionId, runId, sequence: 2, kind: 'block', block: blocks.markdown })

  it('zählt einen Block des laufenden Auftrags und weist einen fremden Lauf ab', () => {
    expect(applyNativeEvent(active, event('run'))).toMatchObject({ phase: 'active', sequence: 2 })
    expect(applyNativeEvent(active, event('alt'))).toEqual({ reason: 'wrong-run' })
  })
})

describe('Bindung einer Aktion an einen Block', () => {
  const snapshot = (phase: 'active' | 'free', runId = 'run') =>
    v.parse(nativeSnapshot, {
      sessionId,
      providerId: 'codex',
      accountId: 'local',
      threadId: 'thread',
      sequence: 3,
      lastRun: null,
      phase,
      ...(phase === 'active'
        ? { runId, pending: [], config: { cwd: '/repo', model: 'm', profile: 'read-only', effort: null } }
        : {})
    })
  const block = v.parse(nativeBlock, blocks.markdown)
  const target = { sessionId, runId: 'run', block }

  it('bindet nur den Block des aktiven Laufs in der erwarteten Fassung', () => {
    expect(bindBlockAction(target, snapshot('active'), 1)).toEqual({
      sessionId,
      runId: 'run',
      blockId: 'b-1',
      version: 1
    })
  })

  it('lässt historische Beiträge keine Aktion eines anderen Laufs auslösen', () => {
    expect(bindBlockAction(target, snapshot('active', 'next'), 1)).toEqual({ reason: 'other-run' })
    expect(bindBlockAction(target, snapshot('free'), 1)).toEqual({ reason: 'inactive' })
    expect(bindBlockAction(target, undefined, 1)).toEqual({ reason: 'inactive' })
    expect(
      bindBlockAction({ ...target, sessionId: '7a1c3b1e-7c1e-4a43-9a4e-0d4c0c1c2b3a' }, snapshot('active'), 1)
    ).toEqual({ reason: 'other-session' })
  })

  it('weist eine veraltete oder abgebrochene Fassung ab', () => {
    expect(bindBlockAction(target, snapshot('active'), 2)).toEqual({ reason: 'stale' })
    const stopped = { ...target, block: { ...block, status: 'interrupted' as const } }
    expect(bindBlockAction(stopped, snapshot('active'), 1)).toEqual({ reason: 'inactive' })
  })
})
