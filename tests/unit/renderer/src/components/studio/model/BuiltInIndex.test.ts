import { it, expect } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountWithApp } from '@tests/unit/mount'
import { workflows, type WorkflowListing } from '@src/shared/contract/workflows'
import { browser } from '@src/shared/contract/browser'
import { emptyGuest } from '@src/shared/browser'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useStudioNotesStore } from '@src/renderer/src/stores/studio-notes'
import { useBrowserMarkingStore } from '@src/renderer/src/stores/browser-marking'
import { useBrowserTabsStore } from '@src/renderer/src/stores/browser-tabs'
import BuiltInIndex from '@src/renderer/src/components/studio/model/BuiltInIndex.vue'

const folder = { name: 'A', path: '/A' }
const listing: WorkflowListing = {
  items: [
    {
      id: 'review',
      name: 'Freigabe',
      file: '"review".bpmn',
      revision: 'abc123',
      archived: false,
      preview: { nodes: [], flows: [] }
    }
  ],
  problems: []
}

it('zeigt den tatsächlichen Workflow-Stand auch im Detail und leert den Index bei Zugriffsentzug', async () => {
  const { wrapper, api } = mountWithApp(BuiltInIndex, { props: { type: 'studio:workflow', environment: '/A' } })
  expect(api.workflows.list).not.toHaveBeenCalled()
  api.answer(workflows.list, () => listing)
  useEnvironmentStore().environment = folder
  await flushPromises()
  expect(wrapper.get('.entry-list').text()).toContain('abc123')
  await wrapper.get('.entry-list button').trigger('click')
  expect(wrapper.get('article').text()).toContain('abc123')
  expect(wrapper.findAll('article button')).toHaveLength(1)
  await wrapper.get('article button').trigger('click')
  api.answer(workflows.list, () => ({ reason: 'missing', entry: '' }))
  await wrapper.get('button.text-button').trigger('click')
  await flushPromises()
  expect(wrapper.text()).not.toContain('Freigabe')
  expect(wrapper.find('input').exists()).toBe(false)
})

it('verwirft eine verspätete Liste nach einem Umgebungswechsel', async () => {
  const { wrapper, api } = mountWithApp(BuiltInIndex, { props: { type: 'studio:workflow', environment: '/A' } })
  let resolve!: (value: WorkflowListing) => void
  const result = new Promise<WorkflowListing>((done) => {
    resolve = done
  })
  api.answer(workflows.list, () => result)
  const env = useEnvironmentStore()
  env.environment = folder
  env.environment = { path: '/B', name: 'B' }
  resolve(listing)
  await flushPromises()
  expect(wrapper.text()).not.toContain('Freigabe')
  expect(wrapper.find('.entry-list').exists()).toBe(false)
})

it('verwendet nur sichtbare Marker und übernimmt keine Texte oder Seitendaten', async () => {
  const { wrapper, api } = mountWithApp(BuiltInIndex, { props: { type: 'studio:marker', environment: '/A' } })
  useEnvironmentStore().environment = folder
  api.answer(browser.save, () => true)
  api.answer(browser.restore, () => ({ tabs: [], active: 0, draft: null }))
  api.answer(browser.openTab, () => ({ documentEpoch: 1 }))
  const tabs = useBrowserTabsStore()
  const prototype = 'pr-01m9fh5nt0garhjtdh'
  await tabs.openTab({ kind: 'url', origin: 'http://localhost:5173', route: '/kunden' }, { prototypeId: prototype })
  const tabId = tabs.activeId!
  const guest = { ...emptyGuest(tabId), documentEpoch: 1, url: 'http://localhost:5173/kunden' }
  api.emit('browser.snapshotChanged', { seq: 1, guest })
  tabs.setMode('area')
  const viewport = { width: 1440, height: 900 }
  useBrowserMarkingStore().setSeen({ tabId, documentEpoch: 1, viewport, scroll: { x: 0, y: 0 } })
  const notes = useStudioNotesStore()
  const note = {
    kind: 'editable' as const,
    id: 'an-01m9j631vryj1tbam6',
    file: 'privat.md',
    createdAt: '2026-01-01',
    version: 'a',
    prototype,
    route: '/kunden',
    revision: 4,
    viewport,
    review: 'open' as const,
    comment: 'Privat',
    area: { x: 1, y: 1, width: 12, height: 12 }
  }
  notes.snapshot = { revision: 1, problems: [], notes: [note, { ...note, id: 'verborgen', route: '/privat' }] }
  await flushPromises()
  expect(wrapper.findAll('.entry-list button')).toHaveLength(1)
  await wrapper.get('.entry-list button').trigger('click')
  expect(wrapper.get('article').text()).toContain('4')
  expect(wrapper.html().toLowerCase()).not.toContain('privat')
  notes.filter.query = 'nichts'
  await flushPromises()
  expect(wrapper.find('article').exists()).toBe(false)
  expect(wrapper.findAll('.entry-list button')).toHaveLength(0)
})
