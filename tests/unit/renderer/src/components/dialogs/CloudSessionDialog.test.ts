import { expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import CloudSessionDialog from '@src/renderer/src/components/dialogs/CloudSessionDialog.vue'
import { useCloudTargetsStore } from '@src/renderer/src/stores/cloud-targets'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'

it.each(['de', 'en'] as const)(
  'kennzeichnet zuletzt verwendete Cloud-Ziele als fensterbezogen (%s)',
  async (language) => {
    const { wrapper, pinia } = mountWithApp(CloudSessionDialog, { language })
    useEnvironmentStore(pinia).environment = { name: 'Projekt', path: '/repo' }
    const targets = useCloudTargetsStore(pinia)
    targets.remember({ kind: 'codex-status', task: 'task_1' })
    targets.remember({ kind: 'claude-attach', url: 'session_1' })
    for (const action of ['codex-status', 'claude-attach']) {
      await wrapper.get('select').setValue(action)
      const group = wrapper.get('[role="group"]')
      const caption = group.get('.caption').text()
      expect(caption).toContain(language === 'de' ? 'in diesem Fenster' : 'in this window')
      expect(group.attributes('aria-label')).toBe(caption)
    }
    wrapper.unmount()
  }
)

it.each(['de', 'en'] as const)(
  'warnt beim Schreiben beider Cloud-Aufträge vor der Prozessliste (%s)',
  async (language) => {
    const { wrapper } = mountWithApp(CloudSessionDialog, { language })
    for (const kind of ['codex-start', 'claude-start']) {
      await wrapper.get('select').setValue(kind)
      expect(wrapper.get('textarea').attributes('aria-describedby')).toBe('cloud-visibility')
      expect(wrapper.get('#cloud-visibility').text()).toContain(language === 'de' ? 'Prozessliste' : 'process list')
    }
    await wrapper.get('select').setValue('codex-status')
    expect(wrapper.find('#cloud-visibility').exists()).toBe(false)
    wrapper.unmount()
  }
)
