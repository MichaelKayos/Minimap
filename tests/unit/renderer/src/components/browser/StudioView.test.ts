import { flushPromises } from '@vue/test-utils'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { browser } from '@src/shared/contract/browser'
import { emptyGuest, type StoredBrowserTabs } from '@src/shared/browser'
import StudioView from '@src/renderer/src/components/browser/StudioView.vue'
import { useBrowserMarkingStore } from '@src/renderer/src/stores/browser-marking'
import { useBrowserTabsStore } from '@src/renderer/src/stores/browser-tabs'
import { useResearchPoolStore } from '@src/renderer/src/stores/studio-assistants/research-pool'
import { useStudioIdeasStore } from '@src/renderer/src/stores/studio-assistants/studio-ideas'
import { useStudioStore } from '@src/renderer/src/stores/studio'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { preloadStudioTabs } from '@tests/support/studio-tabs'

// Die Reiter der Assistenten laden erst beim Zeigen (erweiterungen/31).
beforeAll(preloadStudioTabs)

const dev = { kind: 'url', origin: 'http://localhost:5173', route: '/kunden' } as const
const file = { kind: 'file', path: 'docs/clickdummy.html' } as const

async function mountStudio(stored: StoredBrowserTabs, open: () => object = () => ({ documentEpoch: 1 })) {
  const api = createFakeApi()
  api.answer(browser.save, () => true)
  api.answer(browser.restore, () => stored)
  api.answer(browser.openTab, open as never)
  api.answer(browser.navigate, () => ({ documentEpoch: 2 }))
  api.answer(browser.closeTab, () => undefined)
  const mounted = mountWithApp(StudioView, { api, attach: true, stubs: { GuestSurface: true } })
  useBrowserTabsStore().follow()
  useBrowserMarkingStore().follow()
  await flushPromises()
  return mounted
}

const twoTabs: StoredBrowserTabs = {
  tabs: [
    { source: dev, viewport: { preset: 'desktop' } },
    { source: file, viewport: { preset: 'desktop' } }
  ],
  active: 0,
  draft: null
}

describe('Studio-Ansicht (design-studio/09)', () => {
  it('zeigt Tableiste, Navigation mit Herkunft als Wort und die Modusleiste', async () => {
    const { wrapper } = await mountStudio(twoTabs)
    expect(wrapper.findAll('[role="tab"]')).toHaveLength(2)
    expect(wrapper.find('[role="tab"][aria-selected="true"]').text()).toContain('http://localhost:5173/kunden')
    expect(wrapper.find('.origin').text()).toBe('Lokaler Server')
    expect(wrapper.find('input[aria-label="Adresse"]').element).toHaveProperty('value', 'http://localhost:5173/kunden')
    expect(wrapper.find('button[aria-label="Zurück"]').attributes('disabled')).toBeDefined()
    expect(wrapper.findAll('.modes button').map((button) => button.text())).toEqual([
      'Durchsuchen',
      'Elemente markieren',
      'Bereich markieren'
    ])
    expect(wrapper.find('h1').text()).toBe('Studio')
  })

  it('wandert mit Pfeilen, Home und End durch die Tabs und aktiviert mit Enter', async () => {
    const { wrapper } = await mountStudio(twoTabs)
    const tabs = () => wrapper.findAll('[role="tab"]')
    await tabs()[0]!.trigger('keydown', { key: 'ArrowRight' })
    expect(document.activeElement).toBe(tabs()[1]!.element)
    await tabs()[1]!.trigger('keydown', { key: 'Home' })
    expect(document.activeElement).toBe(tabs()[0]!.element)
    await tabs()[0]!.trigger('keydown', { key: 'End' })
    await tabs()[1]!.trigger('keydown', { key: 'Enter' })
    await flushPromises()
    expect(tabs()[1]!.attributes('aria-selected')).toBe('true')
  })

  it('schließt einen Tab und fokussiert den Nachbarn, den letzten mit Fokus auf „Neuer Tab“', async () => {
    const { wrapper } = await mountStudio(twoTabs)
    await wrapper.findAll('button[aria-label="Tab schließen"]')[0]!.trigger('click')
    await flushPromises()
    expect(document.activeElement).toBe(wrapper.find('[role="tab"]').element)
    await wrapper.find('button[aria-label="Tab schließen"]').trigger('click')
    await flushPromises()
    expect(document.activeElement).toBe(wrapper.find('button[aria-label="Neuer Tab"]').element)
    expect(wrapper.text()).toContain('Kein Tab offen')
  })

  it('stellt mit Esc die bestätigte Adresse wieder her und lädt mit Enter', async () => {
    const { wrapper, api } = await mountStudio(twoTabs)
    const input = wrapper.find('input[aria-label="Adresse"]')
    await input.setValue('http://localhost:5173/neu')
    await input.trigger('keydown', { key: 'Escape' })
    expect(input.element).toHaveProperty('value', 'http://localhost:5173/kunden')
    await input.setValue('http://localhost:5173/neu')
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(api.browser.navigate).toHaveBeenCalledWith({
      tabId: expect.any(String),
      action: { kind: 'load', source: { ...dev, route: '/neu' } }
    })
  })

  it('zeigt „Neu laden“ als „Stopp“, solange die Seite lädt, und Zurück erst mit Verlauf', async () => {
    const { wrapper, api } = await mountStudio(twoTabs)
    const store = useBrowserTabsStore()
    api.emit('browser.snapshotChanged', {
      seq: 1,
      guest: { ...emptyGuest(store.activeId!), documentEpoch: 1, loading: true, canGoBack: true }
    })
    await flushPromises()
    expect(wrapper.find('button[aria-label="Stopp"]').exists()).toBe(true)
    expect(wrapper.find('button[aria-label="Zurück"]').attributes('disabled')).toBeUndefined()
    expect(wrapper.find('[role="tab"]').text()).toContain('Lädt')
  })

  it('zeigt „Dev-Server nicht erreichbar“ mit Adresse und „Erneut versuchen“', async () => {
    const { wrapper } = await mountStudio(twoTabs, () => ({ reason: 'failed' }))
    expect(wrapper.find('h2').text()).toBe('Dev-Server nicht erreichbar')
    expect(wrapper.find('.addr').text()).toBe('http://localhost:5173/kunden')
    expect(wrapper.find('.button.primary').text()).toBe('Erneut versuchen')
  })

  it('zeigt „Adresse blockiert“ bei invalid-address und blocked-origin, mit „Adresse ändern“', async () => {
    const { wrapper } = await mountStudio(twoTabs, () => ({ reason: 'blocked-origin' }))
    expect(wrapper.find('h2').text()).toBe('Adresse blockiert')
    await wrapper.find('.button.primary').trigger('click')
    await flushPromises()
    expect(document.activeElement).toBe(wrapper.find('input[aria-label="Adresse"]').element)
    await wrapper.find('form').find('input').setValue('kein:ziel')
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(wrapper.find('h2').text()).toBe('Adresse blockiert')
    expect(wrapper.find('.addr').text()).toBe('kein:ziel')
  })

  it('zeigt „Browser-Tab wurde beendet“ nach einem Absturz, mit „Neu laden“ und „Tab schließen“', async () => {
    const { wrapper, api } = await mountStudio(twoTabs)
    const store = useBrowserTabsStore()
    api.emit('browser.snapshotChanged', {
      seq: 1,
      guest: { ...emptyGuest(store.activeId!), documentEpoch: 1, crashed: true }
    })
    await flushPromises()
    expect(wrapper.find('h2').text()).toBe('Browser-Tab wurde beendet')
    expect(wrapper.findAll('.state-card button').map((button) => button.text())).toEqual(['Neu laden', 'Tab schließen'])
  })

  it('verlässt mit Esc in der App wie mit Esc aus dem Gast den Markiermodus', async () => {
    const { wrapper, api } = await mountStudio(twoTabs)
    const store = useBrowserTabsStore()
    await wrapper.findAll('.modes button')[1]!.trigger('click')
    expect(store.mode).toBe('elements')
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(store.mode).toBe('browse')
    store.setMode('area')
    api.emit('browser.escape', { tabId: store.activeId! })
    expect(store.mode).toBe('browse')
  })

  it('zeigt im Markiermodus die Auswahl als Wort, die Elementliste und „Kommentar hinzufügen“ erst mit Ziel (design-studio/13)', async () => {
    const { wrapper } = await mountStudio(twoTabs)
    expect(wrapper.find('[data-marking-context]').exists()).toBe(false)
    await wrapper.findAll('.modes button')[1]!.trigger('click')
    expect(wrapper.find('[data-marking-context]').text()).toBe('Kein Ziel')
    const buttons = wrapper.findAll('.marking-actions button')
    expect(buttons.map((button) => button.text())).toEqual(['Elementliste …', 'Kommentar hinzufügen'])
    expect(buttons[1]!.attributes('disabled')).toBeDefined()
    await wrapper.findAll('.modes button')[2]!.trigger('click')
    expect(wrapper.find('[data-marking-context]').text()).toBe('Kein Bereich')
  })

  it('„Kommentar hinzufügen“ bleibt auf einem Tab ohne Prototyp gesperrt, auch mit Auswahl (design-studio/15)', async () => {
    const withPrototype: StoredBrowserTabs = {
      ...twoTabs,
      tabs: [twoTabs.tabs[0]!, { ...twoTabs.tabs[1]!, prototypeId: 'pr-01m9fh5nt0garhjtdh' }]
    }
    const { wrapper } = await mountStudio(withPrototype)
    const tabs = useBrowserTabsStore()
    const marking = useBrowserMarkingStore()
    const add = () => wrapper.findAll('.marking-actions button').find((one) => one.text() === 'Kommentar hinzufügen')!
    for (const tab of tabs.tabs) {
      await tabs.activate(tab.id)
      await wrapper.findAll('.modes button')[2]!.trigger('click')
      marking.setArea({ x: 0, y: 0, width: 100, height: 50 })
      await flushPromises()
      expect(add().attributes('disabled'), tab.prototypeId ?? 'ohne').toBe(tab.prototypeId ? undefined : '')
    }
  })

  it('gibt einen Bereich über „Bereich eingeben …“ ein: Vorschau, Gründe als Wort, Übernehmen (design-studio/14)', async () => {
    const { wrapper } = await mountStudio(twoTabs)
    const marking = useBrowserMarkingStore()
    await wrapper.findAll('.modes button')[2]!.trigger('click')
    marking.setSeen({
      tabId: useBrowserTabsStore().activeId!,
      documentEpoch: 1,
      viewport: { width: 1440, height: 900 }
    })
    await flushPromises()
    const open = wrapper.findAll('.marking-actions button').find((button) => button.text() === 'Bereich eingeben …')!
    await open.trigger('click')
    const dialog = () => document.querySelector('.area-dialog')!
    const field = (name: string) => dialog().querySelector<HTMLInputElement>(`input[name="${name}"]`)!
    expect(marking.previewArea).toEqual({ x: 0, y: 0, width: 200, height: 120 })
    field('width').value = '4'
    field('width').dispatchEvent(new Event('input'))
    await flushPromises()
    expect(marking.previewArea).toBeUndefined()
    dialog().querySelector('form')!.dispatchEvent(new Event('submit'))
    await flushPromises()
    expect(dialog().querySelector('[role="alert"]')!.textContent).toBe('Mindestens 8 × 8')
    field('width').value = '320'
    field('width').dispatchEvent(new Event('input'))
    dialog().querySelector('form')!.dispatchEvent(new Event('submit'))
    await flushPromises()
    expect(marking.area).toEqual({ x: 0, y: 0, width: 320, height: 120 })
    expect(document.querySelector('.area-dialog')).toBeNull()
    expect(marking.previewArea).toBeUndefined()
    expect(wrapper.find('[data-marking-context]').text()).toBe('Bereich 320 × 120')
  })

  it('wechselt aus Research zur gewählten Seitenleiste und behält die angefangene Notiz', async () => {
    const { wrapper, api } = await mountStudio({ tabs: [], active: 0, draft: null })
    api.ideation.history.mockResolvedValue({ versions: [] })
    const pool = useResearchPoolStore()
    const ideas = useStudioIdeasStore()
    pool.draft = { kind: 'interview', source: 'Q', text: 'Anfang' }
    pool.visible = true
    await wrapper.get('[data-idea-open]').trigger('click')
    expect(pool.visible).toBe(false)
    expect(ideas.visible).toBe(true)
    await pool.show()
    expect(pool.draft?.text).toBe('Anfang')
    await wrapper.get('.open-prototype').trigger('click')
    expect(pool.visible).toBe(false)
    expect(ideas.visible).toBe(false)
    await pool.show()
    expect(pool.draft?.text).toBe('Anfang')
  })

  it('öffnet mit „Neuer Tab“ einen leeren Tab und fokussiert das Adressfeld', async () => {
    const { wrapper } = await mountStudio(twoTabs)
    await wrapper.find('button[aria-label="Neuer Tab"]').trigger('click')
    await flushPromises()
    expect(wrapper.findAll('[role="tab"]')).toHaveLength(3)
    expect(document.activeElement).toBe(wrapper.find('input[aria-label="Adresse"]').element)
  })

  it('bietet ohne Tab „Prototyp öffnen“ und „Prototyp erstellen …“ an (design-studio/16)', async () => {
    const { wrapper } = await mountStudio({ tabs: [], active: 0, draft: null })
    const studio = useStudioStore()
    const create = vi.spyOn(studio, 'createWithSession').mockImplementation(() => undefined)
    const showList = vi.spyOn(studio, 'showList').mockImplementation(() => undefined)
    expect(wrapper.find('.state-card').text()).toContain('Kein Tab offen')
    await wrapper.find('button.open-prototype').trigger('click')
    expect(wrapper.find('button.open-prototype').text()).toBe('Prototyp öffnen')
    expect(showList).toHaveBeenCalledOnce()
    await wrapper.find('button.create-prototype').trigger('click')
    expect(wrapper.find('button.create-prototype').text()).toBe('Prototyp erstellen …')
    expect(create).toHaveBeenCalledOnce()
  })

  it('zeigt „Neue Version verfügbar“ als Wort in der Modusleiste; Neu laden lädt den Tab neu (design-studio/11)', async () => {
    const { wrapper, api } = await mountStudio({ ...twoTabs, active: 1 })
    const store = useBrowserTabsStore()
    store.setMode('elements')
    api.emit('browser.sourceChanged', { tabId: store.activeId! })
    await flushPromises()
    const notice = wrapper.find('.new-version')
    expect(notice.attributes('role')).toBe('status')
    expect(notice.text()).toContain('Neue Version verfügbar')
    await notice.find('button').trigger('click')
    await flushPromises()
    expect(api.browser.navigate).toHaveBeenLastCalledWith({ tabId: store.activeId, action: { kind: 'reload' } })
  })
})

describe('Studio-Ansicht: Viewport-Auswahl (design-studio/12)', () => {
  const select = (wrapper: Awaited<ReturnType<typeof mountStudio>>['wrapper']) =>
    wrapper.find('select[aria-label="Viewport"]')

  it('nennt die Presets mit ihren Maßen und wählt einen für den aktiven Tab', async () => {
    const { wrapper } = await mountStudio(twoTabs)
    expect(
      select(wrapper)
        .findAll('option')
        .map((option) => option.text())
    ).toEqual([
      'An Fläche anpassen',
      'Desktop · 1440 × 900',
      'Tablet · 768 × 1024',
      'Mobil · 390 × 844',
      'Eigene Größe …'
    ])
    expect((select(wrapper).element as HTMLSelectElement).value).toBe('desktop')
    await select(wrapper).setValue('mobile')
    expect(useBrowserTabsStore().active?.viewport).toEqual({ preset: 'mobile' })
    expect(useBrowserTabsStore().tabs[1]?.viewport).toEqual({ preset: 'desktop' })
  })

  it('„Eigene Größe …“ öffnet den Dialog; außerhalb der Grenzen bleibt er offen und nennt sie, sonst gilt die Größe', async () => {
    const { wrapper } = await mountStudio(twoTabs)
    await select(wrapper).setValue('edit')
    expect((select(wrapper).element as HTMLSelectElement).value).toBe('desktop')
    const dialog = () => wrapper.find('.browser-viewport')
    expect(dialog().find('h1').text()).toBe('Eigene Größe')
    expect(dialog().find('input[name="width"]').element).toHaveProperty('value', '1024')
    await dialog().find('input[name="width"]').setValue('2000')
    await dialog().find('form').trigger('submit')
    expect(dialog().find('[role="alert"]').text()).toBe('Breite 320–1920, Höhe 320–1440')
    expect(useBrowserTabsStore().active?.viewport).toEqual({ preset: 'desktop' })
    await dialog().find('input[name="width"]').setValue('1280')
    await dialog().find('form').trigger('submit')
    await flushPromises()
    expect(dialog().exists()).toBe(false)
    expect(useBrowserTabsStore().active?.viewport).toEqual({ preset: 'custom', width: 1280, height: 768 })
    expect((select(wrapper).element as HTMLSelectElement).value).toBe('custom')
    expect(
      select(wrapper)
        .findAll('option')
        .map((option) => option.text())
    ).toContain('Eigene Größe · 1280 × 768')
  })
})

it.each([false, true])('bietet nach Neustart die ursprüngliche Größe an (Tab offen %s)', async (opened) => {
  const tab = { source: dev, prototypeId: 'pr-01m9fh5nt0garhjtdh', viewport: { preset: 'mobile' } } as const
  const note = {
    id: 'an-01m9j631vryj1tbam6',
    prototype: tab.prototypeId,
    route: dev.route,
    viewport: { width: 390, height: 844 },
    area: { x: 0, y: 10, width: 100, height: 50 }
  }
  const desktop = { ...tab, viewport: { preset: 'desktop' } } as const
  const { wrapper } = await mountStudio({
    tabs: opened ? [desktop] : [],
    active: 0,
    draft: { tab, text: 'Weiter', note }
  })
  expect(wrapper.findAll('[role="tab"]')).toHaveLength(opened ? 1 : 0)
  const id = useBrowserTabsStore().activeId
  if (opened) expect(useBrowserTabsStore().active).toMatchObject(desktop)
  await wrapper.get('[data-resume-draft]').trigger('click')
  await flushPromises()
  const store = useBrowserTabsStore()
  expect(store.active).toMatchObject(tab)
  if (opened) expect(store.activeId).toBe(id)
  expect(store.tabs).toHaveLength(1)
  expect(wrapper.find('[data-resume-draft]').exists()).toBe(false)
  expect(store.draft?.text).toBe('Weiter')
})
