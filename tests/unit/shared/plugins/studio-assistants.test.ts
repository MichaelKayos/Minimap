/**
 * Die Daten der Assistenten des Studios (erweiterungen/31, Kriterien 1 und 2): in der Liste nach dem Studio, frisch an,
 * abschaltbar, mit `uses: ['design-studio']` und der Fähigkeit `design-studio.tabs`. Die Namen bleiben (Bereiche
 * `interviews.*` usw., Katalog `studioAssistants`). Ist das Studio aus, stehen sie als „braucht Design-Studio“; mit
 * frisch gelesenem Schalter wieder bereit.
 */
import { describe, expect, it } from 'vitest'
import { contract } from '@src/shared/contract'
import { messagesFor } from '@src/shared/i18n'
import { corePlugins } from '@src/shared/plugins'
import { studioAssistantsPlugin } from '@src/shared/plugins/studio-assistants'
import { studioAssistantsWithContract } from '@src/shared/plugins/studio-assistants/contract'
import { switchedOff, switchedOrder } from '@src/shared/plugins/order'

describe('Assistenten des Studios als Kern-Erweiterung (erweiterungen/31)', () => {
  it('steht in der Liste nach dem Studio, ist frisch an und abschaltbar', () => {
    const ids = corePlugins.map(({ id }) => id)
    expect(ids.indexOf('studio-assistants')).toBe(ids.indexOf('design-studio') + 1)
    expect(studioAssistantsPlugin.defaultSwitch).toBeUndefined()
    expect(switchedOff(corePlugins, {})).not.toContain('studio-assistants')
    expect(switchedOff(corePlugins, { 'studio-assistants': 'off' })).toContain('studio-assistants')
  })

  it('nutzt das Studio und trägt ihm Reiter bei', () => {
    expect(studioAssistantsPlugin.uses).toEqual(['design-studio'])
    expect(studioAssistantsPlugin.capabilities).toEqual(['design-studio.tabs'])
  })

  it('die Bereiche und der Katalog behalten ihre Namen', () => {
    expect(Object.keys(studioAssistantsWithContract.contract)).toEqual([
      'interviews',
      'ideation',
      'personas',
      'researchPool'
    ])
    expect(contract.interviews.ask.channel).toBe('interviews.ask')
    expect(contract.ideation.start.channel).toBe('ideation.start')
    expect(contract.personas.list.channel).toBe('personas.list')
    expect(contract.researchPool.list.channel).toBe('research-pool.list')
    expect(messagesFor('de').studioAssistants.title).toBe('Assistenten des Studios')
    expect(messagesFor('en').studioAssistants.title).toBe('Studio assistants')
  })

  it('ohne Studio „braucht Design-Studio“, mit dem Studio wieder bereit', () => {
    const off = switchedOrder(corePlugins, switchedOff(corePlugins, { 'design-studio': 'off' }))
    expect(off.states.get('studio-assistants')).toEqual({ state: 'needs', missing: ['design-studio'] })
    expect(off.start).not.toContain('studio-assistants')
    const on = switchedOrder(corePlugins, switchedOff(corePlugins, { 'design-studio': 'on' }))
    expect(on.states.get('studio-assistants')).toEqual({ state: 'ready' })
    expect(on.start.indexOf('studio-assistants')).toBeGreaterThan(on.start.indexOf('design-studio'))
  })
})
