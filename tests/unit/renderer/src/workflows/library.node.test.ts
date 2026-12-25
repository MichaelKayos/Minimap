import { it, expect } from 'vitest'
import { de } from '@src/shared/i18n/de'
import { en } from '@src/shared/i18n/en'
import { validateWorkflow } from '@src/shared/workflows/validation'
import { libraryTemplates, filteredEntries, comparison, libraryError } from '@src/renderer/src/workflows/library'
import { workflowFile } from '@src/shared/workflows/autopilots/library'
import { workflowPreview } from '@src/shared/workflows/preview'
import { portable } from '@src/shared/workflows/portable'
import { serviceAction, serviceCompletion } from '@src/shared/workflows/service'
import { readBpmn } from '@src/shared/workflows/bpmn/read'
import { writeBpmn } from '@src/shared/workflows/bpmn/write'

it.each([de, en])('liefert sechs befundfreie Vorlagen mit echten Knoten und Kanten', (messages) => {
  const templates = libraryTemplates(messages.workflows.library)
  expect(templates).toHaveLength(6)
  for (const doc of templates) {
    expect(validateWorkflow(doc).findings).toEqual([])
    expect(portable(doc)).toBeDefined()
    expect(workflowPreview(doc).flows.length).toBeGreaterThan(2)
  }
})
it.each([de, en])('richtet ein Projekt mit Platzhalterbefehlen und einer Frage an den Nutzer ein', (messages) => {
  const doc = libraryTemplates(messages.workflows.library)[5]
  if (!doc) throw new Error('Vorlage fehlt')
  const tasks = doc.nodes.filter((n) => !['start', 'end'].includes(n.kind))
  expect(tasks.map((n) => n.kind)).toEqual(['service', 'service', 'service', 'service', 'prompt', 'human'])
  for (const node of tasks.filter((n) => n.kind === 'service')) {
    const action = serviceAction(node)
    if (!action) throw new Error('Dienstaktion fehlt')
    expect(action.kind).toBe('command')
    expect(action.target).toMatch(/^<[^<>]+>$/)
    expect(serviceCompletion(node, action)).toBe(true)
  }
  expect(String(tasks[4]?.settings?.['prompt'])).toMatch(/AGENTS\.md.*docs\/agents/)
  expect(tasks[5]?.settings?.['humanFields']).toEqual([{ name: 'answers', type: 'string', required: true }])
  const written = writeBpmn(doc)
  if (!('text' in written)) throw new Error(written.reason)
  const read = readBpmn(written.text)
  if ('reason' in read) throw new Error(read.reason)
  expect(read.definition.nodes.map((n) => n.settings?.['action'])).toEqual(doc.nodes.map((n) => n.settings?.['action']))
  expect(validateWorkflow(read.definition).findings).toEqual([])
})
it('durchsucht große Bestände, trennt Archiv und veröffentlichte Fassungen', () => {
  const preview = { nodes: [], flows: [] }
  const items = Array.from({ length: 120 }, (_, i) => ({
    file: i + '.bpmn',
    name: 'Review ' + i,
    id: String(i),
    revision: 'a',
    archived: i % 2 === 0,
    version: i === 11 ? 'v1' : undefined,
    preview
  }))
  expect(filteredEntries(items, ' reVIEW 1 ', 'published').map((i) => i.id)).toEqual(['11'])
  expect(filteredEntries(items, '', 'archived')).toHaveLength(60)
  expect(filteredEntries(items, '', 'draft')).toHaveLength(59)
  expect(filteredEntries(items, '', 'active')).toHaveLength(60)
})
it('zeigt Konfiguration und Kanten beider Fassungen und verwirft unsichere Dateinamen', () => {
  const [doc] = libraryTemplates(de.workflows.library)
  if (!doc) throw new Error('Vorlage fehlt')
  const view = comparison({ ...doc, settings: { effort: 'low' } })
  expect(view.settings).toContain('low')
  expect(view.flows).toContain(doc.flows[0]?.sourceId)
  expect(workflowFile('../leer')).toBeUndefined()
  expect(workflowFile('Review')).toBe('Review.bpmn')
})
it.each([
  [de, 'Minimap kann das XML dieser Datei nicht lesen. Ein einzelnes & darin muss als &amp; stehen.'],
  [en, 'Minimap cannot read the XML of this file. A single & in it must be written as &amp;.']
])('sagt bei unlesbarem XML, woran es liegen kann und wie ein loses & zu schreiben ist', (messages, sentence) => {
  const t = messages.workflows.library
  expect(libraryError({ reason: 'xml', entry: 'a.bpmn' }, t)).toBe(sentence)
  expect(libraryError({ reason: 'unsupported', entry: 'a.bpmn' }, t)).toBe(t.invalid)
})
