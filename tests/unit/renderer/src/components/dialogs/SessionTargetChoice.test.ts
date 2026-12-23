import { describe, expect, it } from 'vitest'
import { targets } from '@src/shared/provider-settings'
import type { ProviderTarget } from '@src/shared/sessions/provider-target'
import { mountWithApp } from '@tests/unit/mount'
import SessionTargetChoice from '@src/renderer/src/components/dialogs/SessionTargetChoice.vue'

const keyOf = (target: ProviderTarget) => target.kind + ':' + target.instanceId

describe('Anbieterwahl im Dialog „Neue Session“', () => {
  // ollama-integration/08, Kriterium 1: Ollama ist eine Instanz wie jede andere, ohne eigene Verzweigung.
  it('nennt Ollama mit Namen und seiner einzigen Art, wie jeden Anbieter', () => {
    const choices = [targets.background, targets.claudeChat, targets.chat, targets.ollama]
    const { wrapper } = mountWithApp(SessionTargetChoice, {
      props: {
        choices,
        selected: targets.ollama,
        disabled: false,
        status: '',
        keyOf,
        modelValue: keyOf(targets.ollama)
      }
    })
    const providers = wrapper.findAll('.session-provider option').map((option) => option.text())
    expect(providers).toContain('Ollama')
    expect(wrapper.findAll('.session-kind option').map((option) => option.text())).toEqual(['Chat'])
  })
})
