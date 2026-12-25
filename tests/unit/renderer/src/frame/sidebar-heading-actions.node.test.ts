import { registeredArea } from '@tests/unit/renderer/src/frame/registered-area'
import { describe, expect, it, vi } from 'vitest'
import { de } from '@src/shared/i18n/de'
import {
  headingActions,
  type HeadingAction,
  type HeadingActionServices
} from '@src/renderer/src/frame/sidebar-heading-actions'

const services = (more: Partial<HeadingActionServices> = {}): HeadingActionServices => ({
  collapse: vi.fn(),
  addWorkspace: vi.fn(),
  newSessionDialog: vi.fn(),
  newFeature: vi.fn(),
  newWorkflow: vi.fn(),
  addWorkContext: vi.fn(),
  addInArea: vi.fn(),
  listSearch: undefined,
  canAddWorkspace: true,
  newSessionTitle: 'Neue Session … (Strg+Umschalt+N)',
  reviewing: false,
  ...more
})

const keys = (area: Parameters<typeof headingActions>[0]) => headingActions(area, services()).map(({ key }) => key)
const opener = {} as HTMLElement

describe('Kopfzeile der Seitenleiste: Aktionen je Bereich (app-rahmen/66)', () => {
  it.each([
    ['workspace', ['plus']],
    ['sessions', ['plus', 'filter', 'collapse']],
    ['features', ['plus']],
    ['inbox', []],
    ['workflows', ['plus']],
    ['explorer', ['collapse']],
    ['workContexts', ['plus']],
    [registeredArea('whiteboards').id, ['search', 'plus']],
    [registeredArea('studio').id, ['plus']],
    ['settings', []]
  ] as const)('„%s“ zeigt %j in dieser Reihenfolge', (area, expected) => {
    expect(keys(area)).toEqual(expected)
  })

  it('Features: in der Prüfansicht kein Plus', () => {
    expect(headingActions('features', services({ reviewing: true }))).toEqual([])
  })

  it('Workspace: das Plus öffnet den Dialog, gesperrt, solange kein Workspace angelegt werden kann', () => {
    const [plus] = headingActions('workspace', services())
    expect(plus).toMatchObject({
      label: de.workspace.add,
      title: de.workspace.addTitle,
      popup: 'dialog',
      disabled: false
    })
    expect(headingActions('workspace', services({ canAddWorkspace: false }))[0]).toMatchObject({ disabled: true })
  })

  it('Sessions: das Plus trägt den Titel mit Kürzel, ohne Popup und ohne Sperre', () => {
    const [plus, , collapse] = headingActions('sessions', services())
    expect(plus).toEqual({
      key: 'plus',
      icon: 'plus',
      label: de.sidebar.nav.newSessionWithOptions,
      title: 'Neue Session … (Strg+Umschalt+N)',
      run: expect.any(Function)
    })
    expect(collapse).toEqual({
      key: 'collapse',
      icon: 'collapseAll',
      label: de.sidebar.collapseAll,
      run: expect.any(Function)
    })
  })

  it('Whiteboards: die Lupe vor dem Plus schaltet die Suche der Liste, das Plus öffnet einen Dialog (whiteboards/08)', () => {
    const area = registeredArea('whiteboards').id
    // Bis die Liste geladen ist, tut die Lupe nichts.
    expect(headingActions(area, services())[0]).toMatchObject({ key: 'search', pressed: false })
    const listSearch = { open: true, toggle: vi.fn() }
    const [search, plus] = headingActions(area, services({ listSearch })) as [HeadingAction, HeadingAction]
    expect(search).toMatchObject({
      key: 'search',
      icon: 'search',
      label: 'Whiteboards und Gruppen suchen',
      pressed: true
    })
    search.run(opener)
    expect(listSearch.toggle).toHaveBeenCalledOnce()
    expect(plus).toMatchObject({ key: 'plus', label: 'Neues Whiteboard …', popup: 'dialog' })
  })

  it('Studio: das Plus öffnet ein Menü am Knopf', () => {
    expect(headingActions(registeredArea('studio').id, services())[0]).toMatchObject({
      label: 'Prototyp hinzufügen',
      popup: 'menu'
    })
  })

  it('Jeder Knopf ruft seinen Dienst; das Plus im Studio mit dem Knopf als Anker', () => {
    const s = services()
    const run = (area: Parameters<typeof headingActions>[0], index = 0) => {
      const slot = headingActions(area, s)[index]
      if (slot && 'run' in slot) slot.run(opener)
    }
    run('workspace')
    run('sessions')
    run('sessions', 2)
    run('features')
    run('workflows')
    run('explorer')
    run(registeredArea('studio').id)
    run('workContexts')
    expect(s.addWorkspace).toHaveBeenCalledOnce()
    expect(s.newSessionDialog).toHaveBeenCalledOnce()
    expect(s.collapse).toHaveBeenCalledTimes(2)
    expect(s.newFeature).toHaveBeenCalledOnce()
    expect(s.newWorkflow).toHaveBeenCalledOnce()
    // Das „+“ des Studios kommt aus seinen Daten (`add`, erweiterungen/36) und öffnet das Menü seiner Liste.
    expect(s.addInArea).toHaveBeenCalledWith(opener)
    expect(s.addWorkContext).toHaveBeenCalledOnce()
  })
})
