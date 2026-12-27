// Ticket 54: Was der Rahmen am API-Vergleich ableitet. Die Änderungen als Datensatz der Datensicht aus 37, eine
// Änderung ohne genannte Verbraucher nie als verträglich, die Wege ohne Empfehlung, und Vorschau, technische Daten und
// gesendete Antwort mit denselben changeIds, policy und note.
import kinds from '@fixtures/agent-driven-interactions/quick/api-kinds.json'
import api from '@fixtures/agent-driven-interactions/quick/api.json'
import { describe, expect, it } from 'vitest'
import { apiDataset, apiLeafOf, policyOptions } from '@src/renderer/src/interactions/api-view'
import { hasDraft } from '@src/renderer/src/interactions/compose-view'
import { previewOf, technicalOf } from '@src/renderer/src/interactions/frame-words'
import { interactions as de } from '@src/shared/i18n/de/interactions'
import { interactions as en } from '@src/shared/i18n/en/interactions'
import type { FrameItem } from '@src/shared/interactions/frame'
import { readCreateRequest } from '@src/shared/interactions/interaction'
import type { ComposeValues } from '@src/shared/interactions/quick/compose-tree'
import { quickAnswerOf, quickFrameOf, quickSentValuesOf } from '@src/shared/interactions/quick/read'
import { sid } from '@tests/fakes/session-id'

const itemOf = (values?: ComposeValues): FrameItem => {
  const frame = quickFrameOf(api.example.content)!
  return {
    interactionId: 'i54',
    version: 1,
    sessionId: sid('s1'),
    state: 'pending',
    block: 'api',
    question: frame.question,
    compose: frame.compose!,
    ...(values && { values })
  }
}
const leaf = apiLeafOf(itemOf().compose!)!
const chosen = { policy: api.answer.policy, note: api.answer.note }

describe('API-Vergleich im Rahmen', () => {
  it('zeigt die Änderungen als Datensatz mit Vorher, Nachher und Verbrauchern, ohne Diagramm und ohne Quelle', () => {
    const dataset = apiDataset(leaf, de.api)
    expect(dataset.columns.map((column) => column.label)).toEqual(['Änderung', 'Vorher', 'Nachher', 'Verbraucher'])
    expect(dataset.rows).toEqual([
      { rowId: 'count', cells: ['count', 'count · number', 'rowCount · number', 'Dashboard, CLI'] },
      { rowId: 'warnings', cells: ['warnings', '–', 'warnings? · string[]', 'Keine bekannten Verbraucher'] },
      { rowId: 'status', cells: ['status', 'status · string', 'status · number', 'CLI'] }
    ])
    expect(dataset.chart).toBeUndefined()
    expect(dataset.sources).toEqual([])
  })

  it('hält entferntes Feld, geänderten Typ und neues optionales Feld als getrennte Zeilen auseinander', () => {
    // Das Fixture enthält ein echt entferntes Feld (nachher „–“), nicht nur eine Umbenennung wie das Beispiel.
    const created = readCreateRequest(kinds.example)
    if ('reason' in created) throw new Error(`Fixture abgewiesen: ${created.reason}`)
    const kindsLeaf = apiLeafOf(quickFrameOf(created.content)!.compose!)!
    const rows = new Map(apiDataset(kindsLeaf, de.api).rows.map((row) => [row.rowId, row.cells]))
    expect(rows.size).toBe(3)
    const [, removedBefore, removedAfter, removedClients] = rows.get(kinds.kinds.removed)!
    expect([removedBefore, removedAfter]).toEqual(['legacyId · string', '–'])
    expect(removedClients).toBe('Dashboard')
    const [, typeBefore, typeAfter] = rows.get(kinds.kinds.typeChanged)!
    expect([typeBefore, typeAfter]).toEqual(['status · string', 'status · number'])
    const [, addedBefore, addedAfter, addedClients] = rows.get(kinds.kinds.optionalAdded)!
    expect([addedBefore, addedAfter]).toEqual(['–', 'warnings? · string[]'])
    // Ohne genannte Verbraucher kein Verträglichkeitsurteil, auch nicht für ein neues optionales Feld.
    expect(addedClients).toBe(de.api.noClients)
    expect(quickAnswerOf(created.content, { values: { policy: 'preserve' } })).toEqual(kinds.answer)
  })

  it('nennt eine Änderung ohne Verbraucher nie verträglich, in keiner Sprache', () => {
    for (const words of [de.api, en.api]) {
      const cell = apiDataset(leaf, words).rows[1]?.cells[3]
      expect(cell).toBe(words.noClients)
      expect(String(cell)).not.toMatch(/kompatibel|verträglich|compatible|kein Bruch|no break/i)
    }
  })

  it('bietet bestehenden Vertrag, neue Version und Vertagung an, ohne Empfehlung', () => {
    expect(policyOptions(de.api)).toEqual([
      { id: 'preserve', label: 'Bestehenden Vertrag erhalten' },
      { id: 'version', label: 'Neue Version einführen' },
      { id: 'defer', label: 'Änderungen vertagen' }
    ])
  })

  it('sendet erst mit einem Weg; ein Hinweis allein reicht nicht', () => {
    expect(hasDraft(itemOf())).toBe(false)
    expect(hasDraft(itemOf({ note: 'nur ein Hinweis' }))).toBe(false)
    expect(technicalOf(itemOf({ note: 'nur ein Hinweis' }))).toBeUndefined()
    expect(previewOf(itemOf({ note: 'nur ein Hinweis' }), de).text).toBe(
      'Vorgehen: Nicht gesetzt · Vertragsänderungen: count, warnings, status · Migrationshinweis: nur ein Hinweis'
    )
    expect(hasDraft(itemOf({ policy: 'defer' }))).toBe(true)
  })

  it('Vorschau, technische Daten und Antwort des Hosts tragen dieselben changeIds, policy und note', () => {
    const item = itemOf(chosen)
    expect(previewOf(item, de)).toEqual({
      test: 'draft',
      text: 'Vorgehen: Neue Version einführen · Vertragsänderungen: count, warnings, status · Migrationshinweis: CLI zuerst umstellen.'
    })
    const technical = JSON.parse(technicalOf(item)!)
    expect(technical).toEqual({ kind: 'answer', version: 1, payload: api.answer })
    expect(technical.payload).toEqual(quickAnswerOf(api.example.content, { values: chosen }))
  })

  it('zeigt die gesendete Antwort mit denselben Wörtern', () => {
    const values = quickSentValuesOf(api.example.content, api.answer)!
    const sent = { ...itemOf(), sent: { kind: 'answer', values, delivery: 'stored' } } satisfies FrameItem
    expect(previewOf({ ...sent, state: 'answered' }, de).text).toBe(
      'Vorgehen: Neue Version einführen · Vertragsänderungen: count, warnings, status · Migrationshinweis: CLI zuerst umstellen. · Gespeichert'
    )
  })

  it('nennt einen leeren Hinweis als Wort', () => {
    expect(previewOf(itemOf({ policy: 'preserve', note: '  ' }), de).text).toBe(
      'Vorgehen: Bestehenden Vertrag erhalten · Vertragsänderungen: count, warnings, status · Migrationshinweis: Kein Hinweis'
    )
  })
})
