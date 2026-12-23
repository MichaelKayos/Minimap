// Ticket 13: Die Liste unter „Komponenten“ nennt jede Standardvorlage mit Name und Ziel, in der Reihenfolge des Katalogs.
import { describe, expect, it } from 'vitest'
import { templateRows } from '@src/renderer/src/interactions/template-rows'
import { interactionTemplates as de } from '@src/shared/i18n/de/interaction-templates'
import { interactionTemplates as en } from '@src/shared/i18n/en/interaction-templates'
import { STANDARD_TEMPLATES } from '@src/shared/interactions/templates'

describe('templateRows', () => {
  it('nennt jede Standardvorlage einmal, in der Reihenfolge des Katalogs', () => {
    expect(templateRows(de).map((row) => row.id)).toEqual(STANDARD_TEMPLATES.map((template) => template.id))
  })

  it('trägt das Ziel als Wort in beiden Sprachen', () => {
    expect(templateRows(de).find((row) => row.id === 'quiz')).toEqual({ id: 'quiz', name: 'Quiz', goal: 'Lernen' })
    expect(templateRows(en).find((row) => row.id === 'report')).toEqual({ id: 'report', name: 'Report', goal: 'Check' })
    expect(new Set(templateRows(de).map((row) => row.goal))).toEqual(new Set(['Entscheiden', 'Lernen', 'Prüfen']))
  })
})
