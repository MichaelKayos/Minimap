import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { fakeApi } from '../../../api-module'
import { contract } from '@src/shared/contract'
import { shell as shellContract } from '@src/shared/contract/shell'
import type { Content } from '@src/renderer/src/frame/layout'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useShellsStore } from '@src/renderer/src/stores/shells'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useEditingStore } from '@src/renderer/src/stores/editing'
import { tid } from '@tests/fakes/terminal-id'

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
  it('behält den eigenen Namen auch bei einem späteren Titel der Shell', () => {
    shells.openNew()
    shells.rename('1', '  Build  ')
    shells.opened('1', { ok: true, shell: 'zsh', folder: '/repo' })
    shells.retitled('1', 'vim')
    expect(shells.titleOf('1')).toBe('Build')
    expect(fakeApi().shell.rename).toHaveBeenCalledWith({ shellId: '1', name: 'Build' })
  })

  it('zeigt den eigenen Namen nach einem Neuladen', async () => {
    fakeApi().answer(shellContract.kept, () => [
      { shellId: '1', terminalId: tid(1), shell: 'zsh', folder: '/repo', ended: false, name: 'Build', title: 'vim' }
    ])
    await shells.restore()
    expect(shells.titleOf('1')).toBe('Build')
  })

  it('„Neues Terminal“ ohne Anordnung: die Shell im Vollbild, mit der Tastatur', () => {
    shells.openNew()
    expect(shells.shells).toEqual([{ id: '1', state: 'open', connected: false }])
    expect(contents()).toEqual([shell('1')])
    expect(shells.paneOf('1')).toBe(view.activePane)
    expect(shells.hasKeys('1')).toBe(true)
  })

  it('mit Anordnung: ein neues Feld neben dem aktiven, das aktiv wird; das aktive bleibt (Entscheidung 22)', () => {
    void view.navigate({ type: 'show', content: file('a.md') })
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

  it('ein Klick auf die Kachel zeigt die Shell allein und behält den Workspace', async () => {
    shells.openNew()
    void view.navigate({ type: 'split', edge: 'right', content: file('a.md') })
    expect(shells.hasKeys('1')).toBe(false)
    const workspace = view.arrangement
    await shells.show('1')
    expect(contents()).toEqual([shell('1')])
    expect(view.arrangement).toBe(workspace)
    expect(shells.hasKeys('1')).toBe(true)
  })

  it('trägt „in der Anordnung“, auch solange die Anordnung hinter dem Raster wartet', () => {
    shells.openNew()
    expect(shells.inArrangement).toEqual(new Set(['1']))
    void view.park()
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

  it.each([
    ['no-environment', 'ended', true],
    ['cancelled', 'open', false]
  ] as const)('zeigt nach %s den passenden Startzustand', (reason, state, connected) => {
    shells.openNew()
    shells.opened('1', { ok: false, reason })
    expect(shells.byId('1')).toMatchObject({ state, connected })
  })
})

describe('Menü und Explorer (terminal/46)', () => {
  it('„Neues Terminal“ im Menü öffnet eine Shell in der Wurzel', () => {
    shells.follow()
    fakeApi().emit('app.commandRequested', 'new-terminal')
    expect(shells.shells).toEqual([{ id: '1', state: 'open', connected: false }])
    expect(contents()).toEqual([shell('1')])
  })

  it('„Terminal hier öffnen“ merkt sich den Ordner für `shell.open`', () => {
    shells.follow()
    shells.follow()
    fakeApi().emit('explorer.terminalChosen', 'src/main')
    expect(shells.shells).toEqual([{ id: '1', state: 'open', connected: false, startIn: 'src/main' }])
  })
})

describe('Titel (terminal/47)', () => {
  it('ohne Sequenz „Terminal · Ordner“, gleiche Titel ab der zweiten mit Nummer, stabil über das Schließen', () => {
    shells.openNew()
    shells.openNew()
    shells.openNew('src')
    expect(shells.titleOf('1')).toBe('Terminal')
    shells.opened('1', { ok: true, shell: 'pwsh', folder: 'C:\\Projekte\\Minimap' })
    shells.opened('2', { ok: true, shell: 'pwsh', folder: 'C:\\Projekte\\Minimap' })
    expect([shells.titleOf('1'), shells.titleOf('2'), shells.titleOf('3')]).toEqual([
      'Terminal · Minimap',
      'Terminal · Minimap (2)',
      'Terminal · src'
    ])
    // Setzt die erste einen eigenen Titel, behält die zweite ihre Nummer; eine neue nimmt die kleinste freie.
    shells.retitled('1', 'npm run dev')
    expect([shells.titleOf('1'), shells.titleOf('2')]).toEqual(['npm run dev', 'Terminal · Minimap (2)'])
    shells.openNew()
    shells.opened('4', { ok: true, shell: 'pwsh', folder: 'C:\\Projekte\\Minimap' })
    expect(shells.titleOf('4')).toBe('Terminal · Minimap')
    shells.retitled('3', 'npm run dev')
    expect(shells.titleOf('3')).toBe('npm run dev (2)')
  })

  it('zählt nach dem gezeigten Titel: gleiche Ordnernamen und die Wurzel mit dem Namen der Umgebung', () => {
    useEnvironmentStore().environment = { name: 'src', path: 'C:\\Projekte\\src' }
    shells.openNew()
    shells.openNew('src')
    shells.openNew('lib/src')
    expect([shells.titleOf('1'), shells.titleOf('2'), shells.titleOf('3')]).toEqual([
      'Terminal · src',
      'Terminal · src (2)',
      'Terminal · src (3)'
    ])
  })

  it('ein leerer Titel oder der Pfad einer .exe fällt auf den Standard zurück', () => {
    shells.openNew('docs')
    shells.retitled('1', 'vim')
    expect(shells.titleOf('1')).toBe('vim')
    shells.retitled('1', 'C:\\WINDOWS\\system32\\cmd.exe')
    expect(shells.titleOf('1')).toBe('Terminal · docs')
    expect(shells.byId('1')?.title).toBeUndefined()
  })

  it('der Startordner relativ zur Umgebung', () => {
    useEnvironmentStore().environment = { name: 'Minimap', path: 'C:\\Projekte\\Minimap' }
    shells.openNew()
    shells.openNew('src/main')
    expect(shells.folderOf('1')).toBe('Minimap')
    expect(shells.folderOf('2')).toBe('Minimap/src/main')
  })
})

describe('Wohin Shells reichen (terminal/42, Entscheidung 12; welche Dateien sie lesen: tests/lint/reichweite-der-shells.test.ts)', () => {
  it('der Store der Sessions kennt keine Shells: Eine Shell wird nie eine Session', () => {
    shells.openNew()
    const sessions = useSessionsStore()
    expect(sessions.sessions ?? []).toEqual([])
    expect(sessions.inRaster ?? []).toEqual([])
  })
})

describe('Läuft in der Shell ein Programm? (terminal/49)', () => {
  it('fragt den Hauptprozess erst auf Anfrage und reicht die Antwort durch', async () => {
    const api = fakeApi()
    const asked: string[] = []
    api.answer(contract.shell.program, ({ shellId }) => {
      asked.push(shellId)
      return { running: true, command: 'npm run dev' }
    })
    shells.openNew()
    expect(asked).toEqual([])
    expect(await shells.program('1')).toEqual({ running: true, command: 'npm run dev' })
    expect(asked).toEqual(['1'])
  })

  it('eine beendete oder unbekannte Shell hat keines, ohne Frage', async () => {
    const api = fakeApi()
    const ask = vi.fn(() => ({ running: true as const }))
    api.answer(contract.shell.program, ask)
    shells.openNew()
    shells.ended('1')
    expect(await shells.program('1')).toEqual({ running: false })
    expect(await shells.program('9')).toEqual({ running: false })
    expect(ask).not.toHaveBeenCalled()
  })

  it('ohne Antwort gilt „läuft“: lieber einmal zu viel fragen', async () => {
    const api = fakeApi()
    api.answer(contract.shell.program, () => {
      throw new Error('Verbindung weg')
    })
    shells.openNew()
    expect(await shells.program('1')).toEqual({ running: true })
  })
})

describe('nach dem Neuladen des Fensters (terminal/48)', () => {
  const kept = [
    { shellId: '1', terminalId: tid(1), shell: 'pwsh', folder: 'D:\\nordlicht', ended: false },
    { shellId: '3', terminalId: tid(3), shell: 'pwsh', folder: 'D:\\nordlicht\\src', ended: true }
  ]

  it('stehen die Shells wieder da, in ihrer Reihenfolge, mit Zustand, Shell und Ordner', async () => {
    fakeApi().answer(shellContract.kept, () => kept)
    expect(await shells.restore()).toEqual(new Set(['1', '3']))
    expect(shells.shells).toEqual([
      { id: '1', state: 'open', connected: false, shell: 'pwsh', folder: 'D:\\nordlicht', fromReload: true },
      { id: '3', state: 'ended', connected: false, shell: 'pwsh', folder: 'D:\\nordlicht\\src', fromReload: true }
    ])
  })

  it('neue Shells einer neu geladenen Seite tragen ihren Vorsatz: keine Nummer kommt zweimal, auch ohne auf die alten zu warten', async () => {
    // Vor dem Neuladen gab es auch eine Shell „2“, die schon geschlossen ist.
    const navigation = vi.spyOn(performance, 'getEntriesByType').mockReturnValue([{ type: 'reload' } as never])
    setActivePinia(createPinia())
    view = useViewStore()
    shells = useShellsStore()
    navigation.mockRestore()
    let answer!: (value: typeof kept) => void
    fakeApi().answer(shellContract.kept, () => new Promise((resolve) => (answer = resolve)))
    void view.navigate({ type: 'show', content: file('a.md') })
    const restoring = shells.restore()
    shells.openNew('src')
    shells.openAt({ pane: view.activePane!, edge: 'left' })
    answer(kept)
    await restoring
    const ids = shells.shells.map(({ id }) => id)
    expect(ids.slice(0, 2)).toEqual(['1', '3'])
    expect(ids.slice(2)).toEqual([expect.stringMatching(/^[0-9a-z]+-1$/), expect.stringMatching(/^[0-9a-z]+-2$/)])
    expect(new Set(ids).size).toBe(4)
    expect(shells.byId(ids[2]!)?.startIn).toBe('src')
  })

  it('eine Shell, die diese Seite vor der Antwort schon öffnete, steht nur einmal da', async () => {
    let answer!: (value: typeof kept) => void
    fakeApi().answer(shellContract.kept, () => new Promise((resolve) => (answer = resolve)))
    const restoring = shells.restore()
    shells.openNew()
    // „1“ öffnete diese Seite eben selbst; der Hauptprozess nennt sie schon mit.
    answer(kept)
    expect(await restoring).toEqual(new Set(['3']))
    expect(shells.shells.map(({ id, fromReload }) => ({ id, fromReload }))).toEqual([
      { id: '3', fromReload: true },
      { id: '1', fromReload: undefined }
    ])
  })

  it('eine Shell aus „Terminal hier öffnen“ zeigt nach dem Neuladen wieder ihren Ordner (terminal/47)', async () => {
    useEnvironmentStore().environment = { name: 'Nordlicht', path: 'D:\\nordlicht' }
    fakeApi().answer(shellContract.kept, () => kept)
    await shells.restore()
    expect(shells.byId('3')?.startIn).toBe('src')
    expect(shells.folderOf('3')).toBe('Nordlicht/src')
    expect(shells.folderOf('1')).toBe('Nordlicht')
  })

  it('holt einmal je Seite; eine gescheiterte Abfrage belegt keinen leeren Shell-Bestand', async () => {
    fakeApi().answer(shellContract.kept, () => {
      throw new Error('weg')
    })
    expect(await shells.restore()).toBeUndefined()
    await shells.restore()
    expect(fakeApi().shell.kept).toHaveBeenCalledOnce()
    shells.openNew()
    expect(shells.shells.map(({ id }) => id)).toEqual(['1'])
  })
})

describe('Nummern gleicher Titel über das Neuladen (Entscheidung 19, terminal/47)', () => {
  const root = { name: 'Nordlicht', path: 'D:\\nordlicht' }
  const opened = { ok: true as const, shell: 'pwsh', folder: root.path }
  /** Vor dem Neuladen: drei Shells auf dieselbe Nummer, die erste schon geschlossen. */
  const survivors = (extra: { title?: string } = {}) => [
    { shellId: '2', terminalId: tid(2), shell: 'pwsh', folder: root.path, ended: false, number: 2, ...extra },
    { shellId: '3', terminalId: tid(3), shell: 'pwsh', folder: root.path, ended: false, number: 3, ...extra }
  ]

  beforeEach(() => {
    useEnvironmentStore().environment = root
  })

  it('meldet dem Hauptprozess jede neue Nummer einer Shell, die er kennt, auch die 1 nach einer höheren', async () => {
    shells.openNew()
    shells.openNew()
    expect(shells.titleOf('2')).toBe('Terminal · Nordlicht (2)')
    await nextTick()
    // Vor der Antwort auf `shell.open` kennt der Hauptprozess die Shell noch nicht.
    expect(fakeApi().shell.numbered).not.toHaveBeenCalled()
    shells.opened('1', opened)
    shells.opened('2', opened)
    await nextTick()
    expect(fakeApi().shell.numbered).toHaveBeenCalledExactlyOnceWith({ shellId: '2', number: 2 })
    shells.retitled('2', 'vim')
    await nextTick()
    expect(fakeApi().shell.numbered).toHaveBeenLastCalledWith({ shellId: '2', number: 1 })
    expect(fakeApi().shell.numbered).toHaveBeenCalledTimes(2)
  })

  it('ohne Titel: Die Nummern bleiben, die erste rückt nicht nach (2) und (3), nicht (1) und (2)', async () => {
    fakeApi().answer(shellContract.kept, () => survivors())
    await shells.restore()
    expect([shells.titleOf('2'), shells.titleOf('3')]).toEqual(['Terminal · Nordlicht (2)', 'Terminal · Nordlicht (3)'])
    // Eine neue nimmt die kleinste freie.
    shells.openNew()
    expect(shells.titleOf(shells.shells[2]!.id)).toBe('Terminal · Nordlicht')
    await nextTick()
    // Was der Hauptprozess schon weiß, meldet die neue Seite nicht noch einmal.
    expect(fakeApi().shell.numbered).not.toHaveBeenCalled()
  })

  it('mit Titel aus der Sequenz: Die Nummer gilt für ihn, auch wenn der Puffer ihn danach noch einmal setzt', async () => {
    fakeApi().answer(shellContract.kept, () => survivors({ title: '\u001bvim' }))
    await shells.restore()
    expect([shells.titleOf('2'), shells.titleOf('3')]).toEqual(['vim (2)', 'vim (3)'])
    shells.retitled('2', 'vim')
    shells.retitled('3', 'vim')
    expect([shells.titleOf('2'), shells.titleOf('3')]).toEqual(['vim (2)', 'vim (3)'])
  })

  it('eine Nummer, die eine Shell dieser Seite schon trägt, bekommt die alte nicht noch einmal', async () => {
    let answer!: (value: ReturnType<typeof survivors>) => void
    fakeApi().answer(shellContract.kept, () => new Promise((resolve) => (answer = resolve)))
    const restoring = shells.restore()
    shells.openNew()
    shells.openNew()
    expect(shells.titleOf(shells.shells[1]!.id)).toBe('Terminal · Nordlicht (2)')
    // Andere Nummern als die dieser Seite („1“, „2“), wie nach einem echten Neuladen mit Vorsatz.
    answer(survivors().map((kept) => ({ ...kept, shellId: `alt-${kept.shellId}` })))
    await restoring
    expect(shells.shells.map(({ id }) => shells.titleOf(id))).toEqual([
      'Terminal · Nordlicht (4)',
      'Terminal · Nordlicht (3)',
      'Terminal · Nordlicht',
      'Terminal · Nordlicht (2)'
    ])
  })
})

describe('Ende und Schließen (terminal/43)', () => {
  const exit = (code: number) => ({ kind: 'exited' as const, code, beforeOutput: false, killed: false })

  it('`exit` mit Code 0: Kachel und Feld gehen; ohne Teilung zeigt das Fenster wieder das Raster', () => {
    shells.openNew()
    shells.exited('1', exit(0))
    expect(shells.shells).toEqual([])
    expect(view.layout).toBeUndefined()
  })

  it('`exit` mit Code 0 in einer Teilung: nur ihr Feld schließt; aus der Anordnung hinter dem Raster fällt sie ebenso', () => {
    void view.navigate({ type: 'show', content: file('a.md') })
    shells.openNew()
    shells.openNew()
    shells.exited('1', exit(0))
    expect(contents()).toEqual([file('a.md'), shell('2')])
    void view.park()
    shells.exited('2', exit(0))
    expect(shells.shells).toEqual([])
    void view.unpark()
    expect(contents()).toEqual([file('a.md')])
  })

  it('ein anderer Code: Kachel und Feld bleiben, mit dem Ende für das Wort', () => {
    shells.openNew()
    shells.exited('1', exit(2))
    expect(shells.byId('1')).toMatchObject({ state: 'ended', end: { kind: 'code', code: 2 } })
    expect(contents()).toEqual([shell('1')])
  })

  it('eine offene Shell ohne laufendes Programm schließt ohne Rückfrage: Der Hauptprozess beendet sie, Kachel und Feld gehen', async () => {
    const api = fakeApi()
    api.answer(contract.shell.program, () => ({ running: false }))
    shells.openNew()
    // Der Kern hat ihr Terminal gemeldet (terminal/77): Geschlossen wird es über seine Kennung.
    shells.terminalOpened('1', tid(3))
    await shells.close('1')
    expect(useEditingStore().asking).toBeUndefined()
    expect(api.terminal.close).toHaveBeenCalledExactlyOnceWith({ terminalId: tid(3) })
    expect([api.shell.forget.mock.calls, shells.shells, view.layout]).toEqual([[], [], undefined])
  })

  it('läuft ein Programm, fragt sie mit seinem Namen; ohne Zustimmung bleibt sie', async () => {
    const api = fakeApi()
    api.answer(contract.shell.program, () => ({ running: true, command: 'npm run dev' }))
    shells.openNew()
    const closing = shells.close('1')
    const editing = useEditingStore()
    await vi.waitFor(() => expect(editing.asking).toBeDefined())
    expect(editing.asking).toMatchObject({
      message: '„npm run dev“ läuft noch. Schließen?',
      choices: [
        { id: 'close', label: 'Terminal schließen' },
        { id: 'cancel', label: 'Abbrechen' }
      ],
      cancelId: 'cancel',
      defaultId: 'cancel'
    })
    // Kein Erklärsatz (Entscheidung 20).
    expect(editing.asking?.detail).toBeUndefined()
    // Ein zweiter Klick fragt nicht noch einmal.
    await shells.close('1')
    editing.asking!.resolve('cancel')
    await closing
    expect([...api.shell.forget.mock.calls, ...api.terminal.close.mock.calls]).toEqual([])
    expect(shells.byId('1')?.state).toBe('open')
    expect(contents()).toEqual([shell('1')])
  })

  it('mit Zustimmung schließt sie; ohne bekannten Namen fragt sie ohne', async () => {
    const api = fakeApi()
    api.answer(contract.shell.program, () => ({ running: true }))
    shells.openNew()
    const closing = shells.close('1')
    const editing = useEditingStore()
    await vi.waitFor(() => expect(editing.asking).toBeDefined())
    expect(editing.asking?.message).toBe('Ein Programm läuft noch. Schließen?')
    editing.asking!.resolve('close')
    await closing
    // Noch ohne Kennung: über die Nummer, die auch ein ausstehendes Öffnen abbricht.
    expect(api.shell.forget).toHaveBeenCalledExactlyOnceWith({ shellId: '1' })
    expect(shells.shells).toEqual([])
  })

  it('„Schließen“ einer beendeten Shell fragt nie; der Hauptprozess vergisst sie, nach dem Neuladen kommt sie nicht wieder', async () => {
    const api = fakeApi()
    const ask = vi.fn(() => ({ running: true as const }))
    api.answer(contract.shell.program, ask)
    shells.openNew()
    shells.exited('1', exit(1))
    await shells.close('1')
    expect(ask).not.toHaveBeenCalled()
    expect(api.shell.forget).toHaveBeenCalledExactlyOnceWith({ shellId: '1' })
    expect(shells.shells).toEqual([])
  })

  it('„Terminal schließen“ entfernt das Shell-Feld und lässt das Nachbarfeld stehen', async () => {
    const api = fakeApi()
    api.answer(contract.shell.program, () => ({ running: false }))
    void view.navigate({ type: 'show', content: file('a.md') })
    shells.openNew()
    await shells.close('1')
    expect(shells.shells).toEqual([])
    expect(contents()).toEqual([file('a.md')])
    expect(api.shell.forget).toHaveBeenCalledOnce()
  })

  it('„Neu öffnen“: eine neue Shell im selben Ordner an derselben Stelle im Raster und im selben Feld; die alte vergisst der Hauptprozess', () => {
    const api = fakeApi()
    void view.navigate({ type: 'show', content: file('a.md') })
    shells.openNew('src')
    shells.openNew()
    const pane = shells.paneOf('1')
    shells.exited('1', exit(1))
    view.activate(view.panes[0]!.id)
    shells.reopen('1')
    expect(api.shell.forget).toHaveBeenCalledExactlyOnceWith({ shellId: '1' })
    expect(shells.shells.map(({ id, state, startIn }) => ({ id, state, startIn }))).toEqual([
      { id: '3', state: 'open', startIn: 'src' },
      { id: '2', state: 'open', startIn: undefined }
    ])
    expect(contents()).toEqual([file('a.md'), shell('3'), shell('2')])
    expect(shells.paneOf('3')).toBe(pane)
    expect(view.activePane).toBe(pane)
  })

  it('„Neu öffnen“ in der Anordnung hinter dem Raster ersetzt die Shell dort; eine offene öffnet nicht neu', () => {
    fakeApi()
    shells.openNew()
    void view.park()
    shells.reopen('1')
    expect(shells.shells.map(({ id }) => id)).toEqual(['1'])
    shells.exited('1', exit(1))
    shells.reopen('1')
    expect(shells.shells.map(({ id }) => id)).toEqual(['2'])
    expect(shells.inArrangement).toEqual(new Set(['2']))
  })
})
