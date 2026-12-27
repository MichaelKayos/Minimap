import { flushPromises } from '@vue/test-utils'
import { expect, it } from 'vitest'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import MarkdownView from '@src/renderer/src/components/preview/MarkdownView.vue'

async function openWiki(paths: string[], path?: string) {
  const api = createFakeApi()
  api.search.markdownSuggestions.mockResolvedValue({
    documents: paths.map((path) => ({ path, headings: ['Start'] })),
    files: [],
    truncated: false
  })
  api.explorer.linkTarget.mockResolvedValue(null)
  const html = '<a data-wiki="Plan#Start" title="Plan#Start">Los</a>'
  const { wrapper } = mountWithApp(MarkdownView, { api, props: { context: { profile: 'file', path }, html } })
  await flushPromises()
  await wrapper.get('a').trigger('click')
  await flushPromises()
  return { wrapper, api }
}

it('öffnet bei Doppelnamen die Auswahl und prüft erst nach der Wahl die konkrete Datei', async () => {
  const { wrapper, api } = await openWiki(['eins/Plan.md', 'zwei/Plan.md'], 'docs/Index.md')
  expect(wrapper.get('details').element.open).toBe(true)
  expect(wrapper.get('a').attributes('data-state')).toBe('unresolved')
  expect(api.explorer.linkTarget).not.toHaveBeenCalled()
  await wrapper.findAll('button')[1]!.trigger('click')
  expect(api.explorer.linkTarget).toHaveBeenCalledWith('zwei/Plan.md')
  expect(api.preview.save).not.toHaveBeenCalled()
  wrapper.unmount()
})

it('legt nur nach Freigabe und ohne Überschreiben eine neue Datei an', async () => {
  const { wrapper, api } = await openWiki([], 'docs/Index.md')
  const dialogs = useDialogsStore()
  const button = wrapper.get('details button')
  await button.trigger('click')
  expect(dialogs.question?.body).toBe('docs/Plan.md')
  dialogs.answer(false)
  await flushPromises()
  expect(api.preview.save).not.toHaveBeenCalled()
  api.preview.save.mockResolvedValue({ ok: true, hash: 'h1' })
  await button.trigger('click')
  dialogs.answer(true)
  await flushPromises()
  expect(api.preview.save).toHaveBeenCalledExactlyOnceWith({
    path: 'docs/Plan.md',
    text: '',
    overwrite: false,
    expectedHash: null
  })
  wrapper.unmount()
})

it('fragt ohne vertrauenswürdigen Bezugspfad keinen Index ab', async () => {
  const { wrapper, api } = await openWiki([])
  expect(api.search.markdownSuggestions).not.toHaveBeenCalled()
  expect(api.preview.save).not.toHaveBeenCalled()
  expect(wrapper.find('details').exists()).toBe(false)
  wrapper.unmount()
})

async function openLinks(truncated: boolean) {
  const api = createFakeApi()
  api.search.markdownSuggestions.mockResolvedValue({
    documents: [{ path: 'docs/Plan.md', headings: ['Start', 'Start'] }],
    files: ['docs/Bild.png'],
    truncated
  })
  api.explorer.linkTarget.mockImplementation(async (path) => (path === 'docs/Ordner' ? { kind: 'folder', path } : null))
  const html =
    '<h2>Neu</h2><a title="#neu">A</a><a title="#alt">B</a><a title="Plan.md#start-1">C</a><a data-wiki="Plan#Fehlt" title="Plan#Fehlt">D</a><a title="Plan.md#Fehlt">E</a><a title="Bild.png">F</a><a title="Ordner">G</a><a title="Plann.md">H</a><a title="Plann.md">I</a><a href="https://example.org" title="https://example.org">J</a>'
  const { wrapper } = mountWithApp(MarkdownView, {
    api,
    props: { context: { profile: 'file', path: 'docs/Index.md' }, html }
  })
  await flushPromises()
  return { wrapper, api }
}

it('prüft normale Links und Wikiverweise samt Überschriften einmal je Ziel ohne externen Abruf', async () => {
  const { wrapper, api } = await openLinks(false)
  expect(wrapper.findAll('a[data-state="unresolved"]').map((a) => a.text())).toEqual(['B', 'D', 'E', 'H', 'I'])
  expect(api.search.markdownSuggestions).toHaveBeenCalledOnce()
  expect(api.explorer.linkTarget).toHaveBeenCalledTimes(2)
  expect(api.app.openExternal).not.toHaveBeenCalled()
  expect(wrapper.get('.wiki-issues').text()).toContain('Überschrift nicht gefunden')
  expect(wrapper.get('.wiki-issues').text()).toContain('docs/Plan.md')
  expect(wrapper.get('.wiki-issues').text()).toContain('docs/Plann.md')
  expect(api.preview.save).not.toHaveBeenCalled()
  wrapper.unmount()
})

it('wertet Lücken im unvollständigen Index nicht als fehlende Datei oder Überschrift', async () => {
  const { wrapper, api } = await openLinks(true)
  expect(wrapper.findAll('a[data-state="unresolved"]').map((a) => a.text())).toEqual(['B'])
  expect(api.explorer.linkTarget).not.toHaveBeenCalled()
  wrapper.unmount()
})

it('prüft Sprünge im Entwurf ohne Projektindex und öffnet angebotene Überschriften nur auf Wunsch', async () => {
  const { wrapper, api } = mountWithApp(MarkdownView, {
    props: { context: { profile: 'file', path: 'docs/Plan.md' }, html: '<h2>Neu</h2><a title="#Alt">Sprung</a>' }
  })
  await flushPromises()
  expect(api.search.markdownSuggestions).not.toHaveBeenCalled()
  expect(api.explorer.linkTarget).not.toHaveBeenCalled()
  api.explorer.linkTarget.mockResolvedValue(null)
  await wrapper.get('.wiki-issues button').trigger('click')
  expect(api.explorer.linkTarget).toHaveBeenCalledExactlyOnceWith('docs/Plan.md')
  expect(api.preview.save).not.toHaveBeenCalled()
  wrapper.unmount()
})

it('erklärt auf Nachfrage, dass der Index noch keine sichere Antwort liefert', async () => {
  const api = createFakeApi()
  api.search.markdownSuggestions.mockResolvedValue({ files: [], documents: [], truncated: true })
  const { wrapper } = mountWithApp(MarkdownView, {
    api,
    props: { context: { profile: 'file', path: 'docs/Index.md' }, html: '<a title="Plan" data-wiki="Plan">Plan</a>' }
  })
  await flushPromises()
  expect(wrapper.find('.wiki-issues').exists()).toBe(false)
  await wrapper.get('a').trigger('click')
  await flushPromises()
  expect(wrapper.get('.wiki-issues').text()).toContain('unvollständig')
  expect(wrapper.find('.wiki-issues button').exists()).toBe(false)
  wrapper.unmount()
})
