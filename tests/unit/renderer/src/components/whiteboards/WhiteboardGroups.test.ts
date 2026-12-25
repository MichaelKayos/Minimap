import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'
import { contract } from '@src/shared/contract'
import type { WhiteboardLibrary } from '@src/shared/contract/whiteboard-library'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useWhiteboardOverviewStore } from '@src/renderer/src/stores/whiteboard-overview'
import WhiteboardsOverview from '@src/renderer/src/components/whiteboards/WhiteboardsOverview.vue'
import WhiteboardsPanel from '@src/renderer/src/components/whiteboards/WhiteboardsPanel.vue'

/** Gruppenbaum in der Seitenleiste, Gruppendialog und Zuordnung aus der Übersicht (whiteboards/04). */

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  document.body.innerHTML = ''
})

const library: WhiteboardLibrary = {
  scope: 'project',
  boards: [
    { id: 'plan', path: 'plan.canvas', name: 'Plan', archived: false, group: 'g-konzept' },
    { id: 'frei', path: 'frei.canvas', name: 'Frei', archived: false }
  ],
  groups: [
    { id: 'g-produkt', name: 'Produkt' },
    { id: 'g-konzept', name: 'Konzeption', parent: 'g-produkt' },
    { id: 'g-recherche', name: 'Recherche', parent: 'g-konzept' },
    { id: 'g-dev', name: 'Entwicklung' }
  ],
  templates: [],
  views: {},
  truncated: false
}

function mount(component: typeof WhiteboardsPanel | typeof WhiteboardsOverview) {
  const api = createFakeApi()
  api.answer(contract.whiteboardLibrary.library, () => library)
  const created = vi.fn(() => ({ ok: true as const, id: 'g-neu' }))
  const updated = vi.fn(({ id }: { id: string }) => ({ ok: true as const, id }))
  const dissolved = vi.fn(({ id }: { id: string }) => ({ ok: true as const, id }))
  const assigned = vi.fn(({ id }: { id: string }) => ({ ok: true as const, id }))
  api.answer(contract.whiteboardLibrary.createGroup, created)
  api.answer(contract.whiteboardLibrary.updateGroup, updated)
  api.answer(contract.whiteboardLibrary.dissolveGroup, dissolved)
  api.answer(contract.whiteboardLibrary.setBoardGroup, assigned)
  const { wrapper } = mountWithApp(component, { api, attach: true })
  mounted = wrapper
  return { wrapper, created, updated, dissolved, assigned }
}

type Wrapper = ReturnType<typeof mount>['wrapper']
const keys = (wrapper: Wrapper) => wrapper.findAll('li[data-key]').map((row) => row.attributes('data-key'))
const dialog = () => document.querySelector<HTMLDialogElement>('dialog.whiteboard-group')!
const options = () => [...dialog().querySelectorAll('select option')].map((option) => option.textContent)

async function fill(name: string | undefined, target: string): Promise<void> {
  const input = dialog().querySelector<HTMLInputElement>('input')
  if (input && name !== undefined) {
    input.value = name
    input.dispatchEvent(new Event('input'))
  }
  const select = dialog().querySelector<HTMLSelectElement>('select')!
  select.value = target
  select.dispatchEvent(new Event('change'))
  dialog().querySelector('form')!.dispatchEvent(new Event('submit'))
  await flushPromises()
}

async function menuEntry(label: string): Promise<void> {
  const entry = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find((item) =>
    item.textContent?.includes(label)
  )
  entry!.click()
  await flushPromises()
}

describe('Gruppenbaum in der Seitenleiste', () => {
  it('zeigt Gruppen über mehrere Ebenen, auch leere, mit direkten Zählern und „Ohne Gruppe“ zuletzt', async () => {
    const { wrapper } = mount(WhiteboardsPanel)
    await flushPromises()

    // Die Boards stehen unter ihrer Gruppe (whiteboards/08).
    expect(keys(wrapper)).toEqual([
      'all',
      'templates',
      'group:g-dev',
      'group:g-produkt',
      'group:g-konzept',
      'group:g-recherche',
      'board:plan',
      'ungrouped',
      'board:frei'
    ])
    const counts = wrapper.findAll('li[data-key] .meta').map((meta) => meta.text())
    expect(counts).toEqual(['0', '0', '1', '0', '1'])
    expect(wrapper.get('li[data-key="group:g-recherche"]').attributes('style')).toContain('--depth: 2')
  })

  it('nur der Pfeil klappt einen Zweig; der Name öffnet die Ansicht der Gruppe', async () => {
    const { wrapper } = mount(WhiteboardsPanel)
    await flushPromises()
    const overview = useWhiteboardOverviewStore()

    await wrapper.get('li[data-key="group:g-produkt"] .branch').trigger('click')
    expect(keys(wrapper)).not.toContain('group:g-konzept')
    expect(overview.view).toBe('all')
    await wrapper.get('li[data-key="group:g-produkt"]').trigger('keydown', { key: 'ArrowRight' })
    expect(keys(wrapper)).toContain('group:g-konzept')

    await wrapper.get('li[data-key="group:g-dev"]').trigger('click')
    await flushPromises()
    expect(overview.view).toBe('g-dev')
    expect(wrapper.get('li[data-key="group:g-dev"]').attributes('aria-current')).toBe('true')
  })

  it('das Plus an „Gruppen“ legt eine Gruppe an und öffnet sie', async () => {
    const { wrapper, created } = mount(WhiteboardsPanel)
    await flushPromises()

    await wrapper.get('.section-action').trigger('click')
    expect(dialog().querySelector('h1')?.textContent).toBe('Neue Gruppe')
    await fill('Design', 'g-konzept')

    expect(created).toHaveBeenCalledWith({ scope: 'project', name: 'Design', parent: 'g-konzept' })
    expect(document.querySelector('dialog.whiteboard-group')).toBeNull()
    expect(useWhiteboardOverviewStore().view).toBe('g-neu')
  })

  it('„Gruppe bearbeiten“ bietet nur Ziele außerhalb der eigenen Nachfahren, mit vollständigem Pfad', async () => {
    const { wrapper, updated } = mount(WhiteboardsPanel)
    await flushPromises()

    await wrapper.get('li[data-key="group:g-konzept"]').trigger('contextmenu')
    await menuEntry('Gruppe bearbeiten')
    expect(options()).toEqual(['Oberste Ebene', 'Entwicklung', 'Produkt'])
    await fill('Konzept', 'g-dev')

    expect(updated).toHaveBeenCalledWith({ scope: 'project', id: 'g-konzept', name: 'Konzept', parent: 'g-dev' })
  })

  it('zeigt einen abgewiesenen Namen im Dialog', async () => {
    const { wrapper, created } = mount(WhiteboardsPanel)
    await flushPromises()
    created.mockReturnValueOnce({ refused: 'taken' } as never)

    await wrapper.get('.section-action').trigger('click')
    await fill('Produkt', '')

    expect(dialog().querySelector('[role="alert"]')?.textContent).toBe('Name in dieser Ebene schon vergeben')
  })

  it('löst eine Gruppe nach Rückfrage auf; die offene Ansicht fällt auf „Alle“ zurück', async () => {
    const { wrapper, dissolved } = mount(WhiteboardsPanel)
    await flushPromises()
    const confirm = vi.spyOn(useDialogsStore(), 'confirm').mockResolvedValue(true)
    await wrapper.get('li[data-key="group:g-konzept"]').trigger('click')
    await flushPromises()

    await wrapper.get('li[data-key="group:g-konzept"]').trigger('contextmenu')
    await menuEntry('Gruppe bearbeiten')
    dialog().querySelector<HTMLButtonElement>('.dissolve')!.click()
    await flushPromises()

    expect(confirm).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Gruppe „Konzeption“ auflösen?',
        body: 'Direkt zugeordnete Whiteboards wechseln zu „Ohne Gruppe“. Untergruppen rücken eine Ebene nach oben.'
      })
    )
    expect(dissolved).toHaveBeenCalledWith({ scope: 'project', id: 'g-konzept' })
    expect(useWhiteboardOverviewStore().view).toBe('all')
  })
})

describe('Gruppe eines Boards aus der Übersicht', () => {
  it('ordnet ein Board über das Kontextmenü der Kachel einer Gruppe zu', async () => {
    const { wrapper, assigned } = mount(WhiteboardsOverview)
    await flushPromises()

    await wrapper.get('.board-tile[data-id="frei"]').trigger('contextmenu')
    await menuEntry('Gruppe …')
    expect(options()).toEqual([
      'Ohne Gruppe',
      'Entwicklung',
      'Produkt',
      'Produkt / Konzeption',
      'Produkt / Konzeption / Recherche'
    ])
    await fill(undefined, 'g-recherche')

    expect(assigned).toHaveBeenCalledWith({ scope: 'project', id: 'frei', path: 'frei.canvas', group: 'g-recherche' })
  })

  it('eine Gruppe als Ansicht trägt ihren vollständigen Pfad als Titel', async () => {
    const { wrapper } = mount(WhiteboardsOverview)
    useWhiteboardOverviewStore().show('g-konzept')
    await flushPromises()

    expect(wrapper.get('h1').text()).toBe('Produkt / Konzeption')
    expect(wrapper.findAll('.tile-name').map((name) => name.text())).toEqual(['Plan'])
  })
})
