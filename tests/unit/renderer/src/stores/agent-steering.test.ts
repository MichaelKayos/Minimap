/**
 * Was das Fenster aus einer Aktion des Steuerns macht (agenten-zugriff/10, E5): Hat der Nutzer die Hände frei, wechselt
 * die Ansicht mit einem Schritt im Verlauf; sonst ein leiser Vorschlag. Nie tippt, sendet, hängt an, setzt fort oder
 * erteilt etwas. Wann er die Hände frei hat, steht in `agent-steering.hands.test.ts`.
 */
import { flushPromises } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { session, snapshot, feature } from '@tests/unit/builders'
import { sid } from '@tests/fakes/session-id'
import type { SteerAction } from '@src/shared/agent-api/steering'
import { useAgentMarksStore } from '@src/renderer/src/stores/agent-marks'
import { useLeaveGuardsStore } from '@src/renderer/src/stores/leave-guards'
import { useNoticesStore } from '@src/renderer/src/stores/notices'
import { useOverlaysStore } from '@src/renderer/src/stores/overlays'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useTerminalsStore } from '@src/renderer/src/stores/terminals'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { grantOf, requestOf } from '../components/agent-access/access-builders'
import { board, PATH, start, useSteeredWindow, wait } from './agent-steering.testutil'

useSteeredWindow()

describe('die Markierung', () => {
  it('sagt, ob die Stelle im Bild steht, und wechselt keine Ansicht', async () => {
    const { steer, view } = await start()
    const before = view.view
    const mark = vi.spyOn(useAgentMarksStore(), 'mark').mockResolvedValueOnce(true).mockResolvedValueOnce(false)
    expect(await steer({ kind: 'highlight', ticket: PATH })).toBe('shown')
    expect(mark).toHaveBeenLastCalledWith({ ticket: PATH })
    expect(await steer({ kind: 'highlight', file: 'src/a.ts', line: 3 })).toBe('not-visible')
    expect(mark).toHaveBeenLastCalledWith({ file: 'src/a.ts', line: 3 })
    expect(view.view).toEqual(before)
  })

  it('markiert nichts, was es nicht gibt oder was ein Overlay verdeckt', async () => {
    const { steer } = await start()
    const mark = vi.spyOn(useAgentMarksStore(), 'mark')
    expect(await steer({ kind: 'highlight', ticket: 'fehlt.md' })).toBe('not-found')
    expect(await steer({ kind: 'highlight', session: sid('fehlt') })).toBe('not-found')
    useOverlaysStore().open('menu')
    expect(await steer({ kind: 'highlight', ticket: PATH })).toBe('not-visible')
    expect(mark).not.toHaveBeenCalled()
  })
})

describe('der Wechsel', () => {
  it('öffnet das Board mit einem Schritt im Verlauf; der Nutzer geht zurück', async () => {
    const { steer, view, history, card } = await start()
    const before = view.view
    expect(await steer(board('alpha'))).toBe('shown')
    expect(view.view).toMatchObject({ kind: 'board', feature: 'alpha' })
    expect(card().exists()).toBe(false)
    await history.back()
    expect(view.view).toEqual(before)
  })

  it('ein Knopf im Fokus hält nichts auf, ein Fenster ohne Fokus auch nicht', async () => {
    const { steer, focus, view } = await start()
    focus('knopf')
    expect(await steer(board('alpha'))).toBe('shown')
    expect(await steer(board('beta'), { focused: false })).toBe('shown')
    expect(view.view).toMatchObject({ feature: 'beta' })
  })

  it('Ticket, Seite und Zurück gehen dieselben Wege; was es nicht gibt, ist not-found', async () => {
    const { steer, view } = await start()
    expect(await steer({ kind: 'back' })).toBe('no-previous-view')
    expect(await steer({ kind: 'ticket', ticket: PATH })).toBe('shown')
    expect(useWorkflowStateStore().ticketPath).toBe(PATH)
    expect(await steer({ kind: 'view', view: 'archive' })).toBe('shown')
    expect(view.page).toBe('archive')
    expect(await steer({ kind: 'back' })).toBe('shown')
    expect(view.page).toBe('board')
    for (const action of [
      board('fehlt'),
      { kind: 'ticket', ticket: 'fehlt.md' },
      { kind: 'session', session: sid('fehlt') },
      { kind: 'view', view: 'page', page: 'settings' },
      { kind: 'view', view: 'page', page: 'fehlt' }
    ] satisfies SteerAction[])
      expect(await steer(action), JSON.stringify(action)).toBe('not-found')
    expect(view.page).toBe('board')
  })

  it('zurück zu den Einstellungen führt kein Aufrufer', async () => {
    const { steer, view } = await start()
    await view.navigate({ type: 'page', kind: 'settings' })
    await view.navigate({ type: 'page', kind: 'archive' })
    expect(await steer({ kind: 'back' })).toBe('no-previous-view')
    expect(view.page).toBe('archive')
  })

  it('auch nicht, wenn die Ansicht dazwischen inzwischen fehlt und Zurück sie überspringt', async () => {
    const { steer, view } = await start()
    await view.navigate({ type: 'page', kind: 'settings' })
    await view.navigate({ type: 'board', feature: 'beta' })
    await view.navigate({ type: 'page', kind: 'archive' })
    useWorkflowStateStore().snapshot = snapshot({ features: [feature({ id: 'alpha' })] })
    await flushPromises()
    expect(await steer({ kind: 'back' })).toBe('no-previous-view')
    expect(view.page).toBe('archive')
  })

  it('ruft im Hauptprozess nichts auf, was etwas ändert', async () => {
    const { steer, api } = await start()
    const calls = () =>
      Object.entries(api).flatMap(([section, functions]) =>
        Object.entries(functions as object).flatMap(([name, one]) =>
          vi.isMockFunction(one) && one.mock.calls.length ? [`${section}.${name}`] : []
        )
      )
    const before = calls()
    await steer(board('alpha'))
    await steer({ kind: 'ticket', ticket: PATH })
    await steer({ kind: 'file', file: 'a.md', line: 3 })
    await steer({ kind: 'back' })
    const added = calls().filter((name) => !before.includes(name))
    expect(added.filter((name) => /^(terminal|native|agentAccess|interactions|sessions)\./.test(name))).toEqual([])
  })
})

describe('der Vorschlag (E5)', () => {
  it('steht da, wenn der Fokus in einem Feld liegt; „Öffnen“ geht denselben Weg', async () => {
    const { steer, focus, view, card, history } = await start()
    focus('feld')
    const before = view.view
    expect(await steer(board('alpha'))).toBe('suggested')
    expect(view.view).toEqual(before)
    expect(card().attributes('role')).toBe('status')
    expect(card().text()).toContain('Codex möchte öffnen: Board · Alpha')
    expect(document.activeElement?.id).toBe('feld')
    wait(1_000)
    await card().get('button:last-child').trigger('click')
    await flushPromises()
    expect(view.view).toMatchObject({ kind: 'board', feature: 'alpha' })
    expect(history.hasBack).toBe(true)
    expect(card().exists()).toBe(false)
  })

  it('der neueste ersetzt den älteren; „Verwerfen“ nimmt ihn weg und ändert nichts', async () => {
    const { steer, focus, view, wrapper, card } = await start()
    focus('feld')
    await steer(board('alpha'))
    await steer({ kind: 'ticket', ticket: PATH })
    expect(wrapper.findAll('[data-access-suggestion]')).toHaveLength(1)
    expect(card().text()).toContain('Ticket · Erstes')
    const before = view.view
    await card().get('button').trigger('click')
    expect(card().exists()).toBe(false)
    expect(view.view).toEqual(before)
  })

  it('geht, wenn danach etwas anderes direkt aufgeht', async () => {
    const { steer, focus, card } = await start()
    focus('feld')
    await steer(board('alpha'))
    focus('knopf')
    expect(await steer(board('beta'))).toBe('shown')
    expect(card().exists()).toBe(false)
  })

  it('geht, wenn der Nutzer selbst dorthin geht, das Ziel verschwindet oder „Zurück“ überholt ist', async () => {
    const { steer, focus, view, card } = await start()
    focus('feld')
    await steer(board('alpha'))
    await view.navigate({ type: 'board', feature: 'alpha' })
    await flushPromises()
    expect(card().exists()).toBe(false)
    focus('feld')
    await steer(board('beta'))
    const state = useWorkflowStateStore()
    state.snapshot = snapshot({ features: [feature({ id: 'alpha', title: 'Alpha' })] })
    await flushPromises()
    expect(card().exists()).toBe(false)
    expect(await steer({ kind: 'back' })).toBe('suggested')
    await view.navigate({ type: 'page', kind: 'archive' })
    await flushPromises()
    expect(card().exists()).toBe(false)
  })

  it('geht, wenn der Aufrufer nicht mehr steuern darf', async () => {
    const { steer, focus, card, setAccess } = await start()
    focus('feld')
    await steer(board('alpha'))
    expect(card().exists()).toBe(true)
    await setAccess({ grants: [], requests: [] })
    expect(card().exists()).toBe(false)
  })

  it('statt des Wechsels, wenn eine Seite nach Ungespeichertem fragen könnte', async () => {
    const { steer, view } = await start()
    let draft = true
    const guard = vi.fn(async () => false)
    useLeaveGuardsStore().guardPage(
      (next) => (draft && next.kind !== 'grid' ? guard() : undefined),
      () => draft
    )
    const before = view.view
    expect(await steer(board('alpha'))).toBe('suggested')
    expect(view.view).toEqual(before)
    expect(guard).not.toHaveBeenCalled()
    // Ein Wächter ohne Entwurf, wie der des Studios, hält nichts auf.
    draft = false
    expect(await steer(board('alpha'))).toBe('shown')
  })

  it('eine Session, die hier nicht läuft, hängt niemand ohne den Nutzer an', async () => {
    const { steer, api, card } = await start()
    useSessionsStore().sessions = [session({ id: 's-1', title: 'Umbau' })]
    await flushPromises()
    expect(await steer({ kind: 'session', session: sid('s-1') })).toBe('suggested')
    expect(card().text()).toContain('Session · Umbau')
    expect(useTerminalsStore().openIds).toEqual([])
    expect(api.terminal.attach).not.toHaveBeenCalled()
  })
})

describe('mehr Zugriff', () => {
  it('ein Klick, der dem Vorschlag galt, erteilt nichts, wenn die Karte an seine Stelle rückt', async () => {
    const { steer, focus, card, wrapper, grant, setAccess } = await start()
    focus('feld')
    await steer(board('alpha'))
    expect(card().exists()).toBe(true)
    await setAccess({ grants: [grantOf({ level: 'control' })], requests: [requestOf()] })
    const give = wrapper.get('[data-access-request] button.primary')
    await give.trigger('click')
    expect(grant).not.toHaveBeenCalled()
    wait(1_000)
    await give.trigger('click')
    expect(grant).toHaveBeenCalledTimes(1)
  })

  it('auch nicht, wenn ein Hinweis darunter die Karte dorthin schiebt', async () => {
    const { steer, focus, wrapper, grant } = await start({ requests: [requestOf()] })
    focus('feld')
    await steer(board('alpha'))
    useNoticesStore().showNotice('Gespeichert')
    await flushPromises()
    const give = wrapper.get('[data-access-request] button.primary')
    await give.trigger('click')
    expect(grant).not.toHaveBeenCalled()
    wait(1_000)
    await give.trigger('click')
    expect(grant).toHaveBeenCalledTimes(1)
  })
})
