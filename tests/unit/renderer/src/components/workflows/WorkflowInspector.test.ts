import { describe, it, expect } from 'vitest'
import { defineComponent, h, shallowRef } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { mountWithApp } from '@tests/unit/mount'
import type { WorkflowDefinition, WorkflowNode } from '@src/shared/workflows/model'
import { validateWorkflow } from '@src/shared/workflows/validation'
import WorkflowInspector from '@src/renderer/src/components/workflows/inspector/WorkflowInspector.vue'

const box = { x: 0, y: 0, width: 140, height: 80 }
const demo = (kind: WorkflowNode['kind']): WorkflowDefinition => ({
  id: 'w',
  name: 'Projekt',
  settings: { model: 'Standardmodell', isolation: 'worktree', startFields: [{ name: 'feature', type: 'string' }] },
  lanes: [],
  nodes: [
    { id: 's', kind: 'start', ...box },
    { id: 'n', kind, ...box, settings: { completion: 'result', custom: 3 } },
    { id: 'e', kind: 'end', ...box }
  ],
  flows: [
    { id: 'before', sourceId: 's', targetId: 'n' },
    { id: 'after', sourceId: 'n', targetId: 'e' }
  ]
})
function inspect(kind: WorkflowNode['kind'], selection = 'n') {
  const doc = shallowRef(demo(kind))
  const host = defineComponent({
    setup: () => () =>
      h(WorkflowInspector, {
        doc: doc.value,
        selectedId: selection,
        editable: true,
        onChange: (updated: WorkflowDefinition) => {
          doc.value = updated
        }
      })
  })
  const { wrapper } = mountWithApp(host, { stubs: { FileSearch: true } })
  const settings = () => doc.value.nodes[1]!.settings
  const section = (name: string) => wrapper.findAll('details').find((d) => d.text().includes(name))!
  return { wrapper, settings, section, doc }
}

describe('Aufgabeninspektor', () => {
  it('zeigt Vorgaben und schreibt nur die lokale Abweichung samt Fehlerpfad', async () => {
    const { wrapper, settings, doc } = inspect('prompt')
    expect(wrapper.text()).toContain('Interaktive Session')
    expect(wrapper.find('[placeholder="Standardmodell"]').exists()).toBe(true)
    await wrapper.get('[name=isolation]').setValue('workspace')
    await wrapper.get('[name=session]').setValue('named')
    await wrapper.get('[name=onError]').setValue('after')
    await wrapper.get('[value="confirmation"]').setValue(true)
    expect(settings()).toMatchObject({
      custom: 3,
      session: 'named',
      isolation: 'workspace',
      onError: 'after',
      completion: ['result', 'confirmation']
    })
    expect(doc.value.settings?.['isolation']).toBe('worktree')
    await wrapper.get('[name=isolation]').setValue('')
    expect(settings()).not.toHaveProperty('isolation')
    wrapper.unmount()
  })
  it('verweist bei verwalteten Aufgaben auf die Inbox und bietet keine Sessionbindung', async () => {
    const { wrapper, doc } = inspect('agent')
    expect(wrapper.text()).toContain('Verwaltete Aufgabe')
    expect(wrapper.find('[name=session]').exists()).toBe(false)
    await wrapper.get('[name=agentId]').setValue('agent:reviewer')
    expect(doc.value.nodes[1]).toMatchObject({ agentId: 'agent:reviewer' })
    wrapper.unmount()
  })
  it('löst den Markdown-Prompt mit flüchtigen Beispielwerten auf', async () => {
    const { wrapper, settings } = inspect('agent')
    await wrapper.get('textarea').setValue('**{{start.feature}}**')
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Vorschau')!
      .trigger('click')
    await wrapper.get('[autocomplete=off]').setValue('ABC')
    await flushPromises()
    expect(wrapper.get('pre').text()).toBe('**ABC**')
    expect(settings()?.['prompt']).toBe('**{{start.feature}}**')
    expect(JSON.stringify(settings())).not.toContain('ABC')
    wrapper.unmount()
  })
  it.each([
    ['startFields', 'Startformular', 's'],
    ['humanFields', 'Formular für die Entscheidung', 'n'],
    ['outputs', 'Ausgabeschema', 'n']
  ] as const)('prüft Felder für %s', async (key, title, id) => {
    const { wrapper, section, doc, settings } = inspect('human', id)
    const fields = section(title)
    await fields
      .findAll('button')
      .find((b) => b.text() === 'Feld hinzufügen')!
      .trigger('click')
    expect(validateWorkflow(doc.value).canStart).toBe(false)
    await fields.findAll('.row').at(-1)!.get('input').setValue('ergebnis')
    expect(validateWorkflow(doc.value).canStart).toBe(true)
    const values = (id === 's' ? doc.value.settings : settings())?.[key]
    expect(values).toContainEqual({ name: 'ergebnis', type: 'string' })
    wrapper.unmount()
  })
})

it('zeigt die geerbte Isolation des umgebenden Teilprozesses auch bei lokaler Abweichung', async () => {
  const { wrapper, doc } = inspect('service')
  const node = doc.value.nodes[1]!
  node.parentId = 'teil'
  node.settings = { isolation: 'worktree' }
  doc.value = {
    ...doc.value,
    nodes: [...doc.value.nodes, { ...box, id: 'teil', kind: 'subprocess', settings: { isolation: 'workspace' } }]
  }
  await flushPromises()
  expect(wrapper.get('select[name=isolation] option').text()).toContain('Arbeitsordner')
  wrapper.unmount()
})

it('behält 0 und false als Vorgabewerte, meldet falsche Zahlen und entfernt leere Eingaben', async () => {
  const { wrapper, section, doc } = inspect('human', 's')
  const fields = section('Startformular')
  const row = fields.get('.row')
  const values = () => doc.value.settings?.['startFields']
  await row.get('select').setValue('number')
  const input = row.findAll('input').at(-1)!
  await input.setValue('0')
  expect(values()).toEqual([{ name: 'feature', type: 'number', default: 0 }])
  await input.setValue('keine Zahl')
  expect(fields.find('[role=alert]').exists()).toBe(true)
  expect(validateWorkflow(doc.value).canStart).toBe(false)
  await input.setValue('')
  expect(values()).toEqual([{ name: 'feature', type: 'number' }])
  expect(fields.find('[role=alert]').exists()).toBe(false)
  await row.get('select').setValue('boolean')
  await row.findAll('select').at(-1)!.setValue('false')
  expect(values()).toEqual([{ name: 'feature', type: 'boolean', default: false }])
  wrapper.unmount()
})

it('trennt Inhalt, Git-Ziel und Zugangsdaten beim Wechsel der Dienstaktion', async () => {
  const { wrapper, settings } = inspect('service')
  const kind = wrapper.get('[name=service-kind]')
  await kind.setValue('file')
  expect(settings()?.['action']).toEqual({ kind: 'file', target: '', timeoutMs: 60000, text: '' })
  await wrapper.get('[name=service-target]').setValue('bericht.md')
  await wrapper.get('[name=service-timeout]').setValue('5000')
  expect(settings()?.['action']).toMatchObject({ target: 'bericht.md', timeoutMs: 5000 })
  await kind.setValue('http')
  await wrapper.get('[name=http-mode]').setValue('pull')
  await wrapper.get('[name=credential-name]').setValue('  github  ')
  expect(settings()?.['secretRefs']).toEqual(['github'])
  await wrapper.get('[name=credential-name]').setValue('   ')
  expect(settings()).not.toHaveProperty('secretRefs')
  await wrapper.get('[name=credential-name]').setValue('github')
  await kind.setValue('git')
  expect(settings()).not.toHaveProperty('secretRefs')
  expect(settings()?.['action']).toEqual({ kind: 'git', target: 'compare:' })
  await kind.setValue('command')
  expect(settings()?.['action']).toEqual({ kind: 'command', target: '', timeoutMs: 60000 })
  expect(settings()?.['custom']).toBe(3)
  wrapper.unmount()
})

it('zeigt den vorbereiteten HTTPS-Inhalt, verwaltet die Kompensation und leert den Inhalt bei GET', async () => {
  const { wrapper, settings, doc } = inspect('service')
  doc.value = { ...doc.value, nodes: [...doc.value.nodes, { ...box, id: 'prior', name: 'Vorher', kind: 'service' }] }
  await flushPromises()
  await wrapper.get('[name=service-kind]').setValue('http')
  expect(settings()?.['action']).toEqual({
    kind: 'http',
    mode: 'request',
    method: 'GET',
    body: '',
    target: '',
    timeoutMs: 30000
  })
  await wrapper.get('[name=http-target]').setValue('https://service.example/review')
  await wrapper.get('[name=http-method]').setValue('POST')
  await wrapper.get('textarea').setValue('{"review":true}')
  expect(wrapper.get('.outgoing pre').text()).toBe('{"review":true}')
  const timeout = wrapper.get('[name=service-timeout]')
  expect(timeout.attributes('max')).toBe('120000')
  await timeout.setValue('2500')
  const compensation = wrapper.get('[name=compensates]')
  expect(compensation.findAll('option').map((o) => o.attributes('value'))).toEqual(['', 'prior'])
  await compensation.setValue('prior')
  expect(settings()?.['action']).toMatchObject({ method: 'POST', compensates: 'prior', timeoutMs: 2500 })
  await compensation.setValue('')
  expect(settings()?.['action']).not.toHaveProperty('compensates')
  await wrapper.get('[name=http-method]').setValue('GET')
  expect(settings()?.['action']).toMatchObject({ method: 'GET', body: '', timeoutMs: 2500 })
  expect(wrapper.find('textarea').exists()).toBe(false)
  wrapper.unmount()
})
