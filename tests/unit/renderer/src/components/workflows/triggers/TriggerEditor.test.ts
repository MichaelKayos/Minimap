import { it, expect } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import TriggerEditor from '@src/renderer/src/components/workflows/triggers/TriggerEditor.vue'

it('übernimmt beim Wechsel zum Zeitplan nur die zugewiesene Person und setzt sichere Vorgaben', async () => {
  const { wrapper } = mountWithApp(TriggerEditor, {
    props: { value: { kind: 'file', path: 'neu.md', owner: 'human:lea' } }
  })
  await wrapper.get('[data-trigger=kind]').setValue('schedule')
  expect(wrapper.emitted('change')).toEqual([
    [{ kind: 'schedule', owner: 'human:lea', minutes: 60, limit: 3, missed: 'ask' }]
  ])
  wrapper.unmount()
})

it('richtet einen Timer ein und entfernt ihn wieder, ohne einen Startauslöser anzulegen', async () => {
  const { wrapper } = mountWithApp(TriggerEditor, { props: { wait: true, value: undefined } })
  const select = wrapper.get('[data-trigger=kind]')
  expect(select.find('option[value=schedule]').exists()).toBe(false)
  await select.setValue('timer')
  await wrapper.setProps({ value: { kind: 'timer', minutes: 5 } })
  await select.setValue('none')
  expect(wrapper.emitted('change')).toEqual([[{ kind: 'timer', minutes: 5 }], [undefined]])
  wrapper.unmount()
})

it('zeigt ein fehlendes Workflow-Ziel an und übernimmt die bereinigte ID', async () => {
  const { wrapper } = mountWithApp(TriggerEditor, {
    props: { value: { kind: 'schedule', minutes: 30, limit: 4, missed: 'skip' } }
  })
  await wrapper.get('[data-trigger=kind]').setValue('completion')
  await wrapper.setProps({ value: { kind: 'completion' } })
  expect(wrapper.find('[role=alert]').exists()).toBe(true)
  await wrapper.get('input').setValue('  review  ')
  expect(wrapper.emitted('change')).toEqual([[{ kind: 'completion' }], [{ kind: 'completion', workflowId: 'review' }]])
  wrapper.unmount()
})
