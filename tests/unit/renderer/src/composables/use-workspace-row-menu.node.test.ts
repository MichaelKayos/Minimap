import { describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { useWorkspaceRowMenu, type RowMenuServices } from '@src/renderer/src/composables/use-workspace-row-menu'
import type { WorkspacePickerEntry } from '@src/renderer/src/frame/workspace-switcher'
import type { StoredLayout } from '@src/shared/contract/stored-layout'

const layout = { root: { kind: 'pane' }, active: 0, durable: true } as StoredLayout

function setup(options: { blocked?: boolean; open?: boolean } = {}) {
  const services = {
    host: 'win32',
    blocked: vi.fn(() => options.blocked ?? false),
    open: vi.fn(() => options.open ?? true),
    presetLayout: vi.fn(() => layout),
    askName: vi.fn(),
    remove: vi.fn(async () => undefined)
  } satisfies RowMenuServices
  const opener = {
    getBoundingClientRect: () => ({ left: 40, bottom: 90 }),
    focus: vi.fn()
  } as unknown as HTMLElement
  return { menu: useWorkspaceRowMenu(services), services, opener }
}

const preset: WorkspacePickerEntry = { key: 'p1', id: 'p1', name: 'Vorlage', manage: 'preset' }
const entry = { id: 'p1', name: 'Vorlage', kind: 'preset' }

describe('useWorkspaceRowMenu: Menü einer Zeile der Workspace-Auswahl (infrastructure/24)', () => {
  it('öffnet unter der Zeile mit ihrem Eintrag', () => {
    const { menu, opener } = setup()
    menu.showMenu(preset, opener)
    expect(menu.menu.value).toMatchObject({ entry, x: 40, y: 90 })
  })

  it('öffnet nicht für die Arbeitsanordnung und nicht, solange die Bibliothek beschäftigt ist', () => {
    const { menu, opener } = setup()
    menu.showMenu({ key: 'current', id: null, name: 'Aktuell' }, opener)
    expect(menu.menu.value).toBeUndefined()
    const busy = setup({ blocked: true })
    busy.menu.showMenu(preset, busy.opener)
    expect(busy.menu.menu.value).toBeUndefined()
  })

  it('löst Bearbeiten mit der Anordnung der Vorlage und Entfernen mit dem Eintrag aus', () => {
    const { menu, services, opener } = setup()
    expect(menu.menuItems.value).toEqual([])
    menu.showMenu(preset, opener)
    const items = menu.menuItems.value.filter((item) => 'run' in item) as { run: () => void }[]
    expect(items.length).toBeGreaterThanOrEqual(4)
    for (const item of items) item.run()
    expect(services.presetLayout).toHaveBeenCalledWith('p1')
    expect(services.askName).toHaveBeenCalledWith('edit', entry, layout)
    expect(services.askName).toHaveBeenCalledWith('rename', entry)
    expect(services.askName).toHaveBeenCalledWith('duplicate', entry)
    expect(services.remove).toHaveBeenCalledWith(entry)
  })

  it('gibt beim Schließen den Fokus an die Zeile zurück, nur bei offener Auswahl und mit focus', async () => {
    const open = setup()
    open.menu.showMenu(preset, open.opener)
    open.menu.closeMenu(true)
    expect(open.menu.menu.value).toBeUndefined()
    await nextTick()
    expect(open.opener.focus).toHaveBeenCalled()

    const closed = setup({ open: false })
    closed.menu.showMenu(preset, closed.opener)
    closed.menu.closeMenu(true)
    await nextTick()
    expect(closed.opener.focus).not.toHaveBeenCalled()

    const quiet = setup()
    quiet.menu.showMenu(preset, quiet.opener)
    quiet.menu.closeMenu(false)
    await nextTick()
    expect(quiet.opener.focus).not.toHaveBeenCalled()
  })
})
