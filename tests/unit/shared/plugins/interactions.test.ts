import { describe, expect, it } from 'vitest'
import { contract } from '@src/shared/contract'
import { interactions } from '@src/shared/contract/interactions'
import { messagesFor } from '@src/shared/i18n'
import { corePlugins } from '@src/shared/plugins'
import { corePluginsWithContract } from '@src/shared/plugins/contracts'
import { contractOf, pageOptions, pagesOf, pageTitleOf, settingsOf } from '@src/shared/plugins/registry'

describe('Interaktionsseiten als Kern-Erweiterung', () => {
  it('steht in der Liste der Kern-Erweiterungen', () => {
    expect(corePlugins.map(({ id }) => id)).toContain('interactions')
  })

  it('Bereich, Seite und Texte kommen aus ihrem Eintrag, unter den alten Namen', () => {
    expect(contractOf(corePluginsWithContract)).toHaveProperty('interactions', interactions)
    expect(contract.interactions).toBe(interactions)
    expect(contract.interactions.items.channel).toBe('interactions.items')
    expect(pagesOf(corePlugins)).toContain('decisions')
    // Die native View der Gäste will wissen, ob die Seite verdeckt ist.
    expect(pageOptions(corePlugins, 'decisions')).toMatchObject({ hidden: true })
    // Die globale Vorgabe der Aktivierung (Ticket 10) und der Skill (Ticket 14); beide aus ohne Angabe.
    expect(Object.keys(settingsOf(corePlugins))).toEqual([
      'alwaysSaveLogs',
      'harnessRules',
      'interactionsDefault',
      'interactionsSkill',
      'pullRequestsAtOnce',
      'pullRequestsInterval'
    ])
  })

  it('ihr Katalog steht in beiden Sprachen, ihr Name ist „Entscheidungen“', () => {
    expect(messagesFor('de').interactions.heading).toBe('Entscheidungen')
    expect(messagesFor('en').interactions.heading).toBe('Decisions')
    const plugin = corePlugins.find(({ id }) => id === 'interactions')
    expect(plugin?.title?.(messagesFor('de'))).toBe('Entscheidungen')
    // Die Seite hat keinen Ribbon-Bereich: Ihr Tab heißt nach ihr, nicht „Seite“ (app-rahmen/92).
    expect(pageTitleOf(corePlugins, 'decisions', messagesFor('de'))).toBe('Entscheidungen')
    expect(pageTitleOf(corePlugins, 'decisions', messagesFor('en'))).toBe('Decisions')
  })
})
