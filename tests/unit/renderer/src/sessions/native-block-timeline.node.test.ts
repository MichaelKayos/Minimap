import blocks from '@fixtures/native-agent-sessions/blocks.json'
import { describe, expect, it } from 'vitest'
import { parse } from 'valibot'
import { readNativeBlock } from '@src/shared/sessions/native-blocks'
import { nativeEvent, type NativeEvent } from '@src/shared/sessions/native-session'
import { conversation } from '@src/shared/contract/native'
import { createTimeline, type NativeRow } from '@src/renderer/src/sessions/native-timeline'

const sessionId = '75cc9116-cc41-48df-a12e-8daf5cd164a1'
const otherSession = '3f0c2b9e-8d0a-4d8e-9a59-1f6f0c1e2d3b'
const config = { cwd: '/repo', model: 'm', profile: 'read-only', effort: null }

function recorder() {
  const events: NativeEvent[] = []
  let sequence = 0
  function event(data: object, run = 'one', session = sessionId) {
    const parsed = parse(nativeEvent, { sessionId: session, runId: run, sequence: ++sequence, ...data })
    events.push(parsed)
    return parsed
  }
  const block = (changes: object = {}, run?: string, session?: string) =>
    event({ kind: 'block', block: readNativeBlock({ ...blocks.markdown, ...changes }) }, run, session)
  return { events, event, block }
}

function play(events: NativeEvent[]) {
  const rows: NativeRow[] = []
  const timeline = createTimeline(rows)
  for (const item of events) timeline.activity(item)
  return { rows, timeline }
}
const blockRows = (rows: NativeRow[]) => rows.filter((row) => row.kind === 'block')

describe('Inhaltsblöcke in der Timeline', () => {
  it('aktualisiert die stabile Position und ignoriert Duplikate', () => {
    const { event, block, events } = recorder()
    event({ kind: 'started', config })
    block({ status: 'streaming', text: 'Teil' })
    event({ kind: 'text-delta', text: 'Zwischentext' })
    block({ status: 'streaming', text: 'Teil' })
    block({ version: 2, text: 'Teil zwei', status: 'complete' })
    block({ version: 2, text: 'Teil zwei', status: 'complete' })
    const { rows } = play(events)
    expect(blockRows(rows)).toHaveLength(1)
    expect(rows.findIndex((row) => row.kind === 'block')).toBe(0)
    expect(blockRows(rows)[0]).toMatchObject({
      id: 'b2',
      sessionId,
      runId: 'one',
      block: { version: 2, text: 'Teil zwei', status: 'complete' }
    })
  })

  it('lässt eine verspätete ältere Fassung kein neueres Ergebnis überschreiben', () => {
    const { event, block, events } = recorder()
    event({ kind: 'started', config })
    block({ version: 3, text: 'neu' })
    block({ version: 2, text: 'alt', status: 'streaming' })
    expect(blockRows(play(events).rows)[0]).toMatchObject({ block: { version: 3, text: 'neu' } })
  })

  it('friert laufende Blöcke beim Abbruch ein und verwirft spätere Deltas', () => {
    const { event, block, events } = recorder()
    event({ kind: 'started', config })
    block({ status: 'streaming', text: 'halb' })
    block({ blockId: 'b-fertig', version: 1 })
    event({ kind: 'interrupted' })
    block({ version: 2, text: 'zu spät', status: 'complete' })
    const { rows } = play(events)
    expect(blockRows(rows)).toMatchObject([
      { block: { status: 'interrupted', text: 'halb', version: 1 } },
      { block: { status: 'complete', blockId: 'b-fertig' } }
    ])
  })

  it('markiert offene Blöcke nach einem anderen Ende als unvollständig', () => {
    const { event, block, events } = recorder()
    event({ kind: 'started', config })
    block({ status: 'streaming' })
    event({ kind: 'completed' })
    expect(blockRows(play(events).rows)[0]).toMatchObject({ block: { status: 'incomplete' } })
  })

  it('ordnet Blöcke eines früheren Laufs oder einer anderen Session nicht zu', () => {
    const { event, block, events } = recorder()
    event({ kind: 'started', config })
    block({ text: 'erster Lauf' })
    event({ kind: 'completed' })
    event({ kind: 'started', config }, 'two')
    block({ version: 2, text: 'Nachzügler' }, 'one')
    block({ blockId: 'b-fremd' }, 'two', otherSession)
    block({ text: 'zweiter Lauf' }, 'two')
    const { rows } = play(events)
    expect(blockRows(rows)).toMatchObject([
      { runId: 'one', block: { text: 'erster Lauf', version: 1 } },
      { runId: 'two', block: { text: 'zweiter Lauf' } }
    ])
  })

  it('beginnt nach einem Sessionwechsel ohne alte Blöcke', () => {
    const { event, block, events } = recorder()
    event({ kind: 'started', config })
    block({ status: 'streaming' })
    const { rows, timeline } = play(events)
    rows.length = 0
    timeline.reset()
    timeline.activity(parse(nativeEvent, { ...events[1], sequence: 9, block: { ...blocks.markdown, version: 2 } }))
    expect(rows).toEqual([])
  })

  it('stellt beim Wiederöffnen dieselben Zeilen her wie live', () => {
    const { event, block, events } = recorder()
    event({ kind: 'started', config })
    block({ status: 'streaming', text: 'a' })
    block({ version: 2, text: 'ab' })
    block({ blockId: 'b-x', type: 'hologram' })
    event({ kind: 'completed' })
    const live = play(events).rows
    const stored = parse(conversation.entries.history.item, {
      commandId: 'c',
      prompt: 'P',
      events: JSON.parse(JSON.stringify(events))
    })
    expect(play(stored.events).rows).toEqual(live)
    expect(blockRows(live)[1]).toMatchObject({ block: { type: 'unsupported', original: 'hologram' } })
  })
})
