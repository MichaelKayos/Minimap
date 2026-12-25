import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import type { Session } from '@src/shared/session'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useShellsStore } from '@src/renderer/src/stores/shells'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewTabsStore } from '@src/renderer/src/stores/view-tabs'
import { useViewPanesStore } from '@src/renderer/src/stores/view-panes'
import SessionTree from '@src/renderer/src/components/sessions/SessionTree.vue'

const NOW = Date.now()
const session = (id: string): Session =>
  ({
    id,
    title: `Titel ${id}`,
    status: 'running',
    location: 'background',
    lastActivity: NOW,
    archived: false
  }) as Session

let mounted: VueWrapper | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

async function tree(sessions: Session[] = [session('a')]) {
  // Ohne laufendes Programm schließt eine offene Shell ohne Rückfrage (terminal/49).
  const program = () => Promise.resolve({ running: false as const })
  const { wrapper } = mountWithApp(SessionTree, { attach: true, api: { shell: { program } } })
  mounted = wrapper
  useSessionsStore().sessions = sessions
  await flushPromises()
  return wrapper
}

/** Zwei Shells: die erste in ihrem Feld, die zweite in `src` beendet und zurück im Raster. */
async function twoShells() {
  const shells = useShellsStore()
  const view = useViewStore()
  const viewTabs = useViewTabsStore()
  // Beide im Workspace-Tab (app-rahmen/92): Im losen Tab ersetzte die zweite die erste.
  await viewTabs.showWorkspace()
  shells.openNew()
  shells.openNew('src')
  shells.opened('1', { ok: true, shell: 'pwsh', folder: 'C:\\Projekte\\Minimap' })
  shells.opened('2', { ok: true, shell: 'pwsh', folder: 'C:\\Projekte\\Minimap\\src' })
  shells.ended('2')
  void view.navigate({ type: 'close', pane: shells.paneOf('2')! })
  await flushPromises()
  return { shells, view }
}

const rowOf = (wrapper: VueWrapper, key: string) => wrapper.get(`[data-key="${key}"]`)

describe('SessionTree: Gruppe „Terminals“ (terminal/45)', () => {
  it('das Plus startet in der Ansicht eines Worktrees die Shell in ihm (worktree-management/22)', async () => {
    const wrapper = await tree([])
    await useViewStore().navigate({ type: 'worktree', path: 'C:\\p\\app.worktrees\\a' })
    await rowOf(wrapper, 'f:terminals').get('.add-terminal').trigger('click')
    expect(useShellsStore().shells.map(({ worktree }) => worktree)).toEqual(['C:\\p\\app.worktrees\\a'])
  })

  it('bleibt ohne Sessions sichtbar und startet Shells über Plus und Rechtsklick', async () => {
    const wrapper = await tree([])
    const heading = rowOf(wrapper, 'f:terminals')
    const shells = useShellsStore()
    const add = heading.get('.add-terminal')
    expect(add.attributes('aria-label')).toBe('Neues Terminal')
    expect(heading.attributes('aria-expanded')).toBeUndefined()
    await add.trigger('click')
    expect(shells.shells).toHaveLength(1)
    expect(heading.attributes('aria-expanded')).toBe('true')

    await heading.trigger('contextmenu')
    await flushPromises()
    expect(document.activeElement).toBe(wrapper.get('[role="menu"]').element)
    const items = wrapper.findAll('[role="menuitem"]')
    expect(items.map((item) => item.text())).toEqual(['Neues Terminal', 'Zuklappen'])
    await items[0]!.trigger('click')
    expect(shells.shells).toHaveLength(2)
  })

  it('zeigt die Shells unter „Terminals“ ganz unten, mit Titel, Zustand als Wort und „im Feld“', async () => {
    const wrapper = await tree()
    await twoShells()
    const keys = wrapper.findAll('[role="treeitem"]').map((row) => row.attributes('data-key'))
    expect(keys).toEqual(['f:loose', 's:a', 'f:terminals', 'sh:1', 'sh:2'])
    expect(rowOf(wrapper, 'f:terminals').text()).toBe('Terminals')

    const first = rowOf(wrapper, 'sh:1')
    expect(first.attributes('aria-label')).toBe('Terminal · Minimap, Terminal, offen, im Feld')
    // Wie eine Session im Feld seit app-rahmen/39 (Nacharbeit): markiert, aber nicht ausgegraut, ohne aria-disabled.
    expect(first.attributes('aria-disabled')).toBeUndefined()
    expect(first.attributes('aria-current')).toBe('true')
    expect(first.classes()).toContain('in-field')
    expect(first.find('.dot').exists()).toBe(false)
    expect(first.find('svg').exists()).toBe(true)

    const second = rowOf(wrapper, 'sh:2')
    expect(second.attributes('aria-label')).toBe('Terminal · src, Terminal, beendet')
    expect(second.classes()).toContain('entry-ended')
    expect(second.attributes('aria-disabled')).toBeUndefined()
  })

  it('ein Klick öffnet die Shell im losen Tab und behält den Workspace-Tab', async () => {
    const wrapper = await tree()
    const { shells, view } = await twoShells()
    const workspace = view.arrangement
    await rowOf(wrapper, 'sh:2').trigger('click')
    expect(shells.paneOf('2')).toBe(view.activePane)
    expect(useViewTabsStore().frontTab?.kind).toBe('loose')
    expect(view.arrangement).toBe(workspace)
  })

  it('eine Shell im Workspace-Tab: Der Klick macht ihr Feld dort aktiv und behält beide Felder (ein Zuhause)', async () => {
    const wrapper = await tree()
    const { shells, view } = await twoShells()
    void view.navigate({ type: 'split', edge: 'right', content: { kind: 'file', path: 'a.md' } })
    expect(shells.hasKeys('1')).toBe(false)
    await rowOf(wrapper, 'sh:1').trigger('click')
    expect(shells.hasKeys('1')).toBe(true)
    expect(useViewTabsStore().frontTab?.kind).toBe('workspace')
    expect(view.activePane).toBe(shells.paneOf('1'))
    expect(useViewPanesStore().arrangementPanes).toHaveLength(2)
  })

  it('Enter auf der Zeile öffnet sie; Pfeil links klappt die Gruppe zu', async () => {
    const wrapper = await tree()
    const { shells } = await twoShells()
    await rowOf(wrapper, 'sh:2').trigger('focus')
    await rowOf(wrapper, 'sh:2').trigger('keydown', { key: 'Enter' })
    expect(shells.hasKeys('2')).toBe(true)
    await rowOf(wrapper, 'f:terminals').trigger('focus')
    await rowOf(wrapper, 'f:terminals').trigger('keydown', { key: 'ArrowLeft' })
    expect(wrapper.find('[data-key="sh:1"]').exists()).toBe(false)
    expect(rowOf(wrapper, 'f:terminals').attributes('aria-expanded')).toBe('false')
  })

  it('/ auf einer Zeile öffnet die Suche mit „Sessions“; Tippen springt weiter im Baum (suche/07, Q27)', async () => {
    const wrapper = await tree()
    await twoShells()
    const dialogs = useDialogsStore()
    await rowOf(wrapper, 'f:loose').trigger('focus')
    await rowOf(wrapper, 'f:loose').trigger('keydown', { key: '/' })
    expect(dialogs.open).toEqual({ kind: 'app-search', tab: 'sessions' })
    expect(wrapper.find('input[type="search"]').exists()).toBe(false)

    dialogs.close('app-search')
    await rowOf(wrapper, 'f:loose').trigger('keydown', { key: 't' })
    await flushPromises()
    expect(document.activeElement).toBe(rowOf(wrapper, 's:a').element)
    expect(dialogs.open).toBeUndefined()
  })

  it('Rechtsklick auf eine offene Shell: „Terminal schließen“, ohne laufendes Programm ohne Rückfrage', async () => {
    const wrapper = await tree()
    const { shells } = await twoShells()
    await rowOf(wrapper, 'sh:1').trigger('contextmenu')
    const items = wrapper.findAll('[role="menuitem"]')
    expect(wrapper.get('[role="menu"]').attributes('aria-label')).toContain('Terminal · Minimap')
    expect(items.map((item) => item.text())).toEqual([
      'In neuem Tab öffnen',
      'Terminal umbenennen',
      'In rechte Seitenleiste verschieben',
      'Terminal schließen'
    ])
    await items[3]!.trigger('click')
    await flushPromises()
    expect(shells.shells.map(({ id }) => id)).toEqual(['2'])
  })

  it('Umschalt+F10 auf einer beendeten Shell: vorn „Neu öffnen“', async () => {
    const wrapper = await tree()
    const { shells } = await twoShells()
    await rowOf(wrapper, 'sh:2').trigger('focus')
    await rowOf(wrapper, 'sh:2').trigger('keydown', { key: 'F10', shiftKey: true })
    const items = wrapper.findAll('[role="menuitem"]')
    expect(items.map((item) => item.text())).toEqual([
      'Neu öffnen',
      'In neuem Tab öffnen',
      'Terminal umbenennen',
      'In rechte Seitenleiste verschieben',
      'Terminal schließen'
    ])
    await items[0]!.trigger('click')
    await flushPromises()
    expect(shells.shells.map(({ id, state }) => ({ id, state }))).toEqual([
      { id: '1', state: 'open' },
      { id: '3', state: 'open' }
    ])
  })
})

describe('SessionTree: Zustand einer beendeten Shell wie auf Kachel und Feld (terminal/43)', () => {
  it('nennt das Ende mit Code; eine Shell, die mit Code 0 endet, verschwindet aus der Gruppe', async () => {
    const wrapper = await tree()
    const shells = useShellsStore()
    shells.openNew()
    shells.openNew()
    shells.exited('1', { kind: 'exited', code: 1, beforeOutput: false, killed: false })
    shells.exited('2', { kind: 'exited', code: 0, beforeOutput: false, killed: false })
    await flushPromises()
    expect(rowOf(wrapper, 'sh:1').attributes('aria-label')).toContain('beendet (Code 1)')
    expect(wrapper.find('[data-key="sh:2"]').exists()).toBe(false)
  })
})
