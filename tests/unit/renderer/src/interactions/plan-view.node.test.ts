// Ticket 43: Was der Rahmen an Tagesplanung und Auftragsrahmen ableitet. Gewählte Aufgaben vorn in der Reihenfolge
// des Nutzers, Rest und Zuviel als Wort, die Vorschau folgt der Reihenfolge und trennt das Budget des Agenten vom
// geänderten Wert; der Auftragsrahmen zeigt die Grenzen auch ohne Text. Senden erst mit gültigem Entwurf.
import budget from '@fixtures/agent-driven-interactions/quick/budget.json'
import scope from '@fixtures/agent-driven-interactions/quick/scope.json'
import { describe, expect, it } from 'vitest'
import { hasDraft } from '@src/renderer/src/interactions/compose-view'
import { previewOf, technicalOf } from '@src/renderer/src/interactions/frame-words'
import { chosenOf, leftWord, planRowsOf, toggledTask, type PlanLeaf } from '@src/renderer/src/interactions/plan-view'
import { interactions as de } from '@src/shared/i18n/de/interactions'
import type { FrameItem } from '@src/shared/interactions/frame'
import { leafOf, type ComposeValues } from '@src/shared/interactions/quick/compose-tree'
import { quickFrameOf } from '@src/shared/interactions/quick/read'
import { sid } from '@tests/fakes/session-id'

const itemOf = (block: 'budget' | 'scope', content: { type: string }, values?: ComposeValues): FrameItem => {
  const frame = quickFrameOf(content)!
  return {
    interactionId: 'i43',
    version: 1,
    sessionId: sid('s1'),
    state: 'pending',
    block,
    question: frame.question,
    compose: frame.compose!,
    ...(values && { values })
  }
}
const day = (values?: ComposeValues) => itemOf('budget', budget.example.content, values)
const plan = leafOf(day().compose!, 'taskIds') as PlanLeaf

describe('Tagesplanung im Rahmen', () => {
  it('zeigt gewählte Aufgaben vorn in der Reihenfolge des Nutzers, die übrigen in der des Agenten', () => {
    expect(planRowsOf(plan, { taskIds: ['test', 'repro'] })).toEqual(['test', 'repro', 'fix', 'docs'])
    expect(toggledTask(['test'], 'fix')).toEqual(['test', 'fix'])
    expect(toggledTask(['test', 'fix'], 'test')).toEqual(['fix'])
    expect(chosenOf(plan, undefined)).toEqual([])
  })

  it('nennt Rest und Zuviel als Wort; mit 120 Minuten bleiben 15 übrig', () => {
    const all = ['repro', 'fix', 'test', 'docs']
    expect(leftWord(plan, { taskIds: ['repro', 'fix', 'test'] }, de)).toBe('0 Min. frei')
    expect(leftWord(plan, { taskIds: all }, de)).toBe('15 Min. zu viel')
    expect(leftWord(plan, { minutes: 120, taskIds: all }, de)).toBe('15 Min. frei')
  })

  it('sperrt Senden ohne Aufgabe und über dem Budget', () => {
    expect(hasDraft(day())).toBe(false)
    expect(hasDraft(day({ taskIds: [] }))).toBe(false)
    expect(hasDraft(day({ taskIds: ['repro', 'fix', 'test', 'docs'] }))).toBe(false)
    expect(hasDraft(day({ taskIds: ['repro', 'fix', 'test'] }))).toBe(true)
    expect(hasDraft(day({ minutes: 120, taskIds: ['repro', 'fix', 'test', 'docs'] }))).toBe(true)
  })

  it('folgt in der Vorschau der Reihenfolge und trennt das Budget des Agenten vom geänderten Wert', () => {
    expect(previewOf(day({ taskIds: ['fix', 'repro'] }), de).text).toBe(
      'Verfügbare Zeit: 90 Min. · 1. Parser korrigieren · 2. Importfehler nachstellen · 25 Min. frei'
    )
    expect(previewOf(day({ minutes: 120, taskIds: ['fix'] }), de).text).toBe(
      'Verfügbare Zeit: 120 Min. statt 90 · 1. Parser korrigieren · 75 Min. frei'
    )
    expect(previewOf(day(), de).text).toBe('Keine Auswahl')
  })

  it('zeigt in den technischen Daten genau die Nutzlast des Hosts: minutes und die geordneten taskIds', () => {
    expect(JSON.parse(technicalOf(day({ taskIds: ['fix', 'repro', 'test'] }))!)).toEqual({
      kind: 'answer',
      version: 1,
      payload: budget.answer
    })
    expect(technicalOf(day({ taskIds: ['repro', 'fix', 'test', 'docs'] }))).toBeUndefined()
  })

  it('zeigt eine gesendete Planung mit Wörtern statt IDs', () => {
    const sent = { ...day(), state: 'answered' as const }
    const shown = { ...sent, sent: { kind: 'answer' as const, values: budget.answer, delivery: 'stored' as const } }
    expect(previewOf(shown, de).text).toContain('1. Parser korrigieren · 2. Importfehler nachstellen')
  })
})

describe('Auftragsrahmen im Rahmen', () => {
  const frame = (values?: ComposeValues) => itemOf('scope', scope.example.content, values)

  it('sendet erst mit Auftrag und Abnahme nach dem Trimmen; Grenzen dürfen fehlen', () => {
    expect(hasDraft(frame({ include: 'Import', acceptance: '  ' }))).toBe(false)
    expect(hasDraft(frame({ include: 'Import', acceptance: 'Fertig' }))).toBe(true)
    expect(JSON.parse(technicalOf(frame({ include: ' Import ', acceptance: 'Fertig' }))!).payload).toEqual({
      include: 'Import',
      exclude: '',
      acceptance: 'Fertig'
    })
  })

  it('hält die Grenzen in der Vorschau sichtbar, auch ohne Text', () => {
    expect(previewOf(frame({ include: 'Import', acceptance: 'Fertig' }), de).text).toBe(
      'Im Auftrag: Import · Unverändert lassen: Keine Grenzen · Fertig, wenn: Fertig'
    )
    expect(previewOf(frame(scope.answer), de).text).toContain('Unverändert lassen: Dateiformat und Export')
    expect(previewOf(frame({ include: 'Import' }), de).text).toContain('Fertig, wenn: Nicht gesetzt')
  })
})
