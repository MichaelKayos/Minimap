import { EventEmitter } from 'node:events'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { QuitQuestion } from '@src/shared/contract/app'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import type { QuitQuestionHost } from '@src/main/quit/quit-question'
import { fakePage } from '@tests/fakes/connection'

/** Die Bereiche der Fenster, wie der Zusammenbau sie reicht. */
const scopes = createConnectionScopes(vi.fn())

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

const { createQuitQuestion, questionPage, questionText, closeWindowText } = await import('@src/main/quit/quit-question')
const { useLanguage } = await import('@src/shared/i18n/current')
/** Die Rückfrage mit ihrem Zustand, wie der Zusammenbau sie baut (architecture/94). */
/** Nichts, was mit der App endet. */
const nothing = { running: 0, outside: 0, shells: 0, work: [], native: 0, sandboxes: [] }
const { askQuit, askCloseWindow, askSwitchOff, quitAnswerReceived, quitQuestionShown } = createQuitQuestion()
const { QUESTION_TIMEOUT_MS } = await import('@src/main/page/window-question')

type FakePage = Page & EventEmitter & { sent: QuitQuestion[] }

let lastPageId = 0

/** Die Seite eines Fensters, die sich merkt, was sie gefragt wurde. */
function window(state: { destroyed?: boolean; loading?: boolean; crashed?: boolean } = {}): FakePage {
  const sent: QuitQuestion[] = []
  return Object.assign(new EventEmitter(), {
    ...fakePage(++lastPageId),
    sent,
    isClosed: () => state.destroyed ?? false,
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
    const answer = askQuit({ ...nothing, running: 2, outside: 2 }, host)
    const [sent] = project.sent
    expect(sent).toMatchObject({
      message: 'Minimap beenden? 2 Sessions arbeiten noch.',
      keep: 'Im Hintergrund weiterlaufen lassen',
      stop: '2 laufende beenden',
      cancel: 'Abbrechen'
    })
    expect(electron.focusedContents).toEqual([project.pageId])

    quitAnswerReceived(sent!.requestId, 'stop', other)
    quitAnswerReceived(sent!.requestId, 'keep', project)
    await expect(answer).resolves.toMatchObject({ choice: 'keep' })
    expect(electron.nativeCalls).toEqual([])
    scopes.endScopeOf(project)
  })

  it('nimmt die Antwort eines anderen Objekts mit derselben id an', async () => {
    const project = window()
    electron.focused = project
    electron.all = [project]
    const answer = askQuit({ ...nothing, running: 1, outside: 1 }, host)
    const sameId = Object.assign(window(), { id: project.id })

    quitAnswerReceived(project.sent[0]!.requestId, 'stop', sameId)

    await expect(answer).resolves.toMatchObject({ choice: 'stop' })
    scopes.endScopeOf(project)
  })

  it('bricht ab, wenn das Fenster schließt, abstürzt oder neu lädt', async () => {
    const project = window()
    electron.focused = project
    electron.all = [project]
    const answer = askQuit({ ...nothing, running: 1, outside: 1 }, host)
    scopes.endScopeOf(project)
    await expect(answer).resolves.toMatchObject({ choice: 'cancel' })
    // Eine späte Antwort ändert nichts mehr.
    quitAnswerReceived(project.sent[0]!.requestId, 'stop', project)
  })

  it('fragt ohne bereites Fenster mit der Meldung des Systems, „weiterlaufen“ vorgewählt', async () => {
    electron.all = [window({ loading: true })]
    electron.nativeResponse = 1
    await expect(askQuit({ ...nothing, running: 1, outside: 1 }, host)).resolves.toMatchObject({ choice: 'stop' })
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
      const answer = askQuit({ ...nothing, running: 1, outside: 1 }, host)
      await vi.advanceTimersByTimeAsync(QUESTION_TIMEOUT_MS - 1)
      expect(electron.nativeCalls).toEqual([])
      await vi.advanceTimersByTimeAsync(1)
      await expect(answer).resolves.toMatchObject({ choice: 'cancel' })
      expect(electron.nativeCalls).toHaveLength(1)
      // Eine späte Antwort der Seite ändert nichts mehr.
      quitAnswerReceived(project.sent[0]!.requestId, 'stop', project)
    } finally {
      vi.useRealTimers()
      scopes.endScopeOf(window())
    }
  })
})

describe('Texte der Rückfragen mit Terminals (terminal/44)', () => {
  afterEach(() => useLanguage('de'))

  it.each([
    ['de', 1, 0, { message: 'Minimap beenden? 1 Session arbeitet noch.', stop: '1 laufende beenden' }],
    [
      'de',
      2,
      1,
      { message: 'Minimap beenden? 2 Sessions arbeiten noch. 1 Terminal wird geschlossen.', focusCancel: true }
    ],
    [
      'de',
      1,
      2,
      { message: 'Minimap beenden? 1 Session arbeitet noch. 2 Terminals werden geschlossen.', focusCancel: true }
    ],
    ['en', 2, 0, { message: 'Quit Minimap? 2 sessions are still working.', stop: 'End 2 Sessions' }],
    [
      'en',
      1,
      1,
      { message: 'Quit Minimap? 1 session is still working. 1 terminal will be closed.', focusCancel: true }
    ],
    [
      'en',
      1,
      2,
      { message: 'Quit Minimap? 1 session is still working. 2 terminals will be closed.', focusCancel: true }
    ]
  ] as const)('%s: %i Sessions, %i Terminals', (language, sessions, shells, expected) => {
    useLanguage(language)
    const text = questionText(sessions, shells)
    expect(text).toMatchObject(expected)
    // Mit Sessions bleiben Erklärung und alle drei Antworten.
    expect(text.detail).toBeTruthy()
    expect(text.stop).toBeTruthy()
  })

  it('nennt Inbox-Turns allein oder zusätzlich zu Sessions und Terminals', () => {
    useLanguage('de')
    expect(questionText(0, 0, ['1 Inbox-Turn wird beendet.'])).toEqual({
      message: '1 Inbox-Turn wird beendet. Minimap beenden?',
      keep: 'Minimap beenden',
      cancel: 'Abbrechen',
      focusCancel: true
    })
    expect(questionText(2, 1, ['3 Inbox-Turns werden beendet.'])).toMatchObject({
      message: 'Minimap beenden? 2 Sessions arbeiten noch. 1 Terminal wird geschlossen. 3 Inbox-Turns werden beendet.',
      stop: '2 laufende beenden',
      focusCancel: true
    })
  })

  it('ohne Terminals genau wie vor terminal/44', () => {
    expect(questionText(2, 0)).toEqual({
      message: 'Minimap beenden? 2 Sessions arbeiten noch.',
      detail:
        'Sessions, die du nicht beendest, laufen im Hintergrund weiter. Minimap zeigt sie beim nächsten Start wieder.',
      keep: 'Im Hintergrund weiterlaufen lassen',
      stop: '2 laufende beenden',
      cancel: 'Abbrechen'
    })
  })

  it.each([
    ['de', 1, 'Minimap beenden? 1 Terminal wird geschlossen.', 'Minimap beenden', 'Abbrechen'],
    ['de', 2, 'Minimap beenden? 2 Terminals werden geschlossen.', 'Minimap beenden', 'Abbrechen'],
    ['en', 1, 'Quit Minimap? 1 terminal will be closed.', 'Quit Minimap', 'Cancel'],
    ['en', 2, 'Quit Minimap? 2 terminals will be closed.', 'Quit Minimap', 'Cancel']
  ] as const)('%s: ohne Session nur die Terminals, %i, ohne Erklärsatz', (language, shells, message, keep, cancel) => {
    useLanguage(language)
    expect(questionText(0, shells)).toEqual({ message, keep, cancel, focusCancel: true })
  })

  it.each([
    ['de', 1, 'Fenster schließen? 1 Terminal wird geschlossen.', 'Fenster schließen', 'Abbrechen'],
    ['de', 2, 'Fenster schließen? 2 Terminals werden geschlossen.', 'Fenster schließen', 'Abbrechen'],
    ['en', 1, 'Close window? 1 terminal will be closed.', 'Close window', 'Cancel'],
    ['en', 2, 'Close window? 2 terminals will be closed.', 'Close window', 'Cancel']
  ] as const)('%s: Fenster schließen mit %i Terminals', (language, shells, message, keep, cancel) => {
    useLanguage(language)
    expect(closeWindowText(shells)).toEqual({ message, keep, cancel, focusCancel: true })
  })
})

describe('Rückfrage beim Beenden mit Terminals (terminal/44)', () => {
  beforeEach(() => {
    electron.focused = null
    electron.all = []
    electron.environments = new Set()
    electron.focusedContents = []
    electron.nativeCalls = []
    electron.nativeResponse = 0
  })

  it('schickt ohne Session nur „Beenden“ und „Abbrechen“ ans Fenster', async () => {
    const project = window()
    electron.focused = project
    electron.all = [project]
    const answer = askQuit({ ...nothing, shells: 2 }, host)
    const [sent] = project.sent
    expect(sent).toEqual({
      requestId: expect.any(Number),
      message: 'Minimap beenden? 2 Terminals werden geschlossen.',
      keep: 'Minimap beenden',
      cancel: 'Abbrechen',
      focusCancel: true
    })
    quitAnswerReceived(sent!.requestId, 'keep', project)
    await expect(answer).resolves.toMatchObject({ choice: 'keep' })
    scopes.endScopeOf(project)
  })

  it.each([
    [0, 'keep'],
    [1, 'cancel']
  ] as const)(
    'fragt ohne Fenster das System mit zwei Knöpfen, „Abbrechen“ vorgewählt; Knopf %i heißt %s',
    async (response, choice) => {
      electron.nativeResponse = response
      await expect(askQuit({ ...nothing, shells: 1 }, host)).resolves.toMatchObject({ choice })
      expect(electron.nativeCalls).toEqual([
        expect.objectContaining({
          message: 'Minimap beenden? 1 Terminal wird geschlossen.',
          buttons: ['Minimap beenden', 'Abbrechen'],
          defaultId: 1,
          cancelId: 1
        })
      ])
      expect(electron.nativeCalls[0]).not.toHaveProperty('detail')
    }
  )

  it('mit Sessions und Terminals liegt auch beim System „Abbrechen“ vor', async () => {
    electron.nativeResponse = 2
    await expect(askQuit({ ...nothing, running: 1, outside: 1, shells: 1 }, host)).resolves.toMatchObject({
      choice: 'cancel'
    })
    expect(electron.nativeCalls).toEqual([expect.objectContaining({ defaultId: 2, cancelId: 2 })])
  })
})

const closeHost = () => ({ dialog: host.dialog, scopeOf: host.scopeOf, windows: host.windows })

describe('Rückfrage vor dem Abschalten einer Erweiterung mit laufender Arbeit (erweiterungen/08)', () => {
  it('fragt im schaltenden Fenster wie beim Beenden: ihre Arbeit, „Abbrechen“ vorgewählt; aus nur nach „abschalten“', async () => {
    const project = window()
    const answer = askSwitchOff(project, 'Inbox', ['2 Inbox-Turns werden beendet.'], closeHost())
    const [sent] = project.sent
    expect(sent).toMatchObject({
      message: '2 Inbox-Turns werden beendet. Inbox abschalten?',
      keep: 'Inbox abschalten',
      cancel: 'Abbrechen',
      focusCancel: true
    })
    expect(sent).not.toHaveProperty('stop')
    quitAnswerReceived(sent!.requestId, 'keep', project)
    await expect(answer).resolves.toBe(true)

    const again = askSwitchOff(project, 'Inbox', ['1 Inbox-Turn wird beendet.'], closeHost())
    quitAnswerReceived(project.sent[1]!.requestId, 'cancel', project)
    await expect(again).resolves.toBe(false)
    scopes.endScopeOf(project)
  })
})

describe('Rückfrage beim Schließen eines Fensters mit Terminals (terminal/44)', () => {
  beforeEach(() => {
    electron.focusedContents = []
    electron.nativeCalls = []
    electron.nativeResponse = 0
  })

  it('fragt im Fenster selbst, holt es nach vorn und schließt nur bei „Schließen“', async () => {
    const project = window()
    const answer = askCloseWindow(project, 2, closeHost())
    const [sent] = project.sent
    expect(sent).toMatchObject({
      message: 'Fenster schließen? 2 Terminals werden geschlossen.',
      keep: 'Fenster schließen'
    })
    expect(sent).not.toHaveProperty('stop')
    expect(electron.focusedContents).toEqual([project.pageId])
    quitAnswerReceived(sent!.requestId, 'keep', project)
    await expect(answer).resolves.toBe(true)
    scopes.endScopeOf(project)
  })

  it('bleibt bei „Abbrechen“ offen', async () => {
    const project = window()
    const answer = askCloseWindow(project, 1, closeHost())
    quitAnswerReceived(project.sent[0]!.requestId, 'cancel', project)
    await expect(answer).resolves.toBe(false)
    scopes.endScopeOf(project)
  })

  it('bleibt offen, wenn das Fenster neu lädt, solange die Frage offen ist', async () => {
    const project = window()
    const answer = askCloseWindow(project, 1, closeHost())
    scopes.endScopeOf(project, 'reload')
    await expect(answer).resolves.toBe(false)
  })

  it('fragt bei abgestürzter oder ladender Oberfläche gleich das System', async () => {
    const crashed = window({ crashed: true })
    electron.nativeResponse = 0
    await expect(askCloseWindow(crashed, 1, closeHost())).resolves.toBe(true)
    expect(crashed.sent).toEqual([])
    expect(electron.nativeCalls).toEqual([
      expect.objectContaining({
        message: 'Fenster schließen? 1 Terminal wird geschlossen.',
        buttons: ['Fenster schließen', 'Abbrechen'],
        defaultId: 1,
        cancelId: 1
      })
    ])
    electron.nativeResponse = 1
    await expect(askCloseWindow(window({ loading: true }), 1, closeHost())).resolves.toBe(false)
  })
})
it('unterscheidet weiterlaufende Terminal-Sessions von endenden Agenten-Aufträgen', () => {
  const question = questionText(2, 1, ['1 Inbox-Turn wird beendet.'], 3)
  expect(question.message).toContain('3 Agenten-Aufträge')
  expect(question.message).toContain('1 Terminal')
  expect(question.message).toContain('1 Inbox-Turn')
  expect(question.focusCancel).toBe(true)
  expect(questionText(0, 0, [], 1).message).toContain('1 Agenten-Auftrag')
  expect(closeWindowText(0, 1).message).toContain('1 Agenten-Auftrag')
  expect(closeWindowText(2, 1).message).toContain('2 Terminals')
})

describe('Rückfrage beim Beenden mit Sandbox-Projekten (sandbox-projekt/09)', () => {
  const row = { id: 'abc234', name: 'Sandbox · A', changes: 3, worktrees: 0, sessions: 0, terminals: 0, stays: false }

  beforeEach(() => {
    Object.assign(electron, { focused: null, all: [], environments: new Set(), nativeCalls: [], nativeResponse: 0 })
  })

  it('stellt nur eine Frage: Sessions, Shells und Sandboxes zugleich; gezählt wird, worüber keine Zeile entscheidet', async () => {
    const page = window()
    electron.all = [page]
    const answer = askQuit({ ...nothing, running: 3, outside: 2, shells: 1, sandboxes: [row] }, host)
    expect(page.sent).toEqual([
      expect.objectContaining({
        message: 'Minimap beenden? 2 Sessions arbeiten noch. 1 Terminal wird geschlossen.',
        stop: '2 laufende beenden',
        focusCancel: true,
        sandboxes: [row]
      })
    ])
    const sandboxes = [{ id: row.id, choice: 'remove' as const }]
    quitAnswerReceived(page.sent[0]!.requestId, 'stop', page, sandboxes)
    await expect(answer).resolves.toEqual({ choice: 'stop', sandboxes })
    scopes.endScopeOf(page)
  })

  it('fragt nur mit Sandboxes schlicht nach dem Beenden; eine Antwort ohne Wahl stimmt keiner zu', async () => {
    const page = window()
    electron.all = [page]
    const answer = askQuit({ ...nothing, sandboxes: [row] }, host)
    expect(page.sent[0]).toEqual({
      requestId: expect.any(Number),
      message: 'Minimap beenden?',
      keep: 'Beenden',
      cancel: 'Abbrechen',
      focusCancel: true,
      sandboxes: [row]
    })
    quitAnswerReceived(page.sent[0]!.requestId, 'keep', page)
    await expect(answer).resolves.toEqual({ choice: 'keep', sandboxes: [] })
    scopes.endScopeOf(page)
  })

  it('fragt ohne bereites Fenster nur wegen einer Sandbox nicht; sonst das System, ohne Zustimmung zu einer Sandbox', async () => {
    await expect(askQuit({ ...nothing, sandboxes: [row] }, host)).resolves.toEqual({ choice: 'keep' })
    expect(electron.nativeCalls).toEqual([])
    const asked = { ...nothing, running: 3, outside: 2, sandboxes: [row] }
    await expect(askQuit(asked, host)).resolves.toEqual({ choice: 'keep' })
    expect(electron.nativeCalls).toEqual([
      expect.objectContaining({ message: 'Minimap beenden? 3 Sessions arbeiten noch.' })
    ])
  })

  it('das System fragt nach 10 s nur, wenn das Fenster die Rückfrage nicht zeigt', async () => {
    vi.useFakeTimers()
    try {
      const page = window()
      electron.all = [page]
      const shown = askQuit({ ...nothing, sandboxes: [row] }, host)
      quitQuestionShown(page.sent[0]!.requestId, page)
      await vi.advanceTimersByTimeAsync(QUESTION_TIMEOUT_MS * 6)
      expect(electron.nativeCalls).toEqual([])
      quitAnswerReceived(page.sent[0]!.requestId, 'cancel', page)
      await expect(shown).resolves.toMatchObject({ choice: 'cancel' })

      const silent = askQuit({ ...nothing, sandboxes: [row] }, host)
      await vi.advanceTimersByTimeAsync(QUESTION_TIMEOUT_MS)
      await expect(silent).resolves.toEqual({ choice: 'keep' })
      expect(electron.nativeCalls).toEqual([
        expect.objectContaining({ message: 'Minimap beenden?', buttons: ['Beenden', 'Abbrechen'], defaultId: 1 })
      ])
      scopes.endScopeOf(page)
    } finally {
      vi.useRealTimers()
    }
  })
})
