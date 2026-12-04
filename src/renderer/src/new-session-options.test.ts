import { describe, expect, it } from 'vitest'
import { LANGUAGES, messagesFor } from '../../shared/i18n'
import { efforts, models, permissionModes } from '../../shared/new-session'
import { newSessionOptions } from './new-session-options'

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

  it('übersetzt nur „Standard“ und den Hinweis bei bypassPermissions', () => {
    const de = newSessionOptions(messagesFor('de'), { model: 'opus' })
    const en = newSessionOptions(messagesFor('en'), { model: 'opus' })
    expect(de.models[0]?.label).toBe('Standard (opus)')
    expect(en.models[0]?.label).toBe('Default (opus)')
    expect(en.efforts[0]?.label).toBe('Default')
    expect(en.models.slice(1).map((option) => option.label)).toEqual([...models])
    expect(en.permissionModes.slice(1).map((option) => option.label)).toEqual([...permissionModes])
    expect(de.permissionModes.find((option) => option.warning)?.value).toBe('bypassPermissions')
    expect(en.permissionModes.find((option) => option.warning)?.warning).toBe('– without any prompts')
  })
})
