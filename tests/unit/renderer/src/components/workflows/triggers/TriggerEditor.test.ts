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

it('bietet „Ereignis“ aus dem Katalog mit einem Feld je Filter der Nutzlast (architecture/129)', async () => {
  const { wrapper } = mountWithApp(TriggerEditor, { props: { value: { kind: 'manual' } } })
  const kind = wrapper.get('[data-trigger=kind]')
  expect(kind.get('option[value=event]').text()).toBe('Ereignis')
  await kind.setValue('event')
  const first = wrapper.emitted('change')?.[0]?.[0] as Record<string, unknown>
  expect(first).toMatchObject({ kind: 'event' })
  await wrapper.setProps({ value: { kind: 'event', event: 'ticket.moved' } })
  const names = wrapper
    .get('[data-trigger=event]')
    .findAll('option')
    .map((option) => option.attributes('value'))
  expect(names).toEqual(expect.arrayContaining(['ticket.moved', 'git.head-moved', 'workflow.run-ended']))
  expect(wrapper.findAll('[data-where]').map((input) => input.attributes('data-where'))).toEqual([
    'ticket',
    'from',
    'to'
  ])
  await wrapper.get('[data-where=to]').setValue(' done ')
  expect(wrapper.emitted('change')?.at(-1)).toEqual([{ kind: 'event', event: 'ticket.moved', where: { to: 'done' } }])
  await wrapper.setProps({ value: { kind: 'event', event: 'ticket.moved', where: { to: 'done' } } })
  expect(wrapper.find('[role=alert]').exists()).toBe(false)
  await wrapper.get('[data-trigger=event]').setValue('git.head-moved')
  expect(wrapper.emitted('change')?.at(-1)).toEqual([{ kind: 'event', event: 'git.head-moved' }])
  wrapper.unmount()
})

it('zeigt einen Filter an, der nicht zur Nutzlast passt', async () => {
  const { wrapper } = mountWithApp(TriggerEditor, {
    props: { wait: true, value: { kind: 'event', event: 'workflow.run-ended', where: { outcome: 'great' } } }
  })
  expect(wrapper.find('[role=alert]').exists()).toBe(true)
  wrapper.unmount()
})
