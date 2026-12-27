// native-agent-sessions/57: Eine Quelle für den Zustand einer Antwort, live wie beim Wiederöffnen aus dem Journal.
import { describe, expect, it } from 'vitest'
import { effectScope, isReactive, isRef, watch } from 'vue'
import { parse } from 'valibot'
import { useNativeStream } from '@src/renderer/src/composables/use-native-stream'
import { nativeEvent } from '@src/shared/sessions/native-session'

const sessionId = '75cc9116-cc41-48df-a12e-8daf5cd164a1'
const config = { cwd: '/repo', model: 'm', profile: 'read-only', effort: null }

function recorder() {
  let sequence = 0
  return (data: object) => {
    const run = 'kind' in data && data.kind === 'connection-lost' ? {} : { runId: 'one' }
    return parse(nativeEvent, { sessionId, ...run, sequence: ++sequence, ...data })
  }
}
function stream() {
  const scope = effectScope()
  const result = scope.run(() => useNativeStream())!
  return { ...result, stop: () => scope.stop() }
}
const answers = (rows: readonly object[]) =>
  rows.flatMap((row) => ('kind' in row && row.kind === 'assistant' ? [row] : []))

describe('Antworten im Strom der nativen Session', () => {
  it('trägt Text und Zustand in der Zeile, sofort nach jedem Fragment', () => {
    const event = recorder()
    const live = stream()
    live.append(event({ kind: 'started', config }))
    live.append(event({ kind: 'text-delta', text: 'Erst ' }))
    expect(answers(live.rows)).toEqual([{ id: 'a2', kind: 'assistant', text: 'Erst ', state: 'streaming' }])
    live.append(event({ kind: 'text-delta', text: 'dann' }))
    expect(answers(live.rows)).toEqual([{ id: 'a2', kind: 'assistant', text: 'Erst dann', state: 'streaming' }])
    live.append(event({ kind: 'completed' }))
    expect(answers(live.rows)).toEqual([{ id: 'a2', kind: 'assistant', text: 'Erst dann', state: 'done' }])
    live.stop()
  })

  it('beendet die Antwort bei Abbruch, Fehler und Verbindungsverlust', () => {
    const ends = [{ kind: 'interrupted' }, { kind: 'failed', reason: 'incompatible', reusable: true }]
    for (const end of [...ends, { kind: 'connection-lost' }]) {
      const event = recorder()
      const live = stream()
      live.append(event({ kind: 'started', config }))
      live.append(event({ kind: 'text-delta', text: 'Teil' }))
      live.append(event(end))
      expect(answers(live.rows).map((row) => 'state' in row && row.state)).toEqual(['done'])
      live.stop()
    }
  })

  it('zeigt eine Antwort aus dem Journal fertig und eine noch offene als laufend', () => {
    const event = recorder()
    const finished = [
      event({ kind: 'started', config }),
      event({ kind: 'text-delta', text: 'Fertig' }),
      event({ kind: 'completed' })
    ]
    const open = [event({ kind: 'started', config }), event({ kind: 'text-delta', text: 'Noch ' })]
    const reopened = stream()
    reopened.reset([
      { commandId: 'c1', prompt: 'Erste Frage', events: finished },
      { commandId: 'c2', prompt: 'Zweite Frage', events: open }
    ])
    expect(reopened.rows.filter((row) => row.kind === 'user' || row.kind === 'assistant')).toEqual([
      { id: 'uc1', kind: 'user', text: 'Erste Frage', references: [], cwd: '/repo' },
      { id: 'a2', kind: 'assistant', text: 'Fertig', state: 'done' },
      { id: 'uc2', kind: 'user', text: 'Zweite Frage', references: [], cwd: '/repo' },
      { id: 'a5', kind: 'assistant', text: 'Noch ', state: 'streaming' }
    ])
    // Der Lauf geht weiter: Die offene Antwort wächst und endet mit ihm, keine zweite Zeile entsteht.
    reopened.append(event({ kind: 'text-delta', text: 'offen' }))
    reopened.append(event({ kind: 'completed' }))
    expect(answers(reopened.rows)).toEqual([
      { id: 'a2', kind: 'assistant', text: 'Fertig', state: 'done' },
      { id: 'a5', kind: 'assistant', text: 'Noch offen', state: 'done' }
    ])
    reopened.stop()
  })

  it('beendet beim Wiederöffnen eine Antwort, hinter der der Verlauf weitergeht', () => {
    const event = recorder()
    const recorded = [event({ kind: 'started', config }), event({ kind: 'text-delta', text: 'Ohne Abschluss' })]
    const reopened = stream()
    reopened.reset([
      { commandId: 'c1', prompt: 'P', events: recorded },
      { commandId: 'c2', prompt: 'Q', events: [] }
    ])
    expect(answers(reopened.rows)).toEqual([{ id: 'a2', kind: 'assistant', text: 'Ohne Abschluss', state: 'done' }])
    reopened.stop()
  })

  it('hat keinen zweiten Zustand neben der Zeitleiste', () => {
    const event = recorder()
    const live = stream()
    expect(Object.keys(live).sort()).toEqual(['append', 'reset', 'rows', 'stop'])
    expect(isReactive(live.rows)).toBe(true)
    expect(Object.values(live).filter((value) => isRef(value))).toEqual([])
    // Wer den Verlauf beobachtet, sieht jedes Fragment allein an den Zeilen.
    let seen = 0
    watch(live.rows, () => seen++, { flush: 'sync' })
    live.append(event({ kind: 'started', config }))
    live.append(event({ kind: 'text-delta', text: 'a' }))
    live.append(event({ kind: 'text-delta', text: 'b' }))
    expect(seen).toBe(2)
    live.stop()
  })
})
