import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { mountWithApp } from '../../../../mount'
import type { Session } from '../../../../../../src/shared/session'
import { useSessionsStore } from '../../../../../../src/renderer/src/stores/sessions'
import { useShellsStore } from '../../../../../../src/renderer/src/stores/shells'
import { useViewStore } from '../../../../../../src/renderer/src/stores/view'
import SessionTree from '../../../../../../src/renderer/src/components/sessions/SessionTree.vue'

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
  const { wrapper } = mountWithApp(SessionTree, { attach: true })
  mounted = wrapper
  useSessionsStore().sessions = sessions
  await flushPromises()
  return wrapper
}

/** Zwei Shells: die erste in ihrem Feld, die zweite in `src` beendet und zurück im Raster. */
async function twoShells() {
  const shells = useShellsStore()
  const view = useViewStore()
  shells.openNew()
  shells.openNew('src')
  shells.opened('1', { ok: true, shell: 'pwsh', folder: 'C:\\Projekte\\Minimap' })
  shells.opened('2', { ok: true, shell: 'pwsh', folder: 'C:\\Projekte\\Minimap\\src' })
  shells.ended('2')
  view.dispatch({ type: 'close', pane: shells.paneOf('2')! })
  await flushPromises()
  return { shells, view }
}

const rowOf = (wrapper: VueWrapper, key: string) => wrapper.get(`[data-key="${key}"]`)

describe('SessionTree: Gruppe „Terminals“ (terminal/45)', () => {
  it('ohne Shells gibt es die Gruppe nicht', async () => {
    const wrapper = await tree()
    expect(wrapper.find('[data-key="f:terminals"]').exists()).toBe(false)
  })

  it('zeigt die Shells unter „Terminals“ ganz unten, mit Titel, Zustand als Wort und „im Feld“', async () => {
    const wrapper = await tree()
    await twoShells()
    const keys = wrapper.findAll('[role="treeitem"]').map((row) => row.attributes('data-key'))
    expect(keys).toEqual(['f:loose', 's:a', 'f:terminals', 'sh:1', 'sh:2'])
    expect(rowOf(wrapper, 'f:terminals').text()).toBe('Terminals')

    const first = rowOf(wrapper, 'sh:1')
    expect(first.attributes('aria-label')).toBe('Terminal · Minimap, Terminal, offen, im Feld')
    expect(first.attributes('title')).toBe('Terminal · Minimap · offen')
    expect(first.attributes('aria-disabled')).toBe('true')
    expect(first.attributes('aria-current')).toBe('true')
    expect(first.classes()).toContain('in-field')
    expect(first.find('.dot').exists()).toBe(false)
    expect(first.find('svg').exists()).toBe(true)

    const second = rowOf(wrapper, 'sh:2')
    expect(second.attributes('aria-label')).toBe('Terminal · src, Terminal, beendet')
    expect(second.attributes('title')).toBe('Terminal · src · beendet')
    expect(second.classes()).toContain('shell-ended')
    expect(second.attributes('aria-disabled')).toBeUndefined()
  })

  it('ein Klick öffnet die Shell wie ihre Kachel: in einem neuen Feld neben dem aktiven', async () => {
    const wrapper = await tree()
    const { shells, view } = await twoShells()
    await rowOf(wrapper, 'sh:2').trigger('click')
    expect(shells.paneOf('2')).toBe(view.activePane)
    expect(view.panes).toHaveLength(2)
  })

  it('steht die Shell schon in einem Feld, wird es aktiv', async () => {
    const wrapper = await tree()
    const { shells, view } = await twoShells()
    view.dispatch({ type: 'split', edge: 'right', content: { kind: 'file', path: 'a.md' } })
    expect(shells.hasKeys('1')).toBe(false)
    await rowOf(wrapper, 'sh:1').trigger('click')
    expect(shells.hasKeys('1')).toBe(true)
    expect(view.panes).toHaveLength(2)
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

  it('die Suche findet Shells nach Titel; Enter im Suchfeld öffnet die erste', async () => {
    const wrapper = await tree()
    const { shells } = await twoShells()
    const search = wrapper.get('input[type="search"]')
    await search.setValue('src')
    const keys = wrapper.findAll('[role="treeitem"]').map((row) => row.attributes('data-key'))
    expect(keys).toEqual(['f:terminals', 'sh:2'])
    await search.trigger('keydown', { key: 'Enter' })
    expect(shells.hasKeys('2')).toBe(true)
  })

  it('Rechtsklick auf eine Shell zeigt kein Menü', async () => {
    const wrapper = await tree()
    await twoShells()
    await rowOf(wrapper, 'sh:2').trigger('contextmenu')
    expect(wrapper.find('[role="menu"]').exists()).toBe(false)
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
    expect(rowOf(wrapper, 'sh:1').attributes('title')).toBe('Terminal · beendet (Code 1)')
    expect(wrapper.find('[data-key="sh:2"]').exists()).toBe(false)
  })
})
