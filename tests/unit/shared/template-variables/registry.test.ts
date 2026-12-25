import { describe, expect, it } from 'vitest'
import { cliCallMessages } from '@src/shared/i18n/cli-calls'
import kontext from '@fixtures/vorlagenvariablen/kontext.json'
import { placeholderPattern } from '@src/shared/template-variables/grammar'
import { requiredVariables, templateVariables } from '@src/shared/template-variables/registry'
import type { TemplateContext } from '@src/shared/template-variables/types'
import { config } from '../workflow/board.testutil'

/** Der feste Kontext für Beispielwerte, mit der Vorgabe der Workflow-Konfiguration. */
const context = { ...kontext, config } as unknown as TemplateContext

const namesOf = (variable: (typeof templateVariables)[number]): string[] => [
  ...new Set([variable.names.de, variable.names.en, ...(variable.aliases ?? [])])
]

describe('Verzeichnis der Vorlagenvariablen', () => {
  it('enthält jede heutige Variable', () => {
    expect(templateVariables.map((variable) => variable.id)).toEqual(
      expect.arrayContaining([
        'file',
        'ticket',
        'references',
        'task',
        'spec',
        'name',
        'folder',
        'description',
        'epic',
        'features',
        'worktree',
        'branch',
        'base',
        'project',
        'tickets',
        'section'
      ])
    )
  })

  it('hat für jede Variable Namen in de und en nach der Grammatik', () => {
    for (const variable of templateVariables) {
      for (const name of namesOf(variable))
        expect(`{{${name}}}`.match(placeholderPattern()), `${variable.id}: ${name}`).toHaveLength(1)
    }
  })

  it('kein Name gehört zwei Variablen, auch nicht über Aliase', () => {
    const owners = new Map<string, string>()
    for (const variable of templateVariables) {
      for (const name of namesOf(variable)) {
        expect(owners.get(name), `${name} in ${variable.id}`).toBeUndefined()
        owners.set(name, variable.id)
      }
    }
    expect(new Set(templateVariables.map((variable) => variable.id)).size).toBe(templateVariables.length)
  })

  it('beschreibt jede Variable in beiden Sprachen', () => {
    for (const variable of templateVariables) {
      expect(cliCallMessages.de.templateVariables[variable.description].trim(), variable.id).not.toBe('')
      expect(cliCallMessages.en.templateVariables[variable.description].trim(), variable.id).not.toBe('')
    }
  })

  it('hat für jede Variable einen Resolver, mindestens ein uses und einen Beispielwert aus fixtures/vorlagenvariablen/', () => {
    for (const variable of templateVariables) {
      expect(typeof variable.resolve, variable.id).toBe('function')
      expect(variable.uses.length, variable.id).toBeGreaterThan(0)
      expect(variable.resolve(context)?.trim(), variable.id).toBeTruthy()
    }
  })

  it('nennt die Pflichtplatzhalter je Vorlage über uses, in der heutigen Reihenfolge', () => {
    const names = (use: Parameters<typeof requiredVariables>[0]) =>
      requiredVariables(use).map((variable) => variable.names)
    expect(names('ticket-session')).toEqual([
      { de: 'datei', en: 'file' },
      { de: 'auftrag', en: 'task' }
    ])
    expect(names('feature-session')).toEqual([{ de: 'ordner', en: 'folder' }])
    expect(names('board-session')).toEqual([{ de: 'ordner', en: 'folder' }])
    expect(names('epic-session')).toEqual([])
  })
})
