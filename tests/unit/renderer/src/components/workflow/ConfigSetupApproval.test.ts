import { describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountWithApp } from '@tests/unit/mount'
import ConfigSetupApproval from '@src/renderer/src/components/workflow/ConfigSetupApproval.vue'

/** „Einstellungen › Workflow › Board“, Worktrees: erteilte Zustimmung zur Vorbereitung sehen und entziehen (worktree-management/19). */
describe('ConfigSetupApproval', () => {
  it('zeigt die zugelassenen Befehle des Ordners und entzieht die Zustimmung', async () => {
    const revoke = vi.fn(async () => ({ ok: true }))
    const { wrapper } = mountWithApp(ConfigSetupApproval, {
      api: {
        git: {
          setupApproval: async () => ({ commands: ['npm ci', 'npm run gen'] }),
          revokeSetupApproval: revoke
        }
      },
      attach: true
    })
    await flushPromises()
    expect(wrapper.get('.settings-row-label').text()).toBe('Zugelassene Befehle der Vorbereitung')
    expect(wrapper.get('.setup-commands').text()).toBe('npm ci\nnpm run gen')
    const button = wrapper.get('button')
    expect(button.text()).toBe('Zustimmung entziehen')
    await button.trigger('click')
    await flushPromises()
    expect(revoke).toHaveBeenCalledOnce()
    // Danach fragt Minimap wieder: nichts mehr zu zeigen.
    expect(wrapper.find('.setup-commands').exists()).toBe(false)
    wrapper.unmount()
  })

  it('ohne Zustimmung nichts', async () => {
    const { wrapper } = mountWithApp(ConfigSetupApproval, {
      api: { git: { setupApproval: async () => ({}) } },
      attach: true
    })
    await flushPromises()
    expect(wrapper.find('.setup-approval').exists()).toBe(false)
    wrapper.unmount()
  })

  it('scheitert das Entziehen, bleibt die Liste stehen', async () => {
    const { wrapper } = mountWithApp(ConfigSetupApproval, {
      api: {
        git: {
          setupApproval: async () => ({ commands: ['npm ci'] }),
          revokeSetupApproval: async () => ({ ok: false })
        }
      },
      attach: true
    })
    await flushPromises()
    await wrapper.get('button').trigger('click')
    await flushPromises()
    expect(wrapper.get('.setup-commands').text()).toBe('npm ci')
    wrapper.unmount()
  })
})
