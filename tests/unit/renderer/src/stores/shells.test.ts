import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import type { Content } from '../../../../../src/renderer/src/shell/layout'
import { useSessionsStore } from '../../../../../src/renderer/src/stores/sessions'
import { useShellsStore } from '../../../../../src/renderer/src/stores/shells'
import { useViewStore } from '../../../../../src/renderer/src/stores/view'

const file = (path: string): Content => ({ kind: 'file', path })
const shell = (id: string): Content => ({ kind: 'shell', shell: id })

let view: ReturnType<typeof useViewStore>
let shells: ReturnType<typeof useShellsStore>
beforeEach(() => {
  setActivePinia(createPinia())
  view = useViewStore()
  shells = useShellsStore()
})

const contents = (): (Content | undefined)[] => view.panes.map(({ content }) => content)

describe('Shells des Fensters (terminal/42)', () => {
  it('„Neues Terminal“ ohne Anordnung: die Shell im Vollbild, mit der Tastatur', () => {
    shells.openNew()
    expect(shells.shells).toEqual([{ id: '1', state: 'open', connected: false }])
    expect(contents()).toEqual([shell('1')])
    expect(shells.paneOf('1')).toBe(view.activePane)
    expect(shells.hasKeys('1')).toBe(true)
  })

  it('mit Anordnung: ein neues Feld neben dem aktiven, das aktiv wird; das aktive bleibt (Entscheidung 22)', () => {
    view.dispatch({ type: 'show', content: file('a.md') })
    shells.openNew()
    expect(contents()).toEqual([file('a.md'), shell('1')])
    expect(view.activePane).toBe(shells.paneOf('1'))
    expect(shells.hasKeys('1')).toBe(true)
  })

  it('jede neue Shell bekommt eine neue Nummer und steht hinter den übrigen', () => {
    shells.openNew()
    shells.openNew()
    expect(shells.shells.map(({ id }) => id)).toEqual(['1', '2'])
    expect(contents()).toEqual([shell('1'), shell('2')])
    expect([...shells.ids]).toEqual(['1', '2'])
  })

  it('ein Klick auf die Kachel macht ihr Feld aktiv, statt ein zweites zu öffnen', () => {
    shells.openNew()
    view.dispatch({ type: 'split', edge: 'right', content: file('a.md') })
    expect(shells.hasKeys('1')).toBe(false)
    shells.show('1')
    expect(contents()).toEqual([shell('1'), file('a.md')])
    expect(shells.hasKeys('1')).toBe(true)
  })

  it('trägt „in der Anordnung“, auch solange die Anordnung hinter dem Raster wartet', () => {
    shells.openNew()
    expect(shells.inArrangement).toEqual(new Set(['1']))
    view.park()
    expect(shells.paneOf('1')).toBeUndefined()
    expect(shells.inArrangement).toEqual(new Set(['1']))
  })

  it('merkt sich Shell und Startordner, die Verbindung und das Ende', () => {
    shells.openNew()
    shells.opened('1', { ok: true, shell: 'pwsh', folder: 'C:\\arbeit\\projekt' })
    expect(shells.byId('1')).toEqual({
      id: '1',
      state: 'open',
      connected: false,
      shell: 'pwsh',
      folder: 'C:\\arbeit\\projekt'
    })
    shells.connected('1')
    expect(shells.byId('1')?.connected).toBe(true)
    shells.ended('1')
    expect(shells.byId('1')?.state).toBe('ended')
  })

  it('ohne Umgebung startet keine Shell: Sie gilt als beendet', () => {
    shells.openNew()
    shells.opened('1', { ok: false, reason: 'no-environment' })
    expect(shells.byId('1')).toMatchObject({ state: 'ended', connected: true })
  })
})

describe('Wohin Shells reichen (terminal/42, Entscheidung 12)', () => {
  const root = join(import.meta.dirname, '../../../../../src/renderer/src')
  const sources = (folder: string): string[] =>
    readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
      const path = join(folder, entry.name)
      if (entry.isDirectory()) return sources(path)
      return /\.(ts|vue)$/.test(entry.name) ? [path] : []
    })
  const readers = sources(root)
    .filter((path) => /from '(\.\.?\/)+(stores\/)?shells'/.test(readFileSync(path, 'utf8')))
    .map((path) => relative(root, path).replaceAll('\\', '/'))
    .sort()

  it('nur Raster, Felder, Karte und Verlauf lesen den Store der Shells: keine Zähler, Filter, Benachrichtigung, Kosten, kein Canvas und kein Session-Baum', () => {
    expect(readers).toEqual([
      'components/frame/EmptyPane.vue',
      'components/frame/EnvironmentView.vue',
      'components/frame/LayoutArea.vue',
      'components/sessions/NewSessionCard.vue',
      'components/terminal/ShellPane.vue',
      'components/terminal/ShellTerminal.vue',
      'components/terminal/ShellTile.vue',
      'composables/use-view-history.ts',
      'stores/terminals.ts'
    ])
  })

  it('der Store der Sessions kennt keine Shells: Eine Shell wird nie eine Session', () => {
    shells.openNew()
    const sessions = useSessionsStore()
    expect(sessions.sessions ?? []).toEqual([])
    expect(sessions.inRaster ?? []).toEqual([])
  })
})
