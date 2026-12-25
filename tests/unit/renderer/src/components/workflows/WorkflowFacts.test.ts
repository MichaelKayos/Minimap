/** Geprüfte Bedingungen im Inspektor des Workflow-Editors (workflows/73). */
import { flushPromises } from '@vue/test-utils'
import { expect, it } from 'vitest'
import { defineComponent, h, shallowRef } from 'vue'
import WorkflowInspector from '@src/renderer/src/components/workflows/inspector/WorkflowInspector.vue'
import { app } from '@src/shared/contract/app'
import { extensionApi } from '@src/shared/contract/extension-api'
import type { WorkflowDefinition, WorkflowNode } from '@src/shared/workflows/model'
import { validateWorkflow } from '@src/shared/workflows/validation'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'

const box = { x: 0, y: 0, width: 140, height: 80 }
const trigger = { kind: 'event', event: 'pull-requests.label-added', inputs: { pr: 'number' } }

function inspect(kind: WorkflowNode['kind'] = 'prompt', start: Record<string, unknown> = { trigger }) {
  const doc = shallowRef<WorkflowDefinition>({
    id: 'w',
    name: 'Pflege',
    settings: {
      startFields: [
        { name: 'branch', type: 'string' },
        { name: 'pr', type: 'string' }
      ]
    },
    lanes: [],
    nodes: [
      { id: 's', kind: 'start', ...box, settings: start },
      { id: 'n', kind, ...box, settings: { completion: 'confirmation', prompt: 'Prüfe' } },
      { id: 'e', kind: 'end', ...box }
    ],
    flows: [
      { id: 'before', sourceId: 's', targetId: 'n' },
      { id: 'after', sourceId: 'n', targetId: 'e' }
    ]
  })
  const api = createFakeApi()
  api.answer(app.environment, () => ({ path: '/projekt', name: 'projekt' }))
  api.answer(extensionApi.readFile, () => ({ text: JSON.stringify([{ name: 'done' }]), version: '1' }))
  const host = defineComponent({
    setup: () => () =>
      h(WorkflowInspector, {
        doc: doc.value,
        selectedId: 'n',
        editable: true,
        onChange: (updated: WorkflowDefinition) => (doc.value = updated)
      })
  })
  const { wrapper } = mountWithApp(host, { api, stubs: { FileSearch: true } })
  const completion = () => doc.value.nodes[1]?.settings?.['completion']
  const codes = () => validateWorkflow(doc.value).findings.map(({ code }) => code)
  return { wrapper, completion, codes }
}

it('ersetzt die Bestätigung durch Bedingungen am Pull Request des Auslösers und zurück', async () => {
  const { wrapper, completion, codes } = inspect()
  await wrapper.get('[value=facts]').setValue(true)
  expect(completion()).toEqual({
    kind: 'facts',
    pull: '{{start.pr}}',
    minutes: 240,
    conditions: [{ kind: 'checks-passed' }]
  })
  expect(codes()).toEqual([])
  expect(wrapper.get<HTMLInputElement>('[value=confirmation]').element.checked).toBe(false)
  await wrapper.get('[value=confirmation]').setValue(true)
  expect(completion()).toBe('confirmation')
  expect(wrapper.find('[name=factsMinutes]').exists()).toBe(false)
})

it('setzt Frist, Label mit Vorschlägen, Urteil und Status', async () => {
  const { wrapper, completion, codes } = inspect()
  await wrapper.get('[value=facts]').setValue(true)
  await wrapper.get('[name=factsMinutes]').setValue('30')
  await wrapper.get('[data-action=add-fact]').trigger('click')
  await flushPromises()
  expect(codes()).toEqual(['factsCompletion'])
  const input = wrapper.get('input[data-field=fact-value]')
  expect(wrapper.get('datalist#' + input.attributes('list')).html()).toContain('done')
  await input.setValue('done')
  expect(codes()).toEqual([])
  const kinds = () => wrapper.findAll('[data-field=fact-kind]')
  await kinds()[0]?.setValue('review')
  await wrapper.get('select[data-field=fact-value]').setValue('changes')
  expect(completion()).toEqual({
    kind: 'facts',
    pull: '{{start.pr}}',
    minutes: 30,
    conditions: [
      { kind: 'review', verdict: 'changes' },
      { kind: 'label', label: 'done' }
    ]
  })
  await kinds()[0]?.setValue('draft')
  await wrapper.get('select[data-field=fact-value]').setValue('draft')
  expect(completion()).toMatchObject({ conditions: [{ kind: 'draft', draft: true }, { kind: 'label' }] })
  expect(codes()).toEqual([])
})

it('braucht für einen neuen Pull Request nur den Branch', async () => {
  const { wrapper, completion, codes } = inspect()
  await wrapper.get('[value=facts]').setValue(true)
  await wrapper.get('[data-field=fact-kind]').setValue('opened')
  expect(wrapper.find('[name=factsPull]').exists()).toBe(false)
  await wrapper.get('[data-field=fact-value]').setValue('pflege/{{start.branch}}')
  expect(completion()).toEqual({
    kind: 'facts',
    minutes: 240,
    conditions: [{ kind: 'opened', branch: 'pflege/{{start.branch}}' }]
  })
  expect(codes()).toEqual([])
})

it('lässt ohne Auslöser den Pull Request wählen und eine leere Frist als Befund stehen', async () => {
  const { wrapper, codes } = inspect('prompt', {})
  await wrapper.get('[value=facts]').setValue(true)
  expect(codes()).toEqual(['factsCompletion'])
  await wrapper.get('[name=factsPull]').setValue('{{start.pr}}')
  expect(codes()).toEqual([])
  await wrapper.get('[name=factsMinutes]').setValue('')
  expect(codes()).toEqual(['factsCompletion'])
})

it('bietet sie nur für Promptschritte an', () => {
  expect(inspect('human').wrapper.find('[value=facts]').exists()).toBe(false)
})
