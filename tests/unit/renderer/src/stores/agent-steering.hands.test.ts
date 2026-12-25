/**
 * Wann der Nutzer die Hände frei hat und ein Agent darum wechseln darf (agenten-zugriff/10, E5), und was einen Klick
 * oder Anschlag schützt, der bei einem Wechsel schon unterwegs war. In einem ruhigen Fenster wechselt die Ansicht.
 */
import { flushPromises } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { effectScope } from 'vue'
import { session } from '@tests/unit/builders'
import { sid } from '@tests/fakes/session-id'
import { useOverlay } from '@src/renderer/src/composables/use-overlay'
import { single } from '@src/renderer/src/frame/layout'
import { useDragStore } from '@src/renderer/src/stores/drag'
import { useEditingStore } from '@src/renderer/src/stores/editing'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useTerminalsStore } from '@src/renderer/src/stores/terminals'
import { useViewHistoryStore } from '@src/renderer/src/stores/view-history'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'
import { useViewTabsStore } from '@src/renderer/src/stores/view-tabs'
import { grantOf } from '../components/agent-access/access-builders'
import { board, clicked, point, start, useSteeredWindow, wait } from './agent-steering.testutil'

useSteeredWindow()

const allow = () => document.querySelector('#erlauben')!
const move = (x: number) =>
  window.dispatchEvent(new MouseEvent('pointermove', { screenX: x, screenY: 5, bubbles: true }))

describe('beschäftigt', () => {
  it.each([
    ['ein Druck', () => point(document.body)],
    ['eine Bewegung des Zeigers', () => move(4)],
    ['das Mausrad', () => window.dispatchEvent(new Event('wheel'))],
    ['eine Taste', () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'j' }))]
  ])('%s eben: Vorschlag; nach zwei Sekunden Ruhe wechselt die Ansicht', async (_name, act) => {
    const { steer, view } = await start()
    act()
    expect(await steer(board('alpha'), { rest: 1_500 })).toBe('suggested')
    expect(view.page).toBeUndefined()
    expect(await steer(board('alpha'), { rest: 600 })).toBe('shown')
  })

  it('eine Taste außerhalb eines Feldes, 100 ms bevor der Agent wechseln will: Vorschlag', async () => {
    const { steer, view, card } = await start()
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'j', bubbles: true }))
    expect(await steer(board('alpha'), { rest: 100 })).toBe('suggested')
    expect(view.page).toBeUndefined()
    expect(card().exists()).toBe(true)
  })

  it('eine Bewegung ohne Bewegung, wie Chromium sie nach einem Umbau meldet, zählt nicht', async () => {
    const { steer } = await start()
    move(4)
    wait(5_000)
    move(4)
    expect(await steer(board('alpha'), { rest: 0 })).toBe('shown')
  })

  it('solange die Maustaste unten ist, auch ohne Bewegung', async () => {
    const { steer } = await start()
    point(document.body, 'pointerdown')
    expect(await steer(board('alpha'))).toBe('suggested')
    point(document.body, 'pointerup')
    expect(await steer(board('alpha'))).toBe('shown')
  })

  it('ein Feld mit dem Cursor auch in einem Fenster ohne Fokus, und ein Rahmen', async () => {
    const { steer, focus } = await start()
    focus('feld')
    expect(await steer(board('alpha'), { focused: false })).toBe('suggested')
    focus('rahmen')
    expect(await steer(board('alpha'))).toBe('suggested')
  })

  it('der Gast des Studios hat die Tastatur: Das Fenster hat den Fokus, die Seite nicht', async () => {
    const { steer } = await start()
    vi.spyOn(document, 'hasFocus').mockReturnValue(false)
    expect(await steer(board('alpha'))).toBe('suggested')
    expect(await steer(board('alpha'), { focused: false })).toBe('shown')
  })

  it('das Terminal hat die Tastatur', async () => {
    const { steer } = await start()
    const terminal = document.createElement('div')
    terminal.innerHTML = '<div class="xterm"><textarea class="xterm-helper-textarea"></textarea></div>'
    document.body.append(terminal)
    terminal.querySelector('textarea')!.focus()
    expect(await steer(board('alpha'))).toBe('suggested')
    terminal.remove()
  })

  it('ein offener Dialog, ein Ziehen und die Einstellungen', async () => {
    const { steer, view } = await start()
    const dialog = effectScope()
    dialog.run(() => useOverlay('dialog'))
    expect(await steer(board('alpha'))).toBe('suggested')
    dialog.stop()
    useDragStore().dragging = 'file'
    expect(await steer(board('alpha'))).toBe('suggested')
    useDragStore().dragging = undefined
    await view.navigate({ type: 'page', kind: 'settings' })
    expect(await steer(board('alpha'))).toBe('suggested')
    expect(view.page).toBe('settings')
  })

  it('ohne Zutun des Nutzers liegt zwischen zwei Wechseln ein Abstand; tat er etwas, zählt nur seine Ruhe', async () => {
    const { steer } = await start()
    expect(await steer(board('alpha'))).toBe('shown')
    expect(await steer(board('beta'), { rest: 3_000 })).toBe('suggested')
    point(document.body)
    expect(await steer(board('beta'), { rest: 2_100 })).toBe('shown')
    expect(await steer(board('alpha'), { rest: 5_100 })).toBe('shown')
  })
})

describe('was mehr täte als zeigen', () => {
  it('ein loser Tab mit Ungespeichertem hinter einem Workspace-Tab: Vorschlag, keine Rückfrage, nichts gespeichert', async () => {
    const { steer, view, api } = await start()
    await useViewOpenStore().showAlone({ kind: 'file', path: 'offen.md' })
    const save = vi.fn(async () => true)
    useEditingStore().register(view.activePane!, {
      ...{ path: 'offen.md', name: 'offen.md', save, autoSave: save },
      ...{ isDirty: () => true, canAutoSave: () => true, snapshot: () => undefined }
    })
    await view.switchWorkspace(single('p90', { kind: 'file', path: 'b.md' }), { workspaceId: 'w' })
    expect(useViewTabsStore().tabs.list).toHaveLength(2)
    expect(view.activeFile).toBe('b.md')
    const front = (kind: string) =>
      view.navigate({ type: 'front-tab', tab: useViewTabsStore().tabs.list.find((tab) => tab.kind === kind)!.id })
    const before = view.view
    expect(await steer(board('alpha'))).toBe('suggested')
    expect(view.view).toBe(before)
    expect(useEditingStore().asking).toBeUndefined()
    expect(save).not.toHaveBeenCalled()
    expect(api.app.focusWindow).not.toHaveBeenCalled()
    // Auch „Zurück“ im losen Tab fragte: Es bleibt beim Vorschlag, und der Verlauf steht, wie er stand.
    await front('loose')
    expect(await steer({ kind: 'back' })).toBe('suggested')
    expect(view.activeFile).toBe('offen.md')
    expect(useViewHistoryStore().hasForward).toBe(false)
    expect(useEditingStore().asking).toBeUndefined()
    await front('workspace')
    // Eine Datei kommt neben das Feld im Workspace-Tab: Der lose Tab bleibt, also fragt nichts.
    expect(await steer({ kind: 'file', file: 'c.md' })).toBe('shown')
  })

  it('ein Terminal, das hier nicht mehr hängt, hängt sich über „Zurück“ nicht von selbst an', async () => {
    const { steer, view, api } = await start()
    const terminals = useTerminalsStore()
    useSessionsStore().sessions = [session({ id: 's-1', location: 'app' })]
    await useViewOpenStore().showAlone({ kind: 'session', id: sid('s-1'), reading: false })
    terminals.fail(sid('s-1'))
    await view.navigate({ type: 'costs' })
    expect(terminals.openIds).toEqual([])
    vi.mocked(api.terminal.attach).mockClear()
    expect(await steer({ kind: 'back' })).toBe('suggested')
    expect(view.page).toBe('costs')
    expect(terminals.openIds).toEqual([])
    expect(api.terminal.attach).not.toHaveBeenCalled()
  })

  it('ein gemerkter Tab dahinter mit einem Terminal, das hier nicht hängt, kommt nicht von selbst nach vorn', async () => {
    const { steer, view, api } = await start()
    const root = {
      kind: 'split' as const,
      direction: 'row' as const,
      children: [
        { kind: 'pane' as const, content: { kind: 'file' as const, path: 'b.md' } },
        { kind: 'pane' as const, content: { kind: 'session' as const, id: sid('s-1'), reading: false } }
      ],
      shares: [0.5, 0.5]
    }
    await view.navigate({ type: 'costs' })
    view.offerRemembered(
      { version: 2, tabs: [{ kind: 'workspace', layout: { root, active: 0 } }], front: 0 },
      { resolve: (content) => content, saved: () => undefined }
    )
    expect(useViewTabsStore().sessionsInPanes).toContain(sid('s-1'))
    expect(await steer({ kind: 'file', file: 'b.md' })).toBe('suggested')
    expect(view.page).toBe('costs')
    expect(useTerminalsStore().openIds).toEqual([])
    expect(api.terminal.attach).not.toHaveBeenCalled()
  })

  it('eine Session, die hier hängt, kommt nach vorn, und sonst geschieht nichts', async () => {
    const { steer, view, api } = await start()
    useSessionsStore().sessions = [session({ id: 's-1', location: 'background' })]
    useTerminalsStore().syncWithSessions(useSessionsStore().sessions!)
    await flushPromises()
    const calls = () =>
      Object.entries(api).flatMap(([section, functions]) =>
        Object.entries(functions as object).flatMap(([name, one]) =>
          vi.isMockFunction(one) ? Array(one.mock.calls.length).fill(`${section}.${name}`) : []
        )
      )
    const before = calls()
    expect(await steer({ kind: 'session', session: sid('s-1') })).toBe('shown')
    expect(view.activeTerminal).toBe(sid('s-1'))
    const added = calls().slice()
    for (const name of before) added.splice(added.indexOf(name), 1)
    expect(added).toEqual(['view.steered'])
  })

  it('was das Fenster zu spät bekommt, fällt weg', async () => {
    const { steer, view, card, api } = await start()
    expect(await steer(board('alpha'), { left: -1 })).toBeUndefined()
    expect(api.view.steered).not.toHaveBeenCalled()
    expect(view.page).toBeUndefined()
    expect(card().exists()).toBe(false)
  })
})

describe('gleich nach einem Wechsel', () => {
  it('trifft ein Klick, der unterwegs war, nichts im Hauptbereich, auch wenn er später endet', async () => {
    const { steer } = await start()
    await steer(board('alpha'))
    wait(200)
    point(allow(), 'pointerdown', 'mousedown')
    wait(1_000)
    point(allow(), 'pointerup', 'mouseup', 'click')
    expect(clicked).not.toHaveBeenCalled()
    point(allow())
    expect(clicked).toHaveBeenCalledOnce()
  })

  it('nach der Geste gilt ein Druck mit der Tastatur wieder', async () => {
    const { steer } = await start()
    await steer(board('alpha'))
    point(allow())
    expect(clicked).not.toHaveBeenCalled()
    await new Promise((resolve) => setTimeout(resolve, 5))
    allow().dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 0 }))
    expect(clicked).toHaveBeenCalledOnce()
  })

  it('außerhalb des Hauptbereichs und nach dem eigenen Wechsel des Nutzers gilt jeder Klick', async () => {
    const { steer, view, wrapper } = await start()
    await view.navigate({ type: 'costs' })
    point(allow())
    expect(clicked).toHaveBeenCalledOnce()
    await steer(board('alpha'))
    const outside = vi.fn()
    wrapper.get('#knopf').element.addEventListener('click', outside)
    point(wrapper.get('#knopf').element)
    expect(outside).toHaveBeenCalledOnce()
  })

  it('nimmt kein Feld von selbst die Tastatur, auch Sekunden später nicht, bis der Nutzer etwas tut', async () => {
    const { steer, focus, wrapper } = await start()
    await steer(board('alpha'))
    focus('feld')
    expect(document.activeElement?.id).not.toBe('feld')
    wait(2_000)
    focus('rahmen')
    expect(document.activeElement?.id).not.toBe('rahmen')
    point(wrapper.get('#knopf').element, 'pointerdown')
    focus('feld')
    expect(document.activeElement?.id).toBe('feld')
  })

  it('der Anschlag, der unterwegs war, öffnet kein Feld; ein späterer schon', async () => {
    const { steer, focus } = await start()
    const press = () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' }))
    await steer(board('alpha'))
    wait(100)
    press()
    focus('feld')
    expect(document.activeElement?.id).not.toBe('feld')
    wait(600)
    press()
    focus('feld')
    expect(document.activeElement?.id).toBe('feld')
  })
})

describe('„Öffnen“', () => {
  const openButton = () => document.querySelector('[data-access-suggestion] button:last-child')!

  it('gilt dem Ziel, das beim Drücken dastand, auch wenn vor dem Loslassen ein neues kommt', async () => {
    const { steer, focus, view, card } = await start()
    focus('feld')
    await steer(board('alpha'))
    wait(1_000)
    point(openButton(), 'pointerdown')
    await steer(board('beta'), { rest: 50 })
    expect(card().text()).toContain('Beta')
    point(openButton(), 'pointerup', 'click')
    await flushPromises()
    expect(view.view).toMatchObject({ feature: 'alpha' })
  })

  it('nimmt gleich nach einem Austausch nichts an, danach das neue Ziel', async () => {
    const { steer, focus, view, card } = await start()
    focus('feld')
    await steer(board('alpha'))
    await steer(board('beta'))
    wait(300)
    point(openButton())
    await flushPromises()
    expect(view.page).toBeUndefined()
    expect(card().exists()).toBe(true)
    wait(400)
    point(openButton())
    await flushPromises()
    expect(view.view).toMatchObject({ feature: 'beta' })
  })

  it('nimmt einen Klick auch an, während der Agent dasselbe immer wieder will', async () => {
    const { steer, focus, view } = await start()
    focus('feld')
    for (let turn = 0; turn < 4; turn++) await steer(board('alpha'), { rest: 300 })
    point(openButton())
    await flushPromises()
    expect(view.view).toMatchObject({ feature: 'alpha' })
  })

  it('öffnet nichts mehr, wenn der Aufrufer zwischen Drücken und Loslassen nicht mehr steuern darf', async () => {
    const { steer, focus, view, setAccess } = await start()
    focus('feld')
    await steer(board('alpha'))
    wait(1_000)
    const button = openButton()
    point(button, 'pointerdown')
    await setAccess({ grants: [grantOf({ level: 'see' })], requests: [] })
    point(button, 'pointerup', 'click')
    await flushPromises()
    expect(view.page).toBeUndefined()
  })
})
