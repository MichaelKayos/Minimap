/**
 * Die Daten des Design-Studios (erweiterungen/36, Kriterium 1): in der Liste, frisch an (keine Vorgabe, `pluginSwitches`
 * aus 37), abschaltbar; die Namen bleiben (Bereiche `studio.*` usw., Katalog `studio`), und es bietet `session-tools`.
 */
import { describe, expect, it } from 'vitest'
import { contract } from '@src/shared/contract'
import { messagesFor } from '@src/shared/i18n'
import { corePlugins } from '@src/shared/plugins'
import { designStudioPlugin } from '@src/shared/plugins/design-studio'
import { designStudioWithContract } from '@src/shared/plugins/design-studio/contract'
import { switchedOff } from '@src/shared/plugins/order'

describe('Design-Studio als Kern-Erweiterung (erweiterungen/36)', () => {
  it('steht in der Liste, ist frisch an und abschaltbar', () => {
    expect(corePlugins.map(({ id }) => id)).toContain('design-studio')
    expect(designStudioPlugin.defaultSwitch).toBeUndefined()
    expect(switchedOff(corePlugins, {})).not.toContain('design-studio')
    expect(switchedOff(corePlugins, { 'design-studio': 'off' })).toContain('design-studio')
  })

  it('die Bereiche und der Katalog behalten ihre Namen', () => {
    expect(Object.keys(designStudioWithContract.contract)).toEqual([
      'studio',
      'studioNotes',
      'studioHandoffs',
      'studioCheck',
      'studioDesignSystems',
      // Der Dev-Browser aus der Session (agent-driven-interactions/61).
      'studioDev'
    ])
    expect(contract.studio.show.channel).toBe('studio.show')
    expect(contract.studioCheck).toBe(designStudioWithContract.contract.studioCheck)
    expect(messagesFor('de').studio.title).toBe('Design-Studio')
    expect(messagesFor('en').studio.title).toBe('Design Studio')
    expect(designStudioPlugin.capabilities).toEqual(['session-tools', 'visual-check'])
  })
})
