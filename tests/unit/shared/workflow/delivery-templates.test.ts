import { describe, expect, it } from 'vitest'
import { builtinTemplates } from '@src/shared/workflow/builtin-templates'
import { defaultConfig } from '@src/shared/workflow/config'
import { defaultFeaturePrompts } from '@src/shared/workflow/prompt'
import type { SessionTemplate } from '@src/shared/workflow/templates'

const config = defaultConfig(
  { inbox: 'In', clarify: 'Fragen', ready: 'Bereit', build: 'Bau', verify: 'Prüfen', closed: 'Zu' },
  'P',
  'F',
  'B'
)
const languages = ['de', 'en'] as const
const byId = (set: SessionTemplate[], id: string) => set.find((item) => item.id === id)!

describe('Vorlagen für Prüfung und Nacharbeit', () => {
  it.each(languages)('plant in %s Prüfungen beim Grilling und Anlegen', (language) => {
    const set = builtinTemplates(language, config)
    for (const prompt of [
      defaultFeaturePrompts[language],
      ...['grilling', 'idee-zu-feature', 'grilling-ohne-ticket'].map((id) => byId(set, id).prompt)
    ])
      expect(prompt).toContain('  - Prüfung: <Art> · <Erwartung> · <Referenz>')
  })

  it.each(languages)('fordert in %s ein Urteil zur Übernahme ohne Schreibauftrag an', (language) => {
    const review = byId(builtinTemplates(language, config), 'review')
    expect(review.target).toBeUndefined()
    expect(review.prompt).toContain('## Comments')
    expect(review.prompt).toContain('- <Datum>, Review: abnehmen — <Begründung>')
    expect(review.prompt).toContain('- <Datum>, Review: zurückgeben — <Begründung>')
    expect(review.prompt).toContain(language === 'de' ? 'Beleg' : 'evidence')
    expect(review.prompt).not.toMatch(/resolved|stage:/)
  })

  it.each(languages)('fordert in %s einen Beleg mit Commit beim Umsetzen an', (language) => {
    const set = builtinTemplates(language, config)
    expect(byId(set, 'umsetzen').prompt).toMatch(/ {2}- Beleg: .* · .* · <commit>/)
  })

  it.each(languages)('beginnt die Nacharbeit in %s am Ticket', (language) => {
    const set = builtinTemplates(language, config)
    expect(byId(set, 'nacharbeit').entries).toEqual(['ticket'])
    expect(byId(set, 'nacharbeit').prompt).toContain('## Comments')
  })
})
