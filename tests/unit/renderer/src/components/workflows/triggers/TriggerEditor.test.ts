import { it, expect } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import TriggerEditor from '@src/renderer/src/components/workflows/triggers/TriggerEditor.vue'
import { usePullRequestsStore } from '@src/renderer/src/stores/pull-requests'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { defaultConfig } from '@src/shared/workflow/config'
import type { PullRequest } from '@src/shared/pull-requests'

const pick = async (wrapper: ReturnType<typeof mountWithApp>['wrapper'], event: string) => {
  await wrapper.get('[data-trigger=event]').trigger('click')
  await wrapper.get(`[data-event="${event}"]`).trigger('click')
}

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
  expect(wrapper.get('[data-trigger=event]').text()).toBe('Ticket · Spalte gewechselt')
  expect(wrapper.findAll('[data-where]').map((input) => input.attributes('data-where'))).toEqual([
    'from',
    'to',
    'ticket'
  ])
  await wrapper.get('[data-where=to]').setValue(' done ')
  expect(wrapper.emitted('change')?.at(-1)).toEqual([{ kind: 'event', event: 'ticket.moved', where: { to: 'done' } }])
  await wrapper.setProps({ value: { kind: 'event', event: 'ticket.moved', where: { to: 'done' } } })
  expect(wrapper.find('[role=alert]').exists()).toBe(false)
  await pick(wrapper, 'git.head-moved')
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

it('ordnet je Startfeld ein passendes Feld der Nutzlast zu und löst es wieder (workflows/72)', async () => {
  const value = { kind: 'event', event: 'pull-requests.label-added' }
  const settings = {
    startFields: [
      { name: 'pr', type: 'string', required: true },
      { name: 'count', type: 'number' }
    ]
  }
  const { wrapper } = mountWithApp(TriggerEditor, { props: { value, settings } })
  const options = (name: string) =>
    wrapper
      .get(`[data-input=${name}]`)
      .findAll('option')
      .map((option) => option.attributes('value'))
  expect(options('pr')).toEqual(['', 'environment', 'number', 'branch', 'base', 'commit', 'label'])
  expect(options('count')).toEqual([''])
  await wrapper.get('[data-input=pr]').setValue('number')
  const mapped = { ...value, inputs: { pr: 'number' } }
  expect(wrapper.emitted('change')?.at(-1)).toEqual([mapped])
  await wrapper.setProps({ value: mapped })
  expect(wrapper.find('[role=alert]').exists()).toBe(false)
  await wrapper.get('[data-input=pr]').setValue('')
  expect(wrapper.emitted('change')?.at(-1)).toEqual([value])
  // Ein anderes Ereignis hat eine andere Nutzlast.
  await pick(wrapper, 'ticket.moved')
  expect(wrapper.emitted('change')?.at(-1)).toEqual([{ kind: 'event', event: 'ticket.moved' }])
  wrapper.unmount()
})

it('zeigt eine Zuordnung ohne Startfeld, damit sie sich lösen lässt; beim Warten keine', async () => {
  const value = { kind: 'event', event: 'ticket.moved', inputs: { gone: 'to' } }
  const { wrapper } = mountWithApp(TriggerEditor, { props: { value, settings: {} } })
  expect(wrapper.get<HTMLSelectElement>('[data-input=gone]').element.value).toBe('to')
  await wrapper.get('[data-input=gone]').setValue('')
  expect(wrapper.emitted('change')?.at(-1)).toEqual([{ kind: 'event', event: 'ticket.moved' }])
  await wrapper.setProps({ wait: true })
  expect(wrapper.find('[data-input]').exists()).toBe(false)
  wrapper.unmount()
})

it.each([
  ['Startauslöser', false],
  ['Warteknoten', true]
])('nimmt Spalten und Labels aus dem Projekt (%s, workflows/75)', async (_name, wait) => {
  const { wrapper } = mountWithApp(TriggerEditor, {
    props: { wait, value: { kind: 'event', event: 'ticket.moved' } }
  })
  const titles = {
    inbox: 'Eingang',
    clarify: 'Klären',
    ready: 'Bereit',
    build: 'Bauen',
    verify: 'Prüfen',
    closed: 'Zu'
  }
  useWorkflowStateStore().config = defaultConfig(titles, '', '', '')
  const pull = (id: string, labels: string[]): PullRequest => ({
    ...{ id, title: id, description: '', stage: null, assignees: [], branch: null, base: null, worktree: null },
    ...{ contextId: null, merged: false, closed: false, blockers: [], tickets: [], favorite: false, notes: [] },
    ...{ approval: null, local: false },
    platform: { kind: 'github', number: 1, url: '', draft: true, head: '', author: '', repository: '', labels }
  })
  usePullRequestsStore().snapshot = {
    ...{ revision: 1, syncedAt: null, invalid: 0, login: null },
    items: [pull('a', ['done', 'blocked']), pull('b', ['done']), { ...pull('c', []), platform: null }]
  }
  const values = async (selector: string) => {
    await wrapper.vm.$nextTick()
    return wrapper.findAll(`${selector} option`).map((option) => option.attributes('value'))
  }
  expect(await values('[data-where=to]')).toEqual(['', ...Object.keys(titles)])
  await wrapper.setProps({ value: { kind: 'event', event: 'pull-requests.label-added' } })
  expect(await values('datalist')).toEqual(['blocked', 'done'])
  wrapper.unmount()
})

it.each([
  ['ein Präfix', { kind: 'event', event: 'ticket.moved', where: { ticket: { prefix: '.scratch/' }, to: 'gone' } }],
  ['ein leeres Feld', { kind: 'event', event: 'git.head-moved', where: { checkout: '' } }],
  ['eine eigene Erweiterung', { kind: 'event', event: 'ext.acme.done', where: { item: { prefix: 'a' } } }]
])('behält beim Öffnen und bei einer anderen Änderung %s (workflows/75)', async (_name, value) => {
  const { wrapper } = mountWithApp(TriggerEditor, { props: { value } })
  await wrapper.get('[data-trigger=event]').trigger('click')
  await wrapper.get('[data-trigger=event]').trigger('click')
  for (const field of wrapper.findAll('[data-where]')) await field.trigger('change')
  expect(wrapper.emitted('change')).toBeUndefined()
  const owner = wrapper.findAll('select').at(-1)
  await owner?.setValue('assigned')
  expect(wrapper.emitted('change')).toEqual([[{ ...value, owner: '' }]])
  wrapper.unmount()
})

it('behält am Warteknoten beim Öffnen und Verlassen der Felder die gespeicherten Werte (workflows/75)', async () => {
  const value = { kind: 'event', event: 'ticket.moved', where: { ticket: { prefix: '.scratch/' }, to: 'gone' } }
  const { wrapper } = mountWithApp(TriggerEditor, { props: { wait: true, value } })
  await wrapper.get('[data-trigger=event]').trigger('click')
  await wrapper.get('[data-trigger=event]').trigger('click')
  for (const field of wrapper.findAll('[data-where]')) await field.trigger('change')
  expect(wrapper.emitted('change')).toBeUndefined()
  wrapper.unmount()
})
