import { EventEmitter } from 'node:events'
import type { BrowserWindow, WebContents } from 'electron'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { QuitQuestion } from '../shared/contract/app'
import { endScopeOf } from './ipc/window-scope'

const electron = vi.hoisted(() => ({
  focused: null as unknown,
  all: [] as unknown[],
  environments: new Set<unknown>(),
  focusedContents: [] as unknown[],
  nativeResponse: 0,
  nativeCalls: [] as unknown[]
}))
vi.mock('electron', () => ({
  BrowserWindow: {
    getFocusedWindow: () => electron.focused,
    getAllWindows: () => electron.all
  }
}))
vi.mock('./message-box', () => ({
  showMessage: (_window: unknown, options: unknown) => {
    electron.nativeCalls.push(options)
    return Promise.resolve(electron.nativeResponse)
  }
}))
vi.mock('./windows', () => ({
  environmentOf: (contents: unknown) => (electron.environments.has(contents) ? { path: '/p', name: 'p' } : null),
  focusWindowOf: (contents: unknown) => void electron.focusedContents.push(contents)
}))

const { askQuit, questionWindow, quitAnswerReceived } = await import('./quit-question')

type Contents = WebContents & EventEmitter & { sent: QuitQuestion[] }

/** Ein Fenster mit einer Oberfläche, die sich merkt, was sie gefragt wurde. */
function window(state: { destroyed?: boolean; loading?: boolean; crashed?: boolean } = {}) {
  const sent: QuitQuestion[] = []
  const contents = Object.assign(new EventEmitter(), {
    sent,
    isDestroyed: () => false,
    isLoading: () => state.loading ?? false,
    isCrashed: () => state.crashed ?? false,
    send: (_channel: string, question: QuitQuestion) => void sent.push(question)
  }) as unknown as Contents
  const win = { webContents: contents, isDestroyed: () => state.destroyed ?? false }
  return win as unknown as BrowserWindow & { webContents: Contents }
}

const noEnvironment = () => false

describe('Fenster für die Rückfrage beim Beenden (app-rahmen/27)', () => {
  it('fragt im Fenster mit dem Fokus', () => {
    const start = window()
    const project = window()
    expect(questionWindow(start, [project, start], (contents) => contents === project.webContents)).toBe(start)
  })

  it('nimmt ohne Fokus ein Umgebungs-Fenster vor der Startseite', () => {
    const start = window()
    const project = window()
    expect(questionWindow(null, [start, project], (contents) => contents === project.webContents)).toBe(project)
  })

  it('nimmt sonst irgendein offenes Fenster', () => {
    const start = window()
    expect(questionWindow(null, [start], noEnvironment)).toBe(start)
  })

  it('übergeht Fenster, deren Oberfläche lädt, abgestürzt oder geschlossen ist', () => {
    const loading = window({ loading: true })
    const crashed = window({ crashed: true })
    const closed = window({ destroyed: true })
    const ready = window()
    expect(questionWindow(loading, [crashed, closed, ready], () => true)).toBe(ready)
    expect(questionWindow(loading, [crashed, closed], () => true)).toBeUndefined()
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
    electron.environments = new Set([project.webContents])
    const answer = askQuit(2)
    const [sent] = project.webContents.sent
    expect(sent).toMatchObject({
      message: 'Minimap beenden? 2 Sessions arbeiten noch.',
      keep: 'Im Hintergrund weiterlaufen lassen',
      stop: '2 laufende beenden',
      cancel: 'Abbrechen'
    })
    expect(electron.focusedContents).toEqual([project.webContents])

    quitAnswerReceived(sent!.requestId, 'stop', other.webContents)
    quitAnswerReceived(sent!.requestId, 'keep', project.webContents)
    await expect(answer).resolves.toBe('keep')
    expect(electron.nativeCalls).toEqual([])
    endScopeOf(project.webContents)
  })

  it('bricht ab, wenn das Fenster schließt, abstürzt oder neu lädt', async () => {
    const project = window()
    electron.focused = project
    electron.all = [project]
    const answer = askQuit(1)
    endScopeOf(project.webContents)
    await expect(answer).resolves.toBe('cancel')
    // Eine späte Antwort ändert nichts mehr.
    quitAnswerReceived(project.webContents.sent[0]!.requestId, 'stop', project.webContents)
  })

  it('fragt ohne bereites Fenster mit der Meldung des Systems, „weiterlaufen“ vorgewählt', async () => {
    electron.all = [window({ loading: true })]
    electron.nativeResponse = 1
    await expect(askQuit(1)).resolves.toBe('stop')
    expect(electron.nativeCalls).toEqual([expect.objectContaining({
      message: 'Minimap beenden? 1 Session arbeitet noch.',
      buttons: ['Im Hintergrund weiterlaufen lassen', '1 laufende beenden', 'Abbrechen'],
      defaultId: 0,
      cancelId: 2
    })])
  })
})
