import { useDrawerStore } from '@src/renderer/src/stores/drawer'
import { useSidebarStore } from '@src/renderer/src/stores/sidebar'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useStudioIdeasStore } from '@src/renderer/src/stores/studio-assistants/studio-ideas'
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeAll, expect, it, vi } from 'vitest'
import { contract } from '@src/shared/contract'
import type { IdeaVersion } from '@src/shared/contract/ideation'
import StudioPanel from '@src/renderer/src/components/studio/StudioPanel.vue'
import { useBrowserTabsStore } from '@src/renderer/src/stores/browser-tabs'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { mountWithApp } from '@tests/unit/mount'
import { preloadStudioTabs } from '@tests/support/studio-tabs'

// Die Reiter der Assistenten laden erst beim Zeigen (erweiterungen/31).
beforeAll(preloadStudioTabs)

const idea = 'Ein Kalender mit freien Zeiten'
function version(n: number): IdeaVersion {
  const id = '00000000-0000-4000-8000-00000000000' + n
  return { id, idea, path: `.minimap/studio/ideas/${id}/index.html`, createdAt: `2026-12-15T00:00:0${n}.000Z` }
}
const first = version(1)
const second = { ...version(2), parent: first.id, feedback: 'Pausen einplanen' }

let mounted: { unmount(): void }
afterEach(() => mounted.unmount())

async function setup(versions: IdeaVersion[] = []) {
  const { wrapper, api } = mountWithApp(StudioPanel, { attach: true })
  mounted = wrapper
  api.answer(contract.studio.create, () => ({ ok: true }))
  api.answer(contract.browser.restore, () => ({ tabs: [], active: 0, draft: null }))
  api.answer(contract.browser.openTab, () => ({ documentEpoch: 1 }))
  api.answer(contract.browser.save, () => true)
  api.answer(contract.ideation.history, () => ({ versions }))
  api.answer(contract.ideation.start, ({ parent }) => ({ id: parent ? second.id : first.id }))
  api.answer(contract.ideation.generate, ({ id }) => (id === first.id ? first : second))
  expect(api.ideation.history).not.toHaveBeenCalled()
  const click = async (control: string) => {
    // Einstieg und Ideen sind Reiter der Assistenten und laden erst beim Zeigen (erweiterungen/31).
    await vi.waitFor(() => wrapper.get('[data-idea-' + control + ']'))
    await wrapper.get('[data-idea-' + control + ']').trigger('click')
    await flushPromises()
  }
  await click('open')
  const input = () => wrapper.get<HTMLTextAreaElement>('[data-idea-input]')
  await vi.waitFor(() => input())
  const submit = async (value: string) => {
    await input().setValue(value)
    await click('submit')
  }
  const rows = () => wrapper.findAll('[data-idea-version]')
  return { wrapper, api, click, input, submit, rows }
}

it('öffnet beide Stände, auch bei laufender Recherche, und folgt dem aktiven Tab', async () => {
  const { wrapper, api, submit, rows } = await setup()
  useSidebarStore().windowWidth = 1024
  let finish!: (result: { insights: string[] }) => void
  api.answer(
    contract.ideation.research,
    () =>
      new Promise((resolve) => {
        finish = resolve
      })
  )
  await wrapper.get('[data-idea-research]').setValue(true)
  await submit(idea)
  expect(api.ideation.start).toHaveBeenCalledWith({ idea, research: true, designSystem: null })
  expect(wrapper.get('[data-idea-research-status]').text()).toContain('läuft')
  const tabs = useBrowserTabsStore()
  expect(tabs.active?.source).toEqual({ kind: 'file', path: first.path })
  expect(useSidebarStore().collapsed).toBe(false)
  expect(useDrawerStore().rightExpanded).toBe(false)
  await submit(second.feedback)
  expect(api.ideation.start).toHaveBeenLastCalledWith({
    idea,
    research: false,
    designSystem: null,
    parent: first.id,
    feedback: second.feedback
  })
  expect(tabs.active?.source).toEqual({ kind: 'file', path: second.path })
  expect(rows()[1]!.text()).toContain(second.feedback)
  await tabs.activate(tabs.tabs[0]!.id)
  expect(rows()[0]!.attributes('aria-current')).toBe('true')
  finish({ insights: ['Feiertage prüfen'] })
  await flushPromises()
  await wrapper.get('[data-idea-insight]').trigger('click')
  expect(wrapper.get('[data-idea-input]').element).toHaveProperty('value', 'Feiertage prüfen')
})

it('öffnet gespeicherte Stände und behält Feedback nach einem Fehler je Version', async () => {
  const { api, rows, submit, click, input, wrapper } = await setup([second, first])
  await rows()[0]!.trigger('click')
  await flushPromises()
  api.ideation.generate.mockRejectedValueOnce(new Error())
  await submit('Buchung abschließen')
  expect(wrapper.get('[data-idea-status]').text()).toContain('fehlgeschlagen')
  await rows()[1]!.trigger('click')
  await flushPromises()
  expect(input().element.value).toBe('')
  await rows()[0]!.trigger('click')
  await flushPromises()
  expect(input().element.value).toBe('Buchung abschließen')
  await click('submit')
  expect(rows()[1]!.attributes('aria-current')).toBe('true')
})

it('verknüpft einen älteren Stand ohne Designsystem beim Öffnen mit keinem, nicht mit dem Standard', async () => {
  const { api, rows } = await setup([first])
  await rows()[0]!.trigger('click')
  await flushPromises()
  expect(api.studio.create).toHaveBeenCalledWith(expect.objectContaining({ designSystem: null }))
})

it('bricht beide Aufträge ab und verwirft verspätete Ergebnisse', async () => {
  const { api, submit, click, input, wrapper, rows } = await setup()
  let finish!: (result: IdeaVersion) => void
  api.ideation.generate.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve
      })
  )
  api.ideation.research.mockImplementationOnce(() => new Promise(() => {}))
  await wrapper.get('[data-idea-research]').setValue(true)
  await submit(idea)
  await click('cancel')
  expect(api.ideation.cancel).toHaveBeenCalledExactlyOnceWith({ id: first.id })
  finish(first)
  await flushPromises()
  expect(rows()).toHaveLength(0)
  expect(input().element.value).toBe(idea)
  expect(wrapper.get('[data-idea-status]').text()).toContain('Abgebrochen')
})

it('hält Recherchefehler vom Entwurf getrennt und entfernt die Eingabe beim Umgebungswechsel', async () => {
  const { api, submit, input, wrapper } = await setup()
  api.answer(contract.ideation.research, () => ({ reason: 'failed' }))
  await wrapper.get('[data-idea-research]').setValue(true)
  await submit(idea)
  expect(wrapper.get('[data-idea-research-status]').text()).toContain('fehlgeschlagen')
  await input().setValue('Text')
  useEnvironmentStore().environment = null
  await flushPromises()
  expect(wrapper.find('[data-idea-input]').exists()).toBe(false)
})

it('behält nach verweigerter Freigabe den Text und startet beim nächsten Versuch ohne Recherche', async () => {
  const { api, submit, click, input, wrapper } = await setup()
  api.ideation.start.mockResolvedValueOnce({ reason: 'denied' })
  await submit(idea)
  expect(input().element.value).toBe(idea)
  expect(api.ideation.generate).not.toHaveBeenCalled()
  expect(wrapper.get('[data-idea-status]').text()).toBe('Nicht freigegeben')
  await click('submit')
  expect(api.ideation.research).not.toHaveBeenCalled()
  expect(useBrowserTabsStore().active?.source).toEqual({ kind: 'file', path: first.path })
})

it('beendet bei verspäteter Freigabe nach einem Abbruch den Auftrag ohne Modellaufruf', async () => {
  const { api, submit, click } = await setup()
  let approve!: (result: { id: string }) => void
  api.ideation.start.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        approve = resolve
      })
  )
  await submit(idea)
  await click('cancel')
  approve({ id: first.id })
  await flushPromises()
  expect(api.ideation.cancel).toHaveBeenCalledExactlyOnceWith({ id: first.id })
  expect(api.ideation.generate).not.toHaveBeenCalled()
})

it('verwirft ein Ergebnis aus der vorigen Umgebung', async () => {
  const { api, submit } = await setup()
  let finish!: (result: IdeaVersion) => void
  api.ideation.generate.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve
      })
  )
  await submit(idea)
  useEnvironmentStore().environment = null
  finish(first)
  await flushPromises()
  expect(api.ideation.cancel).toHaveBeenCalledExactlyOnceWith({ id: first.id })
  expect(api.studio.create).not.toHaveBeenCalled()
})

it('behält Auswahl und Feedback am Tablimit, der neue Stand bleibt im Verlauf', async () => {
  const { submit, rows, input } = await setup()
  await submit(idea)
  const tabs = useBrowserTabsStore()
  for (let n = 1; n < 8; n++) await tabs.newTab()
  await tabs.activate(tabs.tabs[0]!.id)
  await submit(second.feedback)
  expect(tabs.limited).toBe(true)
  expect(rows()).toHaveLength(2)
  expect(rows()[0]!.attributes('aria-current')).toBe('true')
  expect(input().element.value).toBe(second.feedback)
})

it('lässt die Auswahl beim Abbruch der Entwurfssicherung am aktiven Tab', async () => {
  const { api, rows, input } = await setup([second, first])
  for (const row of rows()) {
    await row.trigger('click')
    await flushPromises()
  }
  await input().setValue('Stand zwei')
  api.answer(contract.browser.save, () => false)
  useBrowserTabsStore().setDraft('Text')
  await rows()[0]!.trigger('click')
  await flushPromises()
  useDialogsStore().answer(false)
  await flushPromises()
  expect(rows()[1]!.attributes('aria-current')).toBe('true')
  expect(input().element.value).toBe('Stand zwei')
})

it.each(['Fehler', 'Abbruch'])('folgt nach %s dem Tabwechsel und bewahrt das ursprüngliche Feedback', async (kind) => {
  const { api, rows, input, submit, click } = await setup([second, first])
  for (const row of rows()) {
    await row.trigger('click')
    await flushPromises()
  }
  let fail!: (result: { reason: 'failed' }) => void
  api.ideation.generate.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        fail = resolve
      })
  )
  await submit('Text für zwei')
  const tabs = useBrowserTabsStore()
  await tabs.activate(tabs.tabs[0]!.id)
  if (kind === 'Abbruch') await click('cancel')
  fail({ reason: 'failed' })
  await flushPromises()
  expect(rows()[0]!.attributes('aria-current')).toBe('true')
  await tabs.activate(tabs.tabs[1]!.id)
  expect(input().element.value).toBe('Text für zwei')
})

it('sendet Feedback zu einer fehlenden Version niemals als neue Idee', async () => {
  const { api, rows, input } = await setup([first])
  await rows()[0]!.trigger('click')
  await flushPromises()
  await input().setValue('Rückmeldung')
  api.answer(contract.ideation.history, () => ({ versions: [] }))
  const store = useStudioIdeasStore()
  await store.show()
  await store.submit()
  expect(api.ideation.start).not.toHaveBeenCalled()
  expect(store.error).toBe('missing')
  api.answer(contract.ideation.history, () => ({ versions: [first] }))
  await store.show()
  expect(store.draft).toBe('Rückmeldung')
})

it('kehrt aus dem Research-Pool zum Feedback am aktiven Stand zurück', async () => {
  const { wrapper, api, input, submit } = await setup()
  useEnvironmentStore().environment = { name: 'Beispiel', path: '/beispiel' }
  api.answer(contract.researchPool.list, () => ({ notes: [] }))
  await flushPromises()
  await wrapper.get('[data-idea-open]').trigger('click')
  await flushPromises()
  await submit(idea)
  await input().setValue('Pausen ergänzen')
  const tabs = useBrowserTabsStore()
  const active = tabs.active
  await wrapper.get('[data-research-open]').trigger('click')
  await flushPromises()
  expect(tabs.active).toBe(active)
  await vi.waitFor(() => wrapper.get('[data-research-back]'))
  await wrapper.get('[data-research-back]').trigger('click')
  expect(input().element.value).toBe('Pausen ergänzen')
  expect(useStudioIdeasStore().current?.version.id).toBe(first.id)
  expect(tabs.active).toBe(active)
})

it('bindet die Übernahme an die offene Version und zählt den Zeilenumbruch mit', async () => {
  const { api, submit } = await setup()
  await submit(idea)
  api.answer(contract.ideation.history, () => ({ versions: [first] }))
  const store = useStudioIdeasStore()
  const target = store.feedbackTarget
  if (!target) throw new Error('Version fehlt')
  store.draft = 'x'.repeat(3998)
  expect(await store.appendFeedback(target, 'xx')).toBe(false)
  expect(await store.appendFeedback(target, 'y')).toBe(true)
  expect(store.draft).toBe('x'.repeat(3998) + '\ny')
  store.draft = 'Entwurf'
  store.pending = true
  expect(await store.appendFeedback(target, 'z')).toBe(false)
  store.pending = false
  store.select()
  expect(await store.appendFeedback(target, 'z')).toBe(false)
  store.select(first.id)
  api.answer(contract.ideation.history, () => ({ versions: [] }))
  expect(await store.appendFeedback(target, 'z')).toBe(false)
  expect(store.draft).toBe('Entwurf')
  expect(api.ideation.start).toHaveBeenCalledTimes(1)
})

it('übernimmt nur den bestätigten eigenen Text und startet erst nach dem Senden', async () => {
  const { wrapper, api, submit, input, click } = await setup()
  useEnvironmentStore().environment = { name: 'Test', path: '/test' }
  const note = {
    id: first.id,
    kind: 'observation' as const,
    createdAt: first.createdAt,
    text: 'Privater Marker',
    source: 'B-02'
  }
  const text = 'Bestätigung deutlicher zeigen'
  api.answer(contract.personas.list, () => ({ items: [], problems: [] }))
  api.answer(contract.researchPool.list, () => ({ notes: [note] }))
  api.answer(contract.researchPool.insight, () => ({
    notes: [note],
    insights: [{ id: second.id, text, noteIds: [note.id] }]
  }))
  await flushPromises()
  await click('open')
  await submit(idea)
  api.answer(contract.ideation.history, () => ({ versions: [first] }))
  await input().setValue('Vorher')
  const press = async (key: string) => {
    await wrapper.get('[data-' + key + ']').trigger('click')
    await flushPromises()
  }
  await press('research-open')
  await press('insight-new')
  await wrapper.get('[data-insight-source]').setValue(true)
  await wrapper.get('[data-insight-text]').setValue(text)
  await wrapper.get('.insights form').trigger('submit')
  await flushPromises()
  expect(api.researchPool.insight).toHaveBeenCalledWith({ environment: '/test', text, noteIds: [note.id] })
  await press('transfer-open')
  const preview = wrapper.get('[data-transfer-preview]').text()
  expect(preview).toContain(idea)
  expect(preview).toContain(text)
  expect(preview).not.toContain(note.text)
  await press('transfer-cancel')
  expect(useStudioIdeasStore().draft).toBe('Vorher')
  await press('transfer-open')
  await press('transfer-confirm')
  expect(input().element.value).toBe('Vorher\n' + text)
  expect(api.ideation.start).toHaveBeenCalledTimes(1)
  await click('submit')
  expect(api.ideation.start).toHaveBeenLastCalledWith({
    idea,
    parent: first.id,
    research: false,
    designSystem: null,
    feedback: 'Vorher\n' + text
  })
})

const quote = 'Änderung\nübernehmen \n'
const source = 'GeheimA ' + quote + ' GeheimB'
async function quoteCase(kind: 'interview' | 'observation' = 'interview') {
  const { wrapper, api, submit, input, click } = await setup()
  useEnvironmentStore().environment = { name: 'Test', path: '/test' }
  const note = { id: first.id, kind, createdAt: first.createdAt, text: source, source: 'B-05' }
  api.answer(contract.personas.list, () => ({ items: [], problems: [] }))
  api.answer(contract.researchPool.list, () => ({ notes: [note] }))
  await flushPromises()
  await click('open')
  await submit(idea)
  api.answer(contract.ideation.history, () => ({ versions: [first] }))
  await input().setValue('Vorher')
  const press = async (key: string) => {
    await wrapper.get('[data-' + key + ']').trigger('click')
    await flushPromises()
  }
  await press('research-open')
  await press('research-note')
  const select = async (start: number, length: number) => {
    const node = wrapper.get('[data-quote-body]').element.firstChild!
    const range = document.createRange()
    range.setStart(node, start)
    range.setEnd(node, start + length)
    const selection = document.getSelection()!
    selection.removeAllRanges()
    selection.addRange(range)
    document.dispatchEvent(new Event('selectionchange'))
    await flushPromises()
  }
  return { wrapper, press, api, input, click, select, note }
}

it('begrenzt die Übergabe auf den bestätigten Interviewausschnitt und lässt ihn vor dem Senden entfernen', async () => {
  const { wrapper, press, api, input, click, select, note } = await quoteCase()
  await select(7, 1)
  expect(wrapper.find('[data-transfer-open]').exists()).toBe(false)
  await select(8, quote.length)
  await press('transfer-open')
  const preview = wrapper.get('[data-transfer-preview]')
  expect(preview.text()).toContain('Anbieter')
  expect(preview.text()).toContain(idea)
  expect(preview.get('p').element.textContent).toBe(quote)
  await press('transfer-cancel')
  expect(useStudioIdeasStore().draft).toBe('Vorher')
  await select(8, quote.length)
  await press('transfer-open')
  api.researchPool.list.mockResolvedValueOnce({ notes: [{ ...note, text: 'Anders' }] })
  await press('transfer-confirm')
  expect(useStudioIdeasStore().draft).toBe('Vorher')
  await press('transfer-confirm')
  expect(input().element.value).toBe('Vorher\n' + quote)
  expect(api.ideation.start).toHaveBeenCalledTimes(1)
  await input().setValue('Vorher')
  await click('submit')
  expect(api.ideation.start).toHaveBeenLastCalledWith({
    idea,
    parent: first.id,
    research: false,
    designSystem: null,
    feedback: 'Vorher'
  })
})

it('bietet für eine Beobachtung kein Originalzitat an', async () => {
  const { select, wrapper } = await quoteCase('observation')
  await select(8, quote.length)
  expect(wrapper.find('[data-transfer-open]').exists()).toBe(false)
})

it('sendet nach Freigabe ausschließlich den markierten Originalwortlaut als Ergänzung', async () => {
  const { press, api, click, select } = await quoteCase()
  await select(8, quote.length)
  await press('transfer-open')
  await press('transfer-confirm')
  await click('submit')
  expect(api.ideation.start).toHaveBeenLastCalledWith({
    idea,
    parent: first.id,
    research: false,
    designSystem: null,
    feedback: 'Vorher\n' + quote
  })
})
