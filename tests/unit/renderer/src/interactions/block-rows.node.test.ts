// Ticket 23 (Q79): Der Katalog „Komponenten“ zeigt jede Interaktionsmöglichkeit für Agenten mit ihrem Beispiel aus
// get_docs; ein neuer Kurztyp erscheint von selbst, informierende Typen haben keine Antwort.
import { describe, expect, it } from 'vitest'
import { blockRows } from '@src/renderer/src/interactions/block-rows'
import { interactions } from '@src/shared/i18n/de/interactions'
import { quickExampleOf } from '@src/shared/interactions/docs/quick-example'
import { QUICK_TYPE_NAMES } from '@src/shared/interactions/quick'

describe('Bausteine unter „Komponenten“ (Ticket 23)', () => {
  it('nennt jeden registrierten Kurztyp mit Namen und dem Aufruf aus get_docs', () => {
    const rows = blockRows(interactions)
    expect(rows.map(({ type }) => type)).toEqual(QUICK_TYPE_NAMES)
    const choice = rows.find(({ type }) => type === 'choice')!
    expect(choice.name).toBe('Auswahl')
    expect(JSON.parse(choice.call)).toEqual({
      name: 'create_interaction',
      arguments: quickExampleOf('choice').call.arguments
    })
    expect(JSON.parse(choice.answer!)).toEqual(quickExampleOf('choice').answer)
  })

  it('informierende Typen zeigen keinen Antwortwert', () => {
    const report = blockRows(interactions).find(({ type }) => type === 'report')!
    expect(report.answer).toBeUndefined()
  })
})
