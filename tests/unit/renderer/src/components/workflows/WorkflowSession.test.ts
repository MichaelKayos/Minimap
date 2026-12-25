import { it, expect } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountWithApp } from '@tests/unit/mount'
import { session } from '@tests/unit/builders'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import WorkflowExecution from '@src/renderer/src/components/workflows/inspector/WorkflowExecution.vue'
import { taskEffect } from '@src/shared/workflows/effects'
import type { WorkflowDefinition, WorkflowNode } from '@src/shared/workflows/model'

const node: WorkflowNode = { kind: 'prompt', id: 'n', x: 0, y: 0, width: 168, height: 86 }
const base: WorkflowDefinition = { id: 'w', name: 'Review', nodes: [node], lanes: [], flows: [] }
it.each(['named', 'selected'])(
  'zeigt und überschreibt die Zielvorgabe für %s konsistent zur Ausführung',
  async (mode) => {
    const doc = { ...base, settings: { session: mode, sessionName: 'first' } }
    const { wrapper } = mountWithApp(WorkflowExecution, { props: { doc } })
    useSessionsStore().sessions = [session({ id: 'first' }), session({ id: 'second' })]
    await flushPromises()
    const field = () => wrapper.get<HTMLInputElement>('[name=sessionName]')
    expect(field().element.value).toBe('first')
    await field().setValue('second')
    expect(wrapper.emitted('patch')?.[0]).toEqual([{ sessionName: 'second' }])
    await wrapper.setProps({ node })
    expect(field().element.value).toBe('first')
    expect(taskEffect(doc, node)).toMatchObject({ target: mode + ':first' })
    const override = { ...node, settings: { sessionName: 'second' } }
    await wrapper.setProps({ node: override })
    expect(field().element.value).toBe('second')
    expect(taskEffect(doc, override)).toMatchObject({ target: mode + ':second' })
    expect(taskEffect(doc, { ...node, settings: { session: mode === 'named' ? 'selected' : 'named' } })).toEqual({
      reason: 'target'
    })
    wrapper.unmount()
  }
)

it('zeigt ein mit dem alten Namen gespeichertes Recht und schreibt den heutigen', async () => {
  const { wrapper } = mountWithApp(WorkflowExecution, {
    props: { doc: { ...base, settings: { rights: 'edit' } }, node: { ...node, settings: { rights: 'edit' } } }
  })
  const field = wrapper.get<HTMLSelectElement>('[name=rights]')
  expect(field.element.value).toBe('workspace')
  expect(field.findAll('option').map((option) => option.text())).toEqual([
    'Erben · Bearbeiten',
    'Nur lesen',
    'Bearbeiten',
    'Vollzugriff'
  ])
  await field.setValue('workspace')
  expect(wrapper.emitted('patch')?.at(-1)).toEqual([{ rights: 'workspace' }])
  wrapper.unmount()
})

it('sperrt Sessions, deren Eingabe Minimap nicht erkennt, und nennt den Grund dahinter', async () => {
  const doc = { ...base, settings: { session: 'selected', sessionName: '' } }
  const { wrapper } = mountWithApp(WorkflowExecution, { props: { doc } })
  useSessionsStore().sessions = [
    session({ id: 'a', title: 'Terminal' }),
    session({ id: 'b', title: 'Fremd', providerId: 'unbekannt' }),
    session({ id: 'c', title: 'Chat', providerId: 'unbekannt', kind: 'native' })
  ]
  await flushPromises()
  const options = wrapper.get('[name=sessionName]').findAll<HTMLOptionElement>('option').slice(1)
  expect(options.map((one) => [one.text(), one.element.disabled])).toEqual([
    ['Terminal', false],
    ['Fremd · Eingabe im Terminal nicht erkannt', true],
    ['Chat', false]
  ])
  wrapper.unmount()
})
