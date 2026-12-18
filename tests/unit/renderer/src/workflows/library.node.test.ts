import { it, expect } from 'vitest'
import { de } from '@src/shared/i18n/de'
import { en } from '@src/shared/i18n/en'
import { validateWorkflow } from '@src/shared/workflows/validation'
import { libraryTemplates, filteredEntries, comparison, workflowFile } from '@src/renderer/src/workflows/library'
import { workflowPreview } from '@src/shared/workflows/preview'

it.each([de, en])('liefert fünf gültige Vorlagen mit echten Knoten und Kanten', (messages) => {
  const templates = libraryTemplates(messages.workflows.library)
  expect(templates).toHaveLength(5)
  for (const doc of templates) {
    expect(validateWorkflow(doc).canPublish).toBe(true)
    expect(workflowPreview(doc).flows.length).toBeGreaterThan(2)
  }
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
