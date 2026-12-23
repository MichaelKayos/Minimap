// native-agent-sessions/56: Die Überlegung wird eine ruhige Zeile mit Stand und Dauer, live wie aus dem Journal.
import tools from '@fixtures/native-agent-sessions/tools.json'
import { describe, expect, it } from 'vitest'
import { effectScope } from 'vue'
import { parse } from 'valibot'
import { useNativeStream } from '@src/renderer/src/composables/use-native-stream'
import { nativeEvent, type NativeEvent } from '@src/shared/sessions/native-session'
import { completedIds } from '@src/renderer/src/sessions/native-reading'

const sessionId = '75cc9116-cc41-48df-a12e-8daf5cd164a1'
const config = { cwd: '/repo', model: 'm', profile: 'read-only', effort: null }

function recorder() {
  let sequence = 0
  return (data: object) => parse(nativeEvent, { sessionId, runId: 'one', sequence: ++sequence, ...data })
}
const think = (text: string, observedAt: number, extra: object = {}) => ({
  kind: 'reasoning',
  text,
  observedAt,
  ...extra
})

function stream() {
  const scope = effectScope()
  const result = scope.run(() => useNativeStream())!
  return { ...result, stop: () => scope.stop() }
}
function both(recorded: NativeEvent[]) {
  const live = stream()
  for (const item of recorded) live.append(item)
  const reopened = stream()
  reopened.reset([{ commandId: 'c', prompt: 'P', events: recorded }])
  return { live, reopened }
}
const reasoningRows = (rows: readonly { kind: string }[]) => rows.filter((row) => row.kind === 'reasoning')

describe('Überlegung im Strom der nativen Session', () => {
  it('steht vor dem Text, schließt mit dem ersten Text und misst ihre Dauer', () => {
    const event = recorder()
    const recorded = [
      event({ kind: 'started', config }),
      event(think('', 1000)),
      event(think('Erst lesen, ', 1500)),
      event(think('dann ändern.', 2500)),
      event(think('', 5200)),
      event({ kind: 'text-delta', text: 'Fertig.' }),
      event({ kind: 'completed' })
    ]
    const { live, reopened } = both(recorded)
    const row = { id: 'r2', kind: 'reasoning', text: 'Erst lesen, dann ändern.', redacted: false, state: 'done' }
    expect(live.rows.map(({ id, kind }) => ({ id, kind }))).toEqual([
      { id: 'r2', kind: 'reasoning' },
      { id: 'a6', kind: 'assistant' },
      { id: 'e7', kind: 'event' }
    ])
    expect(live.rows[0]).toEqual({ ...row, durationMs: 4200 })
    expect(reopened.rows[1]).toEqual(live.rows[0])
    live.stop()
    reopened.stop()
  })
  it('bleibt ohne Text „läuft“, bis der Lauf endet, und zählt nicht als Beitrag', () => {
    const event = recorder()
    const live = stream()
    live.append(event({ kind: 'started', config }))
    live.append(event(think('', 1000)))
    live.append(event(think('Nur gedacht', 1800)))
    expect(reasoningRows(live.rows)).toMatchObject([{ state: 'running', text: 'Nur gedacht' }])
    expect(completedIds(live.rows, true)).toEqual([])
    live.append(event({ kind: 'completed' }))
    expect(reasoningRows(live.rows)).toMatchObject([{ state: 'done', durationMs: 800 }])
    expect(completedIds(live.rows, false)).toEqual([])
    live.stop()
  })
  it('zeigt einen abgebrochenen Lauf als abgebrochen, live und nach dem Neustart aus dem Journal', () => {
    for (const end of [{ kind: 'interrupted' }, { kind: 'failed', reason: 'failed', reusable: true }]) {
      const event = recorder()
      const recorded = [event({ kind: 'started', config }), event(think('', 10)), event(think('Halb', 30)), event(end)]
      const { live, reopened } = both(recorded)
      expect(reasoningRows(live.rows)).toMatchObject([{ state: 'interrupted', durationMs: 20 }])
      expect(reasoningRows(reopened.rows)).toEqual(reasoningRows(live.rows))
      live.stop()
      reopened.stop()
    }
  })
  it('hält eine verschlüsselte Überlegung ohne Text und trennt Überlegungen durch Werkzeuge', () => {
    const event = recorder()
    const tool = tools[1]
    const { live, reopened } = both([
      event({ kind: 'started', config }),
      event(think('', 0, { redacted: true })),
      event(think('', 900, { redacted: true })),
      event({ kind: 'tool', tool }),
      event(think('Weiter', 1000)),
      event({ kind: 'completed' })
    ])
    expect(reasoningRows(live.rows)).toEqual([
      { id: 'r2', kind: 'reasoning', text: '', redacted: true, state: 'done', durationMs: 900 },
      { id: 'r5', kind: 'reasoning', text: 'Weiter', redacted: false, state: 'done', durationMs: 0 }
    ])
    expect(reasoningRows(reopened.rows)).toEqual(reasoningRows(live.rows))
    live.stop()
    reopened.stop()
  })
  it('lässt einen Lauf ohne Überlegung ohne Zeile', () => {
    const event = recorder()
    const { live } = both([
      event({ kind: 'started', config }),
      event({ kind: 'text-delta', text: 'Antwort' }),
      event({ kind: 'completed' })
    ])
    expect(reasoningRows(live.rows)).toEqual([])
    live.stop()
  })
})
