import { describe, expect, it } from 'vitest'
import { LANGUAGES, messagesFor } from '../../../../../src/shared/i18n'
import { efforts, models, permissionModes } from '../../../../../src/shared/new-session'
import {
  choiceSummary,
  differsFromStandard,
  newSessionOptions
} from '../../../../../src/renderer/src/sessions/new-session-options'

const values = (options: { value: string }[]): string[] => options.map((option) => option.value)

describe('Auswahl im Dialog „Neue Session“', () => {
  it('gibt in jeder Sprache dieselben Werte an claude', () => {
    for (const language of LANGUAGES) {
      const options = newSessionOptions(messagesFor(language), { model: 'opus' })
      expect(values(options.models)).toEqual(['', ...models])
      expect(values(options.efforts)).toEqual(['', ...efforts])
      expect(values(options.permissionModes)).toEqual(['', ...permissionModes])
    }
  })

  it('nennt Modelle beim Namen und sagt, was „Standard“ gerade ist (U11)', () => {
    const de = newSessionOptions(messagesFor('de'), { model: 'opus', permissionMode: 'auto' })
    const en = newSessionOptions(messagesFor('en'), { model: 'opus' })
    expect(de.models.map((option) => option.label)).toEqual([
      'Standard (aktuell Opus)',
      'Fable',
      'Opus',
      'Sonnet',
      'Haiku'
    ])
    expect(en.models[0]?.label).toBe('Default (currently Opus)')
    expect(en.efforts[0]?.label).toBe('Default')
    expect(de.permissionModes[0]?.label).toBe('Standard (aktuell Automatisch)')
  })

  it.each(LANGUAGES)('erklärt jede Berechtigung in einer Zeile (%s)', (language) => {
    const modes = newSessionOptions(messagesFor(language), {}).permissionModes.slice(1)
    for (const mode of modes) {
      expect(mode.label).not.toBe(mode.value)
      expect(mode.explanation?.length).toBeGreaterThan(10)
    }
    expect(new Set(modes.map((mode) => mode.label)).size).toBe(modes.length)
    expect(modes.filter((mode) => mode.warning).map((mode) => mode.value)).toEqual(['bypassPermissions'])
  })
})

describe('gemerkte Wahl auf der Karte (U10)', () => {
  it('zeigt nur, was vom Standard abweicht', () => {
    expect(choiceSummary({ folder: 'src/api', model: 'opus', permissionMode: 'plan' })).toBe('opus · plan · src/api')
    expect(choiceSummary({ folder: '' })).toBe('')
    expect(differsFromStandard({ folder: '' })).toBe(false)
    expect(differsFromStandard({ folder: '', effort: 'high' })).toBe(true)
  })
})
