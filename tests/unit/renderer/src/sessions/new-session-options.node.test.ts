import { describe, expect, it } from 'vitest'
import { LANGUAGES, messagesFor } from '@src/shared/i18n'
import { efforts, models } from '@src/shared/new-session'
import {
  choiceSummary,
  confirmationLabel,
  confirmsStart,
  differsFromStandard,
  newSessionOptions
} from '@src/renderer/src/sessions/new-session-options'

const values = (options: { value: string }[]): string[] => options.map((option) => option.value)

describe('Auswahl im Dialog „Neue Session“', () => {
  it('gibt in jeder Sprache dieselben Werte an claude', () => {
    for (const language of LANGUAGES) {
      const options = newSessionOptions(messagesFor(language), { model: 'opus' })
      expect(values(options.models)).toEqual(['', ...models])
      expect(values(options.efforts)).toEqual(['', ...efforts])
    }
  })

  it('bietet je Anbieter die Profile seines Wegs statt der Wörter der CLIs (cli-aufrufe/31, Q16)', () => {
    for (const language of LANGUAGES) {
      const { profiles } = newSessionOptions(messagesFor(language), {})
      expect(values(profiles.claude)).toEqual(['', 'read-only', 'approval', 'workspace', 'full'])
      expect(values(profiles.gemini)).toEqual(['', 'read-only', 'workspace', 'full'])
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
    // Claudes `auto` hat kein Profil: sein eigener Name.
    expect(de.profiles.claude[0]?.label).toBe('Standard (aktuell Automatisch)')
    // Ein Modus mit Profil heißt wie das Profil.
    expect(newSessionOptions(messagesFor('de'), { permissionMode: 'acceptEdits' }).profiles.claude[0]?.label).toBe(
      'Standard (aktuell Arbeitsordner freigeben)'
    )
    expect(de.profiles.gemini[0]?.label).toBe('Standard')
  })

  it.each(LANGUAGES)('nennt jedes Profil beim Namen des Katalogs, nur full mit Warnung (%s)', (language) => {
    const messages = messagesFor(language)
    for (const list of Object.values(newSessionOptions(messages, {}).profiles)) {
      for (const option of list.slice(1)) {
        expect(option.label).toBe(messages.nativeOptions.profiles[option.value as 'full'])
      }
      expect(list.filter((option) => option.warning).map((option) => option.value)).toEqual(['full'])
    }
  })
})

describe('Bestätigung von full beim Start (cli-aufrufe/41, Q16)', () => {
  it('fragt bei jedem Start mit full, bei jedem Anbieter, sonst nicht', () => {
    expect(confirmsStart({ profile: 'full' })).toBe(true)
    expect(confirmsStart({ profile: 'workspace' })).toBe(false)
    expect(confirmsStart({})).toBe(false)
    expect(confirmationLabel(messagesFor('de'))).toBe('Ohne Rückfragen')
  })
})

describe('gemerkte Wahl auf der Karte (U10)', () => {
  it('zeigt nur, was vom Standard abweicht', () => {
    expect(choiceSummary({ folder: 'src/api', model: 'opus', profile: 'read-only' })).toBe('opus · read-only · src/api')
    expect(choiceSummary({ folder: '' })).toBe('')
    expect(differsFromStandard({ folder: '' })).toBe(false)
    expect(differsFromStandard({ folder: '', effort: 'high' })).toBe(true)
    expect(differsFromStandard({ folder: '', profile: 'approval' })).toBe(true)
  })
})
