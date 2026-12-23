import { describe, expect, it } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import type { ViewReport } from '@src/shared/agent-api/view'
import { visibilityOf } from '@src/main/view/visibility'
import { fakeViewWindows as fakeWindows } from '@tests/fakes/views'

const repo = absolutePath('/repo')
const other = absolutePath('/other')
const file: ViewReport = { subject: { kind: 'file', entry: 'src/a.ts', line: 3 }, included: true }

describe('visibilityOf', () => {
  it.each([
    ['verborgen (Tray)', { visible: false, minimized: false, focused: false }, 'tray'],
    ['nicht offen', null, 'tray'],
    ['minimiert', { visible: true, minimized: true, focused: false }, 'minimized'],
    ['ohne Fokus', { visible: true, minimized: false, focused: false }, 'unfocused'],
    ['mit Fokus', { visible: true, minimized: false, focused: true }, 'shown']
  ] as const)('%s', (_case, state, expected) => {
    expect(visibilityOf(state)).toBe(expected)
  })
})

describe('createViews', () => {
  it('hält je Fenster den letzten Stand mit Zeit und Sichtbarkeit', () => {
    const { views, open } = fakeWindows()
    const page = open(1, repo, { focused: true })
    views.changed(page, { subject: { kind: 'page', page: 'archive' }, included: true })
    views.changed(page, file)
    expect(views.snapshotOf(page.id)).toEqual({
      window: { kind: 'window', windowId: 'window-1' },
      environment: repo,
      visibility: 'shown',
      observedAt: '2026-12-20T10:12:03.000Z',
      subject: file.subject,
      included: true
    })
  })

  it('leitet die Sichtbarkeit beim Lesen ab: Ein Fenster im Tray meldet nichts mehr', () => {
    const { views, open, states } = fakeWindows()
    const page = open(1, repo, { focused: true })
    views.changed(page, file)
    states.set(1, { visible: false, minimized: false, focused: false })
    expect(views.snapshotOf(page.id)?.visibility).toBe('tray')
  })

  it('hält den Schalter „Seite mitsenden“ je Fenster', () => {
    const { views, open } = fakeWindows()
    const first = open(1, repo)
    const second = open(2, repo)
    views.changed(first, { ...file, included: false })
    views.changed(second, file)
    expect(views.snapshotOf(first.id)?.included).toBe(false)
    expect(views.snapshotOf(second.id)?.included).toBe(true)
  })

  it('beendet den Stand mit dem Bereich des Fensters: Schließen und Neuladen entfernen ihn', () => {
    const { views, scopes, open } = fakeWindows()
    const closed = open(1, repo)
    const reloaded = open(2, repo)
    views.changed(closed, file)
    views.changed(reloaded, file)
    scopes.endScopeOf(closed)
    scopes.endScopeOf(reloaded, 'reload')
    expect(views.snapshotOf(closed.id)).toBeUndefined()
    expect(views.snapshotOf(reloaded.id)).toBeUndefined()
    views.changed(reloaded, file)
    expect(views.snapshotOf(reloaded.id)?.subject).toEqual(file.subject)
  })

  it('übergeht eine Seite ohne Umgebung, etwa die Startseite', () => {
    const { views, open } = fakeWindows()
    const start = open(1, undefined)
    views.changed(start, file)
    expect(views.snapshotOf(start.id)).toBeUndefined()
  })

  it('nennt die Fenster der Umgebung, das zuletzt fokussierte zuerst, und wählt danach', () => {
    const { views, open } = fakeWindows()
    const first = open(1, repo)
    const second = open(2, repo)
    const foreign = open(3, other)
    for (const page of [first, second, foreign]) views.changed(page, file)
    views.focused(second)
    views.focused(first)
    expect(views.windowsOf(repo).map((one) => one.window.windowId)).toEqual(['window-1', 'window-2'])
    expect(views.windowFor(repo)).toEqual({ window: { kind: 'window', windowId: 'window-1' } })
    expect(views.windowFor(repo, 'window-3')).toEqual({ reason: 'outside-scope' })
    expect(views.windowFor(other, 'window-9')).toEqual({ reason: 'no-window' })
  })

  it('zählt das Fenster mit dem Fokus als zuletzt fokussiertes', () => {
    const { views, open, states } = fakeWindows()
    const first = open(1, repo)
    const second = open(2, repo)
    views.changed(first, file)
    views.changed(second, file)
    views.focused(first)
    states.set(2, { visible: true, minimized: false, focused: true })
    expect(views.windowFor(repo)).toEqual({ window: { kind: 'window', windowId: 'window-2' } })
  })
})
