import { describe, expect, it, vi } from 'vitest'
import { computed, ref } from 'vue'
import { useSessionTreeControls } from '@src/renderer/src/composables/use-session-tree-controls'

const keys = vi.hoisted(() => ({ deps: undefined as undefined | Record<string, unknown>, focusTree: vi.fn() }))
const menu = vi.hoisted(() => ({ deps: undefined as undefined | Record<string, unknown>, fromKeyboard: vi.fn() }))

vi.mock('@src/renderer/src/composables/use-session-tree-keys', () => ({
  useSessionTreeKeys: (deps: Record<string, unknown>) => {
    keys.deps = deps
    return { navigate: vi.fn(), focusTree: keys.focusTree }
  }
}))
vi.mock('@src/renderer/src/composables/use-session-tree-menu', () => ({
  useSessionTreeMenu: (deps: Record<string, unknown>) => {
    menu.deps = deps
    return {
      menu: ref(),
      menuView: computed(() => undefined),
      showMenu: vi.fn(),
      openMenuFromKeyboard: menu.fromKeyboard,
      closeMenu: vi.fn()
    }
  }
}))

function setup() {
  const focus = {
    activeKey: computed(() => 's:1'),
    focusKey: ref<string>(),
    focusRow: vi.fn(),
    rowOf: vi.fn(),
    rowElement: vi.fn()
  }
  const folds = { rows: computed(() => []), setOpen: vi.fn(), toggle: vi.fn() }
  const archiving = {
    archivingFolds: ref(new Set<string>()),
    sessionBusyWord: vi.fn(),
    archive: vi.fn(),
    archiveAll: vi.fn()
  }
  const deps = {
    focus,
    folds,
    archiving,
    activate: vi.fn(),
    hideTip: vi.fn(),
    labelOf: vi.fn(),
    openSession: vi.fn(),
    newTerminal: vi.fn(),
    openSearch: vi.fn(),
    focusEmptyAction: vi.fn(() => false),
    emit: vi.fn()
  }
  return { controls: useSessionTreeControls(deps), deps }
}

describe('useSessionTreeControls: Tastatur und Kontextmenü des Session-Baums (infrastructure/27)', () => {
  it('die Taste für das Menü öffnet das Kontextmenü der Zeile', () => {
    setup()
    const event = {} as KeyboardEvent
    const row = { node: { key: 's:1' } }
    const openMenu = keys.deps!['openMenu'] as (event: KeyboardEvent, row: unknown) => void
    openMenu(event, row)
    expect(menu.fromKeyboard).toHaveBeenCalledWith(event, row)
  })

  it('das Menü gibt den Fokus über die Tastatur an den Baum zurück und bekommt Fokus, Zeilen und Archiv', () => {
    const { controls, deps } = setup()
    expect(menu.deps?.['focusTree']).toBe(keys.focusTree)
    expect(controls.focusTree).toBe(keys.focusTree)
    expect(menu.deps).toMatchObject({
      rowOf: deps.focus.rowOf,
      focusKey: deps.focus.focusKey,
      toggle: deps.folds.toggle,
      archive: deps.archiving.archive,
      archivingFolds: deps.archiving.archivingFolds,
      emit: deps.emit
    })
    expect(keys.deps).toMatchObject({
      rows: deps.folds.rows,
      activeKey: deps.focus.activeKey,
      setOpen: deps.folds.setOpen,
      openSearch: deps.openSearch,
      focusEmptyAction: deps.focusEmptyAction
    })
  })
})
