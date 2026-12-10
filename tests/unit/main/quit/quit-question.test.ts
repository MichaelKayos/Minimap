import { EventEmitter } from 'node:events'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { QuitQuestion } from '../../../../src/shared/contract/app'
import { createWindowScopes } from '../../../../src/main/page/window-scope'
import type { Page } from '../../../../src/main/ports/page'
import type { QuitQuestionHost } from '../../../../src/main/quit/quit-question'

/** Die Bereiche der Fenster, wie der Zusammenbau sie reicht. */
const scopes = createWindowScopes(vi.fn())

const electron = vi.hoisted(() => ({
  focused: null as unknown,
  all: [] as unknown[],
  environments: new Set<unknown>(),
  focusedContents: [] as unknown[],
  nativeResponse: 0,
  nativeCalls: [] as unknown[]
}))
/** Dialog des Systems und Fenster, wie der Zusammenbau sie der Rückfrage gibt. */
const host = {
  scopeOf: scopes.scopeOf,
  dialog: {
    message: (_page: unknown, message: unknown) => {
      electron.nativeCalls.push(message)
      return Promise.resolve(electron.nativeResponse)
    }
  },
  windows: {
    focusedPage: () => electron.focused,
    pages: () => electron.all,
    environmentOf: (page: unknown) => (electron.environments.has(page) ? { path: '/p', name: 'p' } : null),
    focusPage: (pageId: number) => void electron.focusedContents.push(pageId)
  }
} as unknown as QuitQuestionHost

const { createQuitQuestion, questionPage } = await import('../../../../src/main/quit/quit-question')
/** Die Rückfrage mit ihrem Zustand, wie der Zusammenbau sie baut (technik/170). */
const { askQuit, quitAnswerReceived } = createQuitQuestion()
const { QUESTION_TIMEOUT_MS } = await import('../../../../src/main/page/window-question')

type FakePage = Page & EventEmitter & { sent: QuitQuestion[] }

let lastPageId = 0

/** Die Seite eines Fensters, die sich merkt, was sie gefragt wurde. */
function window(state: { destroyed?: boolean; loading?: boolean; crashed?: boolean } = {}): FakePage {
  const sent: QuitQuestion[] = []
  return Object.assign(new EventEmitter(), {
    id: ++lastPageId,
    sent,
    isDestroyed: () => state.destroyed ?? false,
    isLoading: () => state.loading ?? false,
    isCrashed: () => state.crashed ?? false,
    send: (_channel: string, question: QuitQuestion) => void sent.push(question)
  }) as unknown as FakePage
}

const noEnvironment = () => false

describe('Seite für die Rückfrage beim Beenden (app-rahmen/27)', () => {
  it('fragt im Fenster mit dem Fokus', () => {
    const start = window()
    const project = window()
    expect(questionPage(start, [project, start], (page) => page === project)).toBe(start)
  })

  it('nimmt ohne Fokus ein Umgebungs-Fenster vor der Startseite', () => {
    const start = window()
    const project = window()
    expect(questionPage(null, [start, project], (page) => page === project)).toBe(project)
  })

  it('nimmt sonst irgendein offenes Fenster', () => {
    const start = window()
    expect(questionPage(null, [start], noEnvironment)).toBe(start)
  })

  it('übergeht Fenster, deren Oberfläche lädt, abgestürzt oder geschlossen ist', () => {
    const loading = window({ loading: true })
    const crashed = window({ crashed: true })
    const closed = window({ destroyed: true })
    const ready = window()
    expect(questionPage(loading, [crashed, closed, ready], () => true)).toBe(ready)
    expect(questionPage(loading, [crashed, closed], () => true)).toBeUndefined()
  })
})

describe('Rückfrage beim Beenden (app-rahmen/27)', () => {
  beforeEach(() => {
    electron.focused = null
    electron.all = []
    electron.environments = new Set()
    electron.focusedContents = []
    electron.nativeCalls = []
    electron.nativeResponse = 0
  })

  it('fragt im Fenster mit den Texten aus dem Katalog, holt es nach vorn und nimmt nur seine Antwort an', async () => {
    const project = window()
    const other = window()
    electron.all = [other, project]
    electron.environments = new Set([project])
    const answer = askQuit(2, host)
    const [sent] = project.sent
    expect(sent).toMatchObject({
      message: 'Minimap beenden? 2 Sessions arbeiten noch.',
      keep: 'Im Hintergrund weiterlaufen lassen',
      stop: '2 laufende beenden',
      cancel: 'Abbrechen'
    })
    expect(electron.focusedContents).toEqual([project.id])

    quitAnswerReceived(sent!.requestId, 'stop', other)
    quitAnswerReceived(sent!.requestId, 'keep', project)
    await expect(answer).resolves.toBe('keep')
    expect(electron.nativeCalls).toEqual([])
    scopes.endScopeOf(project)
  })

  it('nimmt die Antwort eines anderen Objekts mit derselben id an', async () => {
    const project = window()
    electron.focused = project
    electron.all = [project]
    const answer = askQuit(1, host)
    const sameId = Object.assign(window(), { id: project.id })

    quitAnswerReceived(project.sent[0]!.requestId, 'stop', sameId)

    await expect(answer).resolves.toBe('stop')
    scopes.endScopeOf(project)
  })

  it('bricht ab, wenn das Fenster schließt, abstürzt oder neu lädt', async () => {
    const project = window()
    electron.focused = project
    electron.all = [project]
    const answer = askQuit(1, host)
    scopes.endScopeOf(project)
    await expect(answer).resolves.toBe('cancel')
    // Eine späte Antwort ändert nichts mehr.
    quitAnswerReceived(project.sent[0]!.requestId, 'stop', project)
  })

  it('fragt ohne bereites Fenster mit der Meldung des Systems, „weiterlaufen“ vorgewählt', async () => {
    electron.all = [window({ loading: true })]
    electron.nativeResponse = 1
    await expect(askQuit(1, host)).resolves.toBe('stop')
    expect(electron.nativeCalls).toEqual([
      expect.objectContaining({
        message: 'Minimap beenden? 1 Session arbeitet noch.',
        buttons: ['Im Hintergrund weiterlaufen lassen', '1 laufende beenden', 'Abbrechen'],
        defaultId: 0,
        cancelId: 2
      })
    ])
  })

  it('fragt nach der Zeitgrenze mit der Meldung des Systems, wenn die Seite nie antwortet', async () => {
    vi.useFakeTimers()
    try {
      const project = window()
      electron.focused = project
      electron.all = [project]
      electron.nativeResponse = 2
      const answer = askQuit(1, host)
      await vi.advanceTimersByTimeAsync(QUESTION_TIMEOUT_MS - 1)
      expect(electron.nativeCalls).toEqual([])
      await vi.advanceTimersByTimeAsync(1)
      await expect(answer).resolves.toBe('cancel')
      expect(electron.nativeCalls).toHaveLength(1)
      // Eine späte Antwort der Seite ändert nichts mehr.
      quitAnswerReceived(project.sent[0]!.requestId, 'stop', project)
    } finally {
      vi.useRealTimers()
      scopes.endScopeOf(window())
    }
  })
})
